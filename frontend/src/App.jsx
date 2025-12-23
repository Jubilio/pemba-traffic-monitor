import React, { useEffect, useState } from 'react';
import MapLayout from './components/MapLayout';
import Sidebar from './components/Sidebar';
import TrafficChart from './components/TrafficChart';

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
  const [vehicles, setVehicles] = useState([]);
  const [route, setRoute] = useState(null);
  const [roads, setRoads] = useState(null);
  const [heat, setHeat] = useState([]);
  const [trafficData, setTrafficData] = useState({});
  const [notif, setNotif] = useState('');
  const [picking, setPicking] = useState(null); // 'origin' or 'dest' or null
  const [origin, setOrigin] = useState(null);
  const [dest, setDest] = useState(null);
  const [k, setK] = useState(3);
  const [selectedRouteRank, setSelectedRouteRank] = useState(1);

  // Load road data
  useEffect(() => {
    fetch(`${apiBase}/roads`)
      .then((r) => r.json())
      .then((data) => setRoads(data))
      .catch((err) => console.error(err));
  }, []);

  // Poll heatmap
  useEffect(() => {
    const interval = setInterval(() => {
      fetch(`${apiBase}/heatmap`)
        .then((r) => r.json())
        .then((data) => setHeat(data.points || []))
        .catch(() => {});
    }, 3000);
    return () => clearInterval(interval);
  }, []);

    // WebSocket for live vehicles
    useEffect(() => {
      let ws;
      try {
        // Use relative URL to leverage Vite proxy at /ws
        const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        const wsUrl = `${protocol}//${window.location.host}/ws/vehicles`;
        ws = new WebSocket(wsUrl);
        ws.onmessage = (event) => {
          const data = JSON.parse(event.data);
          if (data.type === 'vehicle_batch') {
            setVehicles(data.pings);
            setHeat(data.pings.map(v => [v.lat, v.lon]));
            
            // Notification for geofence alerts
            const alerting = data.pings.filter(v => v.geofence_alert);
            if (alerting.length > 0) {
              setNotif(`ALERT: ${alerting.length} vehicle(s) outside Pemba safe zone!`);
            }
          } else if (data.type === 'traffic_update') {
            // Convert list of [u, v, count] to mapping object "u-v": count
            const nextTraffic = {};
            data.edges.forEach(([u, v, count]) => {
              nextTraffic[`${u}-${v}`] = count;
            });
            setTrafficData(nextTraffic);
          }
        };
      ws.onopen = () => {
        try { ws.send('hello'); } catch {}
      };
    } catch (e) {
      console.error(e);
    }
    return () => {
      if (ws) {
        if (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING) {
          ws.close();
        }
      }
    };
  }, []);

  const handlePlanRoute = async (o, d, kk) => {
    try {
      const res = await fetch(`${apiBase}/route`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          origin: [o.lng, o.lat],
          destination: [d.lng, d.lat],
          k: kk || 3,
        }),
      });
      if (!res.ok) throw new Error(await res.text());
      const data = await res.json();
      setRoute(data);
      setSelectedRouteRank(1); // Default to primary
      const count = data.features ? data.features.length : 0;
      setNotif(`Plotted ${count} route${count === 1 ? '' : 's'}.`);
    } catch (e) {
      console.error(e);
      setNotif('Failed to plan route');
    }
  };

  const handleReset = () => {
    setOrigin(null);
    setDest(null);
    setRoute(null);
    setSelectedRouteRank(1);
    setNotif('Selection cleared');
  };

  return (
    <div className="app-layout">
      <MapLayout 
        roads={roads}
        route={route}
        vehicles={vehicles}
        heatPoints={heat}
        trafficData={trafficData}
        selectedRouteRank={selectedRouteRank}
        picking={picking}
        setPicking={setPicking}
        setOrigin={setOrigin}
        setDest={setDest}
      />
      
      <Sidebar
        origin={origin}
        dest={dest}
        k={k}
        route={route}
        selectedRouteRank={selectedRouteRank}
        setSelectedRouteRank={setSelectedRouteRank}
        onPickOrigin={() => setPicking('origin')}
        onPickDest={() => setPicking('dest')}
        onKChange={setK}
        onPlanRoute={handlePlanRoute}
        onReset={handleReset}
      >
        <TrafficChart vehicles={vehicles} />
      </Sidebar>

      {notif && (
        <div className="notification" onClick={() => setNotif('')}>
          {notif}
        </div>
      )}
    </div>
  );
}