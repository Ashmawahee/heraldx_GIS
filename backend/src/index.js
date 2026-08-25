import cors from "cors";
import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { summarizeFeatures } from "./capacity.js";
import { loadCatalog } from "./loadData.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "../..");

function resolveDataDir() {
  if (process.env.DATA_DIR) return process.env.DATA_DIR;
  const candidates = [
    path.join(rootDir, "AOI Vector Data"),
    path.join(rootDir, "data", "AOI Vector Data"),
  ];
  return candidates.find((dir) => fs.existsSync(dir)) || candidates[0];
}

const dataDir = resolveDataDir();
const staticDir = process.env.STATIC_DIR || path.join(rootDir, "frontend", "dist");
const port = Number(process.env.PORT) || 8080;

const catalog = loadCatalog(dataDir);

function selectedAreas(ids) {
  if (!ids?.length) return [];
  const set = new Set(ids.map((id) => String(id).toUpperCase()));
  return catalog.filter((area) => set.has(area.id));
}

function parseIds(query) {
  if (!query) return catalog.map((area) => area.id);
  return String(query)
    .split(",")
    .map((id) => id.trim().toUpperCase())
    .filter(Boolean);
}

const app = express();
app.use(cors());
app.use(express.json({ limit: "25mb" }));

app.get("/api/health", (_req, res) => {
  res.json({
    ok: true,
    areas: catalog.map((area) => area.id),
  });
});

app.get("/api/catalog", (_req, res) => {
  res.json({
    catalog,
    selectedIds: catalog.map((area) => area.id),
  });
});

app.get("/api/aois", (_req, res) => {
  res.json(
    catalog.map((area) => ({
      id: area.id,
      name: area.name,
      counts: {
        aoi: area.layers.aoi.length,
        buildings: area.layers.buildings.length,
        solar: area.layers.solar.length,
      },
    }))
  );
});

app.get("/api/layers", (req, res) => {
  const areas = selectedAreas(parseIds(req.query.ids));
  const pack = (layer) => ({
    type: "FeatureCollection",
    features: areas.flatMap((area) => area.layers[layer] || []),
  });
  res.json({
    aoi: pack("aoi"),
    buildings: pack("buildings"),
    solar: pack("solar"),
  });
});

app.get("/api/summary", (req, res) => {
  const areas = selectedAreas(parseIds(req.query.ids));
  const aoi = areas.flatMap((area) => area.layers.aoi || []);
  const buildings = areas.flatMap((area) => area.layers.buildings || []);
  const solar = areas.flatMap((area) => area.layers.solar || []);
  res.json({
    aois: areas.map((area) => ({ id: area.id, name: area.name })),
    ...summarizeFeatures({ aoi, buildings, solar }),
    hasSolarLayer: solar.length > 0,
    hasAoiLayer: aoi.length > 0,
    buildingCount: buildings.length,
    solarCount: solar.length,
  });
});

app.use(express.static(staticDir));

app.get("*", (req, res, next) => {
  if (req.path.startsWith("/api/")) return next();
  const indexPath = path.join(staticDir, "index.html");
  res.sendFile(indexPath, (err) => {
    if (err) {
      res
        .status(404)
        .type("text/plain")
        .send("Frontend build not found. Run: cd frontend && npm run build");
    }
  });
});

app.listen(port, () => {
  console.log(`HeraldX GIS on http://localhost:${port}`);
  console.log(
    catalog.length
      ? `Loaded ${catalog.length} AOI(s)`
      : "No demo GeoJSON found. Use Add data to upload files."
  );
});
