/**
 * Main Audit Engine Orchestrator.
 *
 * This module coordinates all calculation modules to produce a
 * complete energy audit analysis from input data.
 *
 * The engine is deterministic - the same inputs will always produce
 * the same outputs. There is no randomness, AI inference, or external
 * API calls.
 */

import type {
  AuditInput,
  AuditOutput,
  BaselineEnergyAnalysis,
  EndUseConsumption,
  EndUseCategory,
  Recommendation,
  RecommendationPackage,
} from '../types/audit';
import {
  analyzeEnvelope,
  calculateEnvelopeHeatingLoad,
  calculateEnvelopeCoolingLoad,
} from '../calculators/envelope';
import {
  analyzeHVAC,
  calculateTotalHeatingLoad,
  calculateTotalCoolingLoad,
} from '../calculators/hvac';
import { analyzeWaterHeating } from '../calculators/water-heating';
import { analyzeLightingAndAppliances } from '../calculators/lighting-appliances';
import { analyzeAirSealing } from '../calculators/air-sealing';
import { generateRecommendations } from './recommendations';
import { buildPackages } from './packages';
import { FUEL_ENERGY_CONTENT, SOURCE_ENERGY_FACTORS, ENERGY_CONVERSIONS } from '../constants/energy-rates';

/**
 * Engine version for tracking calculation methodology changes.
 */
export const ENGINE_VERSION = '1.0.0';

/**
 * Intermediate analysis results used between calculation steps.
 */
interface IntermediateResults {
  readonly envelopeAnalysis: ReturnType<typeof analyzeEnvelope>;
  readonly airSealingAnalysis: ReturnType<typeof analyzeAirSealing>;
  readonly hvacAnalysis: ReturnType<typeof analyzeHVAC>;
  readonly waterHeatingAnalysis: ReturnType<typeof analyzeWaterHeating>;
  readonly lightingApplianceAnalysis: ReturnType<typeof analyzeLightingAndAppliances>;
  readonly heatingLoadBtuHr: number;
  readonly coolingLoadBtuHr: number;
}

/**
 * Run the complete energy audit calculation.
 *
 * This is the main entry point for the audit engine. It takes
 * complete audit input data and produces comprehensive results
 * including baseline analysis, recommendations, and packages.
 *
 * @param input - Complete audit input data
 * @returns Complete audit output with analysis and recommendations
 */
export function runAudit(input: AuditInput): AuditOutput {
  // Validate input data
  const warnings = validateInput(input);

  // Step 1: Analyze building envelope
  const envelopeAnalysis = analyzeEnvelope(
    input.building.envelope,
    input.siteInfo
  );

  // Step 2: Analyze air sealing / infiltration
  const airSealingAnalysis = analyzeAirSealing(
    input.airSealing,
    input.building,
    input.siteInfo
  );

  // Step 3: Calculate total heating and cooling loads
  const conditionedVolume = input.building.conditionedAreaSqFt *
    input.building.ceilingHeightFt;
  const designDeltaT = 70 - input.siteInfo.winterDesignTemp;

  const envelopeHeatingLoad = calculateEnvelopeHeatingLoad(
    envelopeAnalysis,
    input.siteInfo
  );

  const heatingLoadBtuHr = calculateTotalHeatingLoad(
    envelopeHeatingLoad,
    airSealingAnalysis.achNatural,
    conditionedVolume,
    designDeltaT
  );

  const envelopeCoolingLoad = calculateEnvelopeCoolingLoad(
    envelopeAnalysis,
    input.siteInfo
  );

  const coolingLoadBtuHr = calculateTotalCoolingLoad(
    envelopeCoolingLoad,
    input.building.conditionedAreaSqFt,
    input.occupancy.occupantCount
  );

  // Step 4: Analyze HVAC systems
  const hvacAnalysis = analyzeHVAC(
    heatingLoadBtuHr,
    coolingLoadBtuHr,
    input.hvac,
    input.siteInfo,
    input.utility.rates
  );

  // Step 5: Analyze water heating
  const waterHeatingAnalysis = analyzeWaterHeating(
    input.dhw,
    input.utility.rates
  );

  // Step 6: Analyze lighting and appliances
  const lightingApplianceAnalysis = analyzeLightingAndAppliances(
    input.lightingAndAppliances,
    input.utility.rates
  );

  // Compile intermediate results
  const intermediateResults: IntermediateResults = {
    envelopeAnalysis,
    airSealingAnalysis,
    hvacAnalysis,
    waterHeatingAnalysis,
    lightingApplianceAnalysis,
    heatingLoadBtuHr,
    coolingLoadBtuHr,
  };

  // Step 7: Build baseline energy analysis
  const baseline = buildBaselineAnalysis(input, intermediateResults);

  // Step 8: Generate recommendations
  const recommendations = generateRecommendations(input, intermediateResults);

  // Step 9: Build recommendation packages
  const packages = buildPackages(recommendations, baseline.totalAnnualCostDollars);

  // Step 10: Calculate home energy score
  const homeEnergyScore = calculateHomeEnergyScore(baseline, input);

  // Step 11: Compare to typical CT home
  const comparisonToTypical = compareToTypical(baseline, input);

  return {
    auditId: input.auditId,
    engineVersion: ENGINE_VERSION,
    calculatedAt: new Date().toISOString(),
    baseline,
    recommendations,
    packages,
    homeEnergyScore,
    comparisonToTypical,
    warnings,
  };
}

