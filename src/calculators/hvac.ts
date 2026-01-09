/**
 * HVAC Calculation Module.
 *
 * Calculates heating and cooling energy consumption, equipment sizing,
 * and efficiency metrics for residential HVAC systems.
 *
 * Assumptions:
 * - Heating calculations use degree-day method for annual energy
 * - Cooling calculations use degree-day method with latent load factor
 * - Part-load performance is estimated using industry-standard factors
 */

import type {
  HVACSystem,
  HeatingSystem,
  CoolingSystem,
  DuctworkSpec,
  FuelType,
} from '../types/hvac';
import type { SiteInfo, UtilityRates } from '../types/audit';
import {
  DUCT_EFFICIENCY_FACTORS,
  PART_LOAD_FACTORS,
  HEAT_PUMP_CAPACITY_FACTORS,
  HEAT_PUMP_COP_BY_TEMP,
  THERMOSTAT_SAVINGS_FACTORS,
} from '../constants/equipment-efficiency';
import {
  FUEL_ENERGY_CONTENT,
  ENERGY_CONVERSIONS,
} from '../constants/energy-rates';
import {
  HEATING_LOAD_CONSTANTS,
  COOLING_LOAD_CONSTANTS,
} from '../constants/connecticut-climate';

/**
 * Result of HVAC analysis.
 */
export interface HVACAnalysisResult {
  /** Total heating load (BTU/hr) */
  readonly heatingLoadBtuHr: number;
  /** Total cooling load (BTU/hr) */
  readonly coolingLoadBtuHr: number;
  /** Annual heating energy consumption by fuel type */
  readonly annualHeatingConsumption: FuelConsumption;
  /** Annual cooling energy consumption */
  readonly annualCoolingConsumption: FuelConsumption;
  /** Annual heating cost ($) */
  readonly annualHeatingCost: number;
  /** Annual cooling cost ($) */
  readonly annualCoolingCost: number;
  /** Total HVAC annual cost ($) */
  readonly totalAnnualCost: number;
  /** System efficiency metrics */
  readonly efficiencyMetrics: HVACEfficiencyMetrics;
  /** Heating system details */
  readonly heatingDetails: HeatingSystemAnalysis[];
  /** Cooling system details */
  readonly coolingDetails: CoolingSystemAnalysis[];
}

/**
 * Fuel consumption breakdown.
 */
export interface FuelConsumption {
  readonly electricityKwh: number;
  readonly naturalGasTherms: number;
  readonly heatingOilGallons: number;
  readonly propaneGallons: number;
  readonly woodCords: number;
  readonly pelletTons: number;
  readonly totalMmbtu: number;
}

/**
 * HVAC efficiency metrics.
 */
export interface HVACEfficiencyMetrics {
  /** Effective seasonal heating efficiency (AFUE-equivalent %) */
  readonly effectiveHeatingEfficiency: number;
  /** Effective seasonal cooling efficiency (SEER-equivalent) */
  readonly effectiveCoolingEfficiency: number;
  /** Overall distribution efficiency (%) */
  readonly distributionEfficiency: number;
  /** Thermostat control effectiveness (%) */
  readonly thermostatEffectiveness: number;
}

/**
 * Individual heating system analysis.
 */
export interface HeatingSystemAnalysis {
  readonly systemId: string;
  readonly systemType: string;
  readonly fuelType: FuelType;
  readonly ratedEfficiency: number;
  readonly effectiveEfficiency: number;
  readonly annualOutput: number;      // BTU delivered
  readonly annualInput: number;       // BTU of fuel consumed
  readonly annualFuelConsumption: number;
  readonly fuelUnit: string;
  readonly annualCost: number;
}

/**
 * Individual cooling system analysis.
 */
export interface CoolingSystemAnalysis {
  readonly systemId: string;
  readonly systemType: string;
  readonly ratedEfficiency: number;
  readonly effectiveEfficiency: number;
  readonly annualOutput: number;      // BTU removed
  readonly annualElectricityKwh: number;
  readonly annualCost: number;
}

/**
 * Calculate duct system delivery efficiency.
 *
 * @param ductwork - Ductwork specification
 * @returns Delivery efficiency as fraction (0-1)
 */
