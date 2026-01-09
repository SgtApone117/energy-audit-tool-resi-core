/**
 * Water Heating Calculation Module.
 *
 * Calculates domestic hot water (DHW) energy consumption based on
 * equipment efficiency, usage patterns, and distribution losses.
 *
 * Assumptions:
 * - Cold water inlet temperature varies seasonally (45-70°F in CT)
 * - Hot water delivery temperature typically 120°F
 * - Usage varies by household size and fixtures
 */

import type {
  DomesticHotWaterSystem,
  WaterHeater,
  HotWaterUsage,
  WaterHeaterType,
} from '../types/water-heating';
import type { FuelType } from '../types/hvac';
import type { UtilityRates } from '../types/audit';
import {
  DHW_DISTRIBUTION_EFFICIENCY,
  WATER_HEATER_STANDBY_WATTS,
} from '../constants/equipment-efficiency';
import {
  FUEL_ENERGY_CONTENT,
  ENERGY_CONVERSIONS,
} from '../constants/energy-rates';

/**
 * Result of water heating analysis.
 */
export interface WaterHeatingAnalysisResult {
  /** Daily hot water usage in gallons */
  readonly dailyUsageGallons: number;
  /** Annual hot water usage in gallons */
  readonly annualUsageGallons: number;
  /** Annual energy delivered to water (BTU) */
  readonly annualEnergyDeliveredBtu: number;
  /** Annual energy consumed by water heater(s) */
  readonly annualConsumption: WaterHeaterConsumption;
  /** Annual cost for water heating ($) */
  readonly annualCost: number;
  /** System efficiency metrics */
  readonly efficiencyMetrics: WaterHeatingEfficiencyMetrics;
  /** Water heater details */
  readonly heaterDetails: WaterHeaterAnalysis[];
}

/**
 * Water heater energy consumption breakdown.
 */
export interface WaterHeaterConsumption {
  readonly electricityKwh: number;
  readonly naturalGasTherms: number;
  readonly propaneGallons: number;
  readonly heatingOilGallons: number;
  readonly totalMmbtu: number;
}

/**
 * Water heating efficiency metrics.
 */
export interface WaterHeatingEfficiencyMetrics {
  /** Combined equipment efficiency */
  readonly equipmentEfficiency: number;
  /** Distribution efficiency (pipe losses, etc.) */
  readonly distributionEfficiency: number;
  /** Overall system efficiency */
  readonly systemEfficiency: number;
  /** Recovery efficiency */
  readonly recoveryEfficiency: number;
}

/**
 * Individual water heater analysis.
 */
export interface WaterHeaterAnalysis {
  readonly heaterId: string;
  readonly type: WaterHeaterType;
  readonly fuelType: FuelType;
  readonly ratedEfficiency: number;
  readonly effectiveEfficiency: number;
  readonly annualEnergyDelivered: number;  // BTU to water
  readonly annualEnergyConsumed: number;   // BTU of fuel
  readonly annualFuelConsumption: number;
  readonly fuelUnit: string;
  readonly standbyLossKwh: number;
  readonly annualCost: number;
}

/**
 * Constants for water heating calculations.
 */
const WATER_HEATING_CONSTANTS = {
  /** Specific heat of water (BTU per lb·°F) */
  specificHeat: 1.0,
  /** Weight of water (lb per gallon) */
  waterDensity: 8.33,
  /** BTU to heat 1 gallon of water 1°F */
  btuPerGallonPerDegree: 8.33,
  /** Typical hot water delivery temperature (°F) */
  hotWaterTemp: 120,
  /** Annual average cold water inlet temperature in CT (°F) */
  avgColdWaterTemp: 55,
  /** Summer cold water temp (°F) */
  summerColdWaterTemp: 70,
  /** Winter cold water temp (°F) */
  winterColdWaterTemp: 45,
  /** Base hot water usage (gallons per person per day) */
  baseUsagePerPerson: 20,
} as const;

/**
 * Fixture flow rates (gallons per minute).
 */
const FIXTURE_FLOW_RATES = {
  standardShowerhead: 2.5,
  lowFlowShowerhead: 1.5,
  standardFaucet: 2.2,
  lowFlowFaucet: 1.0,
} as const;

/**
 * Calculate daily hot water usage based on household characteristics.
 *
 * @param usage - Hot water usage patterns
 * @returns Daily hot water usage in gallons
 */
