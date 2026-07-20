"""Main entry point for the FastAPI application.

This module defines the FastAPI app and registers all routes and
WebSocket endpoints. It integrates CORS middleware, database
dependencies and background tasks. The application is designed to
serve as the backend for the Pemba Traffic GIS project.
"""

from __future__ import annotations

import logging

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .config import settings
from . import models, schemas
from .database import engine
from .api import vehicles, routing, data, stats, geocoding, geofence

# Instantiate FastAPI app
app = FastAPI(title="Pemba Traffic GIS", openapi_url="/openapi.json")

@app.on_event("startup")
async def startup_event():
    # Create database tables if they don't exist.
    # Moving this to startup avoids crashing the app at import time if the DB is down.
    models.Base.metadata.create_all(bind=engine)

# Configure CORS
origins = [o.strip() for o in settings.CORS_ORIGINS.split(",") if o.strip()]
logging.info("CORS allow_origins: %s", origins)
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health", response_model=schemas.HealthResponse)
async def health() -> schemas.HealthResponse:
    """Basic health check endpoint."""
    return schemas.HealthResponse(status="ok")

app.include_router(vehicles.router)
app.include_router(routing.router)
app.include_router(data.router)
app.include_router(stats.router)
app.include_router(geocoding.router)
app.include_router(geofence.router)
