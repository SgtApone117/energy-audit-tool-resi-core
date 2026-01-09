/**
 * Building Envelope Calculation Module.
 *
 * Calculates thermal characteristics of the building shell including
 * walls, roof/ceiling, foundation, windows, and doors.
 *
 * All calculations follow ASHRAE methods and use SI-to-IP conversions
 * consistent with standard HVAC engineering practice.
 */

import type {
  BuildingEnvelope,
  WallAssembly,
  AtticAssembly,
  FoundationAssembly,
  Window,
  Door,
  InsulationSpec,
  Orientation,
} from '../types/building';
import type { SiteInfo } from '../types/audit';
import {
  INSULATION_R_PER_INCH,
  INSULATION_CONDITION_FACTORS,
  WALL_FRAMING_FACTORS,
  WALL_BASE_R_VALUES,
  WALL_CAVITY_DEPTH,
  WINDOW_U_FACTORS,
  WINDOW_SHGC,
  DOOR_U_FACTORS,
  FOUNDATION_THERMAL_FACTORS,
  AIR_FILM_RESISTANCE,
  RADIANT_BARRIER_EFFECT,
} from '../constants/thermal-properties';
import { GROUND_TEMPERATURES } from '../constants/connecticut-climate';

/**
 * Result of envelope thermal analysis.
 */
export interface EnvelopeAnalysisResult {
  /** Total building heat loss coefficient (BTU/hr·°F) */
  readonly totalUA: number;
  /** Wall heat loss coefficient by orientation */
  readonly wallUA: Record<Orientation, number>;
  /** Total wall UA */
  readonly totalWallUA: number;
  /** Ceiling/roof heat loss coefficient */
  readonly ceilingUA: number;
  /** Foundation heat loss coefficient */
  readonly foundationUA: number;
  /** Window heat loss coefficient */
  readonly windowUA: number;
  /** Door heat loss coefficient */
  readonly doorUA: number;
  /** Total window area by orientation (sq ft) */
  readonly windowAreaByOrientation: Record<Orientation, number>;
  /** Total window SHGC by orientation (area-weighted) */
  readonly windowShgcByOrientation: Record<Orientation, number>;
  /** Effective envelope R-value (area-weighted average) */
  readonly effectiveEnvelopeR: number;
  /** Component breakdown for reporting */
  readonly componentBreakdown: EnvelopeComponentBreakdown[];
}

/**
 * Breakdown of individual envelope components.
 */
export interface EnvelopeComponentBreakdown {
  readonly component: string;
  readonly areaSqFt: number;
  readonly effectiveRValue: number;
  readonly uFactor: number;
  readonly uaValue: number;
  readonly percentOfTotal: number;
}

/**
 * Calculate effective R-value for an insulation specification.
 *
 * @param spec - Insulation specification
 * @returns Effective R-value accounting for material and condition
 */
export function calculateInsulationRValue(spec: InsulationSpec | null): number {
  if (spec === null || spec.material === 'none') {
    return 0;
  }

  const rPerInch = INSULATION_R_PER_INCH[spec.material];
  const conditionFactor = INSULATION_CONDITION_FACTORS[spec.condition];
  const nominalR = rPerInch * spec.thicknessInches;

  return nominalR * conditionFactor;
}

/**
 * Calculate effective R-value for a wall assembly using parallel path method.
 *
 * The parallel path method accounts for thermal bridging through framing
 * by calculating separate paths through insulated cavities and framing,
 * then combining based on area percentages.
 *
 * @param wall - Wall assembly specification
 * @returns Effective whole-wall R-value
 */
