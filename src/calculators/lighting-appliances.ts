/**
 * Lighting and Appliances Calculation Module.
 *
 * Calculates energy consumption for lighting, refrigeration,
 * plug loads, and other electrical equipment.
 *
 * Assumptions:
 * - Lighting hours based on location category and season
 * - Refrigerator usage is constant (24/7 operation)
 * - Plug loads estimated from device counts and typical usage
 */

import type {
  LightingAndAppliances,
  LightingInventory,
  LightingFixture,
  ApplianceInventory,
  Refrigerator,
  ClothesDryer,
  PoolSpaEquipment,
  MiscellaneousLoads,
  LampType,
  LightingLocation,
} from '../types/lighting-appliances';
import type { UtilityRates } from '../types/audit';
import { FUEL_ENERGY_CONTENT, ENERGY_CONVERSIONS } from '../constants/energy-rates';

/**
 * Result of lighting and appliance analysis.
 */
export interface LightingApplianceAnalysisResult {
  /** Lighting analysis */
  readonly lighting: LightingAnalysis;
  /** Refrigeration analysis */
  readonly refrigeration: RefrigerationAnalysis;
  /** Dryer analysis */
  readonly dryer: DryerAnalysis | null;
  /** Pool/spa analysis */
  readonly poolSpa: PoolSpaAnalysis;
  /** Miscellaneous plug loads */
  readonly plugLoads: PlugLoadAnalysis;
  /** Total annual electricity consumption (kWh) */
  readonly totalElectricityKwh: number;
  /** Total annual gas consumption (therms) - for gas dryer */
  readonly totalGasTherms: number;
  /** Total annual cost ($) */
  readonly totalAnnualCost: number;
}

/**
 * Lighting analysis results.
 */
export interface LightingAnalysis {
  readonly totalWatts: number;
  readonly annualKwh: number;
  readonly annualCost: number;
  readonly hoursPerYear: number;
  readonly byLocation: Record<LightingLocation, { watts: number; kWh: number }>;
  readonly byLampType: Record<LampType, { count: number; watts: number; kWh: number }>;
  readonly potentialLedSavingsKwh: number;
}

/**
 * Refrigeration analysis results.
 */
export interface RefrigerationAnalysis {
  readonly unitCount: number;
  readonly totalAnnualKwh: number;
  readonly annualCost: number;
  readonly unitDetails: RefrigeratorDetail[];
}

/**
 * Individual refrigerator detail.
 */
export interface RefrigeratorDetail {
  readonly id: string;
  readonly type: string;
  readonly annualKwh: number;
  readonly estimatedAge: number;
  readonly isEnergyStar: boolean;
  readonly potentialSavingsKwh: number;
}

/**
 * Clothes dryer analysis.
 */
export interface DryerAnalysis {
  readonly annualElectricityKwh: number;
  readonly annualGasTherms: number;
  readonly annualCost: number;
  readonly loadsPerYear: number;
}

/**
 * Pool and spa analysis.
 */
export interface PoolSpaAnalysis {
  readonly poolPumpKwh: number;
  readonly poolHeaterCost: number;
  readonly hotTubKwh: number;
  readonly hotTubGasTherms: number;
  readonly totalAnnualCost: number;
}

/**
 * Miscellaneous plug load analysis.
 */
export interface PlugLoadAnalysis {
  readonly totalAnnualKwh: number;
  readonly annualCost: number;
  readonly breakdown: {
    readonly computers: number;
    readonly televisions: number;
    readonly gaming: number;
    readonly alwaysOn: number;
    readonly dehumidifiers: number;
    readonly other: number;
  };
}

/**
 * Typical daily hours of use by lighting location.
 */
const LIGHTING_HOURS_PER_DAY: Record<LightingLocation, number> = {
  interior_high_use: 4.5,      // Living rooms, kitchens
  interior_medium_use: 2.0,    // Bedrooms, bathrooms
  interior_low_use: 0.5,       // Closets, utility
  exterior: 4.0,               // Porch, security lights
} as const;

/**
 * Lamp efficacy (lumens per watt) by type.
 * Used for calculating equivalent wattages.
 */
