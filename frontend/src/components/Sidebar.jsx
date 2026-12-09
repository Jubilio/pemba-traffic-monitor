import React from 'react';

const routeTime = new Intl.NumberFormat("pt-MZ", { maximumFractionDigits: 1 });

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
  const primaryRoute = route?.features?.find((feature) => feature.properties?.is_primary) ?? route?.features?.[0];
  const primaryTime = primaryRoute?.properties?.duration_min;

  return (
    <aside className="sidebar" aria-label="Controlo de tráfego">
      <header className="sidebar-header">
        <div>
          <h1>Tráfego em Pemba</h1>
          <p className="description">Pemba, Cabo Delgado</p>
        </div>
      </header>

      {/* Tab Navigation */}
      <nav className="tab-nav" aria-label="Secções do painel">
        <button
          className={`tab-btn ${activeTab === 'routing' ? 'tab-active' : ''}`}
          aria-pressed={activeTab === 'routing'} onClick={() => setActiveTab('routing')}
        >
          Rotas
        </button>
        <button
          className={`tab-btn ${activeTab === 'geofence' ? 'tab-active' : ''}`}
          aria-pressed={activeTab === 'geofence'} onClick={() => setActiveTab('geofence')}
        >
          Zonas
        </button>
        <button
          className={`tab-btn ${activeTab === 'analytics' ? 'tab-active' : ''}`}
          aria-pressed={activeTab === 'analytics'} onClick={() => setActiveTab('analytics')}
        >
          Indicadores
        </button>
      </nav>

      {/* Routing Tab */}
      {activeTab === 'routing' && (
        <div className="control-group">
          <div className="section-heading">
            <h2>Planear rota</h2>
            <button className="btn-reset" onClick={onReset}>Limpar</button>
          </div>
          <p className="hint">Escolha a origem e o destino no mapa ou use a sua localização.</p>

          <div className="button-group" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <div style={{ display: 'flex', gap: '4px' }}>
              <button className={`btn ${origin ? 'active' : ''}`} onClick={onPickOrigin} style={{ flex: 1 }}>
                {origin ? 'Alterar origem' : 'Escolher origem'}
              </button>
              <button className="btn btn-secondary" onClick={() => onUseCurrentLocation('origin')} aria-label="Usar localização actual como origem">
                Usar GPS
              </button>
            </div>
            <div style={{ display: 'flex', gap: '4px' }}>
              <button className={`btn ${dest ? 'active' : ''}`} onClick={onPickDest} style={{ flex: 1 }}>
                {dest ? 'Alterar destino' : 'Escolher destino'}
              </button>
              <button className="btn btn-secondary" onClick={() => onUseCurrentLocation('dest')} aria-label="Usar localização actual como destino">
                Usar GPS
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
            <label htmlFor="route-count">Número de rotas</label>
            <input
              id="route-count" type="number"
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
            Calcular rota
          </button>

          {route?.features?.length > 0 && (
            <div className="routes-list">
              <h4>Rotas encontradas</h4>
              <p className="hint">Tempos estimados a partir da distância.</p>
              {route.features.map((f, i) => {
                const rank = f.properties?.rank || (i + 1);
                const isActive = selectedRouteRank === rank;
                const duration = f.properties?.duration_min;
                const hasDuration = Number.isFinite(duration);
                const difference = hasDuration && Number.isFinite(primaryTime)
                  ? Math.round((duration - primaryTime) * 10) / 10
                  : 0;
                return (
                  <button
                    type="button"
                    key={rank}
                    aria-pressed={isActive}
                    className={`route-info-card ${isActive ? 'active-route-card' : ''}`}
                    onClick={() => setSelectedRouteRank(rank)}
                  >
                    <span className="route-summary">
                      <span className={`route-badge ${f.properties?.is_primary ? 'badge-primary' : 'badge-alt'}`}>
                        {f.properties?.is_primary ? 'Principal' : `Alternativa ${i}`}
                      </span>
                      <span className="route-time">{hasDuration ? routeTime.format(duration) + " min" : "—"}</span>
                    </span>
                    {f !== primaryRoute && difference !== 0 && (
                      <span className="route-distance">
                        {routeTime.format(Math.abs(difference))} min {difference > 0 ? "a mais" : "a menos"} que a principal
                      </span>
                    )}
                    <div className={`traffic-status status-${f.properties?.traffic_status || 'optimal'}`}>
                      {({ optimal: 'Fluido', moderate: 'Moderado', congested: 'Congestionado' })[f.properties?.traffic_status || 'optimal']}
                    </div>
                    <div className="route-distance">
                      Distância: {((f.properties?.length_m || 0) / 1000).toFixed(2)} km
                    </div>
                  </button>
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

    </aside>
  );
}
