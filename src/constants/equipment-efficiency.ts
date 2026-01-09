/**
 * Equipment Efficiency Constants and Standards.
 *
 * Contains federal minimum efficiency standards, ENERGY STAR requirements,
 * and typical equipment performance data.
 *
 * Source: DOE Appliance Standards, ENERGY STAR specifications, AHRI
 */

import type { HeatingSystemType, CoolingSystemType } from '../types/hvac';
import type { WaterHeaterType } from '../types/water-heating';

/**
 * Federal minimum efficiency standards for HVAC equipment.
 * Effective as of 2023+ for northern region (includes Connecticut).
 */
export const FEDERAL_MINIMUM_EFFICIENCY: Readonly<{
  furnaceAFUE: number;
  boilerAFUE: number;
  centralAcSEER2: number;
  heatPumpSEER2: number;
  heatPumpHSPF2: number;
  miniSplitSEER2: number;
  miniSplitHSPF2: number;
  roomAcEER: number;
}> = {
  furnaceAFUE: 0.80,           // 80% AFUE for non-weatherized gas furnace
  boilerAFUE: 0.82,            // 82% AFUE for gas boilers
  centralAcSEER2: 14.3,        // SEER2 for northern region
  heatPumpSEER2: 14.3,         // SEER2 for heat pumps (northern)
  heatPumpHSPF2: 7.5,          // HSPF2 for heat pumps (northern)
  miniSplitSEER2: 15.0,        // Higher efficiency for ductless
  miniSplitHSPF2: 8.0,
  roomAcEER: 10.0,             // Window units (varies by size)
} as const;

/**
 * ENERGY STAR efficiency requirements.
 */
export const ENERGY_STAR_REQUIREMENTS: Readonly<{
  furnaceAFUE: number;
  boilerAFUE: number;
  centralAcSEER2: number;
  heatPumpSEER2: number;
  heatPumpHSPF2: number;
  miniSplitSEER2: number;
  miniSplitHSPF2: number;
  groundSourceCOP: number;
  gasWaterHeaterUEF: number;
  electricWaterHeaterUEF: number;
  heatPumpWaterHeaterUEF: number;
}> = {
  furnaceAFUE: 0.95,           // 95% AFUE
  boilerAFUE: 0.90,            // 90% AFUE
  centralAcSEER2: 16.0,
  heatPumpSEER2: 16.0,
  heatPumpHSPF2: 9.0,
  miniSplitSEER2: 18.0,
  miniSplitHSPF2: 10.0,
  groundSourceCOP: 3.6,        // Heating COP
  gasWaterHeaterUEF: 0.81,     // Gas tank water heater
  electricWaterHeaterUEF: 0.93, // Electric tank
  heatPumpWaterHeaterUEF: 2.75, // Heat pump water heater
} as const;

/**
 * Typical existing equipment efficiencies by age.
 * Used when actual efficiency is unknown.
 */
export const TYPICAL_EFFICIENCY_BY_AGE: Readonly<{
  gasFurnace: { pre1980: number; '1980_1991': number; '1992_2005': number; '2006_2014': number; post2015: number };
  oilFurnace: { pre1980: number; '1980_1991': number; '1992_2005': number; '2006_2014': number; post2015: number };
  gasBoiler: { pre1980: number; '1980_1991': number; '1992_2005': number; '2006_2014': number; post2015: number };
  oilBoiler: { pre1980: number; '1980_1991': number; '1992_2005': number; '2006_2014': number; post2015: number };
  centralAc: { pre1980: number; '1980_1991': number; '1992_2005': number; '2006_2014': number; post2015: number };
  heatPumpCooling: { pre1990: number; '1990_2005': number; '2006_2014': number; post2015: number };
  heatPumpHeating: { pre1990: number; '1990_2005': number; '2006_2014': number; post2015: number };
}> = {
  gasFurnace: {
    pre1980: 0.65,
    '1980_1991': 0.72,
    '1992_2005': 0.78,
    '2006_2014': 0.80,
    post2015: 0.80,
  },
  oilFurnace: {
    pre1980: 0.60,
    '1980_1991': 0.72,
    '1992_2005': 0.80,
    '2006_2014': 0.83,
    post2015: 0.85,
  },
  gasBoiler: {
    pre1980: 0.60,
    '1980_1991': 0.70,
    '1992_2005': 0.80,
    '2006_2014': 0.82,
    post2015: 0.84,
  },
  oilBoiler: {
    pre1980: 0.65,
    '1980_1991': 0.75,
    '1992_2005': 0.83,
    '2006_2014': 0.85,
    post2015: 0.86,
  },
  centralAc: {
    pre1980: 6.0,    // SEER
    '1980_1991': 8.0,
    '1992_2005': 10.0,
    '2006_2014': 13.0,
    post2015: 14.0,
  },
  heatPumpCooling: {
    pre1990: 7.0,    // SEER
    '1990_2005': 10.0,
    '2006_2014': 13.0,
    post2015: 14.0,
  },
  heatPumpHeating: {
    pre1990: 5.5,    // HSPF
    '1990_2005': 6.8,
    '2006_2014': 7.7,
    post2015: 8.2,
  },
} as const;

/**
 * Equipment lifetime estimates (years).
 * Used for measure life and replacement calculations.
 */
