from fastapi import APIRouter
from fastapi.responses import JSONResponse
from .. import data_loader

router = APIRouter(prefix="/api", tags=["data"])

@router.get("/roads")
async def roads() -> JSONResponse:
    """Return cached or downloaded road network as GeoJSON."""
    geojson = data_loader.get_roads_geojson()
    return JSONResponse(content=geojson)
