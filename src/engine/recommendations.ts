/**
 * Recommendations Generator Module.
 *
 * Generates energy efficiency recommendations based on audit analysis.
 * Each recommendation includes savings calculations, costs, and incentives.
 *
 * Recommendations are deterministic based on input conditions.
 */

import type {
  AuditInput,
  Recommendation,
  RecommendationCategory,
  RecommendationPriority,
} from '../types/audit';
import type { EnvelopeAnalysisResult } from '../calculators/envelope';
import type { HVACAnalysisResult } from '../calculators/hvac';
import type { WaterHeatingAnalysisResult } from '../calculators/water-heating';
import type { LightingApplianceAnalysisResult } from '../calculators/lighting-appliances';
import type { AirSealingAnalysisResult } from '../calculators/air-sealing';
import { getApplicableIncentives, calculateTotalIncentiveValue } from '../constants/incentives';
import {
  ENERGY_STAR_REQUIREMENTS,
  EQUIPMENT_LIFETIME_YEARS,
} from '../constants/equipment-efficiency';
import {
  FUEL_ENERGY_CONTENT,
  ENERGY_CONVERSIONS,
  DISCOUNT_RATE,
} from '../constants/energy-rates';
import { IECC_2021_REQUIREMENTS_5A } from '../constants/thermal-properties';

/**
 * Intermediate analysis results type.
 */
interface IntermediateResults {
  readonly envelopeAnalysis: EnvelopeAnalysisResult;
  readonly airSealingAnalysis: AirSealingAnalysisResult;
  readonly hvacAnalysis: HVACAnalysisResult;
  readonly waterHeatingAnalysis: WaterHeatingAnalysisResult;
  readonly lightingApplianceAnalysis: LightingApplianceAnalysisResult;
  readonly heatingLoadBtuHr: number;
  readonly coolingLoadBtuHr: number;
}

/**
 * Generate all applicable recommendations.
 *
 * @param input - Audit input data
 * @param results - Intermediate analysis results
 * @returns Array of recommendations sorted by priority and savings
 */
export function generateRecommendations(
  input: AuditInput,
  results: IntermediateResults
): Recommendation[] {
  const recommendations: Recommendation[] = [];
  let recId = 1;

  // Air sealing recommendations
  const airSealingRecs = generateAirSealingRecommendations(
    input,
    results.airSealingAnalysis,
    results.hvacAnalysis,
    recId
  );
  recommendations.push(...airSealingRecs);
  recId += airSealingRecs.length;

  // Insulation recommendations
  const insulationRecs = generateInsulationRecommendations(
    input,
    results.envelopeAnalysis,
    results.hvacAnalysis,
    recId
  );
  recommendations.push(...insulationRecs);
  recId += insulationRecs.length;

  // HVAC recommendations
  const hvacRecs = generateHVACRecommendations(
    input,
    results.hvacAnalysis,
    recId
  );
  recommendations.push(...hvacRecs);
  recId += hvacRecs.length;

  // Water heating recommendations
  const dhwRecs = generateWaterHeatingRecommendations(
    input,
    results.waterHeatingAnalysis,
    recId
  );
  recommendations.push(...dhwRecs);
  recId += dhwRecs.length;

  // Lighting recommendations
  const lightingRecs = generateLightingRecommendations(
    input,
    results.lightingApplianceAnalysis,
    recId
  );
  recommendations.push(...lightingRecs);
  recId += lightingRecs.length;

  // Controls recommendations
  const controlsRecs = generateControlsRecommendations(
    input,
    results.hvacAnalysis,
    recId
  );
  recommendations.push(...controlsRecs);

  // Sort by priority (high first) then by savings
  return recommendations.sort((a, b) => {
    const priorityOrder = { high: 0, medium: 1, low: 2 };
    if (priorityOrder[a.priority] !== priorityOrder[b.priority]) {
      return priorityOrder[a.priority] - priorityOrder[b.priority];
    }
    return b.annualCostSavingsDollars - a.annualCostSavingsDollars;
  });
}