export function calculateDuctEfficiency(ductwork: DuctworkSpec | null): number {
  if (ductwork === null) {
    return 1.0; // No ducts = 100% delivery (mini-split, baseboard, etc.)
  }

  // Use measured leakage if available
  if (ductwork.measuredLeakagePercent !== undefined) {
    // Measured leakage directly reduces efficiency
    const leakageEfficiency = 1 - (ductwork.measuredLeakagePercent / 100);
    // Also account for conduction losses based on location
    const locationFactors = DUCT_EFFICIENCY_FACTORS[ductwork.supplyLocation];
    const conductionEfficiency = locationFactors.sealed; // Best case for conduction
    return leakageEfficiency * conductionEfficiency;
  }

  // Estimate from visual inspection
  const supplyFactors = DUCT_EFFICIENCY_FACTORS[ductwork.supplyLocation];
  const returnFactors = DUCT_EFFICIENCY_FACTORS[ductwork.returnLocation];

  const supplyEfficiency = supplyFactors[ductwork.sealingCondition];
  const returnEfficiency = returnFactors[ductwork.sealingCondition];

  // Combined efficiency (supply losses affect all air, return losses affect temperature)
  return Math.sqrt(supplyEfficiency * returnEfficiency);
}

/**
 * Calculate effective heating efficiency including distribution losses.
 *
 * @param system - Heating system specification
 * @returns Effective heating efficiency as fraction
 */
export function calculateEffectiveHeatingEfficiency(system: HeatingSystem): number {
  let baseEfficiency: number;

  // Convert efficiency rating to decimal
  if (system.efficiencyType === 'afue') {
    baseEfficiency = system.efficiencyRating;
  } else if (system.efficiencyType === 'cop') {
    // COP to equivalent efficiency (3.412 BTU per Wh)
    baseEfficiency = system.efficiencyRating * 3.412 / 3.412; // COP as fraction
    // Cap at realistic values
    baseEfficiency = Math.min(baseEfficiency, 5.0);
  } else {
    // HSPF/HSPF2 - BTU per Wh, convert to equivalent efficiency
    // HSPF 10 = COP of ~2.93, efficiency of ~293%
    baseEfficiency = system.efficiencyRating / 3.412;
  }

  // Apply part-load factor
  const partLoadFactor = system.systemType.includes('mini_split')
    ? PART_LOAD_FACTORS.miniSplit
    : PART_LOAD_FACTORS.furnaceBoiler;

  // Apply duct efficiency
  const ductEfficiency = calculateDuctEfficiency(system.ductwork);

  return baseEfficiency * partLoadFactor * ductEfficiency;
}

/**
 * Calculate effective cooling efficiency including distribution losses.
 *
 * @param system - Cooling system specification
 * @param sharedDuctwork - Ductwork specification if shared with heating
 * @returns Effective cooling SEER equivalent
 */
export function calculateEffectiveCoolingEfficiency(
  system: CoolingSystem,
  sharedDuctwork: DuctworkSpec | null
): number {
  let baseEfficiency = system.efficiencyRating;

  // Apply duct efficiency if applicable
  let ductEfficiency = 1.0;
  if (system.sharedDuctwork && sharedDuctwork !== null) {
    ductEfficiency = calculateDuctEfficiency(sharedDuctwork);
  } else if (system.systemType === 'window_unit') {
    ductEfficiency = 1.0; // No ducts
  } else if (system.systemType === 'heat_pump_mini_split') {
    ductEfficiency = 1.0; // Ductless
  }

  // Apply part-load factor
  const partLoadFactor = system.systemType.includes('mini_split')
    ? PART_LOAD_FACTORS.miniSplit
    : PART_LOAD_FACTORS.centralAc;

  // Effective SEER = rated SEER × duct efficiency × part-load
  return baseEfficiency * ductEfficiency * partLoadFactor;
}

/**
 * Calculate thermostat setback savings factor.
 *
 * @param hvac - HVAC system with thermostat settings
 * @returns Savings factor (1.0 = no savings, <1.0 = savings)
 */