const LAMP_EFFICACY: Record<LampType, number> = {
  incandescent: 15,
  halogen: 20,
  cfl: 60,
  led: 90,
  linear_fluorescent: 80,
} as const;

/**
 * Typical refrigerator energy use by age and type (kWh/year).
 */
const REFRIGERATOR_ENERGY_BY_AGE: Record<string, Record<string, number>> = {
  // Pre-2000 refrigerators
  pre2000: {
    top_freezer: 700,
    bottom_freezer: 750,
    side_by_side: 850,
    french_door: 800,
    chest_freezer: 400,
    upright_freezer: 600,
  },
  // 2000-2010 refrigerators
  '2000_2010': {
    top_freezer: 500,
    bottom_freezer: 550,
    side_by_side: 650,
    french_door: 600,
    chest_freezer: 300,
    upright_freezer: 450,
  },
  // 2011-2020 refrigerators
  '2011_2020': {
    top_freezer: 400,
    bottom_freezer: 450,
    side_by_side: 550,
    french_door: 500,
    chest_freezer: 200,
    upright_freezer: 350,
  },
  // Post-2020 refrigerators
  post2020: {
    top_freezer: 350,
    bottom_freezer: 400,
    side_by_side: 500,
    french_door: 450,
    chest_freezer: 150,
    upright_freezer: 300,
  },
} as const;

/**
 * ENERGY STAR refrigerator targets (kWh/year).
 */
const ENERGY_STAR_REFRIGERATOR_TARGET: Record<string, number> = {
  top_freezer: 300,
  bottom_freezer: 350,
  side_by_side: 450,
  french_door: 400,
  chest_freezer: 120,
  upright_freezer: 250,
} as const;

/**
 * Calculate annual lighting energy consumption.
 *
 * @param lighting - Lighting inventory
 * @returns Lighting analysis results
 */
export function analyzeLighting(
  lighting: LightingInventory,
  rates: UtilityRates
): LightingAnalysis {
  const byLocation: Record<LightingLocation, { watts: number; kWh: number }> = {
    interior_high_use: { watts: 0, kWh: 0 },
    interior_medium_use: { watts: 0, kWh: 0 },
    interior_low_use: { watts: 0, kWh: 0 },
    exterior: { watts: 0, kWh: 0 },
  };

  const byLampType: Record<LampType, { count: number; watts: number; kWh: number }> = {
    incandescent: { count: 0, watts: 0, kWh: 0 },
    halogen: { count: 0, watts: 0, kWh: 0 },
    cfl: { count: 0, watts: 0, kWh: 0 },
    led: { count: 0, watts: 0, kWh: 0 },
    linear_fluorescent: { count: 0, watts: 0, kWh: 0 },
  };

  let totalWatts = 0;
  let totalKwh = 0;
  let potentialLedSavingsKwh = 0;

  for (const fixture of lighting.fixtures) {
    const fixtureWatts = fixture.wattsPerLamp * fixture.lampsPerFixture * fixture.fixtureCount;
    const lampCount = fixture.lampsPerFixture * fixture.fixtureCount;

    // Determine hours of use
    let hoursPerDay = fixture.hoursPerDay ?? LIGHTING_HOURS_PER_DAY[fixture.location];

    // Adjust for controls
    if (fixture.hasOccupancySensor) {
      hoursPerDay *= 0.7; // 30% reduction from occupancy sensor
    }
    if (fixture.hasDimmer && fixture.lampType !== 'cfl') {
      hoursPerDay *= 0.9; // 10% average reduction from dimming
    }

    const hoursPerYear = hoursPerDay * 365;
    const fixtureKwh = (fixtureWatts * hoursPerYear) / 1000;

    // Update totals
    totalWatts += fixtureWatts;
    totalKwh += fixtureKwh;

    // Update by location
    byLocation[fixture.location].watts += fixtureWatts;
    byLocation[fixture.location].kWh += fixtureKwh;

    // Update by lamp type
    byLampType[fixture.lampType].count += lampCount;
    byLampType[fixture.lampType].watts += fixtureWatts;
    byLampType[fixture.lampType].kWh += fixtureKwh;

    // Calculate LED replacement savings
    if (fixture.lampType !== 'led') {
      // Calculate equivalent LED wattage
      const currentLumens = fixture.wattsPerLamp * LAMP_EFFICACY[fixture.lampType];
      const ledWatts = currentLumens / LAMP_EFFICACY.led;
      const ledFixtureWatts = ledWatts * fixture.lampsPerFixture * fixture.fixtureCount;
      const ledKwh = (ledFixtureWatts * hoursPerYear) / 1000;
      potentialLedSavingsKwh += fixtureKwh - ledKwh;
    }
  }

  const annualCost = totalKwh * rates.electricityRateDollarPerKwh;

  return {
    totalWatts,
    annualKwh: totalKwh,
    annualCost,
    hoursPerYear: totalWatts > 0 ? (totalKwh * 1000) / totalWatts : 0,
    byLocation,
    byLampType,
    potentialLedSavingsKwh,
  };
}

