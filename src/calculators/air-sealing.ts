/**
 * Air Sealing and Weatherization Calculation Module.
 *
 * Calculates infiltration rates, air leakage loads, and potential
 * savings from air sealing improvements.
 *
 * Uses the LBL (Lawrence Berkeley Laboratory) infiltration model
 * for converting blower door measurements to natural infiltration.
 */

import type {
  AirSealingAssessment,
  BlowerDoorTest,
  VisualAirSealingAssessment,
  AirLeakageSite,
  AirLeakageSiteAssessment,
} from '../types/air-sealing';
import type { BuildingCharacteristics } from '../types/building';
import type { SiteInfo } from '../types/audit';
import {
  LBL_N_FACTORS,
  HEATING_LOAD_CONSTANTS,
  COOLING_LOAD_CONSTANTS,
} from '../constants/connecticut-climate';

/**
 * Result of air sealing analysis.
 */
export interface AirSealingAnalysisResult {
  /** Measured or estimated ACH50 */
  readonly ach50: number;
  /** Natural air changes per hour (ACHnat) */
  readonly achNatural: number;
  /** Infiltration rate in CFM */
  readonly infiltrationCfm: number;
  /** Annual infiltration heating load (BTU) */
  readonly annualInfiltrationHeatingBtu: number;
  /** Annual infiltration cooling load (BTU) */
  readonly annualInfiltrationCoolingBtu: number;
  /** Building tightness rating */
  readonly tightnessRating: TightnessRating;
  /** Target ACH50 for air sealing */
  readonly targetAch50: number;
  /** Potential reduction in ACH50 from sealing */
  readonly potentialReductionAch50: number;
  /** Estimated heating savings from air sealing (BTU) */
  readonly potentialHeatingSavingsBtu: number;
  /** Priority air sealing sites */
  readonly prioritySites: AirSealingPriority[];
  /** Ventilation adequacy assessment */
  readonly ventilationAdequacy: VentilationAdequacy;
}

/**
 * Building tightness ratings based on ACH50.
 */
export type TightnessRating =
  | 'very_tight'    // < 3 ACH50
  | 'tight'         // 3-5 ACH50
  | 'average'       // 5-10 ACH50
  | 'leaky'         // 10-15 ACH50
  | 'very_leaky';   // > 15 ACH50

/**
 * Priority air sealing site with estimated impact.
 */
export interface AirSealingPriority {
  readonly site: AirLeakageSite;
  readonly priority: 'high' | 'medium' | 'low';
  readonly estimatedCfmReduction: number;
  readonly estimatedCost: [number, number]; // Low-high range
  readonly notes: string;
}

/**
 * Ventilation adequacy assessment.
 */
export interface VentilationAdequacy {
  /** Required ventilation per ASHRAE 62.2 (CFM) */
  readonly requiredCfm: number;
  /** Current estimated natural ventilation (CFM) */
  readonly currentCfm: number;
  /** Whether mechanical ventilation is needed post-sealing */
  readonly mechanicalVentilationNeeded: boolean;
  /** Minimum ACH50 to maintain without mechanical ventilation */
  readonly minimumAch50WithoutMechVent: number;
}

/**
 * Typical ACH50 reductions from sealing various sites.
 */
const SEALING_IMPACT_CFM50: Record<AirLeakageSite, { perUnit: number; typical: number }> = {
  attic_hatch: { perUnit: 50, typical: 50 },
  attic_penetrations: { perUnit: 30, typical: 150 },
  recessed_lights: { perUnit: 15, typical: 100 },
  dropped_soffits: { perUnit: 100, typical: 100 },
  balloon_framing: { perUnit: 75, typical: 150 },
  rim_joist: { perUnit: 3, typical: 200 },  // Per linear foot
  basement_penetrations: { perUnit: 25, typical: 75 },
  windows_doors: { perUnit: 10, typical: 100 }, // Per unit
  electrical_outlets: { perUnit: 2, typical: 50 }, // Per outlet
  plumbing_penetrations: { perUnit: 10, typical: 40 },
  fireplace: { perUnit: 150, typical: 150 },
  whole_house_fan: { perUnit: 200, typical: 200 },
  dryer_vent: { perUnit: 15, typical: 15 },
  range_hood: { perUnit: 10, typical: 10 },
  bath_fans: { perUnit: 5, typical: 20 },
} as const;

