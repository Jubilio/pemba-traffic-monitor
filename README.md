# Pemba Traffic GIS 🚗🌍

Pemba Traffic GIS is a modern, high-fidelity monitoring and route-planning platform for the city of Pemba, Mozambique. It leverages advanced GIS technologies, real-time simulation, and a premium interactive interface.

## 🚀 Key Features

- **Dynamic Traffic Intelligence**: Real-time road congestion analysis based on actual simulated vehicle density (Optimal vs Moderate vs Congested).
- **Proactive GIS Routing**: K-shortest paths calculation using projected coordinate systems (UTM) for high metric precision.
- **Smart Monitoring UI**: Premium dark-mode interface with glassmorphism, featuring smooth vehicle movement animations and telemetry popups.
- **Geofencing & Security**: Automated monitoring of vehicle displacement with visual and notification alerts for unauthorized exits from the safe zone.
- **Interactive Map Layers**: Dynamic heatmap of traffic flow and road color-coding based on real-time occupancy.

## 🛠️ Technology Stack

- **Backend**: FastAPI, Python 3.11, OSMnx, NetworkX, PyProj.
- **Frontend**: React (Vite), Leaflet, Framer Motion (for animations).
- **Database**: PostgreSQL + PostGIS (Trajectory history and spatial analysis).
- **Real-Time**: WebSockets for low-latency telemetry and traffic updates.

## 📦 Quick Start with Docker

Ensure you have Docker and Docker Compose installed.

```bash
docker compose up -d --build
```

Access the system:
- **Frontend App**: <http://localhost:5173>
- **Backend API Docs**: <http://localhost:8080/docs>
- **Spatial Viewer (Adminer)**: <http://localhost:8081> (Connect to `postgis:5432`)

## 🔧 Development

For frontend development with hot reload:

```bash
cd frontend
npm install
npm run dev
```

The Vite dev server handles all proxying to the backend automatically.

## 🗺️ GIS Data & Caching

The road network for Pemba is automatically fetched from OpenStreetMap Overpass API on the first run. 
- **Cache Location**: `backend/cache/pemba_roads.geojson`
- **Coordinate Precision**: All routing calculations are performed in UTM projection (Zone 37S) to ensure centimeter-level accuracy before being converted back to WGS84 for map display.

## 🛡️ Geofencing Logic

The system monitors a **5km radius** around the city center. 
- **In-Zone**: Continuous path tracking.
- **Out-of-Bounds**: Triggers a pulsing red alert on the vehicle marker and a system notification.

---
*Created with focus on GIS-correct workflows and high-performance real-time monitoring.*