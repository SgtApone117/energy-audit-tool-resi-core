/**
 * Water heating system type definitions.
 * These types represent domestic hot water (DHW) systems.
 */

import type { FuelType } from './hvac';

/**
 * Water heater types.
 */
export type WaterHeaterType =
  | 'storage_tank'       // Conventional storage tank
  | 'tankless'           // On-demand/tankless
  | 'heat_pump'          // Heat pump water heater
  | 'solar_with_backup'  // Solar thermal with electric/gas backup
  | 'indirect'           // Indirect tank (heated by boiler)
  | 'boiler_integrated'; // Tankless coil in boiler

/**
 * Water heater location affects standby losses.
 */
export type WaterHeaterLocation =
  | 'conditioned_space'    // Within heated envelope
  | 'basement'             // Unconditioned basement
  | 'garage'               // Attached garage
  | 'utility_closet'       // Interior utility closet
  | 'exterior_closet';     // Exterior utility closet

/**
 * Water heater specification.
 */
export interface WaterHeater {
  /** Unique identifier */
  readonly id: string;
  /** Water heater type */
  readonly type: WaterHeaterType;
  /** Fuel type */
  readonly fuelType: FuelType;
  /** Tank capacity in gallons (0 for tankless) */
  readonly tankCapacityGallons: number;
  /**
   * Efficiency rating:
   * - Energy Factor (EF) for older units (0.5-4.0)
   * - Uniform Energy Factor (UEF) for newer units (0.5-4.0)
   */
  readonly efficiencyRating: number;
  /** Type of efficiency rating */
  readonly efficiencyType: 'ef' | 'uef';
  /** First Hour Rating in gallons (storage) or GPM (tankless) */
  readonly firstHourRating?: number;
  /** Input capacity in BTU/hr (gas/oil) or kW (electric) */
  readonly inputCapacity: number;
  /** Input capacity unit */
  readonly inputCapacityUnit: 'btu' | 'kw';
  /** Location of water heater */
  readonly location: WaterHeaterLocation;
  /** Year of installation */
  readonly yearInstalled: number;
  /** Tank insulation R-value (for storage tanks) */
  readonly tankInsulationRValue?: number;
  /** Whether tank has external insulation blanket */
  readonly hasInsulationBlanket: boolean;
  /** Whether pipes are insulated */
  readonly hasPipeInsulation: boolean;
  /** Hot water temperature setpoint (°F) */
  readonly setpointF: number;
}

/**
 * Hot water usage patterns.
 */
export interface HotWaterUsage {
  /** Number of occupants */
  readonly occupants: number;
  /** Estimated gallons per day per person (default: 20) */
  readonly gallonsPerDayPerPerson: number;
  /** Number of standard showerheads */
  readonly standardShowerheads: number;
  /** Number of low-flow showerheads (<2.0 GPM) */
  readonly lowFlowShowerheads: number;
  /** Number of standard faucets */
  readonly standardFaucets: number;
  /** Number of low-flow faucets (<1.5 GPM) */
  readonly lowFlowFaucets: number;
  /** Dishwasher loads per week */
  readonly dishwasherLoadsPerWeek: number;
  /** Whether dishwasher is ENERGY STAR rated */
  readonly dishwasherIsEnergyStar: boolean;
  /** Clothes washer loads per week */
  readonly clothesWasherLoadsPerWeek: number;
  /** Whether clothes washer is ENERGY STAR rated */
  readonly clothesWasherIsEnergyStar: boolean;
  /** Hot water pipe run length in feet (to furthest fixture) */
  readonly pipeRunLengthFt: number;
  /** Whether home has a recirculating pump */
  readonly hasRecirculatingPump: boolean;
  /** Whether recirculating pump has timer/demand control */
  readonly recirculatingPumpHasTimer: boolean;
}

/**
 * Complete domestic hot water system specification.
 */
export interface DomesticHotWaterSystem {
  /** Primary water heater */
  readonly primaryWaterHeater: WaterHeater;
  /** Secondary water heater (if present) */
  readonly secondaryWaterHeater?: WaterHeater;
  /** Hot water usage patterns */
  readonly usage: HotWaterUsage;
}