/**
 * Typical costs for sealing various sites.
 */
const SEALING_COSTS: Record<AirLeakageSite, [number, number]> = {
  attic_hatch: [50, 150],
  attic_penetrations: [200, 500],
  recessed_lights: [15, 30],        // Per light
  dropped_soffits: [150, 400],
  balloon_framing: [300, 800],
  rim_joist: [3, 6],                // Per linear foot
  basement_penetrations: [100, 300],
  windows_doors: [50, 150],         // Weatherstripping/caulking
  electrical_outlets: [3, 8],       // Per outlet with foam gasket
  plumbing_penetrations: [50, 150],
  fireplace: [100, 300],
  whole_house_fan: [75, 200],
  dryer_vent: [25, 75],
  range_hood: [25, 75],
  bath_fans: [20, 50],              // Per fan
} as const;

/**
 * Estimate ACH50 from visual assessment when no blower door test.
 *
 * @param visual - Visual assessment results
 * @param building - Building characteristics
 * @returns Estimated ACH50
 */
export function estimateAch50FromVisual(
  visual: VisualAirSealingAssessment,
  building: BuildingCharacteristics
): number {
  // Base ACH50 by construction era
  let baseAch50: number;
  if (building.yearBuilt < 1950) {
    baseAch50 = 15;
  } else if (building.yearBuilt < 1980) {
    baseAch50 = 12;
  } else if (building.yearBuilt < 2000) {
    baseAch50 = 10;
  } else if (building.yearBuilt < 2010) {
    baseAch50 = 7;
  } else {
    baseAch50 = 5;
  }

  // Adjust based on visual assessment
  switch (visual.estimatedLeakageLevel) {
    case 'tight':
      baseAch50 *= 0.7;
      break;
    case 'average':
      // No adjustment
      break;
    case 'leaky':
      baseAch50 *= 1.3;
      break;
    case 'very_leaky':
      baseAch50 *= 1.6;
      break;
  }

  // Adjust for specific conditions
  if (visual.draftsDetected) {
    baseAch50 *= 1.15;
  }

  // Adjust for foundation type
  if (building.envelope.foundation.type === 'crawlspace' &&
      !building.envelope.foundation.isConditioned) {
    baseAch50 *= 1.1;
  }

  // Adjust for attached garage
  if (building.hasAttachedGarage) {
    baseAch50 *= 1.05;
  }

  return baseAch50;
}

/**
 * Convert ACH50 to natural infiltration using LBL model.
 *
 * The LBL model accounts for building height, climate, and shielding.
 * ACHnat = ACH50 / N, where N varies by conditions.
 *
 * @param ach50 - Air changes per hour at 50 pascals
 * @param stories - Number of stories
 * @returns Natural air changes per hour
 */
export function convertAch50ToNatural(ach50: number, stories: number): number {
  let nFactor: number;

  if (stories === 1) {
    nFactor = LBL_N_FACTORS.oneStory;
  } else if (stories === 2) {
    nFactor = LBL_N_FACTORS.twoStory;
  } else {
    nFactor = LBL_N_FACTORS.threeStory;
  }

  return ach50 / nFactor;
}

/**
 * Calculate infiltration CFM from ACH and volume.
 *
 * @param achNatural - Natural air changes per hour
 * @param volumeCuFt - Building volume in cubic feet
 * @returns Infiltration rate in CFM
 */
export function calculateInfiltrationCfm(
  achNatural: number,
  volumeCuFt: number
): number {
  return (achNatural * volumeCuFt) / 60;
}

/**
 * Calculate annual infiltration heating load.
 *
 * @param infiltrationCfm - Infiltration rate in CFM
 * @param heatingDegreeDays - Heating degree days
 * @returns Annual infiltration heating load in BTU
 */
export function calculateAnnualInfiltrationHeatingLoad(
  infiltrationCfm: number,
  heatingDegreeDays: number
): number {
  // Q = 1.08 × CFM × ΔT × hours
  // For degree-days: Q = 1.08 × CFM × HDD × 24
  return 1.08 * infiltrationCfm * heatingDegreeDays * 24;
}

