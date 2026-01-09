/**
 * HVAC (Heating, Ventilation, and Air Conditioning) type definitions.
 * These types represent mechanical systems for heating and cooling.
 */

/**
 * Fuel types available in Connecticut for heating.
 */
export type FuelType =
  | 'electricity'      // Electric resistance or heat pump
  | 'natural_gas'      // Natural gas (pipeline)
  | 'propane'          // Propane/LPG
  | 'heating_oil'      // #2 heating oil
  | 'wood'             // Cord wood
  | 'wood_pellets';    // Wood pellets

/**
 * Heating system types commonly found in residential applications.
 */
export type HeatingSystemType =
  | 'furnace_gas'           // Gas-fired forced air furnace
  | 'furnace_oil'           // Oil-fired forced air furnace
  | 'furnace_propane'       // Propane forced air furnace
  | 'boiler_gas'            // Gas-fired hydronic boiler
  | 'boiler_oil'            // Oil-fired hydronic boiler
  | 'boiler_propane'        // Propane hydronic boiler
  | 'heat_pump_air_source'  // Air-source heat pump
  | 'heat_pump_ground'      // Ground-source/geothermal heat pump
  | 'heat_pump_mini_split'  // Ductless mini-split heat pump
  | 'electric_resistance'   // Electric baseboard/resistance
  | 'wood_stove'            // Wood-burning stove
  | 'pellet_stove';         // Pellet stove

/**
 * Heat distribution system types.
 */
export type DistributionType =
  | 'forced_air'      // Forced air ductwork
  | 'hydronic_baseboard' // Hot water baseboard
  | 'hydronic_radiant'   // Radiant floor heating
  | 'steam_radiator'     // Steam radiators
  | 'mini_split'         // Ductless mini-split
  | 'direct'             // Direct (no distribution, e.g., baseboard)
  | 'none';              // No distribution system

/**
 * Cooling system types.
 */
export type CoolingSystemType =
  | 'central_ac'            // Central air conditioning
  | 'heat_pump_central'     // Heat pump (central, ducted)
  | 'heat_pump_mini_split'  // Ductless mini-split
  | 'window_unit'           // Window AC units
  | 'evaporative'           // Evaporative cooler
  | 'none';                 // No mechanical cooling

/**
 * Duct location affects heat loss/gain.
 */
export type DuctLocation =
  | 'conditioned_space'  // Within conditioned envelope
  | 'attic'              // In unconditioned attic
  | 'basement'           // In unconditioned basement
  | 'crawlspace'         // In crawlspace
  | 'garage';            // In attached garage

/**
 * Duct insulation levels.
 */
export type DuctInsulation =
  | 'none'      // Uninsulated ducts
  | 'r4'        // R-4 duct wrap
  | 'r6'        // R-6 duct wrap
  | 'r8';       // R-8 duct wrap

/**
 * Duct sealing condition.
 */
export type DuctSealingCondition =
  | 'sealed'    // Properly sealed with mastic
  | 'partial'   // Some sealing, visible gaps
  | 'unsealed'; // No sealing, significant leakage

/**
 * Thermostat type affects operational efficiency.
 */
export type ThermostatType =
  | 'manual'        // Non-programmable manual
  | 'programmable'  // Basic programmable
  | 'smart';        // Smart/learning thermostat

/**
 * Ductwork specification.
 */
export interface DuctworkSpec {
  /** Primary location of supply ducts */
  readonly supplyLocation: DuctLocation;
  /** Primary location of return ducts */
  readonly returnLocation: DuctLocation;
  /** Duct insulation level */
  readonly insulation: DuctInsulation;
  /** Duct sealing condition */
  readonly sealingCondition: DuctSealingCondition;
  /** Estimated total duct surface area in sq ft (if known) */
  readonly surfaceAreaSqFt?: number;
  /** Measured duct leakage as % of system airflow (from blower door test) */
  readonly measuredLeakagePercent?: number;
}

/**
 * Heating system specification.
 */
