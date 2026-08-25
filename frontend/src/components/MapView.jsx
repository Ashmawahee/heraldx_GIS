import { useEffect, useMemo, useState } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { GeoJSON, MapContainer, Marker, TileLayer, useMap, useMapEvents } from "react-leaflet";
import L from "leaflet";
import { FaMapMarkerAlt } from "react-icons/fa";
import MapLayerControl from "./MapLayerControl.jsx";
import { colors } from "../theme.js";
import { formatArea } from "../utils/capacity.js";
import { featureAreaSqm } from "../utils/geo.js";

const PAKISTAN_CENTER = [30.4, 70.0];
const PIN_HIDE_ZOOM = 12;
const SATELLITE = "https://mt{s}.google.com/vt/lyrs=s&x={x}&y={y}&z={z}";
const SATELLITE_LABELS = "https://mt{s}.google.com/vt/lyrs=y&x={x}&y={y}&z={z}";
const STREETS = "https://mt{s}.google.com/vt/lyrs=m&x={x}&y={y}&z={z}";

function collectFeatures(layers) {
  return [
    ...(layers?.aoi?.features || []),
    ...(layers?.buildings?.features || []),
    ...(layers?.solar?.features || []),
  ];
}

function FitBounds({ layers, fitLayers, fitKey }) {
  const map = useMap();

  useEffect(() => {
    const target = fitLayers || layers;
    const features = collectFeatures(target);
    if (!features.length) {
      map.setView(PAKISTAN_CENTER, 6);
      return;
    }
    const group = L.geoJSON({ type: "FeatureCollection", features });
    const bounds = group.getBounds();
    if (!bounds.isValid()) return;
    map.flyToBounds(bounds, {
      padding: [64, 64],
      maxZoom: 16,
      duration: 0.75,
    });
  }, [fitKey, fitLayers, layers, map]);

  return null;
}

function StreetViewPicker({ enabled, onPicked }) {
  const map = useMapEvents({
    click(event) {
      if (!enabled) return;
      const target = event.originalEvent?.target;
      if (target?.closest?.(".leaflet-popup, .leaflet-interactive")) return;
      const { lat, lng } = event.latlng;
      window.open(
        `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${lat},${lng}`,
        "_blank",
        "noopener,noreferrer"
      );
      onPicked?.();
    },
  });

  useEffect(() => {
    const el = map.getContainer();
    el.style.cursor = enabled ? "crosshair" : "";
    return () => {
      el.style.cursor = "";
    };
  }, [enabled, map]);

  return null;
}

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function popupShell(title, rows) {
  const body = rows
    .filter((row) => row.value != null && row.value !== "")
    .map(
      (row) =>
        `<div class="hx-popup-row">` +
        `<b>${escapeHtml(row.label)}</b> ${escapeHtml(row.value)}` +
        `</div>`
    )
    .join("");
  return `<div class="hx-popup"><div class="hx-popup-title">${escapeHtml(title)}</div>${body}</div>`;
}

function aoiPopup(feature) {
  const props = feature.properties || {};
  const area = Number(props.Boundary_Area) || featureAreaSqm(feature, "aoi");
  return popupShell(props.AOI_Name || props.AOI_ID || "AOI boundary", [
    { label: "AOI_ID:", value: props.AOI_ID },
    { label: "Boundary_Area:", value: formatArea(area) },
  ]);
}

function rooftopPopup(feature) {
  const props = feature.properties || {};
  const rooftop = Number(props.Rooftop_Area) || featureAreaSqm(feature, "buildings");
  const solar = Number(props.SolarPV_Area) || 0;
  return popupShell(props.Building_ID || props.AOI_Name || "Rooftop", [
    { label: "AOI:", value: props.AOI_Name || props.AOI_ID },
    { label: "SolarPV_Area (sqm):", value: formatArea(solar) },
    { label: "Rooftop_Area (sqm):", value: formatArea(rooftop) },
  ]);
}

function solarPopup(feature) {
  const props = feature.properties || {};
  const solar = Number(props.SolarPV_Area) || featureAreaSqm(feature, "solar");
  return popupShell(props.Solar_ID || props.AOI_Name || "Solar PV", [
    { label: "AOI:", value: props.AOI_Name || props.AOI_ID },
    { label: "SolarPV_Area (sqm):", value: formatArea(solar) },
  ]);
}

function tileUrl(basemap, showLabels) {
  if (basemap === "streets") return STREETS;
  return showLabels ? SATELLITE_LABELS : SATELLITE;
}

function areaPinIcon() {
  const html = renderToStaticMarkup(
    <span className="area-pin-mark" aria-hidden="true">
      <FaMapMarkerAlt size={18} color="#c2c2c2" />
    </span>
  );

  return L.divIcon({
    className: "area-pin",
    html,
    iconSize: [18, 18],
    iconAnchor: [9, 18],
    popupAnchor: [0, -16],
  });
}

const AREA_PIN_ICON = areaPinIcon();