/**
 * Build baseline energy analysis from intermediate results.
 */
function buildBaselineAnalysis(
  input: AuditInput,
  results: IntermediateResults
): BaselineEnergyAnalysis {
  const endUseBreakdown: EndUseConsumption[] = [];

  // Heating end use
  const heatingConsumption = results.hvacAnalysis.annualHeatingConsumption;
  endUseBreakdown.push(buildEndUseConsumption(
    'heating',
    heatingConsumption.electricityKwh,
    heatingConsumption.naturalGasTherms,
    heatingConsumption.heatingOilGallons,
    heatingConsumption.propaneGallons,
    results.hvacAnalysis.annualHeatingCost,
    input.utility.rates
  ));

  // Cooling end use
  const coolingConsumption = results.hvacAnalysis.annualCoolingConsumption;
  endUseBreakdown.push(buildEndUseConsumption(
    'cooling',
    coolingConsumption.electricityKwh,
    0, 0, 0,
    results.hvacAnalysis.annualCoolingCost,
    input.utility.rates
  ));

  // Water heating end use
  const dhwConsumption = results.waterHeatingAnalysis.annualConsumption;
  endUseBreakdown.push(buildEndUseConsumption(
    'water_heating',
    dhwConsumption.electricityKwh,
    dhwConsumption.naturalGasTherms,
    dhwConsumption.heatingOilGallons,
    dhwConsumption.propaneGallons,
    results.waterHeatingAnalysis.annualCost,
    input.utility.rates
  ));

  // Lighting end use
  endUseBreakdown.push(buildEndUseConsumption(
    'lighting',
    results.lightingApplianceAnalysis.lighting.annualKwh,
    0, 0, 0,
    results.lightingApplianceAnalysis.lighting.annualCost,
    input.utility.rates
  ));

  // Appliances end use (refrigerators + dryer)
  const applianceKwh = results.lightingApplianceAnalysis.refrigeration.totalAnnualKwh +
    (results.lightingApplianceAnalysis.dryer?.annualElectricityKwh ?? 0);
  const applianceGas = results.lightingApplianceAnalysis.dryer?.annualGasTherms ?? 0;
  const applianceCost = results.lightingApplianceAnalysis.refrigeration.annualCost +
    (results.lightingApplianceAnalysis.dryer?.annualCost ?? 0);
  endUseBreakdown.push(buildEndUseConsumption(
    'appliances',
    applianceKwh,
    applianceGas,
    0, 0,
    applianceCost,
    input.utility.rates
  ));

  // Plug loads end use
  endUseBreakdown.push(buildEndUseConsumption(
    'plug_loads',
    results.lightingApplianceAnalysis.plugLoads.totalAnnualKwh,
    0, 0, 0,
    results.lightingApplianceAnalysis.plugLoads.annualCost,
    input.utility.rates
  ));

  // Pool/spa end use
  const poolSpaKwh = results.lightingApplianceAnalysis.poolSpa.poolPumpKwh +
    results.lightingApplianceAnalysis.poolSpa.hotTubKwh;
  const poolSpaGas = results.lightingApplianceAnalysis.poolSpa.hotTubGasTherms;
  endUseBreakdown.push(buildEndUseConsumption(
    'pool_spa',
    poolSpaKwh,
    poolSpaGas,
    0, 0,
    results.lightingApplianceAnalysis.poolSpa.totalAnnualCost,
    input.utility.rates
  ));

  // Calculate totals
  const totalElectricityKwh = endUseBreakdown.reduce(
    (sum, e) => sum + e.electricityKwh, 0
  );
  const totalNaturalGasTherms = endUseBreakdown.reduce(
    (sum, e) => sum + e.naturalGasTherms, 0
  );
  const totalHeatingOilGallons = endUseBreakdown.reduce(
    (sum, e) => sum + e.heatingOilGallons, 0
  );
  const totalPropaneGallons = endUseBreakdown.reduce(
    (sum, e) => sum + e.propaneGallons, 0
  );
  const totalAnnualCostDollars = endUseBreakdown.reduce(
    (sum, e) => sum + e.annualCostDollars, 0
  );
  const totalSiteEnergyMmbtu = endUseBreakdown.reduce(
    (sum, e) => sum + e.siteEnergyMmbtu, 0
  );
  const totalSourceEnergyMmbtu = endUseBreakdown.reduce(
    (sum, e) => sum + e.sourceEnergyMmbtu, 0
  );

  // Calculate EUI
  const siteEui = (totalSiteEnergyMmbtu * 1000) / input.building.conditionedAreaSqFt;
  const sourceEui = (totalSourceEnergyMmbtu * 1000) / input.building.conditionedAreaSqFt;

  // Annual heating/cooling energy
  const annualHeatingMmbtu = heatingConsumption.totalMmbtu;
  const annualCoolingMmbtu = coolingConsumption.totalMmbtu;

  return {
    totalElectricityKwh,
    totalNaturalGasTherms,
    totalHeatingOilGallons,
    totalPropaneGallons,
    totalAnnualCostDollars,
    totalSiteEnergyMmbtu,
    totalSourceEnergyMmbtu,
    siteEui,
    sourceEui,
    endUseBreakdown,
    heatingLoadBtuHr: results.heatingLoadBtuHr,
    coolingLoadBtuHr: results.coolingLoadBtuHr,
    annualHeatingMmbtu,
    annualCoolingMmbtu,
  };
}