/**
 * Calculate annual infiltration cooling load.
 *
 * Includes both sensible and latent components.
 *
 * @param infiltrationCfm - Infiltration rate in CFM
 * @param coolingDegreeDays - Cooling degree days
 * @returns Annual infiltration cooling load in BTU
 */
export function calculateAnnualInfiltrationCoolingLoad(
  infiltrationCfm: number,
  coolingDegreeDays: number
): number {
  // Sensible: Q = 1.08 × CFM × ΔT × hours
  const sensibleLoad = 1.08 * infiltrationCfm * coolingDegreeDays * 24;

  // Latent load (humidity) - significant in Connecticut summers
  // Approximately 30% of sensible for humid climate
  const latentLoad = sensibleLoad * COOLING_LOAD_CONSTANTS.latentLoadFraction;

  return sensibleLoad + latentLoad;
}

/**
 * Determine tightness rating from ACH50.
 *
 * @param ach50 - Air changes per hour at 50 pascals
 * @returns Tightness rating
 */
export function getTightnessRating(ach50: number): TightnessRating {
  if (ach50 < 3) return 'very_tight';
  if (ach50 < 5) return 'tight';
  if (ach50 < 10) return 'average';
  if (ach50 < 15) return 'leaky';
  return 'very_leaky';
}

/**
 * Calculate target ACH50 for air sealing.
 *
 * Target is based on ASHRAE 62.2 ventilation requirements
 * and practical limits of air sealing.
 *
 * @param building - Building characteristics
 * @returns Target ACH50
 */
export function calculateTargetAch50(
  building: BuildingCharacteristics
): number {
  // Minimum for ventilation: approximately 0.35 ACH natural
  // With N-factor of 18 (average), this is about 6 ACH50
  // However, modern construction targets 3-5 ACH50 with mechanical ventilation

  // For older homes, a practical target is to reduce by 30-50%
  // but not below 5 ACH50 without mechanical ventilation

  // Calculate minimum based on ASHRAE 62.2
  const requiredCfm = calculateAshrae622Cfm(building);
  const volume = building.conditionedAreaSqFt * building.ceilingHeightFt;
  const minAchNatural = (requiredCfm * 60) / volume;
  const minAch50 = minAchNatural * LBL_N_FACTORS.twoStory;

  // Target is the higher of code minimum or 5 ACH50
  return Math.max(minAch50, 5);
}

/**
 * Calculate ASHRAE 62.2 required ventilation.
 *
 * Qtot = 0.03 × Afloor + 7.5 × (Nbr + 1)
 *
 * @param building - Building characteristics
 * @returns Required ventilation in CFM
 */
export function calculateAshrae622Cfm(building: BuildingCharacteristics): number {
  // ASHRAE 62.2-2019 formula
  const areaComponent = 0.03 * building.conditionedAreaSqFt;
  const occupantComponent = 7.5 * (building.bedrooms + 1);

  return areaComponent + occupantComponent;
}

/**
 * Identify priority air sealing sites.
 *
 * @param assessment - Visual air sealing assessment
 * @param currentAch50 - Current ACH50
 * @param targetAch50 - Target ACH50
 * @returns Prioritized list of sealing sites
 */
