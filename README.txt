Uncounted Solar Gigawatts
HeraldX Web GIS Demo

OVERVIEW
Web GIS app that shows Solar PV, rooftop / building, and AOI boundary
layers on a Google Satellite basemap, and calculates installed capacity
for the selected AOI(s).

Upload GeoJSON via Add data. Areas and selection are stored in the
browser (localStorage).

Stack:
  Frontend  React.js + Leaflet + Vite
  Backend   Node.js / Express.js (API + static host)

CAPACITY FORMULAS
No. of Panels      = Solar_Area / 2.58
Installed Capacity = No. of Panels x 580   (watts; UI shows kW / MW)

Solar_Area is the sum of SolarPV_Area from the Solar PV layer
(falls back to SolarPV_Area on buildings if no solar layer).

RUN WITH DOCKER 
Requirements: Docker Desktop (Engine running).

From the project root:

  docker compose up --build

Open:

  http://localhost:8080

Stop:

  docker compose down

The container serves the UI and API on port 8080.
Start with an empty map, then import GeoJSON with Add data.

API:
  GET /api/health
  GET /api/catalog
  GET /api/aois
  GET /api/layers?ids=ISLD
  GET /api/summary?ids=ISLD

RUN LOCALLY (DEV)
Requirements: Node.js 20+.

Terminal 1:

  cd backend
  npm install
  npm run dev

Terminal 2:

  cd frontend
  npm install
  npm run dev

App: http://localhost:2000  (Vite proxies /api to :8080)

FEATURES
- Google Satellite basemap + labels on/off
- Streets basemap option
- Single / multiple AOI selection
- Solar summary: capacity, panels, solar / rooftop / AOI areas
- Map popups for AOI, rooftops, and solar features
- Responsive layout
- GeoJSON upload with optional CRS handling


File name keywords:

  aoi / boundary   -> AOI layer
  buildings        -> rooftop layer
  solar / solarpv  -> Solar PV layer

Attributes:
  SolarPV_Area, Rooftop_Area, Boundary_Area (sqm)

PROJECT LAYOUT
  backend/             Express API + static host
  frontend/            React GIS client
  frontend/public/     HeraldX logo
  Dockerfile
  docker-compose.yml
  README.txt


