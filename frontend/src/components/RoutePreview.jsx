import React, { useEffect, useRef, useState } from 'react';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';

export default function RoutePreview({ route, rank }) {
  const container = useRef(null);
  const [map, setMap] = useState(null);
  const [error, setError] = useState(false);
  const feature = route.features.find((item, i) => (item.properties?.rank ?? i + 1) === rank);

  useEffect(() => {
    let instance;
    try {
      instance = new maplibregl.Map({
        container: container.current,
        center: [40.535, -12.974], zoom: 13, pitch: 50, maxPitch: 70,
        style: {
          version: 8,
          sources: {
            osm: { type: 'raster', tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'], tileSize: 256, maxzoom: 19,
              attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' },
            route: { type: 'geojson', data: { type: 'FeatureCollection', features: [] } },
          },
          layers: [
            { id: 'streets', type: 'raster', source: 'osm' },
            { id: 'outline', type: 'line', source: 'route', paint: { 'line-width': 8, 'line-color': '#fff' } },
            { id: 'selected', type: 'line', source: 'route', paint: { 'line-width': 5, 'line-color': '#1864b0' } },
          ],
        },
      });
      instance.addControl(new maplibregl.NavigationControl({ visualizePitch: true }));
      instance.on('load', () => setMap(instance));
    } catch {
      setError(true);
    }
    return () => instance?.remove();
  }, []);

  useEffect(() => {
    if (!map || !feature?.geometry?.coordinates?.length) return;
    const coords = feature.geometry.coordinates;
    map.getSource('route').setData(feature);
    const bounds = new maplibregl.LngLatBounds(coords[0], coords[0]);
    coords.forEach(point => bounds.extend(point));
    map.fitBounds(bounds, { pitch: 50, bearing: map.getBearing(), padding: 55, maxZoom: 16, duration: 0 });
    const markers = [coords[0], coords[coords.length - 1]].map((point, i) =>
      new maplibregl.Marker({ color: i ? '#a23929' : '#286b50' }).setLngLat(point).addTo(map)
    );
    return () => markers.forEach(marker => marker.remove());
  }, [map, feature]);

  return <div className="route-map-3d" aria-label="Mapa da rota em perspectiva">
    <div className="route-map-canvas" ref={container} />
    {error && <p role="alert">Este navegador não conseguiu abrir o mapa 3D. Use a vista 2D.</p>}
    {map && <div className="camera-controls">
      <button onClick={() => map.rotateTo(map.getBearing() - 30)}>Rodar à esquerda</button>
      <button onClick={() => map.rotateTo(map.getBearing() + 30)}>Rodar à direita</button>
      <label>Inclinação <input type="range" min="0" max="70" defaultValue="50" key={rank} onChange={e => map.setPitch(Number(e.target.value))} /></label>
    </div>}
  </div>;
}