export function calculateWallRValue(wall: WallAssembly): number {
  const framingFactor = WALL_FRAMING_FACTORS[wall.construction];
  const baseR = WALL_BASE_R_VALUES[wall.construction];
  const cavityDepth = WALL_CAVITY_DEPTH[wall.construction];

  // Calculate cavity path R-value
  let cavityPathR = baseR;
  if (wall.cavityInsulation !== null && cavityDepth > 0) {
    cavityPathR += calculateInsulationRValue(wall.cavityInsulation);
  }

  // Calculate framing path R-value (wood framing at ~R-1.25/inch)
  const framingR = baseR + (cavityDepth * 1.25);

  // Add continuous insulation (affects both paths equally)
  const continuousR = calculateInsulationRValue(wall.continuousInsulation);
  cavityPathR += continuousR;
  const framingPathR = framingR + continuousR;

  // Add interior and exterior air films
  const airFilmR = AIR_FILM_RESISTANCE.insideVertical + AIR_FILM_RESISTANCE.outsideWinter;
  cavityPathR += airFilmR;
  const totalFramingPathR = framingPathR + airFilmR;

  // Parallel path calculation: 1/R_total = f_framing/R_framing + f_cavity/R_cavity
  // Solved for R_total = 1 / (f_framing/R_framing + f_cavity/R_cavity)
  const cavityFraction = 1 - framingFactor;
  const effectiveU = (framingFactor / totalFramingPathR) + (cavityFraction / cavityPathR);
  const effectiveR = 1 / effectiveU;

  return effectiveR;
}

/**
 * Calculate net wall area (gross area minus window and door areas).
 *
 * @param wall - Wall assembly
 * @param windows - Windows on this wall orientation
 * @param doors - Doors on this wall orientation
 * @returns Net opaque wall area in square feet
 */
export function calculateNetWallArea(
  wall: WallAssembly,
  windows: readonly Window[],
  doors: readonly Door[]
): number {
  const windowArea = windows.reduce(
    (sum, w) => sum + (w.widthFt * w.heightFt * w.quantity),
    0
  );
  const doorArea = doors.reduce(
    (sum, d) => sum + (d.widthFt * d.heightFt * d.quantity),
    0
  );

  return Math.max(0, wall.grossAreaSqFt - windowArea - doorArea);
}

/**
 * Calculate effective R-value for ceiling/attic assembly.
 *
 * @param attic - Attic assembly specification
 * @param forCooling - If true, include radiant barrier benefit for cooling
 * @returns Effective ceiling R-value
 */
export function calculateCeilingRValue(
  attic: AtticAssembly,
  forCooling: boolean = false
): number {
  let totalR = 0;

  // Add air films based on attic type
  if (attic.type === 'conditioned' || attic.type === 'cathedral') {
    // Roof assembly with both interior and exterior air films
    totalR += AIR_FILM_RESISTANCE.insideHorizontalUp;
    totalR += AIR_FILM_RESISTANCE.outsideWinter;
  } else {
    // Ceiling below unconditioned attic - interior film only
    // Attic provides some thermal buffer but not counted as R-value
    totalR += AIR_FILM_RESISTANCE.insideHorizontalUp;
    totalR += 0.5; // Minimal attic air space contribution
  }

  // Add primary insulation
  totalR += calculateInsulationRValue(attic.insulation);

  // Add secondary insulation if present
  if (attic.secondaryInsulation !== null) {
    totalR += calculateInsulationRValue(attic.secondaryInsulation);
  }

  // Add radiant barrier effect if present
  if (attic.hasRadiantBarrier) {
    if (forCooling) {
      totalR += RADIANT_BARRIER_EFFECT.coolingRValueAdd;
    } else {
      totalR += RADIANT_BARRIER_EFFECT.heatingRValueAdd;
    }
  }

  return totalR;
}

/**
 * Calculate foundation heat loss coefficient.
 *
 * Foundation heat loss is complex due to ground coupling. This uses
 * simplified methods from ASHRAE Fundamentals Chapter 18.
 *
 * @param foundation - Foundation assembly specification
 * @param siteInfo - Site information for ground temperature
 * @returns Foundation UA value (BTU/hr·°F)
 */
