from typing import List
from fastapi import APIRouter, Depends, WebSocket, WebSocketDisconnect
from sqlalchemy.orm import Session
from geoalchemy2.shape import to_shape
from shapely.geometry import Point
from .. import models, schemas, traffic_simulator
from ..dependencies import get_db
import asyncio
from ..websocket_manager import manager

router = APIRouter(tags=["vehicles"])

# Note: manager needs to be moved to a separate module to avoid circular imports.
# I will create a new file `backend/app/websocket_manager.py` for this.

@router.websocket("/ws/vehicles")
async def websocket_endpoint(websocket: WebSocket) -> None:
    """Handle WebSocket connections for live vehicle updates."""
    await manager.connect(websocket)
    try:
        while True:
            # Keep the connection alive by receiving messages (ignored)
            await websocket.receive_text()
    except WebSocketDisconnect:
        manager.disconnect(websocket)
    except Exception:
        manager.disconnect(websocket)

@router.post("/api/ingest/vehicles")
async def ingest_vehicles(batch: schemas.BatchIngest, db: Session = Depends(get_db)) -> dict:
    """Ingest a batch of vehicle pings into the database."""
    for ping in batch.pings:
        veh = db.get(models.Vehicle, ping.id)
        geom = Point(ping.lon, ping.lat)
        wkt = geom.wkt
        if veh:
            veh.location = wkt
            veh.speed_kmh = ping.speed_kmh
            veh.heading = ping.heading
        else:
            veh = models.Vehicle(
                id=ping.id,
                location=wkt,
                speed_kmh=ping.speed_kmh,
                heading=ping.heading,
            )
            db.add(veh)
    db.commit()
    return {"status": "ok", "ingested": len(batch.pings)}

@router.get("/api/vehicles", response_model=schemas.VehicleList)
async def vehicles(db: Session = Depends(get_db)) -> schemas.VehicleList:
    """Return the latest known position for each vehicle."""
    vehicles = db.query(models.Vehicle).all()
    result: List[schemas.VehiclePosition] = []
    for veh in vehicles:
        shapely_geom = to_shape(veh.location)
        result.append(
            schemas.VehiclePosition(
                id=veh.id,
                lat=shapely_geom.y,
                lon=shapely_geom.x,
                speed_kmh=veh.speed_kmh,
                heading=veh.heading,
            )
        )
    return schemas.VehicleList(vehicles=result)

@router.get("/api/heatmap", response_model=schemas.HeatmapResponse)
async def heatmap(db: Session = Depends(get_db)) -> schemas.HeatmapResponse:
    """Return heatmap points based on recent vehicle positions."""
    vehicles = db.query(models.Vehicle).all()
    points: List[tuple[float, float]] = []
    for veh in vehicles:
        shapely_geom = to_shape(veh.location)
        points.append((shapely_geom.y, shapely_geom.x))
    return schemas.HeatmapResponse(points=points)
