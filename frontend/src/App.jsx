import React, { useEffect, useState, useCallback } from 'react';
import MapLayout from './components/MapLayout';
import Sidebar from './components/Sidebar';
import AnalyticsDashboard from './components/AnalyticsDashboard';

const RoutePreview = React.lazy(() => import('./components/RoutePreview'));

function resolveApiBase() {
  const v = import.meta.env.VITE_API_URL || '/api';
  if (v.startsWith('/')) {
    const url = new URL(v, window.location.origin);
    return url.toString();
  }
  return v;
}

const apiBase = resolveApiBase();

export default function App() {
  const [view3D, setView3D] = useState(false);
  const [vehicles, setVehicles] = useState([]);
  const [vehicleFilter, setVehicleFilter] = useState("all");
  const [route, setRoute] = useState(null);
  const [roads, setRoads] = useState(null);
  const [heat, setHeat] = useState([]);
  const [trafficData, setTrafficData] = useState({});
  const [avgSpeed, setAvgSpeed] = useState(0);
  const [notif, setNotif] = useState('');
  const [notifType, setNotifType] = useState('info'); // 'info' | 'alert'
  const [picking, setPicking] = useState(null);
  const [origin, setOrigin] = useState(null);
  const [dest, setDest] = useState(null);
  const [userLocation, setUserLocation] = useState(null);
  const [k, setK] = useState(3);
  const [selectedRouteRank, setSelectedRouteRank] = useState(1);

  // Geofence state
  const [geofences, setGeofences] = useState([]);
  const [drawing, setDrawing] = useState(false);
  const [activeTab, setActiveTab] = useState('routing');

  // Load road data
  useEffect(() => {
    fetch(`${apiBase}/roads`)
      .then((r) => r.json())
      .then((data) => setRoads(data))
      .catch((err) => console.error(err));
  }, []);

  // Load geofences
  const loadGeofences = useCallback(() => {
    fetch(`${apiBase}/geofences/`)
      .then(r => r.json())
      .then(data => setGeofences(Array.isArray(data) ? data : []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    loadGeofences();
    const interval = setInterval(loadGeofences, 10000);
    return () => clearInterval(interval);
  }, [loadGeofences]);

  // WebSocket for live vehicles
  useEffect(() => {
    let ws;
    let reconnectTimeout;
    let isMounted = true;

    const connectWebSocket = () => {
      try {
        const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        const wsUrl = `${protocol}//${window.location.host}/ws/vehicles`;
        ws = new WebSocket(wsUrl);
        
        ws.onmessage = (event) => {
          const data = JSON.parse(event.data);
          if (data.type === 'vehicle_batch') {
            setVehicles(data.pings);
            setHeat(data.pings.map(v => [v.lat, v.lon]));

            const alerting = data.pings.filter(v => v.geofence_alert);
            if (alerting.length > 0) {
              setNotif(`ALERTA: ${alerting.length} veículo(s) fora da zona segura!`);
              setNotifType('alert');
            }
          } else if (data.type === 'traffic_update') {
            const nextTraffic = {};
            (data.edges || []).forEach(([u, v, count]) => {
              nextTraffic[`${u}-${v}`] = count;
            });
            setTrafficData(nextTraffic);
            if (data.avg_speed_kmh !== undefined) {
              setAvgSpeed(data.avg_speed_kmh);
            }
          }
        };

        ws.onopen = () => {
          try { ws.send('hello'); } catch {}
        };

        ws.onclose = () => {
          if (isMounted) {
            reconnectTimeout = setTimeout(connectWebSocket, 3000);
          }
        };

        ws.onerror = () => {
          if (ws.readyState === WebSocket.OPEN) {
            ws.close();
          }
        };
      } catch (e) {
        console.error("WebSocket connection error:", e);
      }
    };

    reconnectTimeout = setTimeout(connectWebSocket, 0);

    return () => {
      isMounted = false;
      clearTimeout(reconnectTimeout);
      if (ws && (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING)) {
        ws.close();
      }
    };
  }, []);

  const showNotif = (msg, type = 'info') => {
    setNotif(msg);
    setNotifType(type);
  };

  const handlePlanRoute = async (o, d, kk) => {
    try {
      const res = await fetch(`${apiBase}/route`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ origin: [o.lng, o.lat], destination: [d.lng, d.lat], k: kk || 3 }),
      });
      if (!res.ok) throw new Error(await res.text());
      const data = await res.json();
      setRoute(data);
      setSelectedRouteRank(1);
      const count = data.features ? data.features.length : 0;
      showNotif(`${count} rota(s) calculada(s)!`, 'info');
    } catch (e) {
      console.error(e);
      showNotif('Falha ao calcular rota', 'alert');
    }
  };

  const handleReset = () => {
    setOrigin(null);
    setDest(null);
    setView3D(false);
    setRoute(null);
    setSelectedRouteRank(1);
    showNotif('Seleção limpa', 'info');
  };

  const handleUseCurrentLocation = (type) => {
    if (!navigator.geolocation) {
      showNotif('Geolocalização não suportada pelo browser', 'alert');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { latitude, longitude } = position.coords;
        const pt = { lat: latitude, lng: longitude };
        setUserLocation(pt);
        if (type === 'origin') setOrigin(pt);
        else if (type === 'dest') setDest(pt);
        showNotif('Localização atual obtida com sucesso!', 'info');
      },
      (error) => {
        console.error(error);
        showNotif('Falha ao obter localização atual', 'alert');
      }
    );
  };


  const handleZoneCreated = async (geometry) => {
    setDrawing(false);
    const name = prompt('Nome para esta zona de geofence:', 'Zona Restrita') || 'Zona Personalizada';
    try {
      const res = await fetch(`${apiBase}/geofences/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, geometry }),
      });
      if (!res.ok) throw new Error(await res.text());
      showNotif(`Zona "${name}" criada!`, 'info');
      loadGeofences();
    } catch (e) {
      showNotif('Falha ao salvar zona', 'alert');
    }
  };

  const handleDeleteGeofence = async (id) => {
    try {
      await fetch(`${apiBase}/geofences/${id}`, { method: 'DELETE' });
      showNotif('Zona removida', 'info');
      loadGeofences();
    } catch (e) {
      showNotif('Falha ao remover zona', 'alert');
    }
  };

  // Geofence panel content
  const geofencePanel = (
    <div key="geofence" className="control-group">
      <h3>Zonas monitorizadas</h3>
      <p className="hint">
        Os veículos geram alertas quando saem das zonas definidas.
      </p>
      <button
        className={`btn btn-primary ${drawing ? 'btn-drawing' : ''}`}
        onClick={() => { setDrawing(!drawing); setActiveTab('geofence'); }}
      >
        {drawing ? 'Cancelar desenho' : 'Desenhar zona no mapa'}
      </button>

      {geofences.length === 0 ? (
        <p className="hint" style={{ textAlign: 'center', marginTop: '0.5rem' }}>
          Sem zonas personalizadas. Aplica-se o raio de 5 km.
        </p>
      ) : (
        <div className="geofence-list">
          {geofences.map(zone => (
            <div key={zone.id} className="geofence-list-item">
              <span className="geofence-zone-name">{zone.name}</span>
              <button
                className="geofence-delete-btn"
                onClick={() => handleDeleteGeofence(zone.id)}
                title="Remover zona"
              >✕</button>
            </div>
          ))}
        </div>
      )}
    </div>
  );

  const analyticsPanel = (
    <AnalyticsDashboard
      key="analytics"
      vehicles={vehicles}
      trafficData={trafficData}
      avgSpeed={avgSpeed}
      geofences={geofences}
      onDeleteGeofence={handleDeleteGeofence}
    />
  );

  const visibleVehicles = vehicleFilter === "all"
    ? vehicles
    : vehicles.filter((vehicle) => (vehicle.vehicle_type || "car") === vehicleFilter);

  return (
    <div className="app-layout">
      <Sidebar
        origin={origin}
        dest={dest}
        k={k}
        route={route}
        selectedRouteRank={selectedRouteRank}
        setSelectedRouteRank={setSelectedRouteRank}
        onPickOrigin={() => setPicking('origin')}
        onPickDest={() => setPicking('dest')}
        onUseCurrentLocation={handleUseCurrentLocation}
        onKChange={setK}
        onPlanRoute={handlePlanRoute}
        onReset={handleReset}
        activeTab={activeTab}
        setActiveTab={setActiveTab}
      >
        {[geofencePanel, analyticsPanel]}
      </Sidebar>

      <main className="map-workspace" aria-label="Mapa de tráfego de Pemba">
        <MapLayout
          roads={roads}
          route={route}
          vehicles={visibleVehicles}
          heatPoints={heat}
          trafficData={trafficData}
          selectedRouteRank={selectedRouteRank}
          picking={picking}
          setPicking={setPicking}
          setOrigin={setOrigin}
          setDest={setDest}
          userLocation={userLocation}
          geofences={geofences}
          drawing={drawing}
          onZoneCreated={handleZoneCreated}
        />
        {route?.features?.length > 0 && !picking && !drawing && (
          <>
            {view3D && (
              <React.Suspense fallback={<div className="route-map-loading">A carregar mapa 3D…</div>}>
                <RoutePreview route={route} rank={selectedRouteRank} />
              </React.Suspense>
            )}
            <button className="route-mode" aria-pressed={view3D} onClick={() => setView3D(!view3D)}>
              {view3D ? 'Voltar ao mapa 2D' : 'Ver rota em 3D'}
            </button>
          </>
        )}
        <label className="vehicle-filter">
          Veículos
          <select value={vehicleFilter} onChange={(event) => setVehicleFilter(event.target.value)}>
            <option value="all">Todos</option>
            <option value="car">Carros</option>
            <option value="motorcycle">Motorizadas</option>
          </select>
        </label>
        <div className="map-legend" aria-label="Legenda de tráfego">
          <span><i className="legend-line moderate" />Moderado</span>
          <span><i className="legend-line congested" />Congestionado</span>
        </div>
      </main>

      {notif && (
        <div
          className={`notification ${notifType === 'alert' ? 'alert' : ''}`}
          onClick={() => setNotif('')}
        >
          {notif}
        </div>
      )}
    </div>
  );
}