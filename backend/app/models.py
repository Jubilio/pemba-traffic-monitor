"""ORM models for the Pemba Traffic GIS application.

These classes map to tables in the PostgreSQL database. We use
GeoAlchemy2 to define geometry columns for storing points and line
strings. The ``vehicles`` table stores the latest known position of
each vehicle. The ``traffic_events`` table can be used to record
incidents such as congestion or accidents along road segments.
"""

from __future__ import annotations

from sqlalchemy import Column, DateTime, Float, ForeignKey, Integer, String, func
from sqlalchemy.orm import relationship
from geoalchemy2 import Geometry

from .database import Base


class Vehicle(Base):
    """A moving vehicle with a unique identifier and latest position."""

    __tablename__ = "vehicles"

    id = Column(String, primary_key=True, index=True)
    # Geometry column storing a POINT in WGS84 (EPSG:4326)
    location = Column(Geometry(geometry_type="POINT", srid=4326), nullable=False)
    speed_kmh = Column(Float, nullable=False)
    heading = Column(Float, nullable=False)
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())


class TrafficEvent(Base):
    """An event occurring along a road segment, such as congestion."""

    __tablename__ = "traffic_events"

    id = Column(Integer, primary_key=True, index=True)
    description = Column(String, nullable=False)
    # A line segment in WGS84; this could represent a congested road
    geometry = Column(Geometry(geometry_type="LINESTRING", srid=4326), nullable=False)
    severity = Column(Integer, nullable=False, default=1)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

class GeofenceZone(Base):
    """A custom polygonal area for geofencing alerts."""

    __tablename__ = "geofence_zones"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False, default="Custom Zone")
    # A polygon in WGS84
    geometry = Column(Geometry(geometry_type="POLYGON", srid=4326), nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