export function calculateThermostatSavingsFactor(hvac: HVACSystem): number {
  const thermostat = hvac.thermostat;

  if (thermostat.type === 'manual' || !thermostat.isProgrammed) {
    return 1.0; // No savings from setback
  }

  // Calculate heating setback savings
  const heatingSetbackDegrees = thermostat.heatingSetpointOccupied - thermostat.heatingSetpointSetback;
  const heatingSetbackHours = Math.min(
    thermostat.setbackHoursPerDay,
    THERMOSTAT_SAVINGS_FACTORS.maxHeatingSetbackHours
  );
  const heatingSavings = heatingSetbackDegrees *
    (heatingSetbackHours / 24) *
    THERMOSTAT_SAVINGS_FACTORS.heatingPercentPerDegreeF;

  // Calculate cooling setup savings
  const coolingSetupDegrees = thermostat.coolingSetpointSetup - thermostat.coolingSetpointOccupied;
  const coolingSetupHours = Math.min(
    thermostat.setbackHoursPerDay,
    THERMOSTAT_SAVINGS_FACTORS.maxCoolingSetupHours
  );
  const coolingSavings = coolingSetupDegrees *
    (coolingSetupHours / 24) *
    THERMOSTAT_SAVINGS_FACTORS.coolingPercentPerDegreeF;

  // Return average savings factor (weighted toward heating for CT climate)
  const combinedSavings = (heatingSavings * 0.7) + (coolingSavings * 0.3);
  return 1.0 - combinedSavings;
}

/**
 * Calculate annual heating energy consumption.
 *
 * Uses degree-day method: Annual Energy = (Design Load × 24 × HDD) / (ΔT × Efficiency)
 *
 * @param heatingLoadBtuHr - Design heating load in BTU/hr
 * @param hvac - HVAC system specification
 * @param siteInfo - Site climate information
 * @param rates - Utility rates for cost calculation
 * @returns Annual heating consumption and cost
 */
export function calculateAnnualHeatingConsumption(
  heatingLoadBtuHr: number,
  hvac: HVACSystem,
  siteInfo: SiteInfo,
  rates: UtilityRates
): { consumption: FuelConsumption; cost: number; details: HeatingSystemAnalysis[] } {
  const details: HeatingSystemAnalysis[] = [];
  let totalElectricityKwh = 0;
  let totalGasTherms = 0;
  let totalOilGallons = 0;
  let totalPropaneGallons = 0;
  let totalWoodCords = 0;
  let totalPelletTons = 0;
  let totalCost = 0;

  // Calculate design temperature difference
  const designDeltaT = 70 - siteInfo.winterDesignTemp; // Assume 70°F indoor

  // Calculate base annual heating load in BTU
  // Annual BTU = (Load × 24 hrs × HDD) / ΔT
  const annualHeatingBtu = (heatingLoadBtuHr * 24 * siteInfo.heatingDegreeDays) / designDeltaT;

  // Apply thermostat savings
  const thermostatFactor = calculateThermostatSavingsFactor(hvac);
  const adjustedAnnualBtu = annualHeatingBtu * thermostatFactor;

  // Distribute load across heating systems
  for (const system of hvac.heatingSystems) {
    const systemLoad = adjustedAnnualBtu * (system.loadPercentage / 100);
    const effectiveEfficiency = calculateEffectiveHeatingEfficiency(system);

    // Calculate input energy required
    let annualInputBtu: number;

    if (system.efficiencyType === 'hspf' || system.efficiencyType === 'hspf2' ||
        system.efficiencyType === 'cop') {
      // Heat pumps: account for capacity degradation at low temps
      // Use seasonal average COP
      const seasonalCop = calculateSeasonalHeatPumpCOP(system, siteInfo);
      annualInputBtu = systemLoad / seasonalCop;
    } else {
      // Combustion equipment
      annualInputBtu = systemLoad / effectiveEfficiency;
    }

    // Convert to fuel units and calculate cost
    let fuelConsumption: number;
    let fuelUnit: string;
    let fuelCost: number;

    switch (system.fuelType) {
      case 'electricity':
        fuelConsumption = annualInputBtu / FUEL_ENERGY_CONTENT.electricityBtuPerKwh;
        fuelUnit = 'kWh';
        fuelCost = fuelConsumption * rates.electricityRateDollarPerKwh;
        totalElectricityKwh += fuelConsumption;
        break;

      case 'natural_gas':
        fuelConsumption = annualInputBtu / FUEL_ENERGY_CONTENT.naturalGasBtuPerTherm;
        fuelUnit = 'therms';
        fuelCost = fuelConsumption * (rates.naturalGasRateDollarPerTherm ?? 1.80);
        totalGasTherms += fuelConsumption;
        break;

      case 'heating_oil':
        fuelConsumption = annualInputBtu / FUEL_ENERGY_CONTENT.heatingOilBtuPerGallon;
        fuelUnit = 'gallons';
        fuelCost = fuelConsumption * (rates.heatingOilPricePerGallon ?? 3.75);
        totalOilGallons += fuelConsumption;
        break;

      case 'propane':
        fuelConsumption = annualInputBtu / FUEL_ENERGY_CONTENT.propaneBtuPerGallon;
        fuelUnit = 'gallons';
        fuelCost = fuelConsumption * (rates.propanePricePerGallon ?? 3.25);
        totalPropaneGallons += fuelConsumption;
        break;

      case 'wood':
        fuelConsumption = annualInputBtu / FUEL_ENERGY_CONTENT.woodBtuPerCord;
        fuelUnit = 'cords';
        fuelCost = fuelConsumption * (rates.woodPricePerCord ?? 350);
        totalWoodCords += fuelConsumption;
        break;

      case 'wood_pellets':
        fuelConsumption = annualInputBtu / FUEL_ENERGY_CONTENT.woodPelletsBtuPerTon;
        fuelUnit = 'tons';
        fuelCost = fuelConsumption * (rates.woodPelletPricePerTon ?? 300);
        totalPelletTons += fuelConsumption;
        break;

      default:
        fuelConsumption = 0;
        fuelUnit = 'unknown';
        fuelCost = 0;
    }

    totalCost += fuelCost;

    details.push({
      systemId: system.id,
      systemType: system.systemType,
      fuelType: system.fuelType,
      ratedEfficiency: system.efficiencyRating,
      effectiveEfficiency: effectiveEfficiency,
      annualOutput: systemLoad,
      annualInput: annualInputBtu,
      annualFuelConsumption: fuelConsumption,
      fuelUnit,
      annualCost: fuelCost,
    });
  }

  // Calculate total MMBtu
  const totalMmbtu =
    (totalElectricityKwh * FUEL_ENERGY_CONTENT.electricityBtuPerKwh +
      totalGasTherms * FUEL_ENERGY_CONTENT.naturalGasBtuPerTherm +
      totalOilGallons * FUEL_ENERGY_CONTENT.heatingOilBtuPerGallon +
      totalPropaneGallons * FUEL_ENERGY_CONTENT.propaneBtuPerGallon +
      totalWoodCords * FUEL_ENERGY_CONTENT.woodBtuPerCord +
      totalPelletTons * FUEL_ENERGY_CONTENT.woodPelletsBtuPerTon) * ENERGY_CONVERSIONS.mmbtuPerBtu;

  return {
    consumption: {
      electricityKwh: totalElectricityKwh,
      naturalGasTherms: totalGasTherms,
      heatingOilGallons: totalOilGallons,
      propaneGallons: totalPropaneGallons,
      woodCords: totalWoodCords,
      pelletTons: totalPelletTons,
      totalMmbtu,
    },
    cost: totalCost,
    details,
  };
}