/**
 * Build an end use consumption record.
 */
function buildEndUseConsumption(
  endUse: EndUseCategory,
  electricityKwh: number,
  naturalGasTherms: number,
  heatingOilGallons: number,
  propaneGallons: number,
  annualCostDollars: number,
  _rates: typeof import('../types/audit').UtilityRates
): EndUseConsumption {
  // Calculate site energy
  const electricitySiteBtu = electricityKwh * FUEL_ENERGY_CONTENT.electricityBtuPerKwh;
  const gasSiteBtu = naturalGasTherms * FUEL_ENERGY_CONTENT.naturalGasBtuPerTherm;
  const oilSiteBtu = heatingOilGallons * FUEL_ENERGY_CONTENT.heatingOilBtuPerGallon;
  const propaneSiteBtu = propaneGallons * FUEL_ENERGY_CONTENT.propaneBtuPerGallon;

  const siteEnergyMmbtu = (electricitySiteBtu + gasSiteBtu + oilSiteBtu + propaneSiteBtu) *
    ENERGY_CONVERSIONS.mmbtuPerBtu;

  // Calculate source energy
  const electricitySourceBtu = electricitySiteBtu * SOURCE_ENERGY_FACTORS.electricity;
  const gasSourceBtu = gasSiteBtu * SOURCE_ENERGY_FACTORS.naturalGas;
  const oilSourceBtu = oilSiteBtu * SOURCE_ENERGY_FACTORS.heatingOil;
  const propaneSourceBtu = propaneSiteBtu * SOURCE_ENERGY_FACTORS.propane;

  const sourceEnergyMmbtu = (electricitySourceBtu + gasSourceBtu + oilSourceBtu + propaneSourceBtu) *
    ENERGY_CONVERSIONS.mmbtuPerBtu;

  return {
    endUse,
    electricityKwh,
    naturalGasTherms,
    heatingOilGallons,
    propaneGallons,
    annualCostDollars,
    siteEnergyMmbtu,
    sourceEnergyMmbtu,
  };
}

