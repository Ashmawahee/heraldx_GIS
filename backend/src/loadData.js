import fs from "fs";
import path from "path";

const LAYER_MATCHERS = {
  aoi: [/aoi/i, /boundary/i],
  buildings: [/building/i, /rooftop/i],
  solar: [/solar/i, /solarpv/i],
};

function guessLayer(filename) {
  for (const [layer, patterns] of Object.entries(LAYER_MATCHERS)) {
    if (patterns.some((re) => re.test(filename))) return layer;
  }
  return null;
}

function readGeoJson(filePath) {
  const raw = fs.readFileSync(filePath, "utf8");
  const data = JSON.parse(raw);
  if (data.type === "FeatureCollection") return data.features || [];
  if (data.type === "Feature") return [data];
  return [];
}

function areaNameFromId(id) {
  const names = {
    ISLD: "Islamabad",
    LHR: "Lahore",
    KHI: "Karachi",
  };
  return names[id] || id;
}

export function loadCatalog(dataDir) {
  if (!dataDir || !fs.existsSync(dataDir)) return [];

  const entries = fs
    .readdirSync(dataDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory());

  return entries
    .map((entry) => {
      const id = entry.name.trim().toUpperCase();
      const folder = path.join(dataDir, entry.name);
      const layers = { aoi: [], buildings: [], solar: [] };

      for (const file of fs.readdirSync(folder)) {
        if (!/\.(geo)?json$/i.test(file)) continue;
        const layer = guessLayer(file);
        if (!layer) continue;
        const features = readGeoJson(path.join(folder, file)).map((feature) => ({
          ...feature,
          properties: {
            ...(feature.properties || {}),
            AOI_ID: id,
            AOI_Name: areaNameFromId(id),
          },
        }));
        layers[layer].push(...features);
      }

      const hasData = layers.aoi.length || layers.buildings.length || layers.solar.length;
      if (!hasData) return null;

      return {
        id,
        name: areaNameFromId(id),
        sourceCrs: "EPSG:4326",
        layers,
      };
    })
    .filter(Boolean)
    .sort((a, b) => a.name.localeCompare(b.name));
}
