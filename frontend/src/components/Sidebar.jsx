import React from 'react';

export default function Sidebar({ 
  origin, 
  dest, 
  k, 
  route, 
  selectedRouteRank,
  setSelectedRouteRank,
  onPickOrigin, 
  onPickDest, 
  onKChange, 
  onPlanRoute, 
  onReset,
  children 
}) {
  return (
    <div className="sidebar glass-panel">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.25rem' }}>
        <h2>Pemba Traffic GIS</h2>
        <button className="btn-reset" onClick={onReset} title="Reset system (Clean map and selections)">
          <span style={{ marginRight: '4px' }}>🔄</span> Reset
        </button>
      </div>
      <p className="description">
        Real-time traffic monitoring and route planning system.
      </p>

      <div className="control-group">
        <h3>Route Planning</h3>
        <p className="hint">Click map or buttons to select points.</p>
        
        <div className="button-group">
          <button className={`btn ${origin ? 'active' : ''}`} onClick={onPickOrigin}>
            {origin ? 'Origin Set' : 'Pick Origin'}
          </button>
          <button className={`btn ${dest ? 'active' : ''}`} onClick={onPickDest}>
            {dest ? 'Dest Set' : 'Pick Destination'}
          </button>
        </div>

        <div className="status-display">
          <div className="status-item">
            <span className="label">Origin:</span>
            <span className="value">{origin ? `${origin.lat.toFixed(4)}, ${origin.lng.toFixed(4)}` : '—'}</span>
          </div>
          <div className="status-item">
            <span className="label">Dest:</span>
            <span className="value">{dest ? `${dest.lat.toFixed(4)}, ${dest.lng.toFixed(4)}` : '—'}</span>
          </div>
        </div>

        <div className="input-group">
          <label>Alternatives (K):</label>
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
          Calculate Route
        </button>

        {/* Route Details Display */}
        {route?.features?.length > 0 && (
          <div className="routes-list">
            <h4 style={{ margin: '10px 0 5px', fontSize: '0.9rem' }}>Planned Routes</h4>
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
                      {f.properties?.is_primary ? 'Primary' : `Alt ${i}`}
                    </span>
                    <span style={{ fontSize: '0.8rem', fontWeight: 600 }}>{f.properties?.duration_min || 0} min</span>
                  </div>
                  <div className={`traffic-status status-${f.properties?.traffic_status || 'optimal'}`}>
                    {(f.properties?.traffic_status || 'optimal').charAt(0).toUpperCase() + (f.properties?.traffic_status || 'optimal').slice(1)} Traffic
                  </div>
                  <div style={{ fontSize: '0.7rem', color: '#9ca3af' }}>
                    Distance: {((f.properties?.length_m || 0) / 1000).toFixed(2)} km
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {children}

      <div className="footer">
        Based on OpenStreetMap & Graphhopper
      </div>
    </div>
  );
}