/**
 * Generate air sealing recommendations.
 */
function generateAirSealingRecommendations(
  input: AuditInput,
  airSealingAnalysis: AirSealingAnalysisResult,
  hvacAnalysis: HVACAnalysisResult,
  startId: number
): Recommendation[] {
  const recommendations: Recommendation[] = [];
  let id = startId;

  // Only recommend if building is leaky
  if (airSealingAnalysis.tightnessRating === 'very_tight' ||
      airSealingAnalysis.tightnessRating === 'tight') {
    return recommendations;
  }

  // Calculate potential savings
  const reductionFraction = airSealingAnalysis.potentialReductionAch50 /
    airSealingAnalysis.ach50;

  // Heating savings
  const heatingBtuSaved = airSealingAnalysis.annualInfiltrationHeatingBtu * reductionFraction;
  const heatingEfficiency = hvacAnalysis.efficiencyMetrics.effectiveHeatingEfficiency;

  // Determine fuel type for primary heating
  const primaryHeating = input.hvac.heatingSystems[0];
  let heatingFuelSavings = {
    electricityKwh: 0,
    naturalGasTherms: 0,
    heatingOilGallons: 0,
    propaneGallons: 0,
  };

  if (primaryHeating) {
    const inputBtuSaved = heatingBtuSaved / heatingEfficiency;

    switch (primaryHeating.fuelType) {
      case 'electricity':
        heatingFuelSavings.electricityKwh = inputBtuSaved /
          FUEL_ENERGY_CONTENT.electricityBtuPerKwh;
        break;
      case 'natural_gas':
        heatingFuelSavings.naturalGasTherms = inputBtuSaved /
          FUEL_ENERGY_CONTENT.naturalGasBtuPerTherm;
        break;
      case 'heating_oil':
        heatingFuelSavings.heatingOilGallons = inputBtuSaved /
          FUEL_ENERGY_CONTENT.heatingOilBtuPerGallon;
        break;
      case 'propane':
        heatingFuelSavings.propaneGallons = inputBtuSaved /
          FUEL_ENERGY_CONTENT.propaneBtuPerGallon;
        break;
    }
  }

  // Cooling savings (electricity)
  const coolingBtuSaved = airSealingAnalysis.annualInfiltrationCoolingBtu *
    reductionFraction * 0.5; // Less savings potential in cooling
  const coolingEfficiency = hvacAnalysis.efficiencyMetrics.effectiveCoolingEfficiency;
  const coolingKwhSaved = coolingEfficiency > 0
    ? coolingBtuSaved / (coolingEfficiency * 1000)
    : 0;

  // Total savings
  const totalElectricitySavings = heatingFuelSavings.electricityKwh + coolingKwhSaved;
  const annualCostSavings =
    totalElectricitySavings * input.utility.rates.electricityRateDollarPerKwh +
    heatingFuelSavings.naturalGasTherms * (input.utility.rates.naturalGasRateDollarPerTherm ?? 1.80) +
    heatingFuelSavings.heatingOilGallons * (input.utility.rates.heatingOilPricePerGallon ?? 3.75) +
    heatingFuelSavings.propaneGallons * (input.utility.rates.propanePricePerGallon ?? 3.25);

  // Estimate cost based on priority sites
  let totalCostLow = 0;
  let totalCostHigh = 0;
  for (const site of airSealingAnalysis.prioritySites.slice(0, 5)) {
    totalCostLow += site.estimatedCost[0];
    totalCostHigh += site.estimatedCost[1];
  }

  // Add labor cost estimate
  totalCostLow = Math.max(totalCostLow, 500); // Minimum job cost
  totalCostHigh = Math.max(totalCostHigh, 1500);

  const incentives = getApplicableIncentives('air_sealing');
  const midCost = (totalCostLow + totalCostHigh) / 2;
  const totalIncentiveValue = calculateTotalIncentiveValue(incentives, midCost);

  const siteMmbtuSaved = heatingBtuSaved * ENERGY_CONVERSIONS.mmbtuPerBtu;
  const payback = midCost / annualCostSavings;
  const netCost = midCost - totalIncentiveValue;
  const paybackAfterIncentives = netCost / annualCostSavings;

  // Calculate SIR (Savings to Investment Ratio)
  const lifetimeYears = 20;
  const sir = calculateSIR(annualCostSavings, netCost, lifetimeYears);

  const priority: RecommendationPriority =
    airSealingAnalysis.tightnessRating === 'very_leaky' ? 'high' :
    (airSealingAnalysis.tightnessRating === 'leaky' ? 'high' : 'medium');

  recommendations.push({
    id: `REC-${id.toString().padStart(3, '0')}`,
    category: 'air_sealing',
    title: 'Comprehensive Air Sealing',
    description: buildAirSealingDescription(airSealingAnalysis),
    priority,
    estimatedCostLow: totalCostLow,
    estimatedCostHigh: totalCostHigh,
    annualElectricitySavingsKwh: totalElectricitySavings,
    annualNaturalGasSavingsTherms: heatingFuelSavings.naturalGasTherms,
    annualHeatingOilSavingsGallons: heatingFuelSavings.heatingOilGallons,
    annualPropaneSavingsGallons: heatingFuelSavings.propaneGallons,
    annualCostSavingsDollars: annualCostSavings,
    annualSiteEnergySavingsMmbtu: siteMmbtuSaved,
    simplePaybackYears: payback,
    estimatedLifeYears: lifetimeYears,
    savingsToInvestmentRatio: sir,
    availableIncentives: incentives,
    netCostAfterIncentives: netCost,
    paybackAfterIncentivesYears: paybackAfterIncentives,
    hasInteractions: true,
    interactsWith: ['REC-' + (id + 1).toString().padStart(3, '0')], // Interacts with insulation
    technicalNotes: `Current ACH50: ${airSealingAnalysis.ach50.toFixed(1)}, ` +
      `Target ACH50: ${airSealingAnalysis.targetAch50.toFixed(1)}. ` +
      `Priority sites: ${airSealingAnalysis.prioritySites.slice(0, 3).map(s => s.site).join(', ')}.`,
  });

  return recommendations;
}