export function calculateDailyHotWaterUsage(usage: HotWaterUsage): number {
  // Base usage per person
  let dailyGallons = usage.occupants * usage.gallonsPerDayPerPerson;

  // Adjust for fixture efficiency
  // Standard showerhead: ~17 gal/shower, low-flow: ~10 gal/shower
  // Assume 0.7 showers per person per day
  const showersPerDay = usage.occupants * 0.7;
  const standardShowerGallons = 17;
  const lowFlowShowerGallons = 10;

  if (usage.lowFlowShowerheads > 0 && usage.standardShowerheads > 0) {
    const lowFlowRatio = usage.lowFlowShowerheads /
      (usage.lowFlowShowerheads + usage.standardShowerheads);
    const avgShowerGallons = (lowFlowShowerGallons * lowFlowRatio) +
      (standardShowerGallons * (1 - lowFlowRatio));
    // Adjust base usage for shower efficiency
    const showerAdjustment = showersPerDay * (standardShowerGallons - avgShowerGallons);
    dailyGallons -= showerAdjustment;
  } else if (usage.lowFlowShowerheads > 0) {
    const showerAdjustment = showersPerDay * (standardShowerGallons - lowFlowShowerGallons);
    dailyGallons -= showerAdjustment;
  }

  // Adjust for faucet efficiency
  // Assume 4 gallons per person per day from faucets
  if (usage.lowFlowFaucets > 0 && usage.standardFaucets > 0) {
    const lowFlowRatio = usage.lowFlowFaucets /
      (usage.lowFlowFaucets + usage.standardFaucets);
    const savingsRatio = 0.55; // Low-flow saves ~45%
    const faucetSavings = usage.occupants * 4 * lowFlowRatio * (1 - savingsRatio);
    dailyGallons -= faucetSavings;
  } else if (usage.lowFlowFaucets > 0) {
    dailyGallons -= usage.occupants * 4 * 0.45;
  }

  // Add dishwasher usage
  // Standard: 6 gallons hot water per load, ENERGY STAR: 4 gallons
  const dishwasherGallonsPerLoad = usage.dishwasherIsEnergyStar ? 4 : 6;
  dailyGallons += (usage.dishwasherLoadsPerWeek * dishwasherGallonsPerLoad) / 7;

  // Add clothes washer hot water usage
  // Standard: 15 gallons hot per load (warm wash), ENERGY STAR: 10 gallons
  const washerGallonsPerLoad = usage.clothesWasherIsEnergyStar ? 10 : 15;
  // Assume 50% of loads use warm/hot water
  dailyGallons += (usage.clothesWasherLoadsPerWeek * washerGallonsPerLoad * 0.5) / 7;

  return Math.max(dailyGallons, usage.occupants * 10); // Minimum 10 gal/person/day
}

/**
 * Calculate distribution efficiency based on system characteristics.
 *
 * @param usage - Hot water usage patterns
 * @param waterHeater - Primary water heater
 * @returns Distribution efficiency as fraction (0-1)
 */
export function calculateDistributionEfficiency(
  usage: HotWaterUsage,
  waterHeater: WaterHeater
): number {
  let efficiency: number;

  // Base efficiency on pipe insulation
  if (waterHeater.hasPipeInsulation) {
    efficiency = DHW_DISTRIBUTION_EFFICIENCY.wellInsulated;
  } else if (usage.pipeRunLengthFt > 50) {
    efficiency = DHW_DISTRIBUTION_EFFICIENCY.poor;
  } else {
    efficiency = DHW_DISTRIBUTION_EFFICIENCY.typical;
  }

  // Adjust for recirculating pump
  if (usage.hasRecirculatingPump) {
    if (usage.recirculatingPumpHasTimer) {
      efficiency = Math.max(efficiency, DHW_DISTRIBUTION_EFFICIENCY.withDemandRecirc);
    } else {
      // Continuous recirc increases losses
      efficiency = Math.min(efficiency, DHW_DISTRIBUTION_EFFICIENCY.withRecircPump);
    }
  }

  // Penalty for long pipe runs
  if (usage.pipeRunLengthFt > 75) {
    efficiency *= 0.95;
  }

  return efficiency;
}

/**
 * Calculate water heater recovery efficiency.
 *
 * @param waterHeater - Water heater specification
 * @returns Recovery efficiency as fraction (0-1)
 */
