import React from 'react';

export default function ControlPanel({ origin, dest, k, onPickOrigin, onPickDest, onKChange, onPlanRoute }) {
  return (
    <div>
      <div style={{ fontSize: '0.8rem', marginBottom: '0.5rem' }}>
        Click on the map to pick origin/destination. Then plan routes.
      </div>
      <div style={{ display: 'flex', gap: '0.5rem' }}>
        <button onClick={onPickOrigin}>Pick Origin</button>
        <button onClick={onPickDest}>Pick Destination</button>
      </div>
      <div style={{ marginTop: '0.5rem', fontSize: '0.8rem' }}>
        {origin ? `Origin: ${origin.lat.toFixed(4)}, ${origin.lng.toFixed(4)}` : 'Origin: —'}
        <br />
        {dest ? `Destination: ${dest.lat.toFixed(4)}, ${dest.lng.toFixed(4)}` : 'Destination: —'}
      </div>
      <div style={{ marginTop: '0.5rem' }}>
        <label style={{ marginRight: '0.3rem' }}>K routes: </label>
        <input
          type="number"
          min="1"
          max="10"
          value={k}
          onChange={(e) => onKChange(parseInt(e.target.value || 1))}
          style={{ width: '60px' }}
        />
      </div>
      <div style={{ marginTop: '0.5rem' }}>
        <button disabled={!origin || !dest} onClick={() => onPlanRoute(origin, dest, k)}>
          Plan Route
        </button>
      </div>
    </div>
  );
}