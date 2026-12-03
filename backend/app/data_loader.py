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

# Cache file paths for storing downloaded road data and graph.
CACHE_FILE = os.path.join(settings.DATA_CACHE_DIR, "pemba_roads.geojson")
GRAPH_CACHE_FILE = os.path.join(settings.DATA_CACHE_DIR, "pemba_graph.graphml")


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


def _is_placeholder_fc(fc: dict) -> bool:
    """Return True if a FeatureCollection is only the synthetic fallback placeholder."""
    features = fc.get("features") if isinstance(fc, dict) else None
    if not features or len(features) != 1:
        return False
    props = features[0].get("properties") or {}
    return props.get("note") == "fallback placeholder"


def get_place_geom():
    """Resolve the polygon geometry for Pemba.

    The function first attempts to use the configured OSM relation ID.
    If that fails or isn't set, it falls back to geocoding the
    textual query with Nominatim. If neither method yields a polygon
    geometry, ``None`` is returned.
    """
    try:
        if settings.PEMBA_OSM_RELATION_ID:
            rel_id = str(settings.PEMBA_OSM_RELATION_ID).strip()
            if rel_id.isdigit():
                rel_id = f"R{rel_id}"
            gdf = ox.geocode_to_gdf(rel_id, by_osmid=True)
        else:
            gdf = ox.geocode_to_gdf(settings.PEMBA_QUERY)
        geom = gdf.iloc[0].geometry
        if geom is None or ("polygon" not in geom.geom_type.lower()):
            raise ValueError("geometry is not a polygon")
        return geom
    except Exception as exc:
        logging.warning("[data_loader] Failed to resolve Pemba geometry: %s", exc)
        return None


def download_road_graph():
    """Attempt to download the Pemba road graph from Overpass."""
    ox.settings.requests_timeout = OX_TIMEOUT
    geom = get_place_geom()
    if geom is None:
        return None
    for ep in ENDPOINTS:
        try:
            ox.settings.overpass_url = ep
            logging.info("[data_loader] Using Overpass endpoint: %s", ep)
            return ox.graph_from_polygon(geom, network_type="drive")
        except Exception as exc:
            logging.exception("[data_loader] Overpass failed on %s: %s", ep, exc)
            time.sleep(2)
    return None


def _graph_to_geojson(G) -> dict:
    """Convert an OSMnx road graph to a strict-JSON GeoJSON FeatureCollection."""
    gdf_edges = ox.graph_to_gdfs(G, nodes=False, edges=True).reset_index()
    # to_json() converts NaN/numpy values into valid RFC-8259 JSON (nulls).
    return json.loads(gdf_edges.to_json())


def _download_roads_geojson() -> Optional[dict]:
    """Download road graph from Overpass, cache GraphML, and return GeoJSON."""
    G = download_road_graph()
    if G is None:
        return None
    os.makedirs(settings.DATA_CACHE_DIR, exist_ok=True)
    try:
        ox.save_graphml(G, GRAPH_CACHE_FILE)
    except Exception as exc:
        logging.exception("[data_loader] Error saving graph cache: %s", exc)
    return _graph_to_geojson(G)


def get_roads_geojson() -> dict:
    """Retrieve road data as a GeoJSON FeatureCollection.

    This function first checks the local cache file (ignoring any stale
    fallback placeholder). If absent, it builds GeoJSON from a cached
    GraphML or downloads fresh data via :func:`_download_roads_geojson`.
    If all attempts fail, an uncached placeholder GeoJSON is returned.
    """
    if os.path.exists(CACHE_FILE):
        try:
            with open(CACHE_FILE, "r", encoding="utf-8") as fh:
                cached = json.load(fh)
            if not _is_placeholder_fc(cached):
                return cached
            logging.info("[data_loader] Ignoring cached placeholder GeoJSON; retrying download.")
        except Exception as exc:
            logging.exception("[data_loader] Error reading cache: %s", exc)

    if os.path.exists(GRAPH_CACHE_FILE):
        try:
            G = ox.load_graphml(GRAPH_CACHE_FILE)
            fc = _graph_to_geojson(G)
            os.makedirs(settings.DATA_CACHE_DIR, exist_ok=True)
            with open(CACHE_FILE, "w", encoding="utf-8") as fh:
                json.dump(fc, fh)
            return fc
        except Exception as exc:
            logging.exception("[data_loader] Error converting cached graph: %s", exc)

    fc = _download_roads_geojson()
    if fc:
        os.makedirs(settings.DATA_CACHE_DIR, exist_ok=True)
        try:
            with open(CACHE_FILE, "w", encoding="utf-8") as fh:
                json.dump(fc, fh)
        except Exception as exc:
            logging.exception("[data_loader] Error saving cache: %s", exc)
        return fc

    logging.warning("[data_loader] Falling back to placeholder GeoJSON")
    return _fallback_geojson()
