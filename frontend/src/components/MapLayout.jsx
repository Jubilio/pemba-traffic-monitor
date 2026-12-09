import React, { useEffect, useRef, useMemo, useState, useCallback } from 'react';
import { MapContainer, TileLayer, ZoomControl, GeoJSON, Marker, useMap, Polygon } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import 'leaflet.heat';
import 'leaflet-draw/dist/leaflet.draw.css';
import 'leaflet-draw';
import VehicleMarker from './VehicleMarker';

// Fix default icons
import markerIcon2x from 'leaflet/dist/images/marker-icon-2x.png';
import markerIcon from 'leaflet/dist/images/marker-icon.png';
import markerShadow from 'leaflet/dist/images/marker-shadow.png';

delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: markerIcon2x,
  iconUrl: markerIcon,
  shadowUrl: markerShadow,
});

function MapClickHelper({ picking, onPick }) {
  const map = useMap();
  useEffect(() => {
    if (!map || !picking) return;
    const handler = (e) => onPick(e.latlng);
    map.on('click', handler);
    map.getContainer().style.cursor = 'crosshair';
    return () => {
      map.off('click', handler);
      map.getContainer().style.cursor = '';
    };
  }, [map, picking, onPick]);
  return null;
}

function RouteViewport({ route, selectedRouteRank }) {
  const map = useMap();

  useEffect(() => {
    const feature = route?.features?.find(
      (candidate, index) => (candidate.properties?.rank || index + 1) === selectedRouteRank,
    );
    if (!feature) return;

    const bounds = L.geoJSON(feature).getBounds();
    if (bounds.isValid()) {
      map.fitBounds(bounds, { padding: [44, 44], maxZoom: 16, animate: false });
    }
  }, [map, route, selectedRouteRank]);

  return null;
}

function HeatLayer({ points }) {
  const map = useMap();
  const layerRef = useRef(null);
  useEffect(() => {
    layerRef.current = L.heatLayer([], {
      radius: 25,
      blur: 20,
      maxZoom: 17,
      gradient: { 0.4: '#3b82f6', 0.65: '#fbbf24', 1: '#ef4444' }
    }).addTo(map);
    return () => {
      if (layerRef.current) {
        map.removeLayer(layerRef.current);
        layerRef.current = null;
      }
    };
  }, [map]);

  useEffect(() => {
    layerRef.current.setLatLngs(points);
  }, [points]);
  return null;
}

function GeofenceDrawControl({ onZoneCreated, drawing }) {
  const map = useMap();
  const drawControlRef = useRef(null);
  const drawnItemsRef = useRef(null);

  useEffect(() => {
    if (!map) return;

    if (!drawnItemsRef.current) {
      drawnItemsRef.current = new L.FeatureGroup().addTo(map);
    }

    if (drawing && !drawControlRef.current) {
      drawControlRef.current = new L.Control.Draw({
        draw: {
          polygon: {
            allowIntersection: false,
            shapeOptions: { color: '#8b5cf6', fillOpacity: 0.2 },
          },
          polyline: false,
          rectangle: false,
          circle: false,
          circlemarker: false,
          marker: false,
        },
        edit: { featureGroup: drawnItemsRef.current, remove: false },
      });
      map.addControl(drawControlRef.current);

      // Auto-start drawing
      new L.Draw.Polygon(map, {
        shapeOptions: { color: '#8b5cf6', fillOpacity: 0.25, weight: 2 },
        allowIntersection: false,
      }).enable();
    } else if (!drawing && drawControlRef.current) {
      map.removeControl(drawControlRef.current);
      drawControlRef.current = null;
    }

    const onCreate = (e) => {
      const layer = e.layer;
      drawnItemsRef.current.addLayer(layer);
      const geojson = layer.toGeoJSON();
      onZoneCreated(geojson.geometry);
      // Remove temp layer since persistent zones come from API
      drawnItemsRef.current.removeLayer(layer);
    };

    map.on(L.Draw.Event.CREATED, onCreate);
    return () => {
      map.off(L.Draw.Event.CREATED, onCreate);
    };
  }, [map, drawing, onZoneCreated]);

  return null;
}

