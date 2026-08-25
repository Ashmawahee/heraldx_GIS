import { IconCheck, IconTrash } from "./icons.jsx";

export default function AoiPanel({
  aois,
  selectedIds,
  onToggleAoi,
  onDeleteAoi,
  onSelectAll,
  onClear,
  selectionMode,
  onSelectionMode,
  compact = false,
}) {
  const selected = new Set(selectedIds);
  const selectedNames =
    selectedIds.length === 0
      ? "None selected"
      : aois
          .filter((aoi) => selected.has(aoi.id))
          .map((aoi) => aoi.name)
          .join(", ");

  return (
    <section className={`aoi-panel ${compact ? "compact" : ""}`}>
      {!compact ? (
        <header className="sidebar-section-head">
          <div>
            <p className="section-label">Filter</p>
            <h2>Areas of interest</h2>
          </div>
        </header>
      ) : null}

      <div className="selection-mode">
        <button
          type="button"
          className={`mode-btn ${selectionMode === "single" ? "active" : ""}`}
          onClick={() => onSelectionMode("single")}
        >
          Single
        </button>
        <button
          type="button"
          className={`mode-btn ${selectionMode === "multi" ? "active" : ""}`}
          onClick={() => onSelectionMode("multi")}
        >
          Multiple
        </button>
      </div>

      <div className="aoi-head">
        <p className="section-label">
          {selectedNames} ({selectionMode === "single" ? "single" : "multi"})
        </p>
        <div>
          <button type="button" className="link-btn" onClick={onSelectAll}>
            All
          </button>
          <span className="link-sep"> / </span>
          <button type="button" className="link-btn" onClick={onClear}>
            Clear
          </button>
        </div>
      </div>

      {aois.length === 0 ? (
        <p className="empty-note">No areas yet. Import GeoJSON from Add data.</p>
      ) : (
        <div className="aoi-list">
          {aois.map((aoi) => {
            const on = selected.has(aoi.id);
            return (
              <div key={aoi.id} className={`aoi-row ${on ? "on" : ""}`}>
                <button
                  type="button"
                  className="aoi-row-main"
                  onClick={() => onToggleAoi(aoi.id)}
                  title={on ? "Hide on map" : "Show on map"}
                >
                  <span className="status-dot">
                    <IconCheck />
                  </span>
                  <span>
                    <strong>{aoi.name}</strong>
                    <em>{aoi.id}</em>
                  </span>
                </button>
                <button
                  type="button"
                  className="aoi-delete"
                  title={`Delete ${aoi.name}`}
                  aria-label={`Delete ${aoi.name}`}
                  onClick={(event) => {
                    event.stopPropagation();
                    onDeleteAoi?.(aoi.id);
                  }}
                >
                  <IconTrash />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