export function calculateRecoveryEfficiency(waterHeater: WaterHeater): number {
  // Use rated efficiency, adjusting for type
  let efficiency = waterHeater.efficiencyRating;

  // UEF already accounts for standby losses
  // For EF ratings, no adjustment needed for recovery efficiency
  // Heat pump water heaters have very high recovery efficiency

  // Age degradation
  const age = new Date().getFullYear() - waterHeater.yearInstalled;
  if (age > 10) {
    efficiency *= 0.95; // 5% degradation after 10 years
  }
  if (age > 15) {
    efficiency *= 0.95; // Additional 5% after 15 years
  }

  return efficiency;
}

/**
 * Calculate annual standby losses for storage water heaters.
 *
 * @param waterHeater - Water heater specification
 * @returns Annual standby energy loss in kWh
 */
export function calculateStandbyLoss(waterHeater: WaterHeater): number {
  // Tankless and indirect heaters have minimal standby
  if (waterHeater.type === 'tankless' ||
      waterHeater.type === 'indirect' ||
      waterHeater.type === 'boiler_integrated') {
    return WATER_HEATER_STANDBY_WATTS[waterHeater.type] * 8760 / 1000;
  }

  // For storage tanks, standby loss depends on tank size and insulation
  const baseStandbyWatts = WATER_HEATER_STANDBY_WATTS[waterHeater.type];

  // Estimate standby loss based on tank characteristics
  // Larger tanks and higher setpoints = more standby loss
  const tankFactor = waterHeater.tankCapacityGallons / 50; // Normalized to 50 gallon
  const setpointFactor = (waterHeater.setpointF - 100) / 20; // Normalized to 120°F

  // Insulation blanket reduces standby by ~10-15%
  const insulationFactor = waterHeater.hasInsulationBlanket ? 0.87 : 1.0;

  // Location affects standby (conditioned space = less loss)
  let locationFactor: number;
  switch (waterHeater.location) {
    case 'conditioned_space':
      locationFactor = 0.90; // Some loss, but also contributes to space heating
      break;
    case 'utility_closet':
      locationFactor = 0.95;
      break;
    case 'basement':
      locationFactor = 1.0;
      break;
    case 'garage':
    case 'exterior_closet':
      locationFactor = 1.15; // Higher losses in cold spaces
      break;
    default:
      locationFactor = 1.0;
  }

  // For gas/oil tanks, estimate electric equivalent of standby
  // (pilot light, etc. contribute to standby)
  let effectiveStandbyWatts = baseStandbyWatts * tankFactor * setpointFactor *
    insulationFactor * locationFactor;

  // Gas water heaters have pilot light standby
  if (waterHeater.fuelType === 'natural_gas' || waterHeater.fuelType === 'propane') {
    effectiveStandbyWatts += 30; // Approximate pilot equivalent
  }

  return effectiveStandbyWatts * 8760 / 1000; // Convert to annual kWh
}

/**
 * Calculate annual energy required to heat water.
 *
 * @param dailyUsageGallons - Daily hot water consumption
 * @param hotWaterTempF - Hot water delivery temperature
 * @param coldWaterTempF - Cold water inlet temperature
 * @returns Annual energy required in BTU
 */
export function calculateAnnualWaterHeatingEnergy(
  dailyUsageGallons: number,
  hotWaterTempF: number = WATER_HEATING_CONSTANTS.hotWaterTemp,
  coldWaterTempF: number = WATER_HEATING_CONSTANTS.avgColdWaterTemp
): number {
  const tempRise = hotWaterTempF - coldWaterTempF;
  const dailyBtu = dailyUsageGallons *
    WATER_HEATING_CONSTANTS.btuPerGallonPerDegree * tempRise;

  return dailyBtu * 365;
}

/**
 * Analyze a single water heater.
 *
 * @param waterHeater - Water heater specification
 * @param annualEnergyDelivered - Annual energy delivered to water (BTU)
 * @param distributionEfficiency - Distribution system efficiency
 * @param rates - Utility rates
 * @returns Water heater analysis results
 */