/**
 * Generate insulation recommendations.
 */
function generateInsulationRecommendations(
  input: AuditInput,
  envelopeAnalysis: EnvelopeAnalysisResult,
  hvacAnalysis: HVACAnalysisResult,
  startId: number
): Recommendation[] {
  const recommendations: Recommendation[] = [];
  let id = startId;

  // Check attic insulation
  const attic = input.building.envelope.attic;
  const currentAtticR = envelopeAnalysis.componentBreakdown
    .find(c => c.component === 'Ceiling/Roof')?.effectiveRValue ?? 0;

  if (currentAtticR < IECC_2021_REQUIREMENTS_5A.ceilingRValue * 0.75) {
    // Significant upgrade opportunity
    const targetR = IECC_2021_REQUIREMENTS_5A.ceilingRValue;
    const rIncrease = targetR - currentAtticR;

    // Calculate savings
    const currentUA = attic.areaSqFt / currentAtticR;
    const newUA = attic.areaSqFt / targetR;
    const uaReduction = currentUA - newUA;

    // Heating savings
    const heatingHours = input.siteInfo.heatingDegreeDays * 24 /
      (70 - input.siteInfo.winterDesignTemp);
    const heatingBtuSaved = uaReduction * input.siteInfo.heatingDegreeDays * 24;

    // Cost estimate ($1-2 per sqft for blown insulation)
    const costLow = attic.areaSqFt * 1.0;
    const costHigh = attic.areaSqFt * 2.5;

    // Calculate fuel savings based on primary heating fuel
    const primaryHeating = input.hvac.heatingSystems[0];
    const heatingEfficiency = hvacAnalysis.efficiencyMetrics.effectiveHeatingEfficiency;
    const inputBtuSaved = heatingBtuSaved / heatingEfficiency;

    let electricitySavings = 0;
    let gasSavings = 0;
    let oilSavings = 0;
    let propaneSavings = 0;
    let annualCostSavings = 0;

    if (primaryHeating) {
      switch (primaryHeating.fuelType) {
        case 'electricity':
          electricitySavings = inputBtuSaved / FUEL_ENERGY_CONTENT.electricityBtuPerKwh;
          annualCostSavings = electricitySavings * input.utility.rates.electricityRateDollarPerKwh;
          break;
        case 'natural_gas':
          gasSavings = inputBtuSaved / FUEL_ENERGY_CONTENT.naturalGasBtuPerTherm;
          annualCostSavings = gasSavings * (input.utility.rates.naturalGasRateDollarPerTherm ?? 1.80);
          break;
        case 'heating_oil':
          oilSavings = inputBtuSaved / FUEL_ENERGY_CONTENT.heatingOilBtuPerGallon;
          annualCostSavings = oilSavings * (input.utility.rates.heatingOilPricePerGallon ?? 3.75);
          break;
        case 'propane':
          propaneSavings = inputBtuSaved / FUEL_ENERGY_CONTENT.propaneBtuPerGallon;
          annualCostSavings = propaneSavings * (input.utility.rates.propanePricePerGallon ?? 3.25);
          break;
      }
    }

    const incentives = getApplicableIncentives('insulation');
    const midCost = (costLow + costHigh) / 2;
    const totalIncentiveValue = calculateTotalIncentiveValue(incentives, midCost);
    const siteMmbtuSaved = heatingBtuSaved * ENERGY_CONVERSIONS.mmbtuPerBtu;
    const payback = midCost / annualCostSavings;
    const netCost = midCost - totalIncentiveValue;
    const paybackAfterIncentives = netCost / annualCostSavings;
    const sir = calculateSIR(annualCostSavings, netCost, 30);

    const priority: RecommendationPriority = currentAtticR < 19 ? 'high' : 'medium';

    recommendations.push({
      id: `REC-${id.toString().padStart(3, '0')}`,
      category: 'insulation',
      title: 'Attic Insulation Upgrade',
      description: `Increase attic insulation from R-${currentAtticR.toFixed(0)} to R-${targetR}. ` +
        `Add ${rIncrease.toFixed(0)} R-value of blown cellulose or fiberglass insulation ` +
        `to the attic floor.`,
      priority,
      estimatedCostLow: costLow,
      estimatedCostHigh: costHigh,
      annualElectricitySavingsKwh: electricitySavings,
      annualNaturalGasSavingsTherms: gasSavings,
      annualHeatingOilSavingsGallons: oilSavings,
      annualPropaneSavingsGallons: propaneSavings,
      annualCostSavingsDollars: annualCostSavings,
      annualSiteEnergySavingsMmbtu: siteMmbtuSaved,
      simplePaybackYears: payback,
      estimatedLifeYears: 30,
      savingsToInvestmentRatio: sir,
      availableIncentives: incentives,
      netCostAfterIncentives: netCost,
      paybackAfterIncentivesYears: paybackAfterIncentives,
      hasInteractions: true,
      interactsWith: ['REC-' + (id - 1).toString().padStart(3, '0')],
      technicalNotes: `Current: R-${currentAtticR.toFixed(0)}, Code requirement: R-${targetR}. ` +
        `${attic.areaSqFt} sqft of ceiling area.`,
    });
    id++;
  }

  return recommendations;
}

