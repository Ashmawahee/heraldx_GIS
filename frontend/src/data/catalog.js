import { PANEL_AREA_SQM, PANEL_WATTS } from "../utils/capacity.js";
import { featureAreaSqm } from "../utils/geo.js";

export const MAP_DATA_CRS = "EPSG:4326";

export const LAYER_TYPES = [
  { id: "aoi", label: "AOI boundary", summaryKey: "Boundary_Area" },
  { id: "buildings", label: "Rooftops / buildings", summaryKey: "Rooftop_Area" },
  { id: "solar", label: "Solar PV", summaryKey: "SolarPV_Area" },
];

const STORAGE_KEY = "heraldx-solar-catalog-v1";

export function loadStoredCatalog() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { catalog: [], selectedIds: [] };
    const parsed = JSON.parse(raw);
    const catalog = Array.isArray(parsed?.catalog) ? parsed.catalog : [];
    const areas = catalog.filter((area) => area?.id);
    const ids = Array.isArray(parsed?.selectedIds)
      ? parsed.selectedIds.filter((id) => areas.some((area) => area.id === id))
      : areas.map((area) => area.id);
    return { catalog: areas, selectedIds: ids };
  } catch {
    return { catalog: [], selectedIds: [] };
  }
}

export function saveStoredCatalog(catalog, selectedIds) {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ catalog, selectedIds })
    );
  } catch {
    /* ignore quota / private mode */
  }
}

function selectedAreas(catalog, ids) {
  if (!ids?.length) return [];
  const set = new Set(ids);
  return catalog.filter((area) => set.has(area.id));
}

export function getAois(catalog) {
  return catalog.map((area) => ({
    id: area.id,
    name: area.name,
    sourceCrs: area.sourceCrs || MAP_DATA_CRS,
    counts: {
      aoi: area.layers.aoi?.length || 0,
      buildings: area.layers.buildings?.length || 0,
      solar: area.layers.solar?.length || 0,
    },
  }));
}

export function getLayers(catalog, ids) {
  const areas = selectedAreas(catalog, ids);
  const collection = (layer) => ({
    type: "FeatureCollection",
    features: areas.flatMap((area) => area.layers[layer] || []),
  });
  return {
    aoi: collection("aoi"),
    buildings: collection("buildings"),
    solar: collection("solar"),
  };
}

export function getAreaLayers(catalog, areaId) {
  if (!areaId) return null;
  return getLayers(catalog, [areaId]);
}

function walkCoords(coords, visit) {
  if (!Array.isArray(coords) || !coords.length) return;
  if (typeof coords[0] === "number") {
    visit(coords);
    return;
  }
  coords.forEach((item) => walkCoords(item, visit));
}

function featureCollectionCenter(features) {
  let minLon = Infinity;
  let minLat = Infinity;
  let maxLon = -Infinity;
  let maxLat = -Infinity;
  let found = false;

  for (const feature of features || []) {
    walkCoords(feature?.geometry?.coordinates, ([lon, lat]) => {
      if (!Number.isFinite(lon) || !Number.isFinite(lat)) return;
      found = true;
      minLon = Math.min(minLon, lon);
      maxLon = Math.max(maxLon, lon);
      minLat = Math.min(minLat, lat);
      maxLat = Math.max(maxLat, lat);
    });
  }

  if (!found) return null;
  return {
    lat: (minLat + maxLat) / 2,
    lng: (minLon + maxLon) / 2,
  };
}

export function getAreaPins(catalog, selectedIds = []) {
  if (!selectedIds?.length) return [];
  const selected = new Set(selectedIds);
  return catalog
    .filter((area) => selected.has(area.id))
    .map((area) => {
      const features = [
        ...(area.layers?.aoi || []),
        ...(area.layers?.buildings || []),
        ...(area.layers?.solar || []),
      ];
      const center = featureCollectionCenter(features);
      if (!center) return null;
      const summary = getSummary(catalog, [area.id]);
      return {
        id: area.id,
        name: area.name,
        lat: center.lat,
        lng: center.lng,
        selected: true,
        buildingCount: area.layers?.buildings?.length || 0,
        solarCount: area.layers?.solar?.length || 0,
        capacityWatts: summary.installedCapacityWatts,
        totalSolarArea: summary.totalSolarArea,
        totalRooftopArea: summary.totalRooftopArea,
      };
    })
    .filter(Boolean);
}

export function getSummary(catalog, ids) {
  const areas = selectedAreas(catalog, ids);
  const aoiFeatures = areas.flatMap((area) => area.layers.aoi || []);
  const buildingFeatures = areas.flatMap((area) => area.layers.buildings || []);
  const solarFeatures = areas.flatMap((area) => area.layers.solar || []);

  const solarFromLayer = solarFeatures.reduce(
    (sum, feature) => sum + featureAreaSqm(feature, "solar"),
    0
  );
  const solarFromBuildings = buildingFeatures.reduce(
    (sum, feature) => sum + (Number(feature.properties?.SolarPV_Area) || 0),
    0
  );
  const totalSolarArea = solarFromLayer > 0 ? solarFromLayer : solarFromBuildings;

  const totalRooftopArea = buildingFeatures.reduce(
    (sum, feature) => sum + featureAreaSqm(feature, "buildings"),
    0
  );
  const totalAoiArea = aoiFeatures.reduce(
    (sum, feature) => sum + featureAreaSqm(feature, "aoi"),
    0
  );
  const panels = totalSolarArea / PANEL_AREA_SQM;
  return {
    aois: areas.map((area) => ({ id: area.id, name: area.name })),
    totalSolarArea,
    totalRooftopArea,
    totalAoiArea,
    panels,
    installedCapacityWatts: panels * PANEL_WATTS,
    hasSolarLayer: solarFeatures.length > 0,
    hasAoiLayer: aoiFeatures.length > 0,
    buildingCount: buildingFeatures.length,
    solarCount: solarFeatures.length,
  };
}

export function createAreaEntry({ id, name, layers, sourceCrs }) {
  return {
    id: id.trim().toUpperCase(),
    name: name.trim(),
    sourceCrs: sourceCrs || MAP_DATA_CRS,
    layers: {
      aoi: layers.aoi || [],
      buildings: layers.buildings || [],
      solar: layers.solar || [],
    },
  };
}

export function removeAreaEntry(catalog, areaId) {
  return catalog.filter((area) => area.id !== areaId);
}

export function mergeAreaEntry(catalog, entry) {
  const normalized = createAreaEntry(entry);
  const index = catalog.findIndex((area) => area.id === normalized.id);
  if (index === -1) {
    return [...catalog, normalized].sort((a, b) => a.name.localeCompare(b.name));
  }
  const existing = catalog[index];
  const merged = createAreaEntry({
    id: normalized.id,
    name: normalized.name || existing.name,
    sourceCrs: normalized.sourceCrs || existing.sourceCrs,
    layers: {
      aoi: normalized.layers.aoi.length ? normalized.layers.aoi : existing.layers.aoi,
      buildings: normalized.layers.buildings.length
        ? normalized.layers.buildings
        : existing.layers.buildings,
      solar: normalized.layers.solar.length ? normalized.layers.solar : existing.layers.solar,
    },
  });
  return catalog.map((area, i) => (i === index ? merged : area));
}
