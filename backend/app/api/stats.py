from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from sqlalchemy import func
from .. import models, schemas
from ..dependencies import get_db

router = APIRouter(prefix="/api", tags=["stats"])

@router.get("/stats", response_model=schemas.StatsResponse)
async def get_stats(db: Session = Depends(get_db)) -> schemas.StatsResponse:
    """Get current system statistics."""
    total_vehicles = db.query(models.Vehicle).count()
    # For now, consider all vehicles as active since we don't have a 'last_seen' filter yet
    active_vehicles = total_vehicles 
    
    avg_speed = db.query(func.avg(models.Vehicle.speed_kmh)).scalar() or 0.0
    
    return schemas.StatsResponse(
        total_vehicles=total_vehicles,
        active_vehicles=active_vehicles,
        average_speed_kmh=round(avg_speed, 2)
    )
