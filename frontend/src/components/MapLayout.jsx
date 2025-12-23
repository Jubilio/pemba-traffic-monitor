import React, { useEffect, useRef, useMemo } from 'react';
import { MapContainer, TileLayer, GeoJSON, Marker, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import 'leaflet.heat';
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

function HeatLayer({ points }) {
  const map = useMap();
  const layerRef = useRef(null);
  useEffect(() => {
    if (!map) return;
    if (layerRef.current) {
      layerRef.current.setLatLngs(points);
      return;
    }
    layerRef.current = L.heatLayer(points, {
      radius: 25,
      blur: 20,
      maxZoom: 17,
      gradient: { 0.4: 'blue', 0.65: 'lime', 1: 'red' }
    }).addTo(map);
    return () => {
      if (layerRef.current) {
        map.removeLayer(layerRef.current);
        layerRef.current = null;
      }
    };
  }, [map, points]);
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
  setDest 
}) {
  const center = useMemo(() => [-12.974, 40.517], []);
  
  // Style for roads based on dynamic traffic
  const roadStyle = (feature) => {
    const u = feature.properties?.u;
    const v = feature.properties?.v;
    const count = trafficData?.[`${u}-${v}`] || 0;
    
    let color = '#334155'; // Default dark grey
    let weight = 1;
    let opacity = 0.3;

    if (count > 2) {
      color = '#ef4444'; // Heavy traffic Red
      weight = 3;
      opacity = 0.8;
    } else if (count > 0) {
      color = '#fbbf24'; // Moderate traffic Yellow
      weight = 2;
      opacity = 0.6;
    }

    return { color, weight, opacity };
  };

  return (
    <MapContainer center={center} zoom={13} className="map-container" zoomControl={false}>
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>'
        url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
      />
      
      {roads && <GeoJSON key={JSON.stringify(trafficData)} data={roads} style={roadStyle} />}
      
      {/* Route Display with Color Coding and Interactivity */}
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
                    zIndex: isSelected ? 1000 : 1
                };
            }} 
        />
      )}

      {/* Origin/Destination Markers */}
      {route?.features?.[0]?.geometry?.coordinates && (
        <>
          {(() => {
            const coords = route.features[0].geometry.coordinates;
            const start = [coords[0][1], coords[0][0]];
            const end = [coords[coords.length-1][1], coords[coords.length-1][0]];
            
            const originIcon = L.divIcon({
              className: 'custom-div-icon',
              html: `<div style="background-color: #10b981; width: 15px; height: 15px; border-radius: 50%; border: 3px solid white; box-shadow: 0 0 10px rgba(0,0,0,0.5);"></div>`,
              iconSize: [15, 15],
              iconAnchor: [7, 7]
            });

            const destIcon = L.divIcon({
              className: 'custom-div-icon',
              html: `<div style="background-color: #ef4444; width: 15px; height: 15px; border-radius: 50%; border: 3px solid white; box-shadow: 0 0 10px rgba(0,0,0,0.5);"></div>`,
              iconSize: [15, 15],
              iconAnchor: [7, 7]
            });

            return (
              <>
                <Marker position={start} icon={originIcon} />
                <Marker position={end} icon={destIcon} />
              </>
            );
          })()}
        </>
      )}
      
      {vehicles.map((v) => (
         <VehicleMarker 
            key={v.id} 
            id={v.id} 
            position={[v.lat, v.lon]} 
            heading={v.heading} 
            outside={v.geofence_alert}
            speed_kmh={v.speed_kmh}
         />
      ))}
      
      <HeatLayer points={heatPoints} />
      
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
