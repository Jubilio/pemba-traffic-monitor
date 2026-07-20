import React, { useState } from 'react';

export default function Sidebar({
  origin,
  dest,
  k,
  route,
  selectedRouteRank,
  setSelectedRouteRank,
  onPickOrigin,
  onPickDest,
  onUseCurrentLocation,
  onKChange,
  onPlanRoute,
  onReset,
  activeTab,
  setActiveTab,
  children,
}) {
  return (
    <div className="sidebar glass-panel">
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.25rem' }}>
        <h2>Pemba Traffic GIS</h2>
        <button className="btn-reset" onClick={onReset} title="Reset system">
          <span style={{ marginRight: '4px' }}>🔄</span> Reset
        </button>
      </div>
      <p className="description">Monitoramento em tempo real e planeamento de rotas.</p>

      {/* Tab Navigation */}
      <div className="tab-nav">
        <button
          className={`tab-btn ${activeTab === 'routing' ? 'tab-active' : ''}`}
          onClick={() => setActiveTab('routing')}
        >
          🗺️ Rotas
        </button>
        <button
          className={`tab-btn ${activeTab === 'geofence' ? 'tab-active' : ''}`}
          onClick={() => setActiveTab('geofence')}
        >
          🛡️ Geofence
        </button>
        <button
          className={`tab-btn ${activeTab === 'analytics' ? 'tab-active' : ''}`}
          onClick={() => setActiveTab('analytics')}
        >
          📊 Analytics
        </button>
      </div>

      {/* Routing Tab */}
      {activeTab === 'routing' && (
        <div className="control-group">
          <h3>Route Planning</h3>
          <p className="hint">Clique no mapa ou nos botões para selecionar pontos.</p>

          <div className="button-group" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <div style={{ display: 'flex', gap: '4px' }}>
              <button className={`btn ${origin ? 'active' : ''}`} onClick={onPickOrigin} style={{ flex: 1 }}>
                {origin ? '✅ Origem Definida' : '📍 Escolher Origem'}
              </button>
              <button className="btn btn-secondary" onClick={() => onUseCurrentLocation('origin')} title="Usar localização atual">
                🎯 Local Atual
              </button>
            </div>
            <div style={{ display: 'flex', gap: '4px' }}>
              <button className={`btn ${dest ? 'active' : ''}`} onClick={onPickDest} style={{ flex: 1 }}>
                {dest ? '✅ Destino Definido' : '🏁 Escolher Destino'}
              </button>
              <button className="btn btn-secondary" onClick={() => onUseCurrentLocation('dest')} title="Usar localização atual">
                🎯 Local Atual
              </button>
            </div>
          </div>

          <div className="status-display">
            <div className="status-item">
              <span className="label">Origem:</span>
              <span className="value">{origin ? `${origin.lat.toFixed(4)}, ${origin.lng.toFixed(4)}` : '—'}</span>
            </div>
            <div className="status-item">
              <span className="label">Destino:</span>
              <span className="value">{dest ? `${dest.lat.toFixed(4)}, ${dest.lng.toFixed(4)}` : '—'}</span>
            </div>
          </div>

          <div className="input-group">
            <label>Alternativas (K):</label>
            <input
              type="number"
              min="1"
              max="5"
              value={k}
              onChange={(e) => onKChange(parseInt(e.target.value) || 1)}
            />
          </div>

          <button
            className="btn btn-primary"
            disabled={!origin || !dest}
            onClick={() => onPlanRoute(origin, dest, k)}
          >
            Calcular Rota
          </button>

          {route?.features?.length > 0 && (
            <div className="routes-list">
              <h4 style={{ margin: '10px 0 5px', fontSize: '0.9rem' }}>Rotas Planeadas</h4>
              {route.features.map((f, i) => {
                const rank = f.properties?.rank || (i + 1);
                const isActive = selectedRouteRank === rank;
                return (
                  <div
                    key={i}
                    className={`route-info-card ${isActive ? 'active-route-card' : ''}`}
                    onClick={() => setSelectedRouteRank(rank)}
                    style={{ cursor: 'pointer' }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span className={`route-badge ${f.properties?.is_primary ? 'badge-primary' : 'badge-alt'}`}>
                        {f.properties?.is_primary ? 'Principal' : `Alt ${i}`}
                      </span>
                      <span style={{ fontSize: '0.8rem', fontWeight: 600 }}>{f.properties?.duration_min || 0} min</span>
                    </div>
                    <div className={`traffic-status status-${f.properties?.traffic_status || 'optimal'}`}>
                      {(f.properties?.traffic_status || 'optimal').charAt(0).toUpperCase() + (f.properties?.traffic_status || 'optimal').slice(1)} Traffic
                    </div>
                    <div style={{ fontSize: '0.7rem', color: '#9ca3af' }}>
                      Distância: {((f.properties?.length_m || 0) / 1000).toFixed(2)} km
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Geofence Tab */}
      {activeTab === 'geofence' && children?.[0]}

      {/* Analytics Tab */}
      {activeTab === 'analytics' && children?.[1]}

      <div className="footer">Baseado em OpenStreetMap · Pemba, Moçambique</div>
    </div>
  );
}
