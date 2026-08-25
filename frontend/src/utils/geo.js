import proj4 from "proj4";

export const MAP_DISPLAY_CRS = "EPSG:3857";
export const MAP_DATA_CRS = "EPSG:4326";

export const SOURCE_CRS_OPTIONS = [
  { id: "as-is", label: "Keep as-is (no transform)" },
  { id: "EPSG:4326", label: "EPSG:4326 (WGS84 lon/lat)" },
  { id: "EPSG:3857", label: "EPSG:3857 (Web Mercator metres)" },
  { id: "EPSG:32642", label: "EPSG:32642 (UTM 42N)" },
  { id: "EPSG:32643", label: "EPSG:32643 (UTM 43N)" },
  { id: "EPSG:32644", label: "EPSG:32644 (UTM 44N)" },
  { id: "EPSG:32645", label: "EPSG:32645 (UTM 45N)" },
];

export function describeGeoJsonCrs(geojson) {
  const sample = firstCoordinate(geojson);
  const detected = detectCrs(geojson);
  return {
    detected,
    sample,
    looksGeographic: sample ? Math.abs(sample[0]) <= 180 && Math.abs(sample[1]) <= 90 : false,
  };
}

const WEB_MERCATOR_MAX = 20037508.34;

const COMMON_CRS = {
  "EPSG:4326": "+proj=longlat +datum=WGS84 +no_defs",
  "EPSG:3857":
    "+proj=merc +a=6378137 +b=6378137 +lat_ts=0.0 +lon_0=0.0 +x_0=0.0 +y_0=0 +k=1.0 +units=m +nadgrids=@null +wktext +no_defs",
  "EPSG:32642": "+proj=utm +zone=42 +datum=WGS84 +units=m +no_defs",
  "EPSG:32643": "+proj=utm +zone=43 +datum=WGS84 +units=m +no_defs",
  "EPSG:32644": "+proj=utm +zone=44 +datum=WGS84 +units=m +no_defs",
  "EPSG:32645": "+proj=utm +zone=45 +datum=WGS84 +units=m +no_defs",
};

Object.entries(COMMON_CRS).forEach(([code, def]) => {
  if (!proj4.defs(code)) proj4.defs(code, def);
});

function parseEpsgCode(value) {
  if (!value) return null;
  const text = String(value);
  const match = text.match(/EPSG[:\s]*(\d+)/i);
  return match ? `EPSG:${match[1]}` : null;
}

function firstCoordinate(geojson) {
  const geom =
    geojson?.type === "FeatureCollection"
      ? geojson.features?.[0]?.geometry
      : geojson?.type === "Feature"
        ? geojson.geometry
        : geojson?.type
          ? geojson
          : null;
  return walkCoords(geom, (coord) => coord);
}

function walkCoords(geometry, visitor) {
  if (!geometry?.coordinates) return null;
  const { type, coordinates } = geometry;
  if (type === "Point") return visitor(coordinates);
  if (type === "MultiPoint" || type === "LineString") return visitor(coordinates[0]);
  if (type === "MultiLineString" || type === "Polygon") return visitor(coordinates[0]?.[0]);
  if (type === "MultiPolygon") return visitor(coordinates[0]?.[0]?.[0]);
  return null;
}

export function detectCrs(geojson) {
  const declared = parseEpsgCode(geojson?.crs?.properties?.name);
  const sample = firstCoordinate(geojson);
  if (!sample) return declared && COMMON_CRS[declared] ? declared : MAP_DATA_CRS;

  const [x, y] = sample;
  const ax = Math.abs(x);
  const ay = Math.abs(y);
  const looksGeographic = ax <= 180 && ay <= 90;

  if (looksGeographic) {
    return MAP_DATA_CRS;
  }

  if (declared && COMMON_CRS[declared]) return declared;
  if (declared === "EPSG:3857" || declared === "EPSG:4326") return declared;

  // mercator metres sit outside UTM easting range
  if (ax <= WEB_MERCATOR_MAX && ay <= WEB_MERCATOR_MAX && (ax > 900000 || ay > 10000000)) {
    return MAP_DISPLAY_CRS;
  }

  if (x >= 100000 && x <= 900000 && y >= 0 && y <= 10000000) {
    return "EPSG:32643";
  }

  if (ax <= WEB_MERCATOR_MAX && ay <= WEB_MERCATOR_MAX) {
    return MAP_DISPLAY_CRS;
  }

  return null;
}

