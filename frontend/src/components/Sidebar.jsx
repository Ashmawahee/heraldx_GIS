import { IconFilter, IconPlus } from "./icons.jsx";
import AddDataPanel from "./AddDataPanel.jsx";
import AoiPanel from "./AoiPanel.jsx";

export default function Sidebar({
  activePanel,
  onSelectPanel,
  catalog,
  onAddArea,
  aois,
  selectedIds,
  onToggleAoi,
  onDeleteAoi,
  onSelectAll,
  onClear,
  selectionMode,
  onSelectionMode,
}) {
  const onPanelClick = (id) => {
    onSelectPanel(activePanel === id ? null : id);
  };

  return (
    <aside className="sidebar glass glass-chrome glass-chrome-side">
      <nav className="sidebar-tools" aria-label="Map tools">
        <div className={`sidebar-block ${activePanel === "add" ? "expanded" : ""}`}>
          <button
            type="button"
            className={`sidebar-tool ${activePanel === "add" ? "active" : ""}`}
            onClick={() => onPanelClick("add")}
            title="Add data"
            aria-expanded={activePanel === "add"}
          >
            <IconPlus />
            <span>Add data</span>
          </button>

          {activePanel === "add" ? (
            <div className="sidebar-content">
              <AddDataPanel catalog={catalog} onAddArea={onAddArea} />
            </div>
          ) : null}
        </div>

        <div className={`sidebar-block ${activePanel === "aoi" ? "expanded" : ""}`}>
          <button
            type="button"
            className={`sidebar-tool ${activePanel === "aoi" ? "active" : ""}`}
            onClick={() => onPanelClick("aoi")}
            title="Areas of interest"
            aria-expanded={activePanel === "aoi"}
          >
            <IconFilter />
            <span>Areas</span>
          </button>

          {activePanel === "aoi" ? (
            <div className="sidebar-content">
              <AoiPanel
                aois={aois}
                selectedIds={selectedIds}
                onToggleAoi={onToggleAoi}
                onDeleteAoi={onDeleteAoi}
                onSelectAll={onSelectAll}
                onClear={onClear}
                selectionMode={selectionMode}
                onSelectionMode={onSelectionMode}
                compact
              />
            </div>
          ) : null}
        </div>
      </nav>
    </aside>
  );
}