/**
 * Calculate seasonal average COP for heat pump.
 *
 * Accounts for capacity and efficiency degradation at lower temperatures.
 *
 * @param system - Heat pump heating system
 * @param siteInfo - Site climate information
 * @returns Seasonal average COP
 */
export function calculateSeasonalHeatPumpCOP(
  system: HeatingSystem,
  siteInfo: SiteInfo
): number {
  // Bin temperatures and hours for Connecticut heating season
  // Simplified: use representative temperatures
  const tempBins = [
    { temp: 47, hours: 500, copFactor: HEAT_PUMP_COP_BY_TEMP.temp47F },
    { temp: 35, hours: 1200, copFactor: HEAT_PUMP_COP_BY_TEMP.temp35F },
    { temp: 17, hours: 800, copFactor: HEAT_PUMP_COP_BY_TEMP.temp17F },
    { temp: 5, hours: 300, copFactor: HEAT_PUMP_COP_BY_TEMP.temp5F },
  ];

  // Get base COP from efficiency rating
  let baseCop: number;
  if (system.efficiencyType === 'cop') {
    baseCop = system.efficiencyRating;
  } else {
    // Convert HSPF to COP (HSPF / 3.412 = COP)
    baseCop = system.efficiencyRating / 3.412;
  }

  // Scale COP factors based on rated efficiency
  const ratingPoint = HEAT_PUMP_COP_BY_TEMP.temp47F;
  const scaleFactor = baseCop / ratingPoint;

  // Calculate weighted average COP
  let totalCopHours = 0;
  let totalHours = 0;

  for (const bin of tempBins) {
    const binCop = bin.copFactor * scaleFactor;
    // Below certain temp, assume backup heat kicks in
    if (bin.temp < siteInfo.winterDesignTemp + 15) {
      // Significant backup heat usage
      totalCopHours += (binCop * 0.5 + 1.0 * 0.5) * bin.hours;
    } else {
      totalCopHours += binCop * bin.hours;
    }
    totalHours += bin.hours;
  }

  return totalCopHours / totalHours;
}