function analyzeWaterHeater(
  waterHeater: WaterHeater,
  annualEnergyDelivered: number,
  distributionEfficiency: number,
  rates: UtilityRates
): WaterHeaterAnalysis {
  const recoveryEfficiency = calculateRecoveryEfficiency(waterHeater);

  // Effective efficiency accounts for distribution
  const effectiveEfficiency = recoveryEfficiency * distributionEfficiency;

  // Energy at the water heater (before distribution losses)
  const energyAtHeater = annualEnergyDelivered / distributionEfficiency;

  // Energy consumed by water heater
  const annualEnergyConsumed = energyAtHeater / recoveryEfficiency;

  // Calculate standby losses
  const standbyLossKwh = calculateStandbyLoss(waterHeater);

  // Convert to fuel units and calculate cost
  let fuelConsumption: number;
  let fuelUnit: string;
  let fuelCost: number;

  switch (waterHeater.fuelType) {
    case 'electricity':
      fuelConsumption = annualEnergyConsumed / FUEL_ENERGY_CONTENT.electricityBtuPerKwh;
      fuelConsumption += standbyLossKwh; // Add standby
      fuelUnit = 'kWh';
      fuelCost = fuelConsumption * rates.electricityRateDollarPerKwh;
      break;

    case 'natural_gas':
      fuelConsumption = annualEnergyConsumed / FUEL_ENERGY_CONTENT.naturalGasBtuPerTherm;
      fuelUnit = 'therms';
      fuelCost = fuelConsumption * (rates.naturalGasRateDollarPerTherm ?? 1.80);
      // Add pilot light energy cost (gas equivalent of standby)
      fuelCost += standbyLossKwh * rates.electricityRateDollarPerKwh;
      break;

    case 'propane':
      fuelConsumption = annualEnergyConsumed / FUEL_ENERGY_CONTENT.propaneBtuPerGallon;
      fuelUnit = 'gallons';
      fuelCost = fuelConsumption * (rates.propanePricePerGallon ?? 3.25);
      break;

    case 'heating_oil':
      fuelConsumption = annualEnergyConsumed / FUEL_ENERGY_CONTENT.heatingOilBtuPerGallon;
      fuelUnit = 'gallons';
      fuelCost = fuelConsumption * (rates.heatingOilPricePerGallon ?? 3.75);
      break;

    default:
      fuelConsumption = 0;
      fuelUnit = 'unknown';
      fuelCost = 0;
  }

  return {
    heaterId: waterHeater.id,
    type: waterHeater.type,
    fuelType: waterHeater.fuelType,
    ratedEfficiency: waterHeater.efficiencyRating,
    effectiveEfficiency,
    annualEnergyDelivered,
    annualEnergyConsumed,
    annualFuelConsumption: fuelConsumption,
    fuelUnit,
    standbyLossKwh,
    annualCost: fuelCost,
  };
}

/**
 * Perform complete water heating analysis.
 *
 * @param dhwSystem - Domestic hot water system specification
 * @param rates - Utility rates
 * @returns Complete water heating analysis results
 */
