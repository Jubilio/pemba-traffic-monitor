import json
from typing import List
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from geoalchemy2.shape import from_shape, to_shape
from shapely.geometry import shape, mapping

from .. import models, schemas
from ..dependencies import get_db

router = APIRouter(prefix="/api/geofences", tags=["geofences"])

@router.post("/", response_model=schemas.GeofenceZoneResponse)
def create_geofence(zone: schemas.GeofenceZoneCreate, db: Session = Depends(get_db)):
    try:
        geom = shape(zone.geometry)
        if not geom.is_valid or geom.geom_type != "Polygon":
            raise HTTPException(status_code=400, detail="Invalid polygon geometry")
        
        db_zone = models.GeofenceZone(
            name=zone.name,
            geometry=from_shape(geom, srid=4326)
        )
        db.add(db_zone)
        db.commit()
        db.refresh(db_zone)
        
        return {
            "id": db_zone.id,
            "name": db_zone.name,
            "geometry": mapping(to_shape(db_zone.geometry)),
            "created_at": db_zone.created_at
        }
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

@router.get("/", response_model=List[schemas.GeofenceZoneResponse])
def get_geofences(db: Session = Depends(get_db)):
    zones = db.query(models.GeofenceZone).all()
    result = []
    for z in zones:
        result.append({
            "id": z.id,
            "name": z.name,
            "geometry": mapping(to_shape(z.geometry)),
            "created_at": z.created_at
        })
    return result

@router.delete("/{zone_id}")
def delete_geofence(zone_id: int, db: Session = Depends(get_db)):
    db_zone = db.query(models.GeofenceZone).filter(models.GeofenceZone.id == zone_id).first()
    if not db_zone:
        raise HTTPException(status_code=404, detail="Zone not found")
    db.delete(db_zone)
    db.commit()
    return {"status": "ok"}