/**
 * Calculate annual cooling energy consumption.
 *
 * Uses degree-day method similar to heating.
 *
 * @param coolingLoadBtuHr - Design cooling load in BTU/hr
 * @param hvac - HVAC system specification
 * @param siteInfo - Site climate information
 * @param rates - Utility rates
 * @returns Annual cooling consumption and cost
 */
export function calculateAnnualCoolingConsumption(
  coolingLoadBtuHr: number,
  hvac: HVACSystem,
  siteInfo: SiteInfo,
  rates: UtilityRates
): { consumption: FuelConsumption; cost: number; details: CoolingSystemAnalysis[] } {
  const details: CoolingSystemAnalysis[] = [];
  let totalElectricityKwh = 0;
  let totalCost = 0;

  // If no cooling systems, return zero
  if (hvac.coolingSystems.length === 0) {
    return {
      consumption: {
        electricityKwh: 0,
        naturalGasTherms: 0,
        heatingOilGallons: 0,
        propaneGallons: 0,
        woodCords: 0,
        pelletTons: 0,
        totalMmbtu: 0,
      },
      cost: 0,
      details: [],
    };
  }

  // Calculate design temperature difference
  const designDeltaT = siteInfo.summerDesignTemp - 75; // Assume 75°F indoor

  // Calculate annual cooling load in BTU
  // Include latent load factor for humidity
  const annualSensibleBtu = (coolingLoadBtuHr * 24 * siteInfo.coolingDegreeDays) / designDeltaT;
  const annualTotalBtu = annualSensibleBtu * (1 + COOLING_LOAD_CONSTANTS.latentLoadFraction);

  // Apply thermostat savings (setup during away hours)
  const thermostatFactor = calculateThermostatSavingsFactor(hvac);
  const adjustedAnnualBtu = annualTotalBtu * thermostatFactor;

  // Distribute load across cooling systems
  for (const system of hvac.coolingSystems) {
    const systemLoad = adjustedAnnualBtu * (system.loadPercentage / 100);

    // Get ductwork from shared heating system if applicable
    let sharedDuctwork: DuctworkSpec | null = null;
    if (system.sharedDuctwork && system.sharedHeatingSystemId) {
      const heatingSystem = hvac.heatingSystems.find(h => h.id === system.sharedHeatingSystemId);
      sharedDuctwork = heatingSystem?.ductwork ?? null;
    }

    const effectiveEfficiency = calculateEffectiveCoolingEfficiency(system, sharedDuctwork);

    // Calculate electricity consumption
    // SEER = BTU / Wh, so Wh = BTU / SEER
    const annualWh = systemLoad / effectiveEfficiency;
    const annualKwh = annualWh / 1000;

    const fuelCost = annualKwh * rates.electricityRateDollarPerKwh;

    totalElectricityKwh += annualKwh;
    totalCost += fuelCost;

    details.push({
      systemId: system.id,
      systemType: system.systemType,
      ratedEfficiency: system.efficiencyRating,
      effectiveEfficiency: effectiveEfficiency,
      annualOutput: systemLoad,
      annualElectricityKwh: annualKwh,
      annualCost: fuelCost,
    });
  }

  const totalMmbtu = totalElectricityKwh * FUEL_ENERGY_CONTENT.electricityBtuPerKwh *
    ENERGY_CONVERSIONS.mmbtuPerBtu;

  return {
    consumption: {
      electricityKwh: totalElectricityKwh,
      naturalGasTherms: 0,
      heatingOilGallons: 0,
      propaneGallons: 0,
      woodCords: 0,
      pelletTons: 0,
      totalMmbtu,
    },
    cost: totalCost,
    details,
  };
}

/**
 * Perform complete HVAC analysis.
 *
 * @param heatingLoadBtuHr - Design heating load (from envelope analysis + infiltration)
 * @param coolingLoadBtuHr - Design cooling load (from envelope analysis + internal gains)
 * @param hvac - HVAC system specification
 * @param siteInfo - Site climate information
 * @param rates - Utility rates
 * @returns Complete HVAC analysis results
 */
