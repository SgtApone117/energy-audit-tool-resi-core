/**
 * Connecticut Climate Data Constants.
 *
 * Source: NOAA Climate Normals, ASHRAE Fundamentals Handbook
 * Connecticut is entirely within ASHRAE Climate Zone 5A (Cool-Humid).
 *
 * These values are based on 30-year climate normals and should be updated
 * periodically as new climate data becomes available.
 */

/**
 * Heating Degree Days (base 65°F) by Connecticut county.
 * Source: NOAA 1991-2020 Climate Normals
 */
export const HEATING_DEGREE_DAYS_BY_COUNTY: Readonly<Record<string, number>> = {
  fairfield: 5500,      // Coastal, mildest
  new_haven: 5650,      // Coastal
  middlesex: 5700,      // Coastal
  new_london: 5800,     // Coastal, eastern
  hartford: 6100,       // Central valley
  tolland: 6400,        // Northeastern hills
  windham: 6350,        // Northeastern
  litchfield: 6800,     // Northwestern hills, coldest
} as const;

/**
 * Cooling Degree Days (base 65°F) by Connecticut county.
 * Source: NOAA 1991-2020 Climate Normals
 */
export const COOLING_DEGREE_DAYS_BY_COUNTY: Readonly<Record<string, number>> = {
  fairfield: 850,       // Coastal, warmest summers
  new_haven: 800,
  middlesex: 750,
  new_london: 650,      // Coastal, cooler due to ocean
  hartford: 750,
  tolland: 550,         // Higher elevation, cooler
  windham: 600,
  litchfield: 450,      // Northwestern hills, coolest
} as const;

/**
 * Winter design temperatures (99% heating design, °F) by county.
 * These represent the temperature exceeded 99% of winter hours.
 * Source: ASHRAE Fundamentals
 */
export const WINTER_DESIGN_TEMP_BY_COUNTY: Readonly<Record<string, number>> = {
  fairfield: 10,
  new_haven: 8,
  middlesex: 7,
  new_london: 8,
  hartford: 4,
  tolland: 0,
  windham: 1,
  litchfield: -4,
} as const;

/**
 * Summer design temperatures (1% cooling design, °F) by county.
 * These represent the temperature exceeded 1% of summer hours.
 * Source: ASHRAE Fundamentals
 */
export const SUMMER_DESIGN_TEMP_BY_COUNTY: Readonly<Record<string, number>> = {
  fairfield: 88,
  new_haven: 87,
  middlesex: 87,
  new_london: 85,
  hartford: 89,
  tolland: 86,
  windham: 87,
  litchfield: 85,
} as const;

/**
 * Ground temperatures at 4ft depth by season (°F).
 * Used for basement heat loss calculations.
 * Source: Derived from annual mean temperatures
 */
export const GROUND_TEMPERATURES: Readonly<{
  winter: number;
  spring: number;
  summer: number;
  fall: number;
  annual: number;
}> = {
  winter: 42,
  spring: 48,
  summer: 62,
  fall: 56,
  annual: 52,
} as const;

/**
 * Indoor design conditions per ASHRAE standards.
 */
export const INDOOR_DESIGN_CONDITIONS: Readonly<{
  heatingSetpoint: number;
  coolingSetpoint: number;
  heatingSetback: number;
  coolingSetup: number;
}> = {
  heatingSetpoint: 70,    // °F
  coolingSetpoint: 75,    // °F
  heatingSetback: 62,     // °F (nighttime/away)
  coolingSetup: 80,       // °F (nighttime/away)
} as const;

/**
 * Statewide default climate values for Connecticut.
 * Use county-specific values when available.
 */
export const CONNECTICUT_CLIMATE_DEFAULTS: Readonly<{
  heatingDegreeDays: number;
  coolingDegreeDays: number;
  winterDesignTemp: number;
  summerDesignTemp: number;
  climateZone: '5A';
  latitude: number;
  longitude: number;
}> = {
  heatingDegreeDays: 5900,     // State average
  coolingDegreeDays: 700,      // State average
  winterDesignTemp: 5,         // °F
  summerDesignTemp: 87,        // °F
  climateZone: '5A',           // ASHRAE climate zone
  latitude: 41.6,              // Approximate state center
  longitude: -72.7,
} as const;

/**
 * Heating load calculation constants.
 */
export const HEATING_LOAD_CONSTANTS: Readonly<{
  infiltrationFactor: number;
  ductLossFactor: number;
  safetyFactor: number;
}> = {
  // Infiltration adds approximately 20% to envelope load
  infiltrationFactor: 0.20,
  // Typical duct losses in unconditioned space
  ductLossFactor: 0.15,
  // Safety factor for equipment sizing
  safetyFactor: 1.10,
} as const;

/**
 * Cooling load calculation constants.
 */
export const COOLING_LOAD_CONSTANTS: Readonly<{
  latentLoadFraction: number;
  solarGainFactor: number;
  internalGainsBtuPerSqft: number;
  safetyFactor: number;
}> = {
  // Latent (humidity) portion of cooling load in humid climate
  latentLoadFraction: 0.30,
  // Solar gain multiplier for fenestration
  solarGainFactor: 1.0,
  // Internal gains from people, appliances, lighting (BTU/hr per sqft)
  internalGainsBtuPerSqft: 2.5,
  // Safety factor for equipment sizing
  safetyFactor: 1.15,
} as const;

/**
 * N-factor for LBL infiltration model.
 * Used to convert ACH50 to natural ACH.
 * Varies by building height, shielding, and climate.
 */
export const LBL_N_FACTORS: Readonly<{
  oneStory: number;
  twoStory: number;
  threeStory: number;
}> = {
  // For Connecticut climate and average shielding
  oneStory: 17,
  twoStory: 19,
  threeStory: 21,
} as const;

/**
 * Solar radiation data for Connecticut (BTU/sqft/day).
 * Used for passive solar calculations.
 * Source: NREL Solar Radiation Data Manual
 */
export const SOLAR_RADIATION_DAILY: Readonly<{
  january: { horizontal: number; southVertical: number };
  july: { horizontal: number; southVertical: number };
  annual: { horizontal: number; southVertical: number };
}> = {
  january: {
    horizontal: 600,
    southVertical: 1200,
  },
  july: {
    horizontal: 1800,
    southVertical: 800,
  },
  annual: {
    horizontal: 1200,
    southVertical: 1000,
  },
} as const;

/**
 * Balance point temperature for heating/cooling calculations.
 * The outdoor temperature at which no heating or cooling is needed.
 */
export const BALANCE_POINT_TEMP_F = 65;

/**
 * Typical heating season months in Connecticut.
 */
export const HEATING_SEASON_MONTHS = [1, 2, 3, 4, 10, 11, 12] as const;

/**
 * Typical cooling season months in Connecticut.
 */
export const COOLING_SEASON_MONTHS = [6, 7, 8] as const;

/**
 * Shoulder season months (both heating and cooling may occur).
 */
export const SHOULDER_SEASON_MONTHS = [5, 9] as const;