export function identifyPrioritySites(
  assessment: VisualAirSealingAssessment,
  currentAch50: number,
  targetAch50: number
): AirSealingPriority[] {
  const priorities: AirSealingPriority[] = [];
  const cfm50Reduction = (currentAch50 - targetAch50);

  for (const siteAssessment of assessment.siteAssessments) {
    if (!siteAssessment.isPresent ||
        siteAssessment.condition === 'sealed' ||
        siteAssessment.condition === 'not_accessible') {
      continue;
    }

    const impact = SEALING_IMPACT_CFM50[siteAssessment.site];
    const cost = SEALING_COSTS[siteAssessment.site];

    // Calculate estimated CFM reduction
    let cfmReduction: number;
    if (siteAssessment.site === 'electrical_outlets' ||
        siteAssessment.site === 'recessed_lights' ||
        siteAssessment.site === 'windows_doors' ||
        siteAssessment.site === 'bath_fans') {
      cfmReduction = impact.perUnit * siteAssessment.quantity;
    } else {
      cfmReduction = impact.typical;
    }

    // Adjust for current condition
    if (siteAssessment.condition === 'partially_sealed') {
      cfmReduction *= 0.5;
    }

    // Determine priority based on cost-effectiveness
    const costMid = (cost[0] + cost[1]) / 2;
    const costPerCfm = costMid / cfmReduction;

    let priority: 'high' | 'medium' | 'low';
    if (costPerCfm < 3) {
      priority = 'high';
    } else if (costPerCfm < 8) {
      priority = 'medium';
    } else {
      priority = 'low';
    }

    // Generate notes
    let notes = '';
    switch (siteAssessment.site) {
      case 'attic_hatch':
        notes = 'Weatherstrip and insulate attic hatch/door';
        break;
      case 'attic_penetrations':
        notes = 'Seal around plumbing vents, wiring, chimneys with fire-rated caulk';
        break;
      case 'recessed_lights':
        notes = 'Install airtight covers over recessed lights from attic side';
        break;
      case 'dropped_soffits':
        notes = 'Block and seal kitchen/bath soffits from attic';
        break;
      case 'rim_joist':
        notes = 'Seal rim joist with spray foam or rigid foam and caulk';
        break;
      case 'fireplace':
        notes = 'Install chimney balloon or top-sealing damper';
        break;
      default:
        notes = 'Seal with appropriate caulk or foam';
    }

    priorities.push({
      site: siteAssessment.site,
      priority,
      estimatedCfmReduction: cfmReduction,
      estimatedCost: cost,
      notes,
    });
  }

  // Sort by priority (high first), then by CFM reduction
  return priorities.sort((a, b) => {
    const priorityOrder = { high: 0, medium: 1, low: 2 };
    if (priorityOrder[a.priority] !== priorityOrder[b.priority]) {
      return priorityOrder[a.priority] - priorityOrder[b.priority];
    }
    return b.estimatedCfmReduction - a.estimatedCfmReduction;
  });
}

/**
 * Assess ventilation adequacy.
 *
 * @param building - Building characteristics
 * @param currentAchNatural - Current natural ACH
 * @param targetAch50 - Target ACH50 after sealing
 * @returns Ventilation adequacy assessment
 */
export function assessVentilationAdequacy(
  building: BuildingCharacteristics,
  currentAchNatural: number,
  targetAch50: number
): VentilationAdequacy {
  const volume = building.conditionedAreaSqFt * building.ceilingHeightFt;
  const requiredCfm = calculateAshrae622Cfm(building);
  const currentCfm = (currentAchNatural * volume) / 60;

  // Calculate minimum ACH50 to meet ventilation without mechanical
  const minAchNatural = (requiredCfm * 60) / volume;
  const nFactor = building.stories === 1 ? LBL_N_FACTORS.oneStory :
    (building.stories === 2 ? LBL_N_FACTORS.twoStory : LBL_N_FACTORS.threeStory);
  const minimumAch50WithoutMechVent = minAchNatural * nFactor;

  // Mechanical ventilation needed if target is below minimum
  const mechanicalVentilationNeeded = targetAch50 < minimumAch50WithoutMechVent;

  return {
    requiredCfm,
    currentCfm,
    mechanicalVentilationNeeded,
    minimumAch50WithoutMechVent,
  };
}

/**
 * Perform complete air sealing analysis.
 *
 * @param assessment - Air sealing assessment data
 * @param building - Building characteristics
 * @param siteInfo - Site climate information
 * @returns Complete air sealing analysis
 */
