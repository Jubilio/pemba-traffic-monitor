"""Pydantic models for request and response bodies.

These classes define the structure of incoming JSON payloads and
outgoing responses. Using Pydantic ensures validation of types and
automatic conversion from and to JSON.
"""

from __future__ import annotations

from typing import List, Optional, Tuple, Any
from datetime import datetime

from pydantic import BaseModel, Field, validator


class Ping(BaseModel):
    """A single vehicle ping for ingestion."""

    id: str = Field(..., description="Unique identifier of the vehicle")
    # Coordinates expressed as latitude and longitude
    lat: float = Field(..., description="Latitude in decimal degrees")
    lon: float = Field(..., description="Longitude in decimal degrees")
    speed_kmh: float = Field(..., description="Speed in kilometres per hour")
    heading: float = Field(..., description="Heading in degrees")

    @validator("heading")
    def clamp_heading(cls, v):  # noqa: D401
        """Ensure the heading is within 0–360 degrees."""
        v = v % 360
        return v


class BatchIngest(BaseModel):
    """Payload containing a batch of vehicle pings."""

    pings: List[Ping]


class RouteRequest(BaseModel):
    """Request body for computing routes."""

    origin: Tuple[float, float] = Field(..., description="[longitude, latitude] of the start point")
    destination: Tuple[float, float] = Field(..., description="[longitude, latitude] of the end point")
    k: Optional[int] = Field(3, description="Number of routes to return")


class VehiclePosition(BaseModel):
    """Response schema for a single vehicle position."""

    id: str
    lat: float
    lon: float
    speed_kmh: float
    heading: float


class VehicleList(BaseModel):
    """Response schema for a list of vehicles."""

    vehicles: List[VehiclePosition]


class HeatmapResponse(BaseModel):
    """Response schema for the heatmap endpoint."""

    points: List[Tuple[float, float]]


class HealthResponse(BaseModel):
    """Health check response."""

    status: str


class StatsResponse(BaseModel):
    """System statistics response."""

    total_vehicles: int
    active_vehicles: int
    average_speed_kmh: float


class GeocodeResult(BaseModel):
    """Single geocoding result."""
    
    display_name: str
    lat: float
    lon: float


class GeocodeResponse(BaseModel):
    """Geocoding response schema."""

    results: List[GeocodeResult]

class GeofenceZoneCreate(BaseModel):
    """Schema for creating a geofence zone."""
    name: str = "Custom Zone"
    # Expecting a GeoJSON geometry dictionary
    geometry: Any

class GeofenceZoneResponse(BaseModel):
    """Schema for returning a geofence zone."""
    id: int
    name: str
    geometry: Any
    created_at: datetime

    class Config:
        orm_mode = True
