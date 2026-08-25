import { useEffect, useMemo, useState } from "react";
import { fetchCatalog } from "./api.js";
import MapView from "./components/MapView.jsx";
import SolarSummary from "./components/SolarSummary.jsx";
import TopBar from "./components/TopBar.jsx";
import Sidebar from "./components/Sidebar.jsx";
import { IconChevronLeft, IconChevronRight } from "./components/icons.jsx";
import {
  getAois,
  getAreaPins,
  getLayers,
  getSummary,
  loadStoredCatalog,
  mergeAreaEntry,
  removeAreaEntry,
  saveStoredCatalog,
} from "./data/catalog.js";
import "./App.css";

export default function App() {
  const initial = loadStoredCatalog();
  const [catalog, setCatalog] = useState(initial.catalog);
  const [selectedIds, setSelectedIds] = useState(initial.selectedIds);
  const [selectionMode, setSelectionMode] = useState("multi");
  const [showLabels, setShowLabels] = useState(true);
  const [basemap, setBasemap] = useState("satellite");
  const [activePanel, setActivePanel] = useState(initial.catalog.length ? "aoi" : "add");
  const [sidebarOpen, setSidebarOpen] = useState(
    () => window.matchMedia("(min-width: 768px)").matches
  );
  const [streetViewMode, setStreetViewMode] = useState(false);
  const [viewToken, setViewToken] = useState(0);
  const [pinFocus, setPinFocus] = useState(null);
  const [ready, setReady] = useState(initial.catalog.length > 0);

  const aois = useMemo(() => getAois(catalog), [catalog]);
  const layers = useMemo(() => getLayers(catalog, selectedIds), [catalog, selectedIds]);
  const summary = useMemo(() => getSummary(catalog, selectedIds), [catalog, selectedIds]);
  const areaPins = useMemo(() => getAreaPins(catalog, selectedIds), [catalog, selectedIds]);
  const pinFocusLayers = useMemo(
    () => (pinFocus?.id ? getLayers(catalog, [pinFocus.id]) : null),
    [catalog, pinFocus]
  );

  useEffect(() => {
    if (ready || catalog.length) return undefined;
    let cancelled = false;
    fetchCatalog()
      .then((data) => {
        if (cancelled || !Array.isArray(data?.catalog) || !data.catalog.length) return;
        setCatalog(data.catalog);
        setSelectedIds(
          Array.isArray(data.selectedIds) && data.selectedIds.length
            ? data.selectedIds
            : data.catalog.map((area) => area.id)
        );
        setActivePanel("aoi");
        setViewToken((n) => n + 1);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, [catalog.length, ready]);

  useEffect(() => {
    if (!ready && !catalog.length) return;
    saveStoredCatalog(catalog, selectedIds);
  }, [catalog, selectedIds, ready]);

  const refitMap = () => setViewToken((n) => n + 1);

  const onToggleAoi = (id) => {
    setPinFocus(null);
    if (selectionMode === "single") {
      setSelectedIds((current) => (current[0] === id ? [] : [id]));
      refitMap();
      return;
    }
    setSelectedIds((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id]
    );
    refitMap();
  };

  const onSelectAll = () => {
    setPinFocus(null);
    setSelectedIds(aois.map((aoi) => aoi.id));
    refitMap();
  };

  const onClear = () => {
    setPinFocus(null);
    setSelectedIds([]);
    refitMap();
  };

  const onDeleteAoi = (id) => {
    setCatalog((current) => removeAreaEntry(current, id));
    setSelectedIds((current) => current.filter((item) => item !== id));
    refitMap();
  };

  const onAddArea = (entry) => {
    setCatalog((current) => mergeAreaEntry(current, entry));
    setSelectedIds([entry.id]);
    setActivePanel("aoi");
    setSidebarOpen(true);
    refitMap();
  };

  const onSelectionMode = (mode) => {
    setSelectionMode(mode);
    if (mode === "single" && selectedIds.length > 1) {
      setSelectedIds([selectedIds[0]]);
      refitMap();
    }
  };

  return (
    <div className={`app-shell ${sidebarOpen ? "sidebar-open" : ""}`}>
      <TopBar />

      {sidebarOpen ? (
        <button
          type="button"
          className="sidebar-backdrop"
          aria-label="Close panel"
          onClick={() => setSidebarOpen(false)}
        />
      ) : null}

      <main className="map-pane">
        <MapView
          layers={layers}
          areaPins={areaPins}
          fitLayers={pinFocusLayers}
          showLabels={showLabels}
          layerKey={selectedIds.join(",") || "none"}
          fitKey={
            pinFocus
              ? `pin-${pinFocus.id}-${pinFocus.token}`
              : `${viewToken}:${selectedIds.join(",") || "none"}`
          }
          basemap={basemap}
          streetViewMode={streetViewMode}
          onStreetViewPicked={() => setStreetViewMode(false)}
          onBasemap={setBasemap}
          onToggleLabels={() => setShowLabels((value) => !value)}
          onToggleStreetView={() => setStreetViewMode((value) => !value)}
          onPinClick={(id) => {
            setSelectedIds((current) => {
              if (selectionMode === "single") return [id];
              return current.includes(id) ? current : [...current, id];
            });
            setPinFocus({ id, token: Date.now() });
          }}
        />
        <SolarSummary summary={summary} />
      </main>

      <Sidebar
        activePanel={activePanel}
        onSelectPanel={setActivePanel}
        catalog={catalog}
        onAddArea={onAddArea}
        aois={aois}
        selectedIds={selectedIds}
        onToggleAoi={onToggleAoi}
        onDeleteAoi={onDeleteAoi}
        onSelectAll={onSelectAll}
        onClear={onClear}
        selectionMode={selectionMode}
        onSelectionMode={onSelectionMode}
      />

      <button
        type="button"
        className={`sidebar-edge-tab glass ${sidebarOpen ? "is-open" : ""}`}
        onClick={() => setSidebarOpen((value) => !value)}
        title={sidebarOpen ? "Close panel" : "Open panel"}
        aria-label={sidebarOpen ? "Close panel" : "Open panel"}
      >
        {sidebarOpen ? <IconChevronLeft /> : <IconChevronRight />}
      </button>
    </div>
  );
}