/**
 * Calculate refrigerator annual energy use.
 *
 * @param fridge - Refrigerator specification
 * @returns Annual energy use in kWh
 */
export function calculateRefrigeratorEnergy(fridge: Refrigerator): number {
  // If annual kWh is provided, use it
  if (fridge.annualKwh !== undefined) {
    let adjustedKwh = fridge.annualKwh;

    // Adjust for location (garage units use more energy)
    if (fridge.location === 'garage') {
      adjustedKwh *= 1.15; // 15% more due to temperature extremes
    } else if (fridge.location === 'basement') {
      adjustedKwh *= 1.05; // 5% more in cooler space
    }

    return adjustedKwh;
  }

  // Estimate based on age and type
  const currentYear = new Date().getFullYear();
  const age = currentYear - fridge.yearManufactured;
  let ageCategory: string;

  if (fridge.yearManufactured < 2000) {
    ageCategory = 'pre2000';
  } else if (fridge.yearManufactured < 2011) {
    ageCategory = '2000_2010';
  } else if (fridge.yearManufactured < 2021) {
    ageCategory = '2011_2020';
  } else {
    ageCategory = 'post2020';
  }

  let baseKwh = REFRIGERATOR_ENERGY_BY_AGE[ageCategory]?.[fridge.type] ?? 500;

  // Adjust for size (larger than average)
  if (fridge.type !== 'chest_freezer' && fridge.type !== 'upright_freezer') {
    if (fridge.volumeCuFt > 25) {
      baseKwh *= 1.1;
    } else if (fridge.volumeCuFt < 18) {
      baseKwh *= 0.9;
    }
  }

  // ENERGY STAR models use less
  if (fridge.isEnergyStar) {
    baseKwh *= 0.9;
  }

  // Location adjustment
  if (fridge.location === 'garage') {
    baseKwh *= 1.15;
  } else if (fridge.location === 'basement') {
    baseKwh *= 1.05;
  }

  // Age degradation (efficiency drops ~1% per year after 10 years)
  if (age > 10) {
    baseKwh *= 1 + ((age - 10) * 0.01);
  }

  return baseKwh;
}

/**
 * Analyze refrigeration equipment.
 *
 * @param refrigerators - Array of refrigerators
 * @param rates - Utility rates
 * @returns Refrigeration analysis
 */
export function analyzeRefrigeration(
  refrigerators: readonly Refrigerator[],
  rates: UtilityRates
): RefrigerationAnalysis {
  const unitDetails: RefrigeratorDetail[] = [];
  let totalAnnualKwh = 0;

  for (const fridge of refrigerators) {
    const annualKwh = calculateRefrigeratorEnergy(fridge);
    const age = new Date().getFullYear() - fridge.yearManufactured;

    // Calculate potential savings from ENERGY STAR replacement
    const targetKwh = ENERGY_STAR_REFRIGERATOR_TARGET[fridge.type] ?? 350;
    const potentialSavingsKwh = Math.max(0, annualKwh - targetKwh);

    unitDetails.push({
      id: fridge.id,
      type: fridge.type,
      annualKwh,
      estimatedAge: age,
      isEnergyStar: fridge.isEnergyStar,
      potentialSavingsKwh,
    });

    totalAnnualKwh += annualKwh;
  }

  return {
    unitCount: refrigerators.length,
    totalAnnualKwh,
    annualCost: totalAnnualKwh * rates.electricityRateDollarPerKwh,
    unitDetails,
  };
}

