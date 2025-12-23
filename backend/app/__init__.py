"""Package for the Pemba Traffic GIS backend.

This package contains the main FastAPI application along with modules for
loading and caching road data, computing routes, simulating traffic, and
interacting with the PostgreSQL/PostGIS database. The configuration for
the application is defined in :mod:`app.config`.

All modules in this package are intended to be importable from other
parts of the application. Functions are documented to ease maintenance
and understanding of the overall system.
"""