export interface HeatingSystem {
  /** Unique identifier */
  readonly id: string;
  /** System type */
  readonly systemType: HeatingSystemType;
  /** Fuel type */
  readonly fuelType: FuelType;
  /** Rated input capacity in BTU/hr */
  readonly inputCapacityBtu: number;
  /** Rated output capacity in BTU/hr */
  readonly outputCapacityBtu: number;
  /**
   * Efficiency rating:
   * - AFUE for furnaces/boilers (0-100)
   * - HSPF for heat pumps (BTU/Wh, typically 7-14)
   * - COP for ground-source heat pumps (typically 3-5)
   */
  readonly efficiencyRating: number;
  /** Type of efficiency rating */
  readonly efficiencyType: 'afue' | 'hspf' | 'hspf2' | 'cop';
  /** Distribution system type */
  readonly distributionType: DistributionType;
  /** Ductwork specification (if applicable) */
  readonly ductwork: DuctworkSpec | null;
  /** Year of installation */
  readonly yearInstalled: number;
  /** Manufacturer (optional) */
  readonly manufacturer?: string;
  /** Model number (optional) */
  readonly modelNumber?: string;
  /** Estimated percentage of heating load served (0-100) */
  readonly loadPercentage: number;
}

/**
 * Cooling system specification.
 */
export interface CoolingSystem {
  /** Unique identifier */
  readonly id: string;
  /** System type */
  readonly systemType: CoolingSystemType;
  /** Rated cooling capacity in BTU/hr */
  readonly capacityBtu: number;
  /**
   * Efficiency rating:
   * - SEER for central AC (BTU/Wh, typically 13-25)
   * - EER for window units (BTU/Wh, typically 8-12)
   */
  readonly efficiencyRating: number;
  /** Type of efficiency rating */
  readonly efficiencyType: 'seer' | 'seer2' | 'eer';
  /** Whether shares ductwork with heating system */
  readonly sharedDuctwork: boolean;
  /** Reference to heating system ID if shared */
  readonly sharedHeatingSystemId?: string;
  /** Year of installation */
  readonly yearInstalled: number;
  /** Number of units (for window units) */
  readonly quantity: number;
  /** Estimated percentage of cooling load served (0-100) */
  readonly loadPercentage: number;
}

/**
 * Thermostat specification.
 */
export interface Thermostat {
  /** Thermostat type */
  readonly type: ThermostatType;
  /** Whether currently programmed/in use */
  readonly isProgrammed: boolean;
  /** Heating setpoint during occupied hours (°F) */
  readonly heatingSetpointOccupied: number;
  /** Heating setpoint during unoccupied/setback hours (°F) */
  readonly heatingSetpointSetback: number;
  /** Cooling setpoint during occupied hours (°F) */
  readonly coolingSetpointOccupied: number;
  /** Cooling setpoint during unoccupied/setup hours (°F) */
  readonly coolingSetpointSetup: number;
  /** Hours per day of setback/setup (if programmable) */
  readonly setbackHoursPerDay: number;
}

/**
 * Ventilation system specification.
 */
export interface VentilationSystem {
  /** Whether mechanical ventilation exists */
  readonly hasMechanicalVentilation: boolean;
  /** Type of ventilation system */
  readonly type?: 'exhaust_only' | 'supply_only' | 'balanced' | 'erv' | 'hrv';
  /** Airflow rate in CFM */
  readonly airflowCfm?: number;
  /** Heat/energy recovery efficiency (for HRV/ERV, 0-100) */
  readonly recoveryEfficiency?: number;
}

/**
 * Complete HVAC system specification for a home.
 */
export interface HVACSystem {
  /** Primary and secondary heating systems */
  readonly heatingSystems: readonly HeatingSystem[];
  /** Cooling systems (may be empty) */
  readonly coolingSystems: readonly CoolingSystem[];
  /** Thermostat configuration */
  readonly thermostat: Thermostat;
  /** Ventilation system (if present) */
  readonly ventilation: VentilationSystem;
}
