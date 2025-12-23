from fastapi import APIRouter, HTTPException
from fastapi.responses import JSONResponse
from .. import schemas, routing_engine

router = APIRouter(prefix="/api", tags=["routing"])

@router.post("/route")
async def route(req: schemas.RouteRequest) -> JSONResponse:
    """Compute and return k shortest routes between two points."""
    try:
        routes = routing_engine.shortest_and_alternatives(req.origin, req.destination, req.k or 3)
        return JSONResponse(content={"type": "FeatureCollection", "features": routes})
    except Exception as exc:
        import traceback
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=str(exc))
