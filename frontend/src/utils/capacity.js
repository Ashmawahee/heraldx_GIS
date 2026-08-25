export const PANEL_AREA_SQM = 2.58;
export const PANEL_WATTS = 580;

export function formatNumber(value, digits = 2) {
  const number = Number(value) || 0;
  return number.toLocaleString(undefined, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

export function formatArea(sqm) {
  return `${formatNumber(sqm, 2)} sqm`;
}

export function formatAreaShort(sqm) {
  const n = Number(sqm) || 0;
  if (n >= 1_000_000) return `${formatNumber(n / 1_000_000, 2)} km²`;
  if (n >= 10_000) return `${formatNumber(n / 10_000, 2)} ha`;
  return `${formatNumber(n, 0)} m²`;
}

export function formatCapacityParts(watts) {
  const n = Number(watts) || 0;
  if (n >= 1_000_000) return { value: formatNumber(n / 1_000_000, 2), unit: "MW" };
  if (n >= 1000) return { value: formatNumber(n / 1000, 1), unit: "kW" };
  return { value: formatNumber(n, 0), unit: "W" };
}

export function formatPanels(panels) {
  return formatNumber(panels, 1);
}

export function coveragePercent(summary) {
  const rooftop = Number(summary?.totalRooftopArea) || 0;
  const solar = Number(summary?.totalSolarArea) || 0;
  if (!rooftop) return 0;
  return Math.max(0, Math.min(100, Math.round((solar / rooftop) * 100)));
}