function AreaPinsLayer({ areaPins, onPinClick }) {
  const map = useMap();
  const [zoom, setZoom] = useState(map.getZoom());

  useMapEvents({
    zoomend: () => setZoom(map.getZoom()),
    zoom: () => setZoom(map.getZoom()),
  });

  if (zoom >= PIN_HIDE_ZOOM || !areaPins?.length) return null;

  return areaPins.map((pin) => (
    <Marker
      key={`pin-${pin.id}`}
      position={[pin.lat, pin.lng]}
      icon={AREA_PIN_ICON}
      eventHandlers={{
        click: () => onPinClick?.(pin.id),
      }}
    />
  ));
}

export default function MapView({
  layers,
  fitLayers = null,
  areaPins = [],
  showLabels,
  layerKey,
  fitKey,
  basemap,
  streetViewMode,
  onStreetViewPicked,
  onBasemap,
  onToggleLabels,
  onToggleStreetView,
  onPinClick,
}) {
  const aoiStyle = useMemo(
    () => ({
      color: colors.aoi,
      weight: 2.4,
      fillColor: colors.deepAqua,
      fillOpacity: 0.08,
      interactive: true,
    }),
    []
  );

  const buildingStyle = useMemo(
    () => ({
      color: colors.building,
      weight: 1.2,
      fillColor: colors.building,
      fillOpacity: 0.34,
      interactive: true,
    }),
    []
  );

  const solarStyle = useMemo(
    () => ({
      color: colors.solar,
      weight: 1,
      fillColor: colors.solar,
      fillOpacity: 0.85,
      interactive: true,
    }),
    []
  );

  const onEachAoi = (feature, layer) => {
    layer.bindPopup(aoiPopup(feature), { className: "hx-leaflet-popup", closeButton: true, maxWidth: 280 });
    layer.on({
      click: (event) => {
        L.DomEvent.stopPropagation(event);
        layer.openPopup(event.latlng);
      },
      mouseover: () => layer.setStyle({ weight: 3, fillOpacity: 0.16 }),
      mouseout: () => layer.setStyle(aoiStyle),
    });
  };

  const onEachBuilding = (feature, layer) => {
    layer.bindPopup(rooftopPopup(feature), { className: "hx-leaflet-popup", closeButton: true, maxWidth: 280 });
    layer.on({
      click: (event) => {
        L.DomEvent.stopPropagation(event);
        layer.openPopup(event.latlng);
      },
      mouseover: () => layer.setStyle({ weight: 2.4, fillOpacity: 0.55 }),
      mouseout: () => layer.setStyle(buildingStyle),
    });
  };

  const onEachSolar = (feature, layer) => {
    layer.bindPopup(solarPopup(feature), { className: "hx-leaflet-popup", closeButton: true, maxWidth: 280 });
    layer.on({
      click: (event) => {
        L.DomEvent.stopPropagation(event);
        layer.openPopup(event.latlng);
      },
      mouseover: () => layer.setStyle({ weight: 2, fillOpacity: 0.95 }),
      mouseout: () => layer.setStyle(solarStyle),
    });
  };

  const url = tileUrl(basemap, showLabels);
  const isGoogle = url.includes("google.com");

  return (
    <MapContainer center={PAKISTAN_CENTER} zoom={6} className="map-canvas" zoomControl={false}>
      <TileLayer
        key={`${basemap}-${showLabels ? "labels" : "plain"}`}
        url={url}
        subdomains={isGoogle ? ["0", "1", "2", "3"] : ["a", "b", "c", "d"]}
        attribution={isGoogle ? "Imagery © Google" : "© OpenStreetMap, © CARTO"}
        maxZoom={20}
      />
      {layers?.aoi?.features?.length ? (
        <GeoJSON
          key={`aoi-${layerKey}`}
          data={layers.aoi}
          style={aoiStyle}
          onEachFeature={onEachAoi}
        />
      ) : null}
      {layers?.buildings?.features?.length ? (
        <GeoJSON
          key={`buildings-${layerKey}`}
          data={layers.buildings}
          style={buildingStyle}
          onEachFeature={onEachBuilding}
        />
      ) : null}
      {layers?.solar?.features?.length ? (
        <GeoJSON
          key={`solar-${layerKey}`}
          data={layers.solar}
          style={solarStyle}
          onEachFeature={onEachSolar}
        />
      ) : null}
      <AreaPinsLayer areaPins={areaPins} onPinClick={onPinClick} />
      <StreetViewPicker enabled={streetViewMode} onPicked={onStreetViewPicked} />
      <FitBounds layers={layers} fitLayers={fitLayers} fitKey={fitKey ?? layerKey} />
      <MapLayerControl
        basemap={basemap}
        onBasemap={onBasemap}
        showLabels={showLabels}
        onToggleLabels={onToggleLabels}
        streetViewMode={streetViewMode}
        onToggleStreetView={onToggleStreetView}
      />
    </MapContainer>
  );
}
