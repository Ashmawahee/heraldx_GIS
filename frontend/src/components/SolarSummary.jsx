import {
  coveragePercent,
  formatAreaShort,
  formatCapacityParts,
  formatPanels,
} from "../utils/capacity.js";

export default function SolarSummary({ summary }) {
  const coverage = coveragePercent(summary);
  const capacity = formatCapacityParts(summary?.installedCapacityWatts);

  return (
    <aside className="solar-hud glass">
      <header className="solar-hud-head">
        <p className="section-label">Solar summary</p>
        <div className="solar-capacity-row">
          <strong>{summary ? capacity.value : "-"}</strong>
          <span>{summary ? capacity.unit : ""}</span>
          <em>{summary ? `${coverage}% rooftop coverage` : "-"}</em>
        </div>
      </header>

      <div className="solar-metrics">
        <div>
          <span>Panels</span>
          <strong>{summary ? formatPanels(summary.panels) : "-"}</strong>
        </div>
        <div>
          <span>Solar</span>
          <strong>{summary ? formatAreaShort(summary.totalSolarArea) : "-"}</strong>
        </div>
        <div>
          <span>Rooftops</span>
          <strong>{summary ? formatAreaShort(summary.totalRooftopArea) : "-"}</strong>
        </div>
        <div>
          <span>AOI</span>
          <strong>{summary ? formatAreaShort(summary.totalAoiArea) : "-"}</strong>
        </div>
      </div>

      <p className="formula solar-formula">
        Panels = Area / 2.58, Capacity = Panels x 580 W
      </p>
      {summary?.buildingCount || summary?.solarCount ? (
        <p className="solar-hud-hint">
          {summary.buildingCount || 0} rooftops, {summary.solarCount || 0} solar features
        </p>
      ) : null}
      {!summary?.hasAoiLayer && summary?.totalRooftopArea > 0 ? (
        <p className="solar-hud-hint">AOI area is 0 until an AOI boundary GeoJSON is added.</p>
      ) : null}
    </aside>
  );
}
