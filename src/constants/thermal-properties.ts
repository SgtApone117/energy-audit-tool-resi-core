/**
 * Thermal Properties and R-Values for Building Components.
 *
 * R-values are in hr·ft²·°F/BTU (US units).
 * U-factors are the reciprocal: BTU/(hr·ft²·°F).
 *
 * Source: ASHRAE Fundamentals, DOE Building America, manufacturer data
 */

import type {
  InsulationMaterial,
  WindowFrameType,
  GlazingType,
  WallConstruction,
  FoundationType,
} from '../types/building';

/**
 * R-value per inch for insulation materials.
 * These are nominal values; actual performance may vary.
 */
export const INSULATION_R_PER_INCH: Readonly<Record<InsulationMaterial, number>> = {
  fiberglass_batt: 3.2,        // Standard fiberglass batts
  fiberglass_blown: 2.5,       // Blown fiberglass (loose-fill)
  cellulose_blown: 3.5,        // Blown cellulose (dense-pack)
  mineral_wool: 3.3,           // Mineral/rock wool batts
  spray_foam_open: 3.7,        // Open-cell spray polyurethane foam
  spray_foam_closed: 6.5,      // Closed-cell spray polyurethane foam
  rigid_xps: 5.0,              // Extruded polystyrene (XPS)
  rigid_eps: 3.8,              // Expanded polystyrene (EPS)
  rigid_polyiso: 5.7,          // Polyisocyanurate (at 75°F mean temp)
  none: 0,
} as const;

/**
 * Condition adjustment factors for insulation.
 * Applied to nominal R-value based on inspection.
 */
export const INSULATION_CONDITION_FACTORS: Readonly<Record<string, number>> = {
  good: 1.00,      // Full nominal performance
  fair: 0.85,      // Some settling, gaps, or compression
  poor: 0.60,      // Significant degradation, moisture damage
} as const;

/**
 * Framing factors for wall assemblies.
 * Percentage of wall area that is framing (reduces effective R-value).
 */
export const WALL_FRAMING_FACTORS: Readonly<Record<WallConstruction, number>> = {
  wood_frame_2x4: 0.25,      // 25% framing at studs, plates, headers
  wood_frame_2x6: 0.22,      // Slightly less due to wider bays
  masonry_block: 0.10,       // Solid web percentage
  masonry_brick: 0.05,       // Minimal thermal bridging
  sip: 0.03,                 // Spline connections only
  icf: 0.00,                 // Continuous insulation
} as const;

/**
 * Base R-value of wall construction (excluding insulation).
 * Includes sheathing, siding, drywall, air films.
 */
export const WALL_BASE_R_VALUES: Readonly<Record<WallConstruction, number>> = {
  wood_frame_2x4: 3.5,       // Sheathing + siding + drywall + air films
  wood_frame_2x6: 3.5,       // Same base materials
  masonry_block: 2.5,        // Block + finish + air films
  masonry_brick: 2.0,        // Brick + finish + air films
  sip: 3.0,                  // OSB skins + finish
  icf: 2.0,                  // Concrete + finish
} as const;

/**
 * Cavity depth for wall types (inches).
 */
export const WALL_CAVITY_DEPTH: Readonly<Record<WallConstruction, number>> = {
  wood_frame_2x4: 3.5,
  wood_frame_2x6: 5.5,
  masonry_block: 0,          // No cavity
  masonry_brick: 0,          // No cavity
  sip: 0,                    // Solid panel
  icf: 0,                    // Solid assembly
} as const;

/**
 * Window U-factors by glazing and frame type.
 * Values are whole-window U-factors (including frame).
 * Source: NFRC data, DOE Windows & Daylighting
 */
export const WINDOW_U_FACTORS: Readonly<Record<GlazingType, Record<WindowFrameType, number>>> = {
  single: {
    aluminum: 1.30,
    aluminum_thermal: 1.10,
    vinyl: 0.95,
    wood: 0.90,
    fiberglass: 0.88,
    composite: 0.90,
  },
  double: {
    aluminum: 0.75,
    aluminum_thermal: 0.60,
    vinyl: 0.50,
    wood: 0.48,
    fiberglass: 0.46,
    composite: 0.48,
  },
  double_low_e: {
    aluminum: 0.60,
    aluminum_thermal: 0.47,
    vinyl: 0.35,
    wood: 0.33,
    fiberglass: 0.32,
    composite: 0.33,
  },
  double_argon: {
    aluminum: 0.65,
    aluminum_thermal: 0.52,
    vinyl: 0.42,
    wood: 0.40,
    fiberglass: 0.38,
    composite: 0.40,
  },
  double_low_e_argon: {
    aluminum: 0.50,
    aluminum_thermal: 0.38,
    vinyl: 0.27,
    wood: 0.26,
    fiberglass: 0.25,
    composite: 0.26,
  },
  triple_low_e_argon: {
    aluminum: 0.38,
    aluminum_thermal: 0.28,
    vinyl: 0.20,
    wood: 0.19,
    fiberglass: 0.18,
    composite: 0.19,
  },
} as const;

/**
 * Solar Heat Gain Coefficient (SHGC) by glazing type.
 * Fraction of solar radiation admitted through window.
 */