/**
 * Generate HVAC recommendations.
 */
function generateHVACRecommendations(
  input: AuditInput,
  hvacAnalysis: HVACAnalysisResult,
  startId: number
): Recommendation[] {
  const recommendations: Recommendation[] = [];
  let id = startId;

  // Check heating system efficiency and age
  for (const system of input.hvac.heatingSystems) {
    const age = new Date().getFullYear() - system.yearInstalled;
    const expectedLifetime = EQUIPMENT_LIFETIME_YEARS[
      system.systemType.includes('furnace') ? 'gasFurnace' :
      (system.systemType.includes('boiler') ? 'gasBoiler' : 'heatPump')
    ];

    // Recommend replacement if old or inefficient
    if (age > expectedLifetime * 0.7 ||
        (system.efficiencyType === 'afue' && system.efficiencyRating < 0.85)) {

      // Calculate savings from upgrading to high-efficiency heat pump
      const currentDetail = hvacAnalysis.heatingDetails.find(d => d.systemId === system.id);
      if (!currentDetail) continue;

      // Estimate new system performance
      const newHSPF2 = ENERGY_STAR_REQUIREMENTS.heatPumpHSPF2;
      const currentCost = currentDetail.annualCost;

      // Heat pump electricity cost (simplified)
      const heatingLoad = currentDetail.annualOutput;
      const newKwh = heatingLoad / (newHSPF2 * 1000);
      const newCost = newKwh * input.utility.rates.electricityRateDollarPerKwh;

      const annualCostSavings = Math.max(0, currentCost - newCost);

      // Equipment cost
      const tons = Math.ceil(hvacAnalysis.heatingLoadBtuHr / 12000);
      const costLow = tons * 3000;
      const costHigh = tons * 6000;

      const incentives = getApplicableIncentives('heating', true);
      const midCost = (costLow + costHigh) / 2;
      const totalIncentiveValue = calculateTotalIncentiveValue(incentives, midCost);
      const payback = midCost / annualCostSavings;
      const netCost = midCost - totalIncentiveValue;
      const paybackAfterIncentives = netCost / annualCostSavings;
      const sir = calculateSIR(annualCostSavings, netCost, 15);

      const priority: RecommendationPriority = age > expectedLifetime ? 'high' : 'medium';

      // Electricity savings (for heat pumps replacing combustion)
      let electricitySavings = 0;
      let gasSavings = 0;
      let oilSavings = 0;
      let propaneSavings = 0;

      if (system.fuelType === 'natural_gas') {
        gasSavings = currentDetail.annualFuelConsumption;
        electricitySavings = -newKwh; // Negative because using more electricity
      } else if (system.fuelType === 'heating_oil') {
        oilSavings = currentDetail.annualFuelConsumption;
        electricitySavings = -newKwh;
      } else if (system.fuelType === 'propane') {
        propaneSavings = currentDetail.annualFuelConsumption;
        electricitySavings = -newKwh;
      }

      const siteEnergySavings = (heatingLoad /
        (system.fuelType === 'electricity' ? FUEL_ENERGY_CONTENT.electricityBtuPerKwh :
         FUEL_ENERGY_CONTENT.naturalGasBtuPerTherm)) * ENERGY_CONVERSIONS.mmbtuPerBtu;

      recommendations.push({
        id: `REC-${id.toString().padStart(3, '0')}`,
        category: 'heating',
        title: 'High-Efficiency Heat Pump Installation',
        description: `Replace ${age}-year-old ${system.systemType.replace(/_/g, ' ')} with ` +
          `ENERGY STAR qualified cold-climate heat pump. New system will provide both ` +
          `heating and cooling with significantly lower operating costs.`,
        priority,
        estimatedCostLow: costLow,
        estimatedCostHigh: costHigh,
        annualElectricitySavingsKwh: electricitySavings,
        annualNaturalGasSavingsTherms: gasSavings,
        annualHeatingOilSavingsGallons: oilSavings,
        annualPropaneSavingsGallons: propaneSavings,
        annualCostSavingsDollars: annualCostSavings,
        annualSiteEnergySavingsMmbtu: siteEnergySavings,
        simplePaybackYears: payback,
        estimatedLifeYears: 15,
        savingsToInvestmentRatio: sir,
        availableIncentives: incentives,
        netCostAfterIncentives: netCost,
        paybackAfterIncentivesYears: paybackAfterIncentives,
        hasInteractions: false,
        interactsWith: [],
        technicalNotes: `Current system: ${system.systemType}, Age: ${age} years, ` +
          `Efficiency: ${system.efficiencyRating} ${system.efficiencyType.toUpperCase()}. ` +
          `Recommend ${tons}-ton heat pump.`,
      });
      id++;
    }
  }

  return recommendations;
}

