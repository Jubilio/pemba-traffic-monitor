"""Application configuration settings.

This module defines a :class:`Settings` class that inherits from
``pydantic.BaseSettings``. The class reads configuration from
environment variables and a ``.env`` file located next to the module.
It exposes strongly-typed attributes for the database connection,
CORS configuration, and OpenStreetMap query parameters.

By default, the settings provide sane values for local development
purposes. In production deployments, environment variables can
override any of these values. See the documentation of Pydantic
settings for more information.
"""

from __future__ import annotations

from typing import Optional
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Centralised configuration for the application.

    The attributes defined here are populated from environment
    variables or from a ``.env`` file when running locally. You can
    override any value by exporting the corresponding environment
    variable before launching the application.
    """

    # Configure pydantic-settings to read from ``.env`` in the same directory
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8")

    # PostgreSQL connection details. Defaults are suitable for docker-compose.
    POSTGRES_HOST: str = "postgis"
    POSTGRES_PORT: int = 5432
    POSTGRES_DB: str = "pemba_traffic"
    POSTGRES_USER: str = "postgres"
    POSTGRES_PASSWORD: str = "postgres"

    # CORS origins for the FastAPI application. Provide a comma separated
    # string of allowed origins. During development it's common to
    # include both `http://localhost` and the Vite dev server at
    # `http://localhost:5173`. Do not include trailing slashes.
    CORS_ORIGINS: str = (
        "http://localhost,http://127.0.0.1,"
        "http://localhost:5173,http://127.0.0.1:5173"
    )

    # Query used to locate Pemba for OpenStreetMap requests. You can
    # override this to use a different city by specifying another
    # location or by setting a specific OSM relation ID below.
    PEMBA_QUERY: str = "Pemba, Cabo Delgado, Mozambique"

    # Optional relation ID for Pemba. When set the data loader will
    # download the city boundary via OSM relation rather than geocoding
    # the text query. This avoids errors when Nominatim returns a
    # point instead of a polygon. Example: relation id 11976438.
    PEMBA_OSM_RELATION_ID: Optional[int] = 11976438

    # Directory used to cache downloaded road data. When running in
    # Docker this directory is persisted across runs via a volume
    # defined in ``docker-compose.yml``. For local runs you can also
    # override this path. If the cache file exists it will be served
    # instead of hitting the Overpass API again.
    DATA_CACHE_DIR: str = "./cache"

    # Note: Do not define a nested ``Config`` class here alongside
    # ``model_config``. Pydantic v2 prohibits using both ``Config``
    # and ``model_config`` simultaneously and will raise a
    # ``config-both`` error. The ``model_config`` defined at the
    # beginning of the class specifies the ``env_file``, so the
    # separate ``Config`` is unnecessary.


# Instantiate a single settings object that can be imported
settings = Settings()