export default function MapLayout({
  roads,
  route,
  vehicles,
  heatPoints,
  trafficData,
  selectedRouteRank,
  picking,
  setPicking,
  setOrigin,
  setDest,
  geofences,
  drawing,
  onZoneCreated,
  userLocation,
}) {
  const center = useMemo(() => [-12.974, 40.535], []);

  // Style for roads based on dynamic traffic
  const roadStyle = (feature) => {
    const u = feature.properties?.u;
    const v = feature.properties?.v;
    const count = trafficData?.[`${u}-${v}`] || 0;

    let color = '#334155';
    let weight = 1;
    let opacity = 0.3;

    if (count > 2) {
      color = '#c03330';
      weight = 3;
      opacity = 0.8;
    } else if (count > 0) {
      color = '#a25a08';
      weight = 2;
      opacity = 0.6;
    }

    return { color, weight, opacity };
  };

  return (
    <MapContainer center={center} zoom={13} className="map-container" zoomControl={false}>
      <ZoomControl position="topright" />
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
      />

      {roads && <GeoJSON key={JSON.stringify(trafficData)} data={roads} style={roadStyle} />}

      <RouteViewport route={route} selectedRouteRank={selectedRouteRank} />
      {/* Route Display */}
      {route && (
        <GeoJSON
          key={`route-${selectedRouteRank}`}
          data={route}
          style={(feature) => {
            const rank = feature.properties?.rank || 1;
            const isSelected = selectedRouteRank === rank;
            const isPrimary = feature.properties?.is_primary;
            return {
              weight: isSelected ? 8 : (isPrimary ? 4 : 2),
              color: isSelected ? '#3b82f6' : (isPrimary ? '#64748b' : '#334155'),
              opacity: isSelected ? 1 : 0.4,
              lineJoin: 'round',
              dashArray: isSelected ? '' : '10, 5',
              zIndex: isSelected ? 1000 : 1,
            };
          }}
        />
      )}

      {/* Origin/Destination Markers */}
      {route?.features?.[0]?.geometry?.coordinates && (() => {
        const coords = route.features[0].geometry.coordinates;
        const start = [coords[0][1], coords[0][0]];
        const end = [coords[coords.length - 1][1], coords[coords.length - 1][0]];
        const originIcon = L.divIcon({
          className: 'custom-div-icon',
          html: `<div style="background-color:#10b981;width:15px;height:15px;border-radius:50%;border:3px solid white;box-shadow:0 0 10px rgba(0,0,0,0.5);"></div>`,
          iconSize: [15, 15], iconAnchor: [7, 7],
        });
        const destIcon = L.divIcon({
          className: 'custom-div-icon',
          html: `<div style="background-color:#ef4444;width:15px;height:15px;border-radius:50%;border:3px solid white;box-shadow:0 0 10px rgba(0,0,0,0.5);"></div>`,
          iconSize: [15, 15], iconAnchor: [7, 7],
        });
        return (
          <>
            <Marker position={start} icon={originIcon} />
            <Marker position={end} icon={destIcon} />
          </>
        );
      })()}

      {/* User Location Marker */}
      {userLocation && (() => {
        const userLocIcon = L.divIcon({
          className: 'custom-div-icon',
          html: `<div style="background-color:#3b82f6;width:18px;height:18px;border-radius:50%;border:3px solid white;box-shadow:0 0 10px rgba(0,0,0,0.5);display:flex;align-items:center;justify-content:center;"><div style="width:6px;height:6px;background:white;border-radius:50%;"></div></div>`,
          iconSize: [18, 18], iconAnchor: [9, 9],
        });
        return <Marker position={[userLocation.lat, userLocation.lng]} icon={userLocIcon} zIndexOffset={1000} />;
      })()}

      {/* Geofence Zones */}
      {geofences && geofences.map(zone => {
        const coords = zone.geometry?.coordinates?.[0];
        if (!coords) return null;
        const positions = coords.map(([lng, lat]) => [lat, lng]);
        return (
          <Polygon
            key={zone.id}
            positions={positions}
            pathOptions={{
              color: '#8b5cf6',
              fillColor: '#8b5cf6',
              fillOpacity: 0.15,
              weight: 2,
              dashArray: '6 4',
            }}
          />
        );
      })}

      {vehicles.map((v) => (
        <VehicleMarker
          key={v.id}
          id={v.id}
          position={[v.lat, v.lon]}
          vehicleType={v.vehicle_type}
          outside={v.geofence_alert}
          speed_kmh={v.speed_kmh}
        />
      ))}

      <HeatLayer points={heatPoints} />

      <GeofenceDrawControl drawing={drawing} onZoneCreated={onZoneCreated} />

      <MapClickHelper
        picking={picking}
        onPick={(ll) => {
          if (picking === 'origin') setOrigin(ll);
          if (picking === 'dest') setDest(ll);
          setPicking(null);
        }}
      />
    </MapContainer>
  );
}