export function analyzeWaterHeating(
  dhwSystem: DomesticHotWaterSystem,
  rates: UtilityRates
): WaterHeatingAnalysisResult {
  // Calculate daily usage
  const dailyUsageGallons = calculateDailyHotWaterUsage(dhwSystem.usage);
  const annualUsageGallons = dailyUsageGallons * 365;

  // Calculate annual energy required
  const hotWaterTemp = dhwSystem.primaryWaterHeater.setpointF;
  const annualEnergyDeliveredBtu = calculateAnnualWaterHeatingEnergy(
    dailyUsageGallons,
    hotWaterTemp
  );

  // Calculate distribution efficiency
  const distributionEfficiency = calculateDistributionEfficiency(
    dhwSystem.usage,
    dhwSystem.primaryWaterHeater
  );

  // Analyze primary water heater
  const primaryAnalysis = analyzeWaterHeater(
    dhwSystem.primaryWaterHeater,
    annualEnergyDeliveredBtu,
    distributionEfficiency,
    rates
  );

  const heaterDetails: WaterHeaterAnalysis[] = [primaryAnalysis];
  let totalElectricityKwh = 0;
  let totalGasTherms = 0;
  let totalPropaneGallons = 0;
  let totalOilGallons = 0;
  let totalCost = primaryAnalysis.annualCost;

  // Tally primary consumption
  switch (dhwSystem.primaryWaterHeater.fuelType) {
    case 'electricity':
      totalElectricityKwh = primaryAnalysis.annualFuelConsumption;
      break;
    case 'natural_gas':
      totalGasTherms = primaryAnalysis.annualFuelConsumption;
      break;
    case 'propane':
      totalPropaneGallons = primaryAnalysis.annualFuelConsumption;
      break;
    case 'heating_oil':
      totalOilGallons = primaryAnalysis.annualFuelConsumption;
      break;
  }

  // Analyze secondary water heater if present
  if (dhwSystem.secondaryWaterHeater) {
    // Assume secondary handles 30% of load
    const secondaryEnergyDelivered = annualEnergyDeliveredBtu * 0.3;
    const secondaryAnalysis = analyzeWaterHeater(
      dhwSystem.secondaryWaterHeater,
      secondaryEnergyDelivered,
      distributionEfficiency,
      rates
    );
    heaterDetails.push(secondaryAnalysis);
    totalCost += secondaryAnalysis.annualCost;

    switch (dhwSystem.secondaryWaterHeater.fuelType) {
      case 'electricity':
        totalElectricityKwh += secondaryAnalysis.annualFuelConsumption;
        break;
      case 'natural_gas':
        totalGasTherms += secondaryAnalysis.annualFuelConsumption;
        break;
      case 'propane':
        totalPropaneGallons += secondaryAnalysis.annualFuelConsumption;
        break;
      case 'heating_oil':
        totalOilGallons += secondaryAnalysis.annualFuelConsumption;
        break;
    }
  }

  // Calculate total MMBtu
  const totalMmbtu =
    (totalElectricityKwh * FUEL_ENERGY_CONTENT.electricityBtuPerKwh +
      totalGasTherms * FUEL_ENERGY_CONTENT.naturalGasBtuPerTherm +
      totalPropaneGallons * FUEL_ENERGY_CONTENT.propaneBtuPerGallon +
      totalOilGallons * FUEL_ENERGY_CONTENT.heatingOilBtuPerGallon) *
    ENERGY_CONVERSIONS.mmbtuPerBtu;

  // Calculate overall efficiency metrics
  const equipmentEfficiency = heaterDetails.reduce(
    (sum, h) => sum + h.ratedEfficiency * (h.annualEnergyDelivered / annualEnergyDeliveredBtu),
    0
  );
  const systemEfficiency = equipmentEfficiency * distributionEfficiency;
  const avgRecoveryEfficiency = heaterDetails.reduce(
    (sum, h) => sum + calculateRecoveryEfficiency(
      h.heaterId === dhwSystem.primaryWaterHeater.id
        ? dhwSystem.primaryWaterHeater
        : dhwSystem.secondaryWaterHeater!
    ) * (h.annualEnergyDelivered / annualEnergyDeliveredBtu),
    0
  );

  return {
    dailyUsageGallons,
    annualUsageGallons,
    annualEnergyDeliveredBtu,
    annualConsumption: {
      electricityKwh: totalElectricityKwh,
      naturalGasTherms: totalGasTherms,
      propaneGallons: totalPropaneGallons,
      heatingOilGallons: totalOilGallons,
      totalMmbtu,
    },
    annualCost: totalCost,
    efficiencyMetrics: {
      equipmentEfficiency,
      distributionEfficiency,
      systemEfficiency,
      recoveryEfficiency: avgRecoveryEfficiency,
    },
    heaterDetails,
  };
}

/**
 * Calculate hot water savings from low-flow fixtures.
 *
 * @param currentUsage - Current usage patterns
 * @param proposedLowFlowShowerheads - Number of proposed low-flow showerheads
 * @param proposedLowFlowFaucets - Number of proposed low-flow faucets
 * @returns Annual gallons saved and energy savings
 */
export function calculateLowFlowSavings(
  currentUsage: HotWaterUsage,
  proposedLowFlowShowerheads: number,
  proposedLowFlowFaucets: number
): { gallonsSaved: number; energySavedBtu: number } {
  const currentDaily = calculateDailyHotWaterUsage(currentUsage);

  const proposedUsage: HotWaterUsage = {
    ...currentUsage,
    lowFlowShowerheads: currentUsage.lowFlowShowerheads + proposedLowFlowShowerheads,
    standardShowerheads: Math.max(0, currentUsage.standardShowerheads - proposedLowFlowShowerheads),
    lowFlowFaucets: currentUsage.lowFlowFaucets + proposedLowFlowFaucets,
    standardFaucets: Math.max(0, currentUsage.standardFaucets - proposedLowFlowFaucets),
  };

  const proposedDaily = calculateDailyHotWaterUsage(proposedUsage);
  const dailySavings = currentDaily - proposedDaily;
  const annualGallonsSaved = dailySavings * 365;

  const energySavedBtu = annualGallonsSaved *
    WATER_HEATING_CONSTANTS.btuPerGallonPerDegree *
    (WATER_HEATING_CONSTANTS.hotWaterTemp - WATER_HEATING_CONSTANTS.avgColdWaterTemp);

  return {
    gallonsSaved: annualGallonsSaved,
    energySavedBtu,
  };
}
