import React, { useState, useEffect, useRef } from 'react';
import {
  AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend
} from 'recharts';

const CONGESTION_COLORS = {
  optimal: '#10b981',
  moderate: '#fbbf24',
  congested: '#ef4444',
};

const CustomTooltip = ({ active, payload, label }) => {
  if (active && payload && payload.length) {
    return (
      <div style={{
        background: 'rgba(17,24,39,0.95)',
        border: '1px solid rgba(255,255,255,0.1)',
        borderRadius: 8,
        padding: '8px 12px',
        fontSize: 12,
        color: '#f3f4f6',
      }}>
        <p style={{ margin: 0, fontWeight: 600 }}>{label}</p>
        {payload.map((p, i) => (
          <p key={i} style={{ margin: '2px 0', color: p.color }}>{p.name}: {p.value}</p>
        ))}
      </div>
    );
  }
  return null;
};

export default function AnalyticsDashboard({ vehicles, trafficData, avgSpeed, geofences, onDeleteGeofence }) {
  const [speedHistory, setSpeedHistory] = useState([]);
  const [vehicleHistory, setVehicleHistory] = useState([]);
  const maxPoints = 30;

  // Compute live stats
  const alertCount = vehicles.filter(v => v.geofence_alert).length;
  const safeCount = vehicles.length - alertCount;

  const congestionValues = Object.values(trafficData || {});
  const congested = congestionValues.filter(c => c > 2).length;
  const moderate = congestionValues.filter(c => c > 0 && c <= 2).length;
  const optimal = Math.max(0, (congestionValues.length || 1) - congested - moderate);

  const congestionPie = [
    { name: 'Optimal', value: optimal || 1 },
    { name: 'Moderate', value: moderate },
    { name: 'Congested', value: congested },
  ];

  const geofenceStatusPie = [
    { name: 'In Zone', value: safeCount },
    { name: 'Alert', value: alertCount },
  ];

  // Update history
  const tickRef = useRef(0);
  useEffect(() => {
    const now = new Date().toLocaleTimeString('pt', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    tickRef.current += 1;
    const label = now;

    setSpeedHistory(prev => {
      const next = [...prev, { time: label, speed: avgSpeed || 0 }];
      return next.slice(-maxPoints);
    });
    setVehicleHistory(prev => {
      const next = [...prev, { time: label, total: vehicles.length, alert: alertCount }];
      return next.slice(-maxPoints);
    });
  }, [vehicles.length, avgSpeed]);

  return (
    <div className="analytics-dashboard">
      <h3 className="analytics-title">
        <span className="title-icon">📊</span> Analytics em Tempo Real
      </h3>

      {/* KPI Cards */}
      <div className="kpi-grid">
        <div className="kpi-card kpi-blue">
          <div className="kpi-value">{vehicles.length}</div>
          <div className="kpi-label">Veículos Ativos</div>
        </div>
        <div className="kpi-card kpi-green">
          <div className="kpi-value">{avgSpeed ? avgSpeed.toFixed(1) : '—'}</div>
          <div className="kpi-label">Vel. Média (km/h)</div>
        </div>
        <div className="kpi-card kpi-red">
          <div className="kpi-value">{alertCount}</div>
          <div className="kpi-label">Alertas Geofence</div>
        </div>
        <div className="kpi-card kpi-yellow">
          <div className="kpi-value">{congested}</div>
          <div className="kpi-label">Segmentos Cong.</div>
        </div>
      </div>

      {/* Speed over time */}
      <div className="chart-section">
        <p className="chart-label">Velocidade Média da Frota (km/h)</p>
        <ResponsiveContainer width="100%" height={90}>
          <AreaChart data={speedHistory} margin={{ top: 5, right: 5, left: -20, bottom: 0 }}>
            <defs>
              <linearGradient id="speedGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.4} />
                <stop offset="95%" stopColor="#4f46e5" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
            <XAxis dataKey="time" tick={{ fontSize: 9, fill: '#6b7280' }} interval="preserveStartEnd" />
            <YAxis tick={{ fontSize: 9, fill: '#6b7280' }} domain={[0, 80]} />
            <Tooltip content={<CustomTooltip />} />
            <Area type="monotone" dataKey="speed" name="Vel. (km/h)" stroke="#4f46e5" fill="url(#speedGrad)" strokeWidth={2} dot={false} />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      {/* Vehicle count + alerts over time */}
      <div className="chart-section">
        <p className="chart-label">Veículos vs Alertas</p>
        <ResponsiveContainer width="100%" height={90}>
          <BarChart data={vehicleHistory.slice(-12)} margin={{ top: 5, right: 5, left: -20, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
            <XAxis dataKey="time" tick={{ fontSize: 9, fill: '#6b7280' }} interval="preserveStartEnd" />
            <YAxis tick={{ fontSize: 9, fill: '#6b7280' }} />
            <Tooltip content={<CustomTooltip />} />
            <Bar dataKey="total" name="Total" fill="#3b82f6" radius={[2,2,0,0]} />
            <Bar dataKey="alert" name="Alertas" fill="#ef4444" radius={[2,2,0,0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Pie charts side by side */}
      <div className="pie-row">
        <div className="pie-block">
          <p className="chart-label" style={{ textAlign: 'center' }}>Congestionamento</p>
          <ResponsiveContainer width="100%" height={100}>
            <PieChart>
              <Pie data={congestionPie} cx="50%" cy="50%" innerRadius={28} outerRadius={42} paddingAngle={3} dataKey="value">
                {congestionPie.map((entry, i) => (
                  <Cell key={i} fill={Object.values(CONGESTION_COLORS)[i]} />
                ))}
              </Pie>
              <Tooltip content={<CustomTooltip />} />
            </PieChart>
          </ResponsiveContainer>
          <div className="pie-legend">
            {congestionPie.map((e, i) => (
              <div key={i} className="pie-legend-item">
                <span className="pie-dot" style={{ background: Object.values(CONGESTION_COLORS)[i] }} />
                <span>{e.name}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="pie-block">
          <p className="chart-label" style={{ textAlign: 'center' }}>Geofence Status</p>
          <ResponsiveContainer width="100%" height={100}>
            <PieChart>
              <Pie data={geofenceStatusPie} cx="50%" cy="50%" innerRadius={28} outerRadius={42} paddingAngle={3} dataKey="value">
                <Cell fill="#10b981" />
                <Cell fill="#ef4444" />
              </Pie>
              <Tooltip content={<CustomTooltip />} />
            </PieChart>
          </ResponsiveContainer>
          <div className="pie-legend">
            <div className="pie-legend-item"><span className="pie-dot" style={{ background: '#10b981' }} /><span>Na Zona</span></div>
            <div className="pie-legend-item"><span className="pie-dot" style={{ background: '#ef4444' }} /><span>Fora</span></div>
          </div>
        </div>
      </div>

      {/* Active geofence zones list */}
      {geofences && geofences.length > 0 && (
        <div className="chart-section">
          <p className="chart-label">Zonas de Geofence Ativas</p>
          <div className="geofence-list">
            {geofences.map(zone => (
              <div key={zone.id} className="geofence-list-item">
                <span className="geofence-zone-icon">🛡️</span>
                <span className="geofence-zone-name">{zone.name}</span>
                <button className="geofence-delete-btn" onClick={() => onDeleteGeofence(zone.id)} title="Remover zona">✕</button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