/**
 * Generate water heating recommendations.
 */
function generateWaterHeatingRecommendations(
  input: AuditInput,
  waterHeatingAnalysis: WaterHeatingAnalysisResult,
  startId: number
): Recommendation[] {
  const recommendations: Recommendation[] = [];
  let id = startId;

  const wh = input.dhw.primaryWaterHeater;
  const age = new Date().getFullYear() - wh.yearInstalled;
  const expectedLifetime = EQUIPMENT_LIFETIME_YEARS[
    wh.type === 'heat_pump' ? 'heatPumpWaterHeater' :
    (wh.fuelType === 'electricity' ? 'electricWaterHeater' : 'gasWaterHeater')
  ];

  // Recommend heat pump water heater if using standard electric or old gas
  if ((wh.fuelType === 'electricity' && wh.type === 'storage_tank') ||
      (age > expectedLifetime * 0.7)) {

    const currentCost = waterHeatingAnalysis.annualCost;

    // Heat pump water heater savings
    const newUEF = ENERGY_STAR_REQUIREMENTS.heatPumpWaterHeaterUEF;
    const energyDelivered = waterHeatingAnalysis.annualEnergyDeliveredBtu;
    const newKwh = energyDelivered / (newUEF * FUEL_ENERGY_CONTENT.electricityBtuPerKwh);
    const newCost = newKwh * input.utility.rates.electricityRateDollarPerKwh;

    const annualCostSavings = Math.max(0, currentCost - newCost);

    // Equipment cost
    const costLow = 1500;
    const costHigh = 3000;

    const incentives = getApplicableIncentives('water_heating', true);
    const midCost = (costLow + costHigh) / 2;
    const totalIncentiveValue = calculateTotalIncentiveValue(incentives, midCost);
    const payback = annualCostSavings > 0 ? midCost / annualCostSavings : 99;
    const netCost = midCost - totalIncentiveValue;
    const paybackAfterIncentives = annualCostSavings > 0 ? netCost / annualCostSavings : 99;
    const sir = calculateSIR(annualCostSavings, netCost, 15);

    const currentDetail = waterHeatingAnalysis.heaterDetails[0];
    let electricitySavings = 0;
    let gasSavings = 0;

    if (wh.fuelType === 'electricity') {
      electricitySavings = (currentDetail?.annualFuelConsumption ?? 0) - newKwh;
    } else if (wh.fuelType === 'natural_gas') {
      gasSavings = currentDetail?.annualFuelConsumption ?? 0;
      electricitySavings = -newKwh;
    }

    const siteEnergySavings = energyDelivered /
      (wh.efficiencyRating * FUEL_ENERGY_CONTENT.electricityBtuPerKwh) -
      newKwh * FUEL_ENERGY_CONTENT.electricityBtuPerKwh;

    const priority: RecommendationPriority =
      (wh.fuelType === 'electricity' && wh.type === 'storage_tank') ? 'high' : 'medium';

    recommendations.push({
      id: `REC-${id.toString().padStart(3, '0')}`,
      category: 'water_heating',
      title: 'Heat Pump Water Heater Installation',
      description: `Replace ${age}-year-old ${wh.type.replace(/_/g, ' ')} water heater with ` +
        `ENERGY STAR qualified heat pump water heater. Heat pump water heaters use ` +
        `60-70% less electricity than standard electric water heaters.`,
      priority,
      estimatedCostLow: costLow,
      estimatedCostHigh: costHigh,
      annualElectricitySavingsKwh: electricitySavings,
      annualNaturalGasSavingsTherms: gasSavings,
      annualHeatingOilSavingsGallons: 0,
      annualPropaneSavingsGallons: 0,
      annualCostSavingsDollars: annualCostSavings,
      annualSiteEnergySavingsMmbtu: siteEnergySavings * ENERGY_CONVERSIONS.mmbtuPerBtu,
      simplePaybackYears: payback,
      estimatedLifeYears: 15,
      savingsToInvestmentRatio: sir,
      availableIncentives: incentives,
      netCostAfterIncentives: netCost,
      paybackAfterIncentivesYears: paybackAfterIncentives,
      hasInteractions: false,
      interactsWith: [],
      technicalNotes: `Current: ${wh.type}, ${wh.fuelType}, UEF: ${wh.efficiencyRating}. ` +
        `Age: ${age} years. Daily usage: ${waterHeatingAnalysis.dailyUsageGallons.toFixed(0)} gallons.`,
    });
    id++;
  }

  return recommendations;
}

