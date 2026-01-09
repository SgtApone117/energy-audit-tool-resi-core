/**
 * Lighting and appliance type definitions.
 * These types represent electrical loads in the home.
 */

/**
 * Lamp/bulb technology types.
 */
export type LampType =
  | 'incandescent'      // Traditional incandescent
  | 'halogen'           // Halogen incandescent
  | 'cfl'               // Compact fluorescent
  | 'led'               // LED
  | 'linear_fluorescent'; // T8/T12 linear fluorescent

/**
 * Lighting fixture location for usage estimation.
 */
export type LightingLocation =
  | 'interior_high_use'   // Living areas, kitchens (4+ hrs/day)
  | 'interior_medium_use' // Bedrooms, bathrooms (1-4 hrs/day)
  | 'interior_low_use'    // Closets, utility (<1 hr/day)
  | 'exterior';           // Outdoor lighting

/**
 * Individual lighting fixture or bulb group.
 */
export interface LightingFixture {
  /** Unique identifier */
  readonly id: string;
  /** Location category */
  readonly location: LightingLocation;
  /** Lamp technology */
  readonly lampType: LampType;
  /** Wattage per lamp */
  readonly wattsPerLamp: number;
  /** Number of lamps in fixture */
  readonly lampsPerFixture: number;
  /** Number of fixtures of this type */
  readonly fixtureCount: number;
  /** Average hours of use per day (if known, overrides location estimate) */
  readonly hoursPerDay?: number;
  /** Whether fixture is on a dimmer */
  readonly hasDimmer: boolean;
  /** Whether fixture has occupancy sensor */
  readonly hasOccupancySensor: boolean;
}

/**
 * Summary of lighting inventory.
 */
export interface LightingInventory {
  /** All lighting fixtures */
  readonly fixtures: readonly LightingFixture[];
  /** Total number of light bulbs in home */
  readonly totalLampCount: number;
  /** Percentage of lamps that are LED */
  readonly percentLed: number;
  /** Percentage of lamps that are CFL */
  readonly percentCfl: number;
  /** Percentage of lamps that are incandescent/halogen */
  readonly percentIncandescent: number;
}

/**
 * Refrigerator/freezer specification.
 */
export interface Refrigerator {
  /** Unique identifier */
  readonly id: string;
  /** Configuration type */
  readonly type: 'top_freezer' | 'bottom_freezer' | 'side_by_side' | 'french_door' | 'chest_freezer' | 'upright_freezer';
  /** Whether ENERGY STAR rated */
  readonly isEnergyStar: boolean;
  /** Total volume in cubic feet */
  readonly volumeCuFt: number;
  /** Year manufactured/installed */
  readonly yearManufactured: number;
  /** Annual energy use in kWh (from label or estimated) */
  readonly annualKwh?: number;
  /** Location (garage units use more energy) */
  readonly location: 'conditioned' | 'garage' | 'basement';
}

/**
 * Clothes dryer specification.
 */
export interface ClothesDryer {
  /** Fuel type */
  readonly fuelType: 'electricity' | 'natural_gas' | 'propane';
  /** Whether vented or heat pump (ventless) */
  readonly type: 'vented' | 'heat_pump';
  /** Whether ENERGY STAR rated */
  readonly isEnergyStar: boolean;
  /** Combined Energy Factor (CEF) if known */
  readonly cef?: number;
  /** Loads per week */
  readonly loadsPerWeek: number;
  /** Year manufactured */
  readonly yearManufactured: number;
}

/**
 * Pool/spa equipment (significant energy users).
 */
export interface PoolSpaEquipment {
  /** Whether home has a pool */
  readonly hasPool: boolean;
  /** Pool pump horsepower */
  readonly poolPumpHp?: number;
  /** Whether pool pump is variable speed */
  readonly isVariableSpeedPump: boolean;
  /** Hours per day pump operates */
  readonly pumpHoursPerDay: number;
  /** Whether pool is heated */
  readonly hasPoolHeater: boolean;
  /** Pool heater fuel type */
  readonly poolHeaterFuel?: 'natural_gas' | 'propane' | 'heat_pump' | 'solar';
  /** Whether home has a hot tub/spa */
  readonly hasHotTub: boolean;
  /** Hot tub capacity in gallons */
  readonly hotTubGallons?: number;
  /** Hot tub heater type */
  readonly hotTubHeaterType?: 'electric' | 'natural_gas' | 'propane';
  /** Hot tub cover condition */
  readonly hotTubCoverCondition?: 'good' | 'fair' | 'poor' | 'none';
}

/**
 * Miscellaneous plug loads and appliances.
 */
export interface MiscellaneousLoads {
  /** Number of desktop computers */
  readonly desktopComputers: number;
  /** Number of TVs (estimate average wattage) */
  readonly televisions: number;
  /** Average TV size category */
  readonly averageTvSize: 'small' | 'medium' | 'large';
  /** Number of gaming consoles */
  readonly gamingConsoles: number;
  /** Whether home has always-on devices (routers, DVRs, etc.) */
  readonly hasAlwaysOnDevices: boolean;
  /** Estimated number of smart/connected devices */
  readonly smartDeviceCount: number;
  /** Number of dehumidifiers */
  readonly dehumidifiers: number;
  /** Whether dehumidifiers are ENERGY STAR */
  readonly dehumidifiersEnergyStar: boolean;
  /** Number of portable space heaters regularly used */
  readonly portableSpaceHeaters: number;
  /** Number of window fans regularly used for cooling */
  readonly windowFans: number;
  /** Whole house fan present */
  readonly hasWholeHouseFan: boolean;
}

/**
 * Complete appliance and plug load inventory.
 */
export interface ApplianceInventory {
  /** Refrigerators and freezers */
  readonly refrigerators: readonly Refrigerator[];
  /** Clothes dryer (if present) */
  readonly clothesDryer?: ClothesDryer;
  /** Pool and spa equipment */
  readonly poolSpa: PoolSpaEquipment;
  /** Miscellaneous plug loads */
  readonly miscLoads: MiscellaneousLoads;
}

/**
 * Complete lighting and appliance system.
 */
export interface LightingAndAppliances {
  /** Lighting inventory */
  readonly lighting: LightingInventory;
  /** Appliance inventory */
  readonly appliances: ApplianceInventory;
}