export function calculateFoundationUA(
  foundation: FoundationAssembly,
  siteInfo: SiteInfo
): number {
  const thermalFactors = FOUNDATION_THERMAL_FACTORS[foundation.type];
  const groundTemp = GROUND_TEMPERATURES.annual;
  const deltaT = siteInfo.winterDesignTemp - groundTemp;

  let totalUA = 0;

  switch (foundation.type) {
    case 'slab': {
      // Slab-on-grade: perimeter heat loss method
      // F-factor method: Q = F × P × ΔT where P is perimeter length
      // Estimate perimeter from area (assuming square for simplicity)
      const perimeter = 4 * Math.sqrt(foundation.areaSqFt);
      let fFactor = thermalFactors.perimeterFactor;

      // Adjust for perimeter insulation
      if (foundation.wallInsulation !== null) {
        const perimeterR = calculateInsulationRValue(foundation.wallInsulation);
        // Each R-5 of perimeter insulation reduces F-factor by ~0.1
        fFactor = Math.max(0.2, fFactor - (perimeterR / 50));
      }

      totalUA = fFactor * perimeter;
      break;
    }

    case 'basement':
    case 'walkout': {
      // Basement walls to ground
      const wallArea = perimeter(foundation.areaSqFt) * foundation.wallHeightFt;
      let wallR = thermalFactors.wallRValue * (foundation.wallHeightFt / 2); // Average depth
      wallR += AIR_FILM_RESISTANCE.insideVertical;

      if (foundation.wallInsulation !== null) {
        wallR += calculateInsulationRValue(foundation.wallInsulation);
      }

      const wallUA = wallArea / wallR;

      // Basement floor to ground
      let floorR = thermalFactors.floorRValue;
      if (foundation.floorInsulation !== null) {
        floorR += calculateInsulationRValue(foundation.floorInsulation);
      }

      const floorUA = foundation.areaSqFt / floorR;

      totalUA = wallUA + floorUA;
      break;
    }

    case 'crawlspace': {
      // Crawlspace: depends on whether vented or conditioned
      if (foundation.isConditioned) {
        // Treat like a short basement
        const wallArea = perimeter(foundation.areaSqFt) * foundation.wallHeightFt;
        let wallR = thermalFactors.wallRValue;
        if (foundation.wallInsulation !== null) {
          wallR += calculateInsulationRValue(foundation.wallInsulation);
        }
        totalUA = wallArea / wallR;
      } else {
        // Vented crawlspace: floor acts like exterior surface
        let floorR = AIR_FILM_RESISTANCE.insideHorizontalDown;
        floorR += AIR_FILM_RESISTANCE.outsideWinter;
        if (foundation.floorInsulation !== null) {
          floorR += calculateInsulationRValue(foundation.floorInsulation);
        }
        totalUA = foundation.areaSqFt / floorR;
      }
      break;
    }
  }

  return totalUA;
}

/**
 * Helper function to estimate perimeter from area.
 */
function perimeter(areaSqFt: number): number {
  return 4 * Math.sqrt(areaSqFt);
}

/**
 * Calculate window U-factor.
 *
 * @param window - Window specification
 * @returns Window U-factor (BTU/hr·ft²·°F)
 */
export function calculateWindowUFactor(window: Window): number {
  const glazingUFactors = WINDOW_U_FACTORS[window.glazingType];
  let uFactor = glazingUFactors[window.frameType];

  // Age degradation: older windows may have failed seals
  if (window.yearInstalled !== undefined) {
    const age = new Date().getFullYear() - window.yearInstalled;
    if (age > 20 && window.glazingType !== 'single') {
      // IGU seal failure increases U-factor
      uFactor *= 1.15;
    }
    if (age > 30) {
      uFactor *= 1.10;
    }
  }

  return uFactor;
}

/**
 * Calculate window SHGC.
 *
 * @param window - Window specification
 * @returns Solar Heat Gain Coefficient
 */
export function calculateWindowSHGC(window: Window): number {
  return WINDOW_SHGC[window.glazingType];
}

/**
 * Calculate window area.
 *
 * @param window - Window specification
 * @returns Window area in square feet
 */
export function calculateWindowArea(window: Window): number {
  return window.widthFt * window.heightFt * window.quantity;
}

/**
 * Calculate door U-factor.
 *
 * @param door - Door specification
 * @returns Door U-factor (BTU/hr·ft²·°F)
 */
export function calculateDoorUFactor(door: Door): number {
  let uFactor = DOOR_U_FACTORS[door.type];

  // Poor weatherstripping increases effective U-factor
  if (!door.hasWeatherstripping) {
    uFactor *= 1.20; // 20% penalty for infiltration contribution
  }

  return uFactor;
}