/**
 * Generate lighting recommendations.
 */
function generateLightingRecommendations(
  input: AuditInput,
  lightingAnalysis: LightingApplianceAnalysisResult,
  startId: number
): Recommendation[] {
  const recommendations: Recommendation[] = [];
  let id = startId;

  const potentialSavings = lightingAnalysis.lighting.potentialLedSavingsKwh;

  if (potentialSavings > 100) {
    // Count non-LED bulbs
    const nonLedCount = Object.values(lightingAnalysis.lighting.byLampType)
      .filter((_, i) => i !== 3) // Not LED
      .reduce((sum, t) => sum + t.count, 0);

    // Cost estimate ($3-8 per LED bulb)
    const costLow = nonLedCount * 3;
    const costHigh = nonLedCount * 8;

    const annualCostSavings = potentialSavings * input.utility.rates.electricityRateDollarPerKwh;

    const midCost = (costLow + costHigh) / 2;
    const payback = midCost / annualCostSavings;
    const sir = calculateSIR(annualCostSavings, midCost, 10);

    const priority: RecommendationPriority = potentialSavings > 500 ? 'high' : 'medium';

    recommendations.push({
      id: `REC-${id.toString().padStart(3, '0')}`,
      category: 'lighting',
      title: 'LED Lighting Upgrade',
      description: `Replace ${nonLedCount} non-LED bulbs with LED equivalents. ` +
        `LED bulbs use 75% less energy and last 25 times longer than incandescent bulbs.`,
      priority,
      estimatedCostLow: costLow,
      estimatedCostHigh: costHigh,
      annualElectricitySavingsKwh: potentialSavings,
      annualNaturalGasSavingsTherms: 0,
      annualHeatingOilSavingsGallons: 0,
      annualPropaneSavingsGallons: 0,
      annualCostSavingsDollars: annualCostSavings,
      annualSiteEnergySavingsMmbtu: potentialSavings * FUEL_ENERGY_CONTENT.electricityBtuPerKwh *
        ENERGY_CONVERSIONS.mmbtuPerBtu,
      simplePaybackYears: payback,
      estimatedLifeYears: 10,
      savingsToInvestmentRatio: sir,
      availableIncentives: [],
      netCostAfterIncentives: midCost,
      paybackAfterIncentivesYears: payback,
      hasInteractions: false,
      interactsWith: [],
      technicalNotes: `Current: ${input.lightingAndAppliances.lighting.percentLed}% LED, ` +
        `${input.lightingAndAppliances.lighting.percentIncandescent}% incandescent/halogen. ` +
        `${nonLedCount} bulbs to replace.`,
    });
  }

  return recommendations;
}