/**
 * Analyze clothes dryer energy use.
 *
 * @param dryer - Clothes dryer specification
 * @param rates - Utility rates
 * @returns Dryer analysis or null if no dryer
 */
export function analyzeDryer(
  dryer: ClothesDryer | undefined,
  rates: UtilityRates
): DryerAnalysis | null {
  if (dryer === undefined) {
    return null;
  }

  const loadsPerYear = dryer.loadsPerWeek * 52;

  // Energy per load varies by type and efficiency
  // Standard electric dryer: ~3.0 kWh per load
  // Heat pump dryer: ~1.5 kWh per load
  // Gas dryer: ~0.3 therms per load
  let electricKwhPerLoad: number;
  let gasThermsPerLoad = 0;

  if (dryer.fuelType === 'electricity') {
    if (dryer.type === 'heat_pump') {
      electricKwhPerLoad = 1.5;
    } else if (dryer.isEnergyStar) {
      electricKwhPerLoad = 2.5;
    } else {
      electricKwhPerLoad = 3.0;
    }

    // Older dryers less efficient
    const age = new Date().getFullYear() - dryer.yearManufactured;
    if (age > 10) {
      electricKwhPerLoad *= 1.1;
    }
  } else {
    // Gas dryer
    gasThermsPerLoad = dryer.isEnergyStar ? 0.25 : 0.30;
    electricKwhPerLoad = 0.3; // Motor and controls
  }

  const annualElectricityKwh = electricKwhPerLoad * loadsPerYear;
  const annualGasTherms = gasThermsPerLoad * loadsPerYear;

  const annualCost = (annualElectricityKwh * rates.electricityRateDollarPerKwh) +
    (annualGasTherms * (rates.naturalGasRateDollarPerTherm ?? 1.80));

  return {
    annualElectricityKwh,
    annualGasTherms,
    annualCost,
    loadsPerYear,
  };
}

/**
 * Analyze pool and spa equipment.
 *
 * @param poolSpa - Pool/spa equipment specification
 * @param rates - Utility rates
 * @returns Pool/spa analysis
 */
export function analyzePoolSpa(
  poolSpa: PoolSpaEquipment,
  rates: UtilityRates
): PoolSpaAnalysis {
  let poolPumpKwh = 0;
  let poolHeaterCost = 0;
  let hotTubKwh = 0;
  let hotTubGasTherms = 0;

  // Pool pump energy
  if (poolSpa.hasPool && poolSpa.poolPumpHp !== undefined) {
    // Convert HP to watts (1 HP = 746 watts)
    const pumpWatts = poolSpa.poolPumpHp * 746;

    // Variable speed pumps run at lower speed most of time
    const effectiveWatts = poolSpa.isVariableSpeedPump ? pumpWatts * 0.4 : pumpWatts;

    // Seasonal operation (approximately May-September in CT)
    const seasonDays = 150;
    const hoursPerYear = poolSpa.pumpHoursPerDay * seasonDays;

    poolPumpKwh = (effectiveWatts * hoursPerYear) / 1000;
  }

  // Pool heater (seasonal use)
  if (poolSpa.hasPoolHeater && poolSpa.poolHeaterFuel) {
    // Estimate based on typical pool heating (warming from ~70 to 80°F)
    // Rough estimate: 15 therms/month for 4 months for gas heater
    // Heat pump: ~400 kWh/month
    const heatingMonths = 4;

    switch (poolSpa.poolHeaterFuel) {
      case 'natural_gas':
        const gasTherms = 15 * heatingMonths;
        poolHeaterCost = gasTherms * (rates.naturalGasRateDollarPerTherm ?? 1.80);
        break;
      case 'propane':
        const propaneGallons = 15 * heatingMonths; // Similar to therms
        poolHeaterCost = propaneGallons * (rates.propanePricePerGallon ?? 3.25);
        break;
      case 'heat_pump':
        const hpKwh = 400 * heatingMonths;
        poolPumpKwh += hpKwh; // Add to pool electricity
        break;
      case 'solar':
        // Minimal energy cost, maybe small pump
        poolPumpKwh += 50;
        break;
    }
  }

  // Hot tub/spa
  if (poolSpa.hasHotTub) {
    // Hot tub energy use varies significantly by insulation, cover, and use
    // Well-insulated with good cover: ~200 kWh/month
    // Poor cover: ~400 kWh/month
    let monthlyKwh: number;

    switch (poolSpa.hotTubCoverCondition) {
      case 'good':
        monthlyKwh = 200;
        break;
      case 'fair':
        monthlyKwh = 300;
        break;
      case 'poor':
        monthlyKwh = 400;
        break;
      case 'none':
        monthlyKwh = 500;
        break;
      default:
        monthlyKwh = 300;
    }

    // Year-round operation
    if (poolSpa.hotTubHeaterType === 'electric') {
      hotTubKwh = monthlyKwh * 12;
    } else {
      // Gas hot tub - convert to therms
      // Roughly 3 therms equivalent per 100 kWh
      hotTubGasTherms = (monthlyKwh / 100) * 3 * 12;
    }
  }

  const totalAnnualCost =
    (poolPumpKwh + hotTubKwh) * rates.electricityRateDollarPerKwh +
    hotTubGasTherms * (rates.naturalGasRateDollarPerTherm ?? 1.80) +
    poolHeaterCost;

  return {
    poolPumpKwh,
    poolHeaterCost,
    hotTubKwh,
    hotTubGasTherms,
    totalAnnualCost,
  };
}

