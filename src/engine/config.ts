// The one config object. Every number in the engine lives here (tech.md).
// thresholdLowKm and thresholdHighKm are computed from the IADC numbers, not stored.
const iadc = {
  baseKm: 235, // T(x) = baseKm + factorKm * x, x = C_R·A/m
  factorKm: 1000,
  crAmMin: 0.012, // m²/kg
  crAmMax: 0.045,
  crRange: [1.2, 1.5],
  amRange: [0.01, 0.03],
  eccentricityMax: 0.003,
} as const;

export const CONFIG = {
  earth: { radiusKm: 6378.135, muKm3PerS2: 398600.8, secondsPerDay: 86400 }, // WGS-72
  geoAltitudeKm: 35786,
  nearGeo: { lowerKm: -2000, upperKm: 2000, orbitCenter: 'EA' },
  protectedZoneKm: 200,
  firstLaunchYear: 1957, // earliest year accepted from an international designator
  iadc,
  thresholdLowKm: iadc.baseKm + iadc.factorKm * iadc.crAmMin,
  thresholdHighKm: iadc.baseKm + iadc.factorKm * iadc.crAmMax,
  uncertaintyKm: 25,
  // The IADC protected region is GEO ±200 km and latitude ±15°. The verdict rules use altitude only; an orbit above this inclination is flagged, not reclassified.
  inclination: { flagAboveDeg: 15, protectedLatitudeDeg: 15 },
  fccRuleDate: '2002-03-18',
  validation: { afterLaunchYear: 2007 }, // the validation panel counts retired payloads launched after this year
  // The case-file stones that carry a name on the churchyard. Every other case file shows in its ledger. An explicit list, not the case-file flag.
  chart: { labelledNorads: [15873, 27378, 40258] as readonly number[] },
  satcatTypes: { payload: 'PAY', rocketBody: 'R/B', debris: 'DEB' },
  status: { retired: ['-'], living: ['+', 'P', 'B', 'S', 'X'] },
  gpzTableStatus: { 'PAY-': 'retired', 'PAY+': 'living', 'R/B': 'rocket body', 'DEB': 'debris' },
} as const;

export type Config = typeof CONFIG;
