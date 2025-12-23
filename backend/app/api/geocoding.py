from fastapi import APIRouter, HTTPException
import osmnx as ox
from .. import schemas

router = APIRouter(prefix="/api", tags=["geocoding"])

@router.get("/geocode", response_model=schemas.GeocodeResponse)
async def geocode(q: str):
    """Geocode a query string to coordinates."""
    try:
        # Use OSMnx to geocode
        # geocode returns (lat, lon) or raises error
        lat, lon = ox.geocode(q)
        
        # Structure the result as a list to allow future expansion (e.g. multiple results)
        # currently osmnx.geocode returns top match or raises
        result = schemas.GeocodeResult(
            display_name=q, # OSMnx doesn't trivially give back the full address string in this simple call
            lat=lat,
            lon=lon
        )
        return schemas.GeocodeResponse(results=[result])
    except Exception as e:
        # e might be "No results found"
        return schemas.GeocodeResponse(results=[])
