"""Database connection and session handling.

This module defines a SQLAlchemy engine and session factory configured
to connect to a PostgreSQL database. The connection details are
derived from the application settings. It also defines a declarative
base class that can be used to declare ORM models.
"""

from __future__ import annotations

from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, declarative_base

from .config import settings

# Construct the SQLAlchemy database URL. The PostGIS extension is
# enabled at the database level via the docker-compose service.
DATABASE_URL = (
    f"postgresql+psycopg2://{settings.POSTGRES_USER}:{settings.POSTGRES_PASSWORD}"
    f"@{settings.POSTGRES_HOST}:{settings.POSTGRES_PORT}/{settings.POSTGRES_DB}"
)

# Create an engine with connection pooling. Echo is disabled to avoid
# verbose logging. Future=True enables 2.0 style behaviour.
engine = create_engine(
    DATABASE_URL,
    echo=False,
    future=True,
)

# Session factory for creating new DB sessions on demand
SessionLocal = sessionmaker(bind=engine, expire_on_commit=False, autocommit=False, autoflush=False)

# Base class for declarative models
Base = declarative_base()