/**
 * Generate controls recommendations (thermostat, etc.).
 */
function generateControlsRecommendations(
  input: AuditInput,
  hvacAnalysis: HVACAnalysisResult,
  startId: number
): Recommendation[] {
  const recommendations: Recommendation[] = [];
  let id = startId;

  // Smart thermostat recommendation
  if (input.hvac.thermostat.type !== 'smart') {
    // Estimate 10-15% savings from smart thermostat
    const currentHvacCost = hvacAnalysis.totalAnnualCost;
    const savingsRate = input.hvac.thermostat.type === 'manual' ? 0.15 : 0.08;
    const annualCostSavings = currentHvacCost * savingsRate;

    const costLow = 150;
    const costHigh = 300;

    const incentives = getApplicableIncentives('controls');
    const midCost = (costLow + costHigh) / 2;
    const totalIncentiveValue = calculateTotalIncentiveValue(incentives, midCost);
    const payback = midCost / annualCostSavings;
    const netCost = midCost - totalIncentiveValue;
    const paybackAfterIncentives = netCost / annualCostSavings;
    const sir = calculateSIR(annualCostSavings, netCost, 10);

    // Distribute savings across fuels based on current usage
    const heatingFraction = hvacAnalysis.annualHeatingCost / hvacAnalysis.totalAnnualCost;
    const coolingFraction = hvacAnalysis.annualCoolingCost / hvacAnalysis.totalAnnualCost;

    const heatingSavings = annualCostSavings * heatingFraction;
    const coolingSavings = annualCostSavings * coolingFraction;

    recommendations.push({
      id: `REC-${id.toString().padStart(3, '0')}`,
      category: 'controls',
      title: 'Smart Thermostat Installation',
      description: `Install a smart thermostat to optimize heating and cooling schedules. ` +
        `Smart thermostats learn your schedule and preferences, automatically adjusting ` +
        `temperatures for comfort and efficiency.`,
      priority: 'medium',
      estimatedCostLow: costLow,
      estimatedCostHigh: costHigh,
      annualElectricitySavingsKwh: coolingSavings / input.utility.rates.electricityRateDollarPerKwh,
      annualNaturalGasSavingsTherms: heatingSavings /
        (input.utility.rates.naturalGasRateDollarPerTherm ?? 1.80) * 0.5,
      annualHeatingOilSavingsGallons: 0,
      annualPropaneSavingsGallons: 0,
      annualCostSavingsDollars: annualCostSavings,
      annualSiteEnergySavingsMmbtu: annualCostSavings * 0.01, // Rough estimate
      simplePaybackYears: payback,
      estimatedLifeYears: 10,
      savingsToInvestmentRatio: sir,
      availableIncentives: incentives,
      netCostAfterIncentives: netCost,
      paybackAfterIncentivesYears: paybackAfterIncentives,
      hasInteractions: false,
      interactsWith: [],
      technicalNotes: `Current thermostat: ${input.hvac.thermostat.type}. ` +
        `Estimated ${(savingsRate * 100).toFixed(0)}% HVAC savings.`,
    });
  }

  return recommendations;
}

/**
 * Calculate Savings-to-Investment Ratio.
 */
function calculateSIR(
  annualSavings: number,
  investment: number,
  lifetimeYears: number
): number {
  if (investment <= 0) return 0;

  // Present value of savings over lifetime
  let pvSavings = 0;
  for (let year = 1; year <= lifetimeYears; year++) {
    pvSavings += annualSavings / Math.pow(1 + DISCOUNT_RATE, year);
  }

  return pvSavings / investment;
}

/**
 * Build air sealing description.
 */
function buildAirSealingDescription(analysis: AirSealingAnalysisResult): string {
  const sites = analysis.prioritySites
    .slice(0, 3)
    .map(s => s.site.replace(/_/g, ' '))
    .join(', ');

  return `Seal air leaks throughout the home to reduce drafts and energy waste. ` +
    `Current building tightness: ${analysis.tightnessRating.replace(/_/g, ' ')} ` +
    `(${analysis.ach50.toFixed(1)} ACH50). Priority areas include: ${sites}. ` +
    `Target: ${analysis.targetAch50.toFixed(1)} ACH50.`;
}
