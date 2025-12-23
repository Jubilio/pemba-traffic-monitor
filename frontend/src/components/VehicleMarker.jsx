import { Marker, Popup } from "react-leaflet";
import { divIcon } from "leaflet";

const VehicleMarker = ({ position, heading, id, outside, speed_kmh }) => {
  const icon = divIcon({
    className: `vehicle-marker-icon ${outside ? 'outside-alert' : ''}`,
    html: `
      <div class="marker-container" style="transform: rotate(${heading}deg);">
        <div class="car-body">🚗</div>
        ${outside ? '<div class="alert-pulse"></div>' : ''}
      </div>
    `,
    iconSize: [30, 30],
    iconAnchor: [15, 15],
  });

  return (
    <Marker position={position} icon={icon}>
      <Popup>
        <div className="vehicle-popup">
          <strong>Vehicle ID: {id}</strong><br/>
          Speed: {speed_kmh?.toFixed(1) || 0} km/h<br/>
          Status: {outside ? <span style={{color: 'red'}}>Outside Safe Zone</span> : <span style={{color: 'green'}}>In Zone</span>}
        </div>
      </Popup>
    </Marker>
  );
};

export default VehicleMarker;
