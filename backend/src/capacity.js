export const PANEL_AREA_SQM = 2.58;
export const PANEL_WATTS = 580;

export function summarizeFeatures({ aoi = [], buildings = [], solar = [] }) {
  const sumProp = (features, keys) =>
    features.reduce((total, feature) => {
      const props = feature.properties || {};
      for (const key of keys) {
        const value = Number(props[key]);
        if (Number.isFinite(value) && value > 0) return total + value;
      }
      return total;
    }, 0);

  const totalSolarArea =
    sumProp(solar, ["SolarPV_Area", "solar_area", "Solar_Area"]) ||
    sumProp(buildings, ["SolarPV_Area", "solar_area", "Solar_Area"]);
  const totalRooftopArea = sumProp(buildings, ["Rooftop_Area", "rooftop_area", "Building_Area"]);
  const totalAoiArea = sumProp(aoi, ["Boundary_Area", "boundary_area", "AOI_Area"]);
  const panels = totalSolarArea / PANEL_AREA_SQM;

  return {
    totalSolarArea,
    totalRooftopArea,
    totalAoiArea,
    panels,
    installedCapacityWatts: panels * PANEL_WATTS,
  };
}