function transformCoord(coord, fromEpsg, toEpsg) {
  if (fromEpsg === toEpsg) return coord;
  if (!proj4.defs(fromEpsg)) {
    throw new Error(
      `Unsupported CRS ${fromEpsg}. Supported: EPSG:4326, EPSG:3857, EPSG:32642-32645.`
    );
  }
  const [x, y, ...rest] = coord;
  const [lon, lat] = proj4(fromEpsg, toEpsg, [x, y]);
  if (!Number.isFinite(lon) || !Number.isFinite(lat)) {
    throw new Error(`Failed to reproject coordinate [${x}, ${y}] from ${fromEpsg}.`);
  }
  return rest.length ? [lon, lat, ...rest] : [lon, lat];
}

function transformGeometry(geometry, fromEpsg, toEpsg) {
  if (!geometry) return geometry;
  const mapRing = (ring) => ring.map((coord) => transformCoord(coord, fromEpsg, toEpsg));
  switch (geometry.type) {
    case "Point":
      return { ...geometry, coordinates: transformCoord(geometry.coordinates, fromEpsg, toEpsg) };
    case "MultiPoint":
    case "LineString":
      return {
        ...geometry,
        coordinates: geometry.coordinates.map((c) => transformCoord(c, fromEpsg, toEpsg)),
      };
    case "MultiLineString":
    case "Polygon":
      return { ...geometry, coordinates: geometry.coordinates.map(mapRing) };
    case "MultiPolygon":
      return {
        ...geometry,
        coordinates: geometry.coordinates.map((poly) => poly.map(mapRing)),
      };
    case "GeometryCollection":
      return {
        ...geometry,
        geometries: geometry.geometries.map((g) => transformGeometry(g, fromEpsg, toEpsg)),
      };
    default:
      return geometry;
  }
}

function stripCrs(geojson) {
  if (!geojson || typeof geojson !== "object") return geojson;
  if (geojson.type === "FeatureCollection") {
    return { type: "FeatureCollection", features: geojson.features || [] };
  }
  if (geojson.type === "Feature") {
    const { crs: _crs, ...rest } = geojson;
    return rest;
  }
  return geojson;
}

export function reprojectGeoJson(geojson, fromEpsg, toEpsg = MAP_DATA_CRS) {
  if (!geojson) return { data: geojson, fromEpsg, toEpsg, reprojected: false };

  const source = fromEpsg || detectCrs(geojson);
  if (!source) {
    throw new Error(
      "Could not detect CRS. Export as EPSG:4326 (WGS84) or EPSG:3857 (Web Mercator) from QGIS."
    );
  }
  if (!COMMON_CRS[source] && source !== MAP_DATA_CRS && source !== MAP_DISPLAY_CRS) {
    throw new Error(
      `Unsupported CRS ${source}. Supported: EPSG:4326, EPSG:3857, EPSG:32642-32645.`
    );
  }

  if (source === toEpsg) {
    return { data: stripCrs(geojson), fromEpsg: source, toEpsg, reprojected: false };
  }

  const transformFeature = (feature) => ({
    ...feature,
    geometry: transformGeometry(feature.geometry, source, toEpsg),
  });

  let data;
  if (geojson.type === "FeatureCollection") {
    data = {
      type: "FeatureCollection",
      features: (geojson.features || []).map(transformFeature),
    };
  } else if (geojson.type === "Feature") {
    data = transformFeature(geojson);
  } else {
    data = transformGeometry(geojson, source, toEpsg);
  }

  return { data: stripCrs(data), fromEpsg: source, toEpsg, reprojected: true };
}