export const EQUIPMENT_LIFETIME_YEARS: Readonly<{
  gasFurnace: number;
  oilFurnace: number;
  gasBoiler: number;
  oilBoiler: number;
  centralAc: number;
  heatPump: number;
  miniSplit: number;
  groundSourceHeatPump: number;
  gasWaterHeater: number;
  oilWaterHeater: number;
  electricWaterHeater: number;
  heatPumpWaterHeater: number;
  tanklessWaterHeater: number;
}> = {
  gasFurnace: 20,
  oilFurnace: 20,
  gasBoiler: 25,
  oilBoiler: 25,
  centralAc: 15,
  heatPump: 15,
  miniSplit: 18,
  groundSourceHeatPump: 25,
  gasWaterHeater: 12,
  oilWaterHeater: 10,
  electricWaterHeater: 13,
  heatPumpWaterHeater: 15,
  tanklessWaterHeater: 20,
} as const;

/**
 * Typical part-load efficiency factors.
 * Equipment rarely operates at full rated capacity.
 */
export const PART_LOAD_FACTORS: Readonly<{
  furnaceBoiler: number;
  centralAc: number;
  heatPump: number;
  miniSplit: number;
}> = {
  // Single-stage equipment cycling losses
  furnaceBoiler: 0.92,
  centralAc: 0.95,
  heatPump: 0.95,
  // Variable-speed mini-splits have better part-load performance
  miniSplit: 0.98,
} as const;

/**
 * Duct system efficiency factors.
 * Fraction of heating/cooling delivered to conditioned space.
 */
export const DUCT_EFFICIENCY_FACTORS: Readonly<{
  conditioned: { sealed: number; partial: number; unsealed: number };
  attic: { sealed: number; partial: number; unsealed: number };
  basement: { sealed: number; partial: number; unsealed: number };
  crawlspace: { sealed: number; partial: number; unsealed: number };
  garage: { sealed: number; partial: number; unsealed: number };
}> = {
  conditioned: {
    sealed: 1.00,
    partial: 0.98,
    unsealed: 0.95,
  },
  attic: {
    sealed: 0.85,
    partial: 0.75,
    unsealed: 0.60,
  },
  basement: {
    sealed: 0.92,
    partial: 0.85,
    unsealed: 0.75,
  },
  crawlspace: {
    sealed: 0.88,
    partial: 0.78,
    unsealed: 0.65,
  },
  garage: {
    sealed: 0.85,
    partial: 0.72,
    unsealed: 0.58,
  },
} as const;

/**
 * Heat pump heating capacity correction factors.
 * Heating capacity decreases as outdoor temperature drops.
 * Factor applied to rated capacity at 47°F.
 */
export const HEAT_PUMP_CAPACITY_FACTORS: Readonly<{
  temp47F: number;   // Rating point
  temp35F: number;
  temp17F: number;
  temp5F: number;
  tempNeg10F: number;
}> = {
  temp47F: 1.00,     // Rating point
  temp35F: 0.85,
  temp17F: 0.65,     // Second rating point
  temp5F: 0.50,
  tempNeg10F: 0.35,
} as const;

/**
 * Heat pump COP by outdoor temperature.
 * For estimating seasonal performance in Connecticut.
 */
export const HEAT_PUMP_COP_BY_TEMP: Readonly<{
  temp47F: number;
  temp35F: number;
  temp17F: number;
  temp5F: number;
}> = {
  temp47F: 4.0,      // Excellent efficiency at mild temps
  temp35F: 3.2,
  temp17F: 2.4,      // Standard low-temp rating point
  temp5F: 1.8,       // Backup heat often needed below this
} as const;

/**
 * Standby power consumption for water heaters (watts).
 */
export const WATER_HEATER_STANDBY_WATTS: Readonly<Record<WaterHeaterType, number>> = {
  storage_tank: 0,           // No electric standby for gas tank
  tankless: 5,               // Pilot/electronics
  heat_pump: 50,             // Compressor standby
  solar_with_backup: 10,     // Pump/controller
  indirect: 0,               // No direct power
  boiler_integrated: 0,      // Part of boiler
} as const;

/**
 * Distribution system efficiency for water heating.
 */
export const DHW_DISTRIBUTION_EFFICIENCY: Readonly<{
  wellInsulated: number;     // Insulated pipes, short runs
  typical: number;           // Mixed conditions
  poor: number;              // Uninsulated, long runs
  withRecircPump: number;    // Recirculating pump (continuous)
  withDemandRecirc: number;  // Demand-controlled recirc
}> = {
  wellInsulated: 0.95,
  typical: 0.85,
  poor: 0.70,
  withRecircPump: 0.75,      // Higher standby losses
  withDemandRecirc: 0.90,    // Better than continuous
} as const;

/**
 * Thermostat setback/setup savings factors.
 * Approximate % savings per degree-hour of setback.
 */
export const THERMOSTAT_SAVINGS_FACTORS: Readonly<{
  heatingPercentPerDegreeF: number;
  coolingPercentPerDegreeF: number;
  maxHeatingSetbackHours: number;
  maxCoolingSetupHours: number;
}> = {
  // ~1% savings per degree of setback for 8 hours
  heatingPercentPerDegreeF: 0.01,
  coolingPercentPerDegreeF: 0.01,
  // Diminishing returns beyond these hours
  maxHeatingSetbackHours: 16,
  maxCoolingSetupHours: 10,
} as const;
