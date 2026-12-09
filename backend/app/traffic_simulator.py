"""Simple traffic simulator for generating synthetic vehicle positions.

This module defines a :class:`TrafficSimulator` that produces a
stream of vehicle position updates. The simulator runs as an
asynchronous task and moves vehicles along the edges of the road
network graph.

Vehicles pick random start and end nodes and follow the shortest path.
When they reach their destination, they pick a new random destination.
"""

from __future__ import annotations

import asyncio
import logging
import random
import time
from typing import Callable, Dict, List

import networkx as nx
from shapely.geometry import Point, LineString

from . import routing_engine, config, traffic_state

# Fallback centre of Pemba (latitude, longitude)
FALLBACK_CENTER = (-12.973203, 40.517799)


class VehicleAgent:
    """Represents a single vehicle in the simulation."""

    def __init__(self, vid: str, graph: nx.MultiDiGraph, vehicle_type: str = "car"):
        self.id = vid
        self.vehicle_type = vehicle_type
        self.graph = graph
        self.speed_kmh = random.uniform(20, 60)
        self.lat = FALLBACK_CENTER[0]
        self.lon = FALLBACK_CENTER[1]
        self.heading = 0.0
        
        # Path state
        self.path: List[int] = []
        self.path_index = 0
        self.current_u: int | None = None
        self.current_v: int | None = None
        self.edge_geom: LineString | None = None
        self.edge_length_m: float = 0.0
        self.progress_m: float = 0.0

        # Initialize position
        self._pick_new_route()

    def _pick_new_route(self):
        """Select a random destination and compute a path."""
        try:
            nodes = list(self.graph.nodes())
            if not nodes:
                return

            # If we are already on a node, start there. Otherwise pick random.
            start_node = self.current_v if self.current_v else random.choice(nodes)
            end_node = random.choice(nodes)
            
            # Avoid same start/end
            if start_node == end_node:
                end_node = random.choice(nodes)

            # Compute path
            self.path = nx.shortest_path(self.graph, start_node, end_node, weight="length")
            self.path_index = 0
            
            # Setup first leg
            self._setup_leg()
            
        except Exception:
            logging.debug(f"Vehicle {self.id} failed to find route.")
            # Reset to a random node if something goes wrong
            if nodes:
                n = random.choice(nodes)
                self.lat = self.graph.nodes[n]['y']
                self.lon = self.graph.nodes[n]['x']

    def _setup_leg(self):
        """Setup the current edge (leg) of the path."""
        if self.path_index >= len(self.path) - 1:
            # End of path
            self._pick_new_route()
            return

        u = self.path[self.path_index]
        v = self.path[self.path_index + 1]
        
        self.current_u = u
        self.current_v = v
        self.progress_m = 0.0
        
        # Get edge data
        edge_data = self.graph.get_edge_data(u, v)
        # MultiGraph might have multiple edges, pick the first one (0)
        if 0 in edge_data:
            data = edge_data[0]
        else:
            # Fallback for some graph structures?
            data = next(iter(edge_data.values()))
            
        self.edge_length_m = data.get("length", 100.0)
        
        # Get geometry
        if "geometry" in data:
            self.edge_geom = data["geometry"]
        else:
            # Create straight line if no geometry
            p1 = self.graph.nodes[u]
            p2 = self.graph.nodes[v]
            self.edge_geom = LineString([(p1['x'], p1['y']), (p2['x'], p2['y'])])

    def update(self, dt_seconds: float, geofences=None):
        """Update vehicle position based on speed and time delta."""
        if not self.path or not self.edge_geom:
            return

        # Distance to move
        dist_m = (self.speed_kmh / 3.6) * dt_seconds
        self.progress_m += dist_m
        
        # Check if we finished the edge
        while self.progress_m >= self.edge_length_m:
            excess = self.progress_m - self.edge_length_m
            self.path_index += 1
            self._setup_leg()
            self.progress_m = excess
            
            if not self.path: # path finished/failed inside _setup_leg
                return

        # Update position along geometry
        fraction = self.progress_m / self.edge_length_m
        point = self.edge_geom.interpolate(fraction, normalized=True)
        self.lat = point.y
        self.lon = point.x
        
        # Geofencing Check
        self._check_geofence(geofences)

    def _check_geofence(self, geofences=None):
        """Check if vehicle is inside ANY geofence zone. If no zones exist, default to 5km radius check."""
        if not geofences:
            from math import radians, cos, sin, asin, sqrt
            
            def haversine(lon1, lat1, lon2, lat2):
                lon1, lat1, lon2, lat2 = map(radians, [lon1, lat1, lon2, lat2])
                dlon = lon2 - lon1 
                dlat = lat2 - lat1 
                a = sin(dlat/2)**2 + cos(lat1) * cos(lat2) * sin(dlon/2)**2
                c = 2 * asin(sqrt(a)) 
                r = 6371 # Radius of earth in kilometers
                return c * r

            dist = haversine(self.lon, self.lat, FALLBACK_CENTER[1], FALLBACK_CENTER[0])
            self.outside_geofence = dist > 5.0 # 5km geofence
            return
            
        # Check against custom polygons
        p = Point(self.lon, self.lat)
        for zone in geofences:
            if zone.contains(p):
                self.outside_geofence = False
                return
                
        # If not inside any of the defined zones, raise alert
        self.outside_geofence = True


