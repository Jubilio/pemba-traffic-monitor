"""Routing engine for computing shortest and alternative paths.

This module provides functions to load or build a road network graph
using OSMNX and NetworkX, and to compute shortest paths between two
coordinates. To avoid issues with projections, all computations
operate in WGS84 (longitude, latitude). A fallback centre point is
provided in case the configured polygon cannot be loaded.
"""

from __future__ import annotations

from typing import List, Tuple
import random

import logging
import os
import osmnx as ox
import networkx as nx
import pyproj
from shapely.geometry import LineString, mapping, Point
from shapely.ops import transform

from .config import settings
from . import data_loader, traffic_state

# Hard-coded fallback centre of Pemba (latitude, longitude).
FALLBACK_CENTER: Tuple[float, float] = (-12.973203, 40.517799)

# Cached road graph used for routing. Populated on first request.
_road_graph: nx.MultiDiGraph | None = None


def get_graph() -> nx.MultiDiGraph:
    """Lazy-initialise and cache the road graph."""
    global _road_graph
    if _road_graph is not None:
        return _road_graph

    if os.path.exists(data_loader.GRAPH_CACHE_FILE):
        try:
            _road_graph = ox.load_graphml(data_loader.GRAPH_CACHE_FILE)
            return _road_graph
        except Exception as exc:
            logging.warning("[routing_engine] Failed to load cached graph: %s", exc)

    G = data_loader.download_road_graph()
    if G is not None:
        os.makedirs(settings.DATA_CACHE_DIR, exist_ok=True)
        try:
            ox.save_graphml(G, data_loader.GRAPH_CACHE_FILE)
        except Exception as exc:
            logging.warning("[routing_engine] Failed to cache graph: %s", exc)
        _road_graph = G
        return _road_graph

    try:
        _road_graph = ox.graph_from_point(FALLBACK_CENTER, dist=6000, network_type="drive")
    except Exception:
        # As a last resort, use the fallback centre with a small radius
        _road_graph = ox.graph_from_point(FALLBACK_CENTER, dist=1000, network_type="drive")
    return _road_graph


def get_dynamic_status(path: List[int]) -> str:
    """Determine congestion status by checking real-time vehicle density on path edges."""
    max_density = 0
    # Use the shared state to check current vehicle counts on each edge of the path
    for u, v in zip(path[:-1], path[1:]):
        density = traffic_state.edge_counts.get((u, v), 0)
        max_density = max(max_density, density)
    
    if max_density > 2:
        return "congested"
    if max_density > 0:
        return "moderate"
    return "optimal"


def shortest_and_alternatives(
    origin: Tuple[float, float],
    destination: Tuple[float, float],
    k: int = 3,
) -> List[dict]:
    """Compute the shortest and k-1 alternative paths between two points."""
    G = get_graph()
    
    try:
        # 1. Project the graph to its appropriate UTM zone (preserve metric edge lengths)
        G_proj = ox.project_graph(G)
        
        crs_proj = G_proj.graph['crs']
        crs_wgs84 = pyproj.CRS("EPSG:4326")
        
        # 2. Project points to the same CRS
        transformer = pyproj.Transformer.from_crs(crs_wgs84, crs_proj, always_xy=True)
        orig_x, orig_y = transformer.transform(origin[0], origin[1])
        dest_x, dest_y = transformer.transform(destination[0], destination[1])
        
        # 3. Find nearest nodes
        orig_node = ox.distance.nearest_nodes(G_proj, orig_x, orig_y)
        dest_node = ox.distance.nearest_nodes(G_proj, dest_x, dest_y)

        # Log snapping for debugging
        print(f"[Routing] Snapped Origin to node {orig_node}")
        print(f"[Routing] Snapped Destination to node {dest_node}")

        # 4. Filter or convert to DiGraph for shortest_simple_paths
        try:
            G_simple = ox.convert.to_digraph(G_proj, weight="length")
        except AttributeError:
            G_simple = nx.DiGraph(G_proj)
        
        routes_data: list[dict] = []
        paths = nx.shortest_simple_paths(G_simple, orig_node, dest_node, weight="length")
        
        for i, path in enumerate(paths):
            if i >= k:
                break
            
            # Extract coordinates (UTM) and transform back to WGS84
            coords_proj = [(G_simple.nodes[n]["x"], G_simple.nodes[n]["y"]) for n in path]
            back_transformer = pyproj.Transformer.from_crs(crs_proj, crs_wgs84, always_xy=True)
            coords_wgs84 = [back_transformer.transform(x, y) for x, y in coords_proj]
            
            line = LineString(coords_wgs84)
            length = sum(G_simple[u][v].get("length", 0) for u, v in zip(path[:-1], path[1:]))
            
            # Simple duration estimation (assuming 40km/h avg)
            duration_min = (length / 1000) / 40 * 60
            
            # Dynamic traffic status based on simulated real-time density
            traffic_status = get_dynamic_status(path)
            
            routes_data.append({
                "type": "Feature",
                "geometry": mapping(line),
                "properties": {
                    "rank": i + 1,
                    "is_primary": i == 0,
                    "length_m": float(length),
                    "duration_min": round(duration_min, 1),
                    "traffic_status": traffic_status
                },
            })
    except Exception as e:
        import traceback
        print(f"Routing Error: {str(e)}")
        traceback.print_exc()
        return []
        
    return routes_data