/**
 * Analyze miscellaneous plug loads.
 *
 * @param miscLoads - Miscellaneous loads specification
 * @param rates - Utility rates
 * @returns Plug load analysis
 */
export function analyzeMiscLoads(
  miscLoads: MiscellaneousLoads,
  rates: UtilityRates
): PlugLoadAnalysis {
  const breakdown = {
    computers: 0,
    televisions: 0,
    gaming: 0,
    alwaysOn: 0,
    dehumidifiers: 0,
    other: 0,
  };

  // Desktop computers
  // Active: 100W, 4 hrs/day; Sleep: 5W, 20 hrs/day
  const computerKwhPerYear = miscLoads.desktopComputers *
    ((100 * 4 + 5 * 20) * 365 / 1000);
  breakdown.computers = computerKwhPerYear;

  // Televisions
  // Size-dependent: small 50W, medium 100W, large 150W
  // Average 5 hours/day active, 19 hours standby at 1W
  const tvWatts = miscLoads.averageTvSize === 'small' ? 50 :
    (miscLoads.averageTvSize === 'medium' ? 100 : 150);
  const tvKwhPerYear = miscLoads.televisions *
    ((tvWatts * 5 + 1 * 19) * 365 / 1000);
  breakdown.televisions = tvKwhPerYear;

  // Gaming consoles
  // Active: 150W average, 2 hrs/day; Standby: 10W, 22 hrs/day
  const gamingKwhPerYear = miscLoads.gamingConsoles *
    ((150 * 2 + 10 * 22) * 365 / 1000);
  breakdown.gaming = gamingKwhPerYear;

  // Always-on devices (routers, DVRs, etc.)
  // Estimate 5W average per device, 24/7
  if (miscLoads.hasAlwaysOnDevices) {
    // Base load: router + modem + maybe DVR = ~25W constant
    const alwaysOnKwh = 25 * 24 * 365 / 1000;
    // Smart devices add ~2W each
    const smartDeviceKwh = miscLoads.smartDeviceCount * 2 * 24 * 365 / 1000;
    breakdown.alwaysOn = alwaysOnKwh + smartDeviceKwh;
  }

  // Dehumidifiers
  // Average 500W when running, typically 12 hrs/day for 6 months
  const dehumidifierKwh = miscLoads.dehumidifiers *
    (miscLoads.dehumidifiersEnergyStar ? 400 : 500) * 12 * 180 / 1000;
  breakdown.dehumidifiers = dehumidifierKwh;

  // Other loads (portable heaters, fans, etc.)
  // Portable space heaters: 1500W, assume 4 hrs/day for 60 days
  const spaceHeaterKwh = miscLoads.portableSpaceHeaters * 1500 * 4 * 60 / 1000;
  // Window fans: 50W, 8 hrs/day for 60 days
  const fanKwh = miscLoads.windowFans * 50 * 8 * 60 / 1000;
  // Whole house fan: 300W, 4 hrs/day for 60 days
  const wholeHouseFanKwh = miscLoads.hasWholeHouseFan ? (300 * 4 * 60 / 1000) : 0;

  breakdown.other = spaceHeaterKwh + fanKwh + wholeHouseFanKwh;

  const totalAnnualKwh = Object.values(breakdown).reduce((a, b) => a + b, 0);

  return {
    totalAnnualKwh,
    annualCost: totalAnnualKwh * rates.electricityRateDollarPerKwh,
    breakdown,
  };
}