export const WINDOW_SHGC: Readonly<Record<GlazingType, number>> = {
  single: 0.86,
  double: 0.76,
  double_low_e: 0.40,          // Low-E coating reduces solar gain
  double_argon: 0.70,
  double_low_e_argon: 0.35,
  triple_low_e_argon: 0.27,
} as const;

/**
 * Door U-factors by type.
 */
export const DOOR_U_FACTORS: Readonly<Record<string, number>> = {
  solid_wood: 0.40,            // 1.75" solid wood
  solid_steel: 0.60,           // Uninsulated steel
  fiberglass: 0.20,            // Insulated fiberglass
  glass: 0.50,                 // Primarily glass (sliding door)
  steel_insulated: 0.17,       // Insulated steel with thermal break
} as const;

/**
 * Foundation heat loss factors.
 * F-factors (BTU/hr·ft·°F) for slab perimeter.
 * R-factors for basement walls to ground.
 */
export const FOUNDATION_THERMAL_FACTORS: Readonly<Record<FoundationType, {
  floorRValue: number;         // R-value floor to ground
  wallRValue: number;          // R-value wall to ground (per ft depth)
  perimeterFactor: number;     // F-factor for perimeter loss
}>> = {
  slab: {
    floorRValue: 0.68,         // Uninsulated slab edge
    wallRValue: 0,
    perimeterFactor: 0.73,     // BTU/hr·ft·°F
  },
  crawlspace: {
    floorRValue: 0.92,         // Floor above vented crawl
    wallRValue: 1.0,           // Per foot of wall depth
    perimeterFactor: 0.50,
  },
  basement: {
    floorRValue: 2.0,          // Slab on grade in basement
    wallRValue: 1.2,           // Per foot of wall depth
    perimeterFactor: 0.40,
  },
  walkout: {
    floorRValue: 2.0,
    wallRValue: 1.0,           // More exposed wall area
    perimeterFactor: 0.55,
  },
} as const;

/**
 * Air film resistances (R-value contribution).
 */
export const AIR_FILM_RESISTANCE: Readonly<{
  insideVertical: number;      // Interior vertical surface
  insideHorizontalUp: number;  // Interior, heat flow up (winter ceiling)
  insideHorizontalDown: number; // Interior, heat flow down (winter floor)
  outsideWinter: number;       // Exterior, 15 mph wind
  outsideSummer: number;       // Exterior, 7.5 mph wind
}> = {
  insideVertical: 0.68,
  insideHorizontalUp: 0.61,
  insideHorizontalDown: 0.92,
  outsideWinter: 0.17,
  outsideSummer: 0.25,
} as const;

/**
 * Material R-values for common building materials.
 * Total R-value for typical thickness.
 */
export const MATERIAL_R_VALUES: Readonly<Record<string, number>> = {
  // Sheathing
  'plywood_0.5in': 0.62,
  'osb_0.5in': 0.62,
  'fiberboard_0.5in': 1.32,
  // Siding
  'vinyl_siding': 0.61,
  'wood_siding_0.5in': 0.81,
  'aluminum_siding': 0.61,
  'brick_4in': 0.44,
  'stucco_1in': 0.20,
  // Interior finish
  'drywall_0.5in': 0.45,
  'drywall_0.625in': 0.56,
  'plaster_0.5in': 0.32,
  // Roofing
  'asphalt_shingles': 0.44,
  'wood_shingles': 0.94,
  'metal_roofing': 0.00,
  // Flooring
  'carpet_with_pad': 2.08,
  'hardwood_0.75in': 0.68,
  'tile': 0.05,
} as const;

/**
 * Effective R-value of attic radiant barrier.
 * Depends on installation and season.
 */
export const RADIANT_BARRIER_EFFECT: Readonly<{
  coolingRValueAdd: number;    // Equivalent R-value for cooling
  heatingRValueAdd: number;    // Equivalent R-value for heating
}> = {
  coolingRValueAdd: 2.0,       // More effective in summer
  heatingRValueAdd: 0.5,       // Less effective in winter
} as const;

/**
 * IECC 2021 code requirements for Climate Zone 5A.
 * Minimum R-values and maximum U-factors.
 */
export const IECC_2021_REQUIREMENTS_5A: Readonly<{
  ceilingRValue: number;
  woodFrameWallRValue: number;
  massWallRValue: number;
  floorRValue: number;
  basementWallRValue: number;
  slabPerimeterRValue: number;
  fenestrationUFactor: number;
  fenestrationSHGC: number;
  skylightUFactor: number;
}> = {
  ceilingRValue: 49,           // R-49 attic insulation
  woodFrameWallRValue: 20,     // R-20 or R-13+5ci
  massWallRValue: 13,          // R-13/17
  floorRValue: 30,             // R-30 floor over unconditioned
  basementWallRValue: 15,      // R-15/19 basement wall
  slabPerimeterRValue: 10,     // R-10, 4ft depth
  fenestrationUFactor: 0.30,   // U-0.30 windows
  fenestrationSHGC: 0.40,      // SHGC 0.40
  skylightUFactor: 0.55,       // U-0.55 skylights
} as const;