export function analyzeHVAC(
  heatingLoadBtuHr: number,
  coolingLoadBtuHr: number,
  hvac: HVACSystem,
  siteInfo: SiteInfo,
  rates: UtilityRates
): HVACAnalysisResult {
  // Calculate heating consumption
  const heatingResult = calculateAnnualHeatingConsumption(
    heatingLoadBtuHr,
    hvac,
    siteInfo,
    rates
  );

  // Calculate cooling consumption
  const coolingResult = calculateAnnualCoolingConsumption(
    coolingLoadBtuHr,
    hvac,
    siteInfo,
    rates
  );

  // Calculate efficiency metrics
  const effectiveHeatingEfficiency = heatingResult.details.length > 0
    ? heatingResult.details.reduce((sum, d) => sum + d.effectiveEfficiency * (d.annualOutput /
        heatingResult.details.reduce((s, x) => s + x.annualOutput, 0)), 0)
    : 0;

  const effectiveCoolingEfficiency = coolingResult.details.length > 0
    ? coolingResult.details.reduce((sum, d) => sum + d.effectiveEfficiency * (d.annualOutput /
        coolingResult.details.reduce((s, x) => s + x.annualOutput, 0)), 0)
    : 0;

  // Calculate average distribution efficiency
  const distributionEfficiency = hvac.heatingSystems.length > 0
    ? hvac.heatingSystems.reduce((sum, s) =>
        sum + calculateDuctEfficiency(s.ductwork) * (s.loadPercentage / 100), 0)
    : 1.0;

  const thermostatEffectiveness = 1 - (1 - calculateThermostatSavingsFactor(hvac));

  return {
    heatingLoadBtuHr,
    coolingLoadBtuHr,
    annualHeatingConsumption: heatingResult.consumption,
    annualCoolingConsumption: coolingResult.consumption,
    annualHeatingCost: heatingResult.cost,
    annualCoolingCost: coolingResult.cost,
    totalAnnualCost: heatingResult.cost + coolingResult.cost,
    efficiencyMetrics: {
      effectiveHeatingEfficiency,
      effectiveCoolingEfficiency,
      distributionEfficiency,
      thermostatEffectiveness,
    },
    heatingDetails: heatingResult.details,
    coolingDetails: coolingResult.details,
  };
}

/**
 * Calculate heating load including infiltration.
 *
 * @param envelopeLoadBtuHr - Envelope heating load from envelope analysis
 * @param infiltrationAch - Natural air changes per hour
 * @param conditionedVolume - Conditioned building volume in cubic feet
 * @param designDeltaT - Indoor-outdoor temperature difference
 * @returns Total heating load including infiltration
 */
export function calculateTotalHeatingLoad(
  envelopeLoadBtuHr: number,
  infiltrationAch: number,
  conditionedVolume: number,
  designDeltaT: number
): number {
  // Infiltration load = 0.018 × CFM × ΔT
  // CFM = (ACH × Volume) / 60
  const cfm = (infiltrationAch * conditionedVolume) / 60;
  const infiltrationLoad = 0.018 * cfm * designDeltaT * 60; // BTU/hr

  // Total load with safety factor
  const totalLoad = (envelopeLoadBtuHr + infiltrationLoad) * HEATING_LOAD_CONSTANTS.safetyFactor;

  return totalLoad;
}

/**
 * Calculate cooling load including internal gains.
 *
 * @param envelopeLoadBtuHr - Envelope cooling load from envelope analysis
 * @param conditionedAreaSqFt - Conditioned floor area
 * @param occupants - Number of occupants
 * @returns Total cooling load including internal gains
 */
export function calculateTotalCoolingLoad(
  envelopeLoadBtuHr: number,
  conditionedAreaSqFt: number,
  occupants: number
): number {
  // Internal gains from appliances and lighting (BTU/hr per sqft)
  const applianceLightingGains = conditionedAreaSqFt *
    COOLING_LOAD_CONSTANTS.internalGainsBtuPerSqft;

  // Occupant sensible gains (~230 BTU/hr per person at rest)
  const occupantSensibleGains = occupants * 230;

  // Occupant latent gains (~200 BTU/hr per person)
  const occupantLatentGains = occupants * 200;

  // Total sensible load
  const sensibleLoad = envelopeLoadBtuHr + applianceLightingGains + occupantSensibleGains;

  // Add latent load
  const latentLoad = sensibleLoad * COOLING_LOAD_CONSTANTS.latentLoadFraction + occupantLatentGains;

  // Total load with safety factor
  const totalLoad = (sensibleLoad + latentLoad) * COOLING_LOAD_CONSTANTS.safetyFactor;

  return totalLoad;
}