/**
 * Calculate door area.
 *
 * @param door - Door specification
 * @returns Door area in square feet
 */
export function calculateDoorArea(door: Door): number {
  return door.widthFt * door.heightFt * door.quantity;
}

/**
 * Perform complete envelope thermal analysis.
 *
 * @param envelope - Building envelope specification
 * @param siteInfo - Site information
 * @returns Complete envelope analysis results
 */
export function analyzeEnvelope(
  envelope: BuildingEnvelope,
  siteInfo: SiteInfo
): EnvelopeAnalysisResult {
  const orientations: Orientation[] = ['north', 'south', 'east', 'west'];
  const wallUA: Record<Orientation, number> = { north: 0, south: 0, east: 0, west: 0 };
  const windowAreaByOrientation: Record<Orientation, number> = { north: 0, south: 0, east: 0, west: 0 };
  const windowShgcByOrientation: Record<Orientation, number> = { north: 0, south: 0, east: 0, west: 0 };
  const componentBreakdown: EnvelopeComponentBreakdown[] = [];

  let totalWallArea = 0;
  let totalWallUA = 0;
  let totalWindowUA = 0;
  let totalDoorUA = 0;

  // Process each wall orientation
  for (const orientation of orientations) {
    const wall = envelope.walls[orientation];
    const orientationWindows = envelope.windows.filter(w => w.orientation === orientation);
    const orientationDoors = envelope.doors.filter(d => d.orientation === orientation);

    // Calculate wall
    const wallR = calculateWallRValue(wall);
    const netWallArea = calculateNetWallArea(wall, orientationWindows, orientationDoors);
    const wallUAValue = netWallArea / wallR;

    wallUA[orientation] = wallUAValue;
    totalWallArea += netWallArea;
    totalWallUA += wallUAValue;

    if (netWallArea > 0) {
      componentBreakdown.push({
        component: `Wall - ${orientation}`,
        areaSqFt: netWallArea,
        effectiveRValue: wallR,
        uFactor: 1 / wallR,
        uaValue: wallUAValue,
        percentOfTotal: 0, // Calculated later
      });
    }

    // Calculate windows for this orientation
    let orientationWindowArea = 0;
    let weightedShgc = 0;

    for (const window of orientationWindows) {
      const windowArea = calculateWindowArea(window);
      const windowU = calculateWindowUFactor(window);
      const windowSHGC = calculateWindowSHGC(window);

      orientationWindowArea += windowArea;
      weightedShgc += windowSHGC * windowArea;
      totalWindowUA += windowArea * windowU;
    }

    windowAreaByOrientation[orientation] = orientationWindowArea;
    windowShgcByOrientation[orientation] = orientationWindowArea > 0
      ? weightedShgc / orientationWindowArea
      : 0;

    // Calculate doors for this orientation
    for (const door of orientationDoors) {
      const doorArea = calculateDoorArea(door);
      const doorU = calculateDoorUFactor(door);
      totalDoorUA += doorArea * doorU;
    }
  }

  // Add window summary to breakdown
  const totalWindowArea = Object.values(windowAreaByOrientation).reduce((a, b) => a + b, 0);
  if (totalWindowArea > 0) {
    componentBreakdown.push({
      component: 'Windows',
      areaSqFt: totalWindowArea,
      effectiveRValue: totalWindowArea / totalWindowUA,
      uFactor: totalWindowUA / totalWindowArea,
      uaValue: totalWindowUA,
      percentOfTotal: 0,
    });
  }

  // Add door summary to breakdown
  const totalDoorArea = envelope.doors.reduce((sum, d) => sum + calculateDoorArea(d), 0);
  if (totalDoorArea > 0) {
    componentBreakdown.push({
      component: 'Doors',
      areaSqFt: totalDoorArea,
      effectiveRValue: totalDoorArea / totalDoorUA,
      uFactor: totalDoorUA / totalDoorArea,
      uaValue: totalDoorUA,
      percentOfTotal: 0,
    });
  }

  // Calculate ceiling
  const ceilingR = calculateCeilingRValue(envelope.attic);
  const ceilingUA = envelope.attic.areaSqFt / ceilingR;
  componentBreakdown.push({
    component: 'Ceiling/Roof',
    areaSqFt: envelope.attic.areaSqFt,
    effectiveRValue: ceilingR,
    uFactor: 1 / ceilingR,
    uaValue: ceilingUA,
    percentOfTotal: 0,
  });

  // Calculate foundation
  const foundationUA = calculateFoundationUA(envelope.foundation, siteInfo);
  componentBreakdown.push({
    component: 'Foundation',
    areaSqFt: envelope.foundation.areaSqFt,
    effectiveRValue: envelope.foundation.areaSqFt / foundationUA,
    uFactor: foundationUA / envelope.foundation.areaSqFt,
    uaValue: foundationUA,
    percentOfTotal: 0,
  });

  // Calculate totals
  const totalUA = totalWallUA + totalWindowUA + totalDoorUA + ceilingUA + foundationUA;

  // Calculate percentages
  for (const component of componentBreakdown) {
    (component as { percentOfTotal: number }).percentOfTotal =
      totalUA > 0 ? (component.uaValue / totalUA) * 100 : 0;
  }

  // Calculate effective envelope R-value
  const totalEnvelopeArea = totalWallArea + totalWindowArea + totalDoorArea +
    envelope.attic.areaSqFt + envelope.foundation.areaSqFt;
  const effectiveEnvelopeR = totalEnvelopeArea / totalUA;

  return {
    totalUA,
    wallUA,
    totalWallUA,
    ceilingUA,
    foundationUA,
    windowUA: totalWindowUA,
    doorUA: totalDoorUA,
    windowAreaByOrientation,
    windowShgcByOrientation,
    effectiveEnvelopeR,
    componentBreakdown,
  };
}

