import { Marker, Popup } from "react-leaflet";
import { divIcon } from "leaflet";

const vehicleSymbols = {
  car: {
    label: "Carro",
    paths: `<path d="M3 16v-3l2-2 2-4h9l3 4 2 1v4H3Z" fill="currentColor"/>
      <path d="m8 8-1.5 3h10L15 8H8Z" fill="#fff"/>
      <circle cx="7" cy="16" r="2.3" fill="currentColor" stroke="#fff"/>
      <circle cx="17" cy="16" r="2.3" fill="currentColor" stroke="#fff"/>`,
  },
  motorcycle: {
    label: "Motorizada",
    paths: `<g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <circle cx="5" cy="16" r="3"/>
      <circle cx="19" cy="16" r="3"/>
      <path d="m5 16 4-5h5l-3 5H5m14 0-3-8h-3M6 10h4"/>
      </g>`,
  },
};

export default function VehicleMarker({ position, vehicleType, id, outside, speed_kmh }) {
  const { label, paths } = vehicleType === "motorcycle" ? vehicleSymbols.motorcycle : vehicleSymbols.car;
  const title = `${label} ${id}`;
  const icon = divIcon({
    className: `vehicle-marker-icon ${outside ? "outside-alert" : ""}`,
    html: `
      <div class="marker-container">
        <svg class="vehicle-symbol" viewBox="0 0 24 24" aria-hidden="true">${paths}</svg>
        ${outside ? '<div class="alert-pulse"></div>' : ""}
      </div>
    `,
    iconSize: [30, 30],
    iconAnchor: [15, 15],
  });

  return (
    <Marker position={position} icon={icon} title={title} alt={title}>
      <Popup>
        <div className="vehicle-popup">
          <strong>{title}</strong>
          Velocidade: {speed_kmh?.toFixed(1) || 0} km/h<br />
          Estado: {outside ? "Fora da zona segura" : "Dentro da zona"}
        </div>
      </Popup>
    </Marker>
  );
}
