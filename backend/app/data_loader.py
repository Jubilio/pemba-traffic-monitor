"""Functions for loading and caching OpenStreetMap road data.

This module encapsulates all interaction with the OSMNX library and
Overpass API. It attempts to download and cache road network data
surrounding Pemba. Because Overpass requests occasionally fail due
to network issues or service limits, this module implements several
resilience strategies:

* Multiple Overpass endpoints are tried sequentially.
* The region of interest is resolved either by an OSM relation ID
  (preferred) or by geocoding a text query with Nominatim.
* A local GeoJSON cache file is used to serve previously downloaded
  data. When the cache is unavailable and all endpoints fail, a
  synthetic placeholder GeoJSON is returned to avoid 500 errors.

To regenerate the cache, delete the file located at
``settings.DATA_CACHE_DIR/pemba_roads.geojson`` and restart the
backend.
"""

from __future__ import annotations

import json
import logging
import os
import time
from typing import Optional

import osmnx as ox
from shapely.geometry import LineString, mapping

from .config import settings

# Configure OSMNX to cache results and disable console logging.
ox.settings.use_cache = True
ox.settings.log_console = False

# Timeout for Overpass queries (in seconds). Can be overridden via
# environment variable OSMNX_TIMEOUT. Longer timeouts help avoid
# rate-limiting, especially on slow connections.
OX_TIMEOUT = int(os.getenv("OSMNX_TIMEOUT", "180"))

# Overpass API endpoints. These are tried in order until one
# succeeds. If all fail, a fallback will be used. Additional endpoints
# can be added here.
ENDPOINTS: list[str] = [
    "https://overpass-api.de/api/interpreter",
    "https://overpass.kumi.systems/api/interpreter",
    "https://overpass.openstreetmap.ru/api/interpreter",
]

# Cache file path for storing downloaded road data. This path is
# derived from the settings and points to a file named
# ``pemba_roads.geojson`` inside the cache directory.
CACHE_FILE = os.path.join(settings.DATA_CACHE_DIR, "pemba_roads.geojson")


def _fallback_geojson() -> dict:
    """Return a minimal GeoJSON placeholder.

    When all attempts to download road data fail, this function is
    called to generate a single short line segment near the centre of
    Pemba. It prevents downstream code from raising an unhandled
    exception and allows the frontend to continue functioning (albeit
    with limited content). This placeholder should not be relied upon
    for routing or accurate visualisation.
    """
    # Coordinates for a simple line in Pemba (longitude, latitude)
    coords = [(40.503, -12.98), (40.515, -12.97), (40.528, -12.965)]
    feature = {
        "type": "Feature",
        "geometry": mapping(LineString(coords)),
        "properties": {"note": "fallback placeholder"},
    }
    return {"type": "FeatureCollection", "features": [feature]}


def _get_place_geom():
    """Resolve the polygon geometry for Pemba.

    The function first attempts to use the configured OSM relation ID.
    If that fails or isn't set, it falls back to geocoding the
    textual query with Nominatim. If neither method yields a polygon
    geometry, ``None`` is returned.
    """
    try:
        if settings.PEMBA_OSM_RELATION_ID:
            gdf = ox.geocode_to_gdf(settings.PEMBA_OSM_RELATION_ID, by_osmid=True)
        else:
            gdf = ox.geocoder.geocode_to_gdf(settings.PEMBA_QUERY)
        geom = gdf.iloc[0].geometry
        if geom is None or ("polygon" not in geom.geom_type.lower()):
            raise ValueError("geometry is not a polygon")
        return geom
    except Exception as exc:
        logging.warning("[data_loader] Failed to resolve Pemba geometry: %s", exc)
        return None


def _download_roads_geojson() -> Optional[dict]:
    """Attempt to download road data from Overpass.

    Tries multiple Overpass API endpoints using the polygon geometry
    resolved from :func:`_get_place_geom`. For each endpoint,
    ``osmnx.graph_from_polygon`` is invoked to download the road
    network. If the download succeeds, the resulting GeoDataFrame is
    converted into a GeoJSON FeatureCollection and returned. If all
    endpoints fail, ``None`` is returned.
    """
    ox.settings.timeout = OX_TIMEOUT
    geom = _get_place_geom()
    if geom is None:
        return None
    for ep in ENDPOINTS:
        try:
            ox.settings.overpass_endpoint = ep
            logging.info("[data_loader] Using Overpass endpoint: %s", ep)
            G = ox.graph_from_polygon(geom, network_type="drive")
            gdf_edges = ox.graph_to_gdfs(G, nodes=False, edges=True)
            # Ensure u and v are columns in the GeoJSON properties
            gdf_edges = gdf_edges.reset_index()
            features: list[dict] = []
            for _, row in gdf_edges.iterrows():
                features.append({
                    "type": "Feature",
                    "geometry": mapping(row.geometry),
                    "properties": {k: row[k] for k in gdf_edges.columns if k != "geometry"},
                })
            return {"type": "FeatureCollection", "features": features}
        except Exception as exc:
            logging.exception("[data_loader] Overpass failed on %s: %s", ep, exc)
            time.sleep(2)  # Brief delay before trying the next endpoint
    return None


def get_roads_geojson() -> dict:
    """Retrieve road data as a GeoJSON FeatureCollection.

    This function first checks the local cache file. If the file
    exists and is readable, its contents are returned. Otherwise, it
    attempts to download fresh data via :func:`_download_roads_geojson`.
    If the download succeeds, the cache is updated and the data is
    returned. If both cache reading and downloading fail, a
    placeholder GeoJSON is returned.
    """
    # Serve from cache if available
    if os.path.exists(CACHE_FILE):
        try:
            with open(CACHE_FILE, "r", encoding="utf-8") as fh:
                return json.load(fh)
        except Exception as exc:
            logging.exception("[data_loader] Error reading cache: %s", exc)
    # Otherwise attempt to download fresh data
    fc = _download_roads_geojson()
    if fc:
        # Ensure the cache directory exists
        os.makedirs(settings.DATA_CACHE_DIR, exist_ok=True)
        try:
            with open(CACHE_FILE, "w", encoding="utf-8") as fh:
                json.dump(fc, fh)
        except Exception as exc:
            logging.exception("[data_loader] Error saving cache: %s", exc)
        return fc
    # Last resort: return placeholder
    logging.warning("[data_loader] Falling back to placeholder GeoJSON")
    fc = _fallback_geojson()
    os.makedirs(settings.DATA_CACHE_DIR, exist_ok=True)
    try:
        with open(CACHE_FILE, "w", encoding="utf-8") as fh:
            json.dump(fc, fh)
    except Exception:
        pass
    return fc