export function analyzeAirSealing(
  assessment: AirSealingAssessment,
  building: BuildingCharacteristics,
  siteInfo: SiteInfo
): AirSealingAnalysisResult {
  // Get or estimate ACH50
  let ach50: number;
  if (assessment.blowerDoorTest.wasPerformed && assessment.blowerDoorTest.ach50) {
    ach50 = assessment.blowerDoorTest.ach50;
  } else if (assessment.blowerDoorTest.wasPerformed && assessment.blowerDoorTest.cfm50) {
    // Calculate ACH50 from CFM50
    const volume = building.conditionedAreaSqFt * building.ceilingHeightFt;
    ach50 = (assessment.blowerDoorTest.cfm50 * 60) / volume;
  } else {
    // Estimate from visual assessment
    ach50 = estimateAch50FromVisual(assessment.visualAssessment, building);
  }

  // Calculate natural infiltration
  const achNatural = convertAch50ToNatural(ach50, building.stories);
  const volume = building.conditionedAreaSqFt * building.ceilingHeightFt;
  const infiltrationCfm = calculateInfiltrationCfm(achNatural, volume);

  // Calculate annual loads
  const annualInfiltrationHeatingBtu = calculateAnnualInfiltrationHeatingLoad(
    infiltrationCfm,
    siteInfo.heatingDegreeDays
  );
  const annualInfiltrationCoolingBtu = calculateAnnualInfiltrationCoolingLoad(
    infiltrationCfm,
    siteInfo.coolingDegreeDays
  );

  // Determine target and potential reduction
  const targetAch50 = calculateTargetAch50(building);
  const potentialReductionAch50 = Math.max(0, ach50 - targetAch50);

  // Calculate potential savings
  const reductionFraction = potentialReductionAch50 / ach50;
  const potentialHeatingSavingsBtu = annualInfiltrationHeatingBtu * reductionFraction;

  // Identify priority sites
  const prioritySites = identifyPrioritySites(
    assessment.visualAssessment,
    ach50,
    targetAch50
  );

  // Assess ventilation adequacy
  const ventilationAdequacy = assessVentilationAdequacy(
    building,
    achNatural,
    targetAch50
  );

  return {
    ach50,
    achNatural,
    infiltrationCfm,
    annualInfiltrationHeatingBtu,
    annualInfiltrationCoolingBtu,
    tightnessRating: getTightnessRating(ach50),
    targetAch50,
    potentialReductionAch50,
    potentialHeatingSavingsBtu,
    prioritySites,
    ventilationAdequacy,
  };
}

/**
 * Calculate savings from specific air sealing measures.
 *
 * @param currentAch50 - Current ACH50
 * @param cfm50Reduction - Estimated CFM50 reduction from sealing
 * @param building - Building characteristics
 * @param siteInfo - Site climate information
 * @returns Annual energy savings in BTU
 */
export function calculateAirSealingSavings(
  currentAch50: number,
  cfm50Reduction: number,
  building: BuildingCharacteristics,
  siteInfo: SiteInfo
): { heatingBtuSaved: number; coolingBtuSaved: number } {
  const volume = building.conditionedAreaSqFt * building.ceilingHeightFt;

  // Convert CFM50 reduction to ACH50 reduction
  const ach50Reduction = (cfm50Reduction * 60) / volume;
  const newAch50 = currentAch50 - ach50Reduction;

  // Calculate natural ACH for both scenarios
  const currentAchNatural = convertAch50ToNatural(currentAch50, building.stories);
  const newAchNatural = convertAch50ToNatural(newAch50, building.stories);

  // Calculate CFM for both
  const currentCfm = calculateInfiltrationCfm(currentAchNatural, volume);
  const newCfm = calculateInfiltrationCfm(newAchNatural, volume);

  // Calculate heating savings
  const currentHeatingBtu = calculateAnnualInfiltrationHeatingLoad(
    currentCfm,
    siteInfo.heatingDegreeDays
  );
  const newHeatingBtu = calculateAnnualInfiltrationHeatingLoad(
    newCfm,
    siteInfo.heatingDegreeDays
  );

  // Calculate cooling savings
  const currentCoolingBtu = calculateAnnualInfiltrationCoolingLoad(
    currentCfm,
    siteInfo.coolingDegreeDays
  );
  const newCoolingBtu = calculateAnnualInfiltrationCoolingLoad(
    newCfm,
    siteInfo.coolingDegreeDays
  );

  return {
    heatingBtuSaved: currentHeatingBtu - newHeatingBtu,
    coolingBtuSaved: currentCoolingBtu - newCoolingBtu,
  };
}
