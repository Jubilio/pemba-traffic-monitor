"""FastAPI dependency functions.

This module defines reusable dependency providers for the FastAPI
application. The primary dependency here is ``get_db`` which
provides a SQLAlchemy session scoped to a request and ensures it is
closed afterwards.
"""

from __future__ import annotations

from typing import Generator

from fastapi import Depends

from .database import SessionLocal


def get_db() -> Generator:
    """Provide a database session and ensure it is closed afterwards."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