export function prepareGeoJsonForMap(geojson, forcedFromEpsg = null) {
  const sample = firstCoordinate(geojson);
  const looksGeographic =
    sample && Math.abs(sample[0]) <= 180 && Math.abs(sample[1]) <= 90;

  if (!forcedFromEpsg || forcedFromEpsg === "as-is" || forcedFromEpsg === "auto") {
    return {
      data: stripCrs(geojson),
      fromEpsg: looksGeographic ? MAP_DATA_CRS : detectCrs(geojson) || MAP_DATA_CRS,
      toEpsg: MAP_DATA_CRS,
      reprojected: false,
    };
  }

  if (forcedFromEpsg === MAP_DATA_CRS) {
    return {
      data: stripCrs(geojson),
      fromEpsg: MAP_DATA_CRS,
      toEpsg: MAP_DATA_CRS,
      reprojected: false,
    };
  }

  if (looksGeographic) {
    throw new Error(
      `Coordinates look like lon/lat degrees [${sample[0].toFixed(5)}, ${sample[1].toFixed(5)}]. ` +
        `Keep as-is / EPSG:4326 - do not force ${forcedFromEpsg}.`
    );
  }

  return reprojectGeoJson(geojson, forcedFromEpsg, MAP_DATA_CRS);
}

export async function readGeoJsonFile(file, forcedFromEpsg = null) {
  const text = await file.text();
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error("File is not valid JSON / GeoJSON.");
  }
  return prepareGeoJsonForMap(parsed, forcedFromEpsg);
}

const GENERIC_AREA_TOKENS = new Set([
  "aoi",
  "area",
  "boundary",
  "zone",
  "building",
  "buildings",
  "rooftop",
  "rooftops",
  "roof",
  "solar",
  "pv",
  "data",
  "layer",
]);

function featureProperties(geojson) {
  return (
    geojson?.features?.[0]?.properties ||
    (geojson?.type === "Feature" ? geojson.properties : null) ||
    {}
  );
}

export function isGenericAreaToken(value) {
  return GENERIC_AREA_TOKENS.has(String(value || "").trim().toLowerCase());
}

export function guessAreaIdFromGeoJson(geojson) {
  const props = featureProperties(geojson);
  const raw = props.AOI_ID || props.aoi_id || props.AoiId || props.area_id || props.AreaId;
  if (!raw) return null;
  const id = String(raw).trim().toUpperCase();
  return isGenericAreaToken(id) ? null : id;
}

export function guessLayerFromFilename(filename) {
  const base = filename.replace(/\.(geojson|json)$/i, "").toLowerCase();
  if (/solar|\bpv\b/.test(base)) return "solar";
  if (/building|rooftop|\broof\b/.test(base)) return "buildings";
  if (/aoi|boundary|\barea\b|zone/.test(base)) return "aoi";
  return null;
}

export function guessAreaIdFromFilename(filename) {
  const base = filename.replace(/\.(geojson|json)$/i, "");
  const parts = base.split(/[-_\s]+/).filter(Boolean);
  const code = parts.find(
    (part) => /^[A-Za-z]{2,12}$/.test(part) && !isGenericAreaToken(part)
  );
  if (code) return code.toUpperCase();
  const fallback = parts[0];
  return fallback && !isGenericAreaToken(fallback) ? fallback.toUpperCase() : "";
}

export function guessAreaNameFromGeoJson(geojson, fallbackId) {
  const props = featureProperties(geojson);
  const raw = props.AOI_Name || props.aoi_name || props.name || props.Name;
  if (raw && !isGenericAreaToken(raw)) return String(raw).trim();
  return fallbackId && !isGenericAreaToken(fallbackId) ? fallbackId : "";
}