/**
 * Calculate heating design load from envelope.
 *
 * @param envelopeAnalysis - Results from analyzeEnvelope
 * @param siteInfo - Site information
 * @param indoorTemp - Indoor design temperature (°F)
 * @returns Envelope heating load in BTU/hr
 */
export function calculateEnvelopeHeatingLoad(
  envelopeAnalysis: EnvelopeAnalysisResult,
  siteInfo: SiteInfo,
  indoorTemp: number = 70
): number {
  // Q = UA × ΔT
  const deltaT = indoorTemp - siteInfo.winterDesignTemp;
  return envelopeAnalysis.totalUA * deltaT;
}

/**
 * Calculate cooling design load from envelope.
 *
 * This is a simplified calculation. Full cooling load requires
 * consideration of solar gains, internal loads, and humidity.
 *
 * @param envelopeAnalysis - Results from analyzeEnvelope
 * @param siteInfo - Site information
 * @param indoorTemp - Indoor design temperature (°F)
 * @returns Envelope sensible cooling load in BTU/hr
 */
export function calculateEnvelopeCoolingLoad(
  envelopeAnalysis: EnvelopeAnalysisResult,
  siteInfo: SiteInfo,
  indoorTemp: number = 75
): number {
  // Conductive heat gain
  const deltaT = siteInfo.summerDesignTemp - indoorTemp;
  const conductiveLoad = envelopeAnalysis.totalUA * deltaT;

  // Solar heat gain through windows (simplified)
  // Using July solar radiation for Connecticut
  const solarIntensity = 200; // BTU/hr·sqft for south-facing glass in summer
  let solarGain = 0;

  // South windows get most direct sun
  solarGain += envelopeAnalysis.windowAreaByOrientation.south *
    envelopeAnalysis.windowShgcByOrientation.south * solarIntensity * 1.0;
  // East/West get morning/afternoon sun
  solarGain += envelopeAnalysis.windowAreaByOrientation.east *
    envelopeAnalysis.windowShgcByOrientation.east * solarIntensity * 0.7;
  solarGain += envelopeAnalysis.windowAreaByOrientation.west *
    envelopeAnalysis.windowShgcByOrientation.west * solarIntensity * 0.7;
  // North windows get minimal direct sun
  solarGain += envelopeAnalysis.windowAreaByOrientation.north *
    envelopeAnalysis.windowShgcByOrientation.north * solarIntensity * 0.3;

  return conductiveLoad + solarGain;
}