class TrafficSimulator:
    """Simulate real-time movement of a fleet of vehicles."""

    def __init__(self, num_vehicles: int = 30) -> None:
        self.num_vehicles = num_vehicles
        self.running = False
        self.agents: List[VehicleAgent] = []
        self.edge_counts: Dict[Tuple[int, int], int] = {}

    async def run(self, send_callable: Callable[[Dict], asyncio.Future]) -> None:
        """Start the simulator."""
        self.running = True
        
        # Load graph (blocking call, maybe slow on first run)
        logging.info("Loading road graph for simulation...")
        graph = routing_engine.get_graph()
        
        # Initialize agents
        self.agents = [
            VehicleAgent(f"sim-{i:02d}", graph, "car" if i % 2 == 0 else "motorcycle")
            for i in range(self.num_vehicles)
        ]
        
        logging.info("Simulation started.")
        
        from .database import SessionLocal
        from .models import GeofenceZone
        from geoalchemy2.shape import to_shape
        
        last_time = time.time()
        last_geofence_update = 0
        current_geofences = []
        
        while self.running:
            current_time = time.time()
            
            # Periodically fetch custom geofences from DB
            if current_time - last_geofence_update > 5:
                try:
                    with SessionLocal() as db:
                        db_zones = db.query(GeofenceZone).all()
                        current_geofences = [to_shape(z.geometry) for z in db_zones]
                except Exception as e:
                    logging.error(f"Failed to fetch geofences: {e}")
                last_geofence_update = current_time

            dt = current_time - last_time
            last_time = current_time
            
            # Cap dt to avoid huge jumps if thread hangs
            if dt > 1.0: dt = 1.0
            
            self.edge_counts.clear()
            batch = []
            
            avg_speed = 0.0
            
            for agent in self.agents:
                agent.update(dt, current_geofences)
                avg_speed += agent.speed_kmh
                
                # Count current edge
                if agent.current_u and agent.current_v:
                    key = (agent.current_u, agent.current_v)
                    self.edge_counts[key] = self.edge_counts.get(key, 0) + 1
                
                batch.append({
                    "id": agent.id,
                    "vehicle_type": agent.vehicle_type,
                    "lat": agent.lat,
                    "lon": agent.lon,
                    "speed_kmh": agent.speed_kmh,
                    "heading": agent.heading,
                    "geofence_alert": getattr(agent, 'outside_geofence', False)
                })
            
            avg_speed = avg_speed / len(self.agents) if self.agents else 0.0

            # Sync with shared state for routing engine
            traffic_state.edge_counts = self.edge_counts.copy()
            
            await send_callable({"type": "vehicle_batch", "pings": batch, "ts": time.time()})
            # Broadcast traffic state occasionally or include in batch?
            # Let's include a summary of "hot" edges
            hot_edges = [[u, v, count] for (u, v), count in self.edge_counts.items() if count > 0]
            await send_callable({"type": "traffic_update", "edges": hot_edges, "avg_speed_kmh": round(avg_speed, 1)})
            
            await asyncio.sleep(0.5) # Update at 2Hz

    def stop(self) -> None:
        """Signal the simulator to stop."""
        self.running = False
