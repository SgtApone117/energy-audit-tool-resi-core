/**
 * Energy Rates and Fuel Constants for Connecticut.
 *
 * IMPORTANT: These rates should be updated periodically as they change.
 * Current rates are based on 2024 Connecticut averages.
 *
 * Source: EIA, Connecticut PURA, utility rate filings
 */

/**
 * Default electricity rates by utility ($/kWh).
 * Connecticut has among the highest electricity rates in the continental US.
 * Includes all charges (generation, transmission, distribution, fees).
 */
export const ELECTRICITY_RATES: Readonly<Record<string, number>> = {
  // Major Connecticut utilities
  eversource: 0.28,           // Eversource (CT Light & Power)
  united_illuminating: 0.27,  // United Illuminating (UI)
  municipal: 0.22,            // Municipal utilities (average)
  // Statewide average
  default: 0.275,
} as const;

/**
 * Natural gas rates by utility ($/therm).
 * Includes all charges.
 */
export const NATURAL_GAS_RATES: Readonly<Record<string, number>> = {
  eversource: 1.85,              // Eversource Gas (formerly Yankee Gas)
  southern_ct_gas: 1.80,         // Southern Connecticut Gas
  connecticut_natural_gas: 1.75, // Connecticut Natural Gas
  // Statewide average
  default: 1.80,
} as const;

/**
 * Heating oil price ($/gallon).
 * Highly variable; this is a reference average.
 */
export const HEATING_OIL_PRICE_PER_GALLON = 3.75;

/**
 * Propane price ($/gallon).
 * Varies significantly by supplier and delivery size.
 */
export const PROPANE_PRICE_PER_GALLON = 3.25;

/**
 * Wood prices.
 */
export const WOOD_PRICES: Readonly<{
  cordWoodPerCord: number;
  pelletsPerTon: number;
}> = {
  cordWoodPerCord: 350,     // $/cord of seasoned hardwood
  pelletsPerTon: 300,       // $/ton of wood pellets
} as const;

/**
 * Energy content of fuels (BTU per unit).
 * These are standard values used for energy calculations.
 */
export const FUEL_ENERGY_CONTENT: Readonly<{
  electricityBtuPerKwh: number;
  naturalGasBtuPerTherm: number;
  heatingOilBtuPerGallon: number;
  propaneBtuPerGallon: number;
  woodBtuPerCord: number;
  woodPelletsBtuPerTon: number;
}> = {
  // 1 kWh = 3,412 BTU (exact conversion)
  electricityBtuPerKwh: 3412,
  // 1 therm = 100,000 BTU (by definition)
  naturalGasBtuPerTherm: 100000,
  // #2 heating oil
  heatingOilBtuPerGallon: 138500,
  // Propane (LPG)
  propaneBtuPerGallon: 91500,
  // Seasoned hardwood (varies by species, moisture)
  woodBtuPerCord: 20000000,  // 20 MMBtu
  // Premium wood pellets at ~8% moisture
  woodPelletsBtuPerTon: 16500000,  // 16.5 MMBtu
} as const;

/**
 * Source energy factors.
 * Convert site energy to source (primary) energy.
 * Accounts for generation, transmission, and distribution losses.
 * Source: EPA Portfolio Manager Technical Reference
 */
export const SOURCE_ENERGY_FACTORS: Readonly<{
  electricity: number;
  naturalGas: number;
  heatingOil: number;
  propane: number;
  wood: number;
}> = {
  // Grid electricity (includes ~67% losses at power plant + T&D losses)
  electricity: 2.80,
  // Natural gas (pipeline losses ~8%)
  naturalGas: 1.05,
  // Heating oil (refining and transport ~12%)
  heatingOil: 1.01,
  // Propane (refining and transport)
  propane: 1.01,
  // Wood (renewable, minimal processing)
  wood: 1.00,
} as const;

/**
 * Carbon dioxide emissions factors (lbs CO2 per unit).
 * Used for environmental impact calculations.
 * Source: EPA GHG Emissions Factors Hub
 */
export const CO2_EMISSIONS_FACTORS: Readonly<{
  electricityLbsPerKwh: number;
  naturalGasLbsPerTherm: number;
  heatingOilLbsPerGallon: number;
  propaneLbsPerGallon: number;
  woodLbsPerCord: number;
}> = {
  // New England grid mix (ISO-NE)
  electricityLbsPerKwh: 0.53,
  // Natural gas combustion
  naturalGasLbsPerTherm: 11.7,
  // #2 heating oil combustion
  heatingOilLbsPerGallon: 22.4,
  // Propane combustion
  propaneLbsPerGallon: 12.7,
  // Wood (carbon neutral when sustainably harvested, but some emissions)
  woodLbsPerCord: 0,  // Counted as carbon neutral
} as const;

/**
 * Annual price escalation rates (% per year).
 * Used for lifecycle cost calculations.
 * Based on EIA Annual Energy Outlook projections.
 */
export const ENERGY_ESCALATION_RATES: Readonly<{
  electricity: number;
  naturalGas: number;
  heatingOil: number;
  propane: number;
}> = {
  electricity: 0.025,   // 2.5% per year
  naturalGas: 0.020,    // 2.0% per year
  heatingOil: 0.025,    // 2.5% per year
  propane: 0.025,       // 2.5% per year
} as const;

/**
 * Discount rate for present value calculations.
 * Used in Savings-to-Investment Ratio (SIR) calculations.
 */
export const DISCOUNT_RATE = 0.03;  // 3% real discount rate

/**
 * Conversion factors for energy units.
 */
export const ENERGY_CONVERSIONS: Readonly<{
  btuPerKwh: number;
  btuPerTherm: number;
  kwhPerMmbtu: number;
  thermsPerMmbtu: number;
  mmbtuPerBtu: number;
}> = {
  btuPerKwh: 3412,
  btuPerTherm: 100000,
  kwhPerMmbtu: 293.07,      // 1,000,000 / 3,412
  thermsPerMmbtu: 10,       // 1,000,000 / 100,000
  mmbtuPerBtu: 0.000001,    // 1 / 1,000,000
} as const;

/**
 * Typical appliance combustion efficiencies (%).
 * Used when actual efficiency is not known.
 */
export const TYPICAL_COMBUSTION_EFFICIENCIES: Readonly<{
  gasWaterHeater: number;
  oilWaterHeater: number;
  gasFurnace: number;
  oilFurnace: number;
  gasBoiler: number;
  oilBoiler: number;
}> = {
  gasWaterHeater: 0.60,     // Standard tank gas water heater
  oilWaterHeater: 0.55,     // Oil-fired water heater
  gasFurnace: 0.80,         // Standard efficiency gas furnace
  oilFurnace: 0.83,         // Standard efficiency oil furnace
  gasBoiler: 0.82,          // Standard gas boiler
  oilBoiler: 0.84,          // Standard oil boiler
} as const;
