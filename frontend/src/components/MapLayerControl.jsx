import { useState } from "react";
import { useMap } from "react-leaflet";
import { IconLabels, IconNoLabels, IconPanorama } from "./icons.jsx";

const BASEMAPS = [
  {
    id: "satellite",
    label: "Satellite",
    preview: "linear-gradient(145deg, #1a2f4a 0%, #3d5a3a 40%, #2a4a6a 100%)",
  },
  {
    id: "streets",
    label: "Map",
    preview: "linear-gradient(145deg, #f5f0e6 0%, #e8e0d0 35%, #c8dcc8 70%, #b8c8e8 100%)",
  },
];

function MapZoomButtons() {
  const map = useMap();

  return (
    <div className="map-zoom-bar glass">
      <button type="button" onClick={() => map.zoomIn()} aria-label="Zoom in">
        +
      </button>
      <button type="button" onClick={() => map.zoomOut()} aria-label="Zoom out">
        −
      </button>
    </div>
  );
}

export default function MapLayerControl({
  basemap,
  onBasemap,
  showLabels,
  onToggleLabels,
  streetViewMode,
  onToggleStreetView,
}) {
  const [expanded, setExpanded] = useState(false);

  const active = BASEMAPS.find((item) => item.id === basemap) || BASEMAPS[0];

  return (
    <div className="map-layer-control">
      {streetViewMode ? (
        <div className="map-layer-hint glass">Click map for Street View</div>
      ) : null}

      <MapZoomButtons />

      <button
        type="button"
        className={`map-streetview-btn glass ${streetViewMode ? "active" : ""}`}
        title="Street View"
        aria-label="Street View"
        onClick={onToggleStreetView}
      >
        <IconPanorama />
      </button>

      <div className={`map-layer-row ${expanded ? "expanded" : ""}`}>
        {expanded ? (
          <div className="map-layer-grid glass">
            {BASEMAPS.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`map-layer-option ${basemap === item.id ? "active" : ""}`}
                onClick={() => {
                  onBasemap(item.id);
                  setExpanded(false);
                }}
              >
                <span className="map-layer-thumb" style={{ background: item.preview }} />
                <span>{item.label}</span>
              </button>
            ))}
            {basemap === "satellite" ? (
              <button
                type="button"
                className={`map-labels-btn ${showLabels ? "active" : ""}`}
                onClick={onToggleLabels}
                title={showLabels ? "Hide labels" : "Show labels"}
                aria-label={showLabels ? "Hide labels" : "Show labels"}
                aria-pressed={showLabels}
              >
                {showLabels ? <IconLabels /> : <IconNoLabels />}
                <span>{showLabels ? "Labels" : "No labels"}</span>
              </button>
            ) : null}
          </div>
        ) : null}

        <button
          type="button"
          className="map-layer-current glass"
          onClick={() => setExpanded((value) => !value)}
          aria-expanded={expanded}
          aria-label="Map layers"
        >
          <span className="map-layer-thumb" style={{ background: active.preview }} />
          <span className="map-layer-chevron" aria-hidden="true">
            {expanded ? "▸" : "▴"}
          </span>
        </button>
      </div>
    </div>
  );
}