export function featuresFromGeoJson(geojson, areaId, areaName, layerId = "aoi") {
  const collection =
    geojson?.type === "FeatureCollection"
      ? geojson
      : geojson?.type === "Feature"
        ? { type: "FeatureCollection", features: [geojson] }
        : {
            type: "FeatureCollection",
            features: [{ type: "Feature", properties: {}, geometry: geojson }],
          };

  return (collection.features || [])
    .filter((feature) => feature?.geometry)
    .map((feature) => {
      const props = { ...(feature.properties || {}) };
      const geomArea = geometryAreaSqm(feature.geometry);
      const fromProps = readAreaProperty(props, layerId);

      if (layerId === "solar") {
        props.SolarPV_Area = fromProps || geomArea || Number(props.SolarPV_Area) || 0;
      } else if (layerId === "buildings") {
        props.Rooftop_Area = fromProps || geomArea || Number(props.Rooftop_Area) || 0;
        if (!Number(props.SolarPV_Area)) {
          const solarProp = readAreaProperty(props, "solar");
          if (solarProp) props.SolarPV_Area = solarProp;
        }
      } else {
        props.Boundary_Area = fromProps || geomArea || Number(props.Boundary_Area) || 0;
      }

      return {
        ...feature,
        properties: {
          ...props,
          AOI_ID: props.AOI_ID || areaId,
          AOI_Name: props.AOI_Name || areaName,
        },
      };
    });
}

const AREA_FIELD_ALIASES = {
  solar: [
    "SolarPV_Area",
    "solarpv_area",
    "Solar_Area",
    "solar_area",
    "PV_Area",
    "pv_area",
    "SOLAR_AREA",
    "Shape_Area",
    "shape_area",
    "SHAPE_Area",
    "area_m2",
    "Area_m2",
    "AREA_M2",
    "Area",
    "AREA",
    "area",
    "sqm",
    "SQM",
  ],
  buildings: [
    "Rooftop_Area",
    "rooftop_area",
    "Building_Area",
    "building_area",
    "Roof_Area",
    "roof_area",
    "BUILT_AREA",
    "Shape_Area",
    "shape_area",
    "SHAPE_Area",
    "area_m2",
    "Area_m2",
    "AREA_M2",
    "Area",
    "AREA",
    "area",
    "sqm",
    "SQM",
  ],
  aoi: [
    "Boundary_Area",
    "boundary_area",
    "AOI_Area",
    "aoi_area",
    "Area_AOI",
    "Shape_Area",
    "shape_area",
    "SHAPE_Area",
    "area_m2",
    "Area_m2",
    "AREA_M2",
    "Area",
    "AREA",
    "area",
    "sqm",
    "SQM",
  ],
};

function toRad(deg) {
  return (deg * Math.PI) / 180;
}

function ringAreaSqm(ring) {
  if (!ring || ring.length < 3) return 0;
  const R = 6378137;
  let total = 0;
  for (let i = 0; i < ring.length - 1; i += 1) {
    const [lon1, lat1] = ring[i];
    const [lon2, lat2] = ring[i + 1];
    if (![lon1, lat1, lon2, lat2].every(Number.isFinite)) continue;
    total += toRad(lon2 - lon1) * (2 + Math.sin(toRad(lat1)) + Math.sin(toRad(lat2)));
  }
  return Math.abs((total * R * R) / 2);
}

export function geometryAreaSqm(geometry) {
  if (!geometry) return 0;
  const { type, coordinates } = geometry;
  if (type === "Polygon") {
    const outer = ringAreaSqm(coordinates?.[0] || []);
    const holes = (coordinates || []).slice(1).reduce((sum, hole) => sum + ringAreaSqm(hole), 0);
    return Math.max(0, outer - holes);
  }
  if (type === "MultiPolygon") {
    return (coordinates || []).reduce(
      (sum, polygon) => sum + geometryAreaSqm({ type: "Polygon", coordinates: polygon }),
      0
    );
  }
  return 0;
}

function readAreaProperty(props, layerId) {
  if (!props) return 0;
  const aliases = AREA_FIELD_ALIASES[layerId] || AREA_FIELD_ALIASES.aoi;
  for (const key of aliases) {
    if (props[key] == null || props[key] === "") continue;
    const value = Number(props[key]);
    if (Number.isFinite(value) && value > 0.5 && value < 1e10) return value;
  }
  for (const [key, raw] of Object.entries(props)) {
    if (!/area|sqm|m2/i.test(key)) continue;
    const value = Number(raw);
    if (Number.isFinite(value) && value > 0.5 && value < 1e10) return value;
  }
  return 0;
}

export function featureAreaSqm(feature, layerId) {
  const fromProps = readAreaProperty(feature?.properties, layerId);
  if (fromProps > 0) return fromProps;
  return geometryAreaSqm(feature?.geometry);
}