/**
 * Perform complete lighting and appliance analysis.
 *
 * @param data - Lighting and appliances data
 * @param rates - Utility rates
 * @returns Complete analysis results
 */
export function analyzeLightingAndAppliances(
  data: LightingAndAppliances,
  rates: UtilityRates
): LightingApplianceAnalysisResult {
  const lighting = analyzeLighting(data.lighting, rates);
  const refrigeration = analyzeRefrigeration(data.appliances.refrigerators, rates);
  const dryer = analyzeDryer(data.appliances.clothesDryer, rates);
  const poolSpa = analyzePoolSpa(data.appliances.poolSpa, rates);
  const plugLoads = analyzeMiscLoads(data.appliances.miscLoads, rates);

  const totalElectricityKwh =
    lighting.annualKwh +
    refrigeration.totalAnnualKwh +
    (dryer?.annualElectricityKwh ?? 0) +
    poolSpa.poolPumpKwh +
    poolSpa.hotTubKwh +
    plugLoads.totalAnnualKwh;

  const totalGasTherms =
    (dryer?.annualGasTherms ?? 0) +
    poolSpa.hotTubGasTherms;

  const totalAnnualCost =
    lighting.annualCost +
    refrigeration.annualCost +
    (dryer?.annualCost ?? 0) +
    poolSpa.totalAnnualCost +
    plugLoads.annualCost;

  return {
    lighting,
    refrigeration,
    dryer,
    poolSpa,
    plugLoads,
    totalElectricityKwh,
    totalGasTherms,
    totalAnnualCost,
  };
}

/**
 * Calculate LED retrofit savings.
 *
 * @param lighting - Current lighting inventory
 * @param rates - Utility rates
 * @returns Annual savings in kWh and dollars
 */
export function calculateLedRetrofitSavings(
  lighting: LightingInventory,
  rates: UtilityRates
): { kwhSavings: number; costSavings: number; bulbsToReplace: number } {
  let kwhSavings = 0;
  let bulbsToReplace = 0;

  for (const fixture of lighting.fixtures) {
    if (fixture.lampType === 'led') {
      continue; // Already LED
    }

    const lampCount = fixture.lampsPerFixture * fixture.fixtureCount;
    bulbsToReplace += lampCount;

    // Calculate current consumption
    const hoursPerDay = fixture.hoursPerDay ?? LIGHTING_HOURS_PER_DAY[fixture.location];
    const hoursPerYear = hoursPerDay * 365;
    const currentWatts = fixture.wattsPerLamp * fixture.lampsPerFixture * fixture.fixtureCount;
    const currentKwh = (currentWatts * hoursPerYear) / 1000;

    // Calculate LED equivalent
    const currentLumens = fixture.wattsPerLamp * LAMP_EFFICACY[fixture.lampType];
    const ledWatts = currentLumens / LAMP_EFFICACY.led;
    const ledTotalWatts = ledWatts * fixture.lampsPerFixture * fixture.fixtureCount;
    const ledKwh = (ledTotalWatts * hoursPerYear) / 1000;

    kwhSavings += currentKwh - ledKwh;
  }

  return {
    kwhSavings,
    costSavings: kwhSavings * rates.electricityRateDollarPerKwh,
    bulbsToReplace,
  };
}