/**
 * Calculate Home Energy Score (1-10 scale).
 *
 * Based on comparison to typical homes of similar size and climate.
 */
function calculateHomeEnergyScore(
  baseline: BaselineEnergyAnalysis,
  input: AuditInput
): number {
  // Reference: Median CT home uses approximately 80-100 kBtu/sqft/year source EUI
  const referenceSourceEui = 90;

  // Score is inversely related to EUI
  // 10 = very efficient (<40 kBtu/sqft), 1 = very inefficient (>140 kBtu/sqft)
  const ratio = baseline.sourceEui / referenceSourceEui;

  if (ratio <= 0.4) return 10;
  if (ratio <= 0.55) return 9;
  if (ratio <= 0.7) return 8;
  if (ratio <= 0.85) return 7;
  if (ratio <= 1.0) return 6;
  if (ratio <= 1.15) return 5;
  if (ratio <= 1.3) return 4;
  if (ratio <= 1.45) return 3;
  if (ratio <= 1.6) return 2;
  return 1;
}

/**
 * Compare to typical Connecticut home.
 */
function compareToTypical(
  baseline: BaselineEnergyAnalysis,
  input: AuditInput
): { percentBetterOrWorse: number; isBetter: boolean } {
  // Typical CT home source EUI by size (kBtu/sqft/year)
  // Smaller homes tend to have higher EUI per sqft
  let typicalEui: number;
  if (input.building.conditionedAreaSqFt < 1500) {
    typicalEui = 100;
  } else if (input.building.conditionedAreaSqFt < 2500) {
    typicalEui = 85;
  } else if (input.building.conditionedAreaSqFt < 3500) {
    typicalEui = 75;
  } else {
    typicalEui = 70;
  }

  const difference = typicalEui - baseline.sourceEui;
  const percentDifference = (difference / typicalEui) * 100;

  return {
    percentBetterOrWorse: Math.abs(percentDifference),
    isBetter: percentDifference > 0,
  };
}

/**
 * Validate input data and return any warnings.
 */
function validateInput(input: AuditInput): string[] {
  const warnings: string[] = [];

  // Check for reasonable building size
  if (input.building.conditionedAreaSqFt < 500) {
    warnings.push('Building area seems unusually small (<500 sqft)');
  }
  if (input.building.conditionedAreaSqFt > 10000) {
    warnings.push('Building area exceeds typical residential size (>10,000 sqft)');
  }

  // Check for heating system
  if (input.hvac.heatingSystems.length === 0) {
    warnings.push('No heating system specified');
  }

  // Check for reasonable efficiency values
  for (const system of input.hvac.heatingSystems) {
    if (system.efficiencyType === 'afue' && system.efficiencyRating > 1) {
      warnings.push(`AFUE for ${system.id} should be a decimal (e.g., 0.80 not 80)`);
    }
  }

  // Check water heater temperature
  if (input.dhw.primaryWaterHeater.setpointF > 140) {
    warnings.push('Water heater setpoint above 140°F - scald risk');
  }
  if (input.dhw.primaryWaterHeater.setpointF < 110) {
    warnings.push('Water heater setpoint below 110°F - legionella risk');
  }

  // Check for utility rate data
  if (input.utility.rates.electricityRateDollarPerKwh <= 0) {
    warnings.push('Invalid electricity rate');
  }

  // Check occupancy
  if (input.occupancy.occupantCount < 1) {
    warnings.push('Occupant count should be at least 1');
  }

  return warnings;
}

/**
 * Re-export engine version for external use.
 */
export { ENGINE_VERSION as version };
