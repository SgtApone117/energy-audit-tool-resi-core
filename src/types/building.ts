/**
 * Building and structural type definitions for residential energy audits.
 * These types represent the physical characteristics of a home.
 */

/**
 * Foundation types commonly found in Connecticut residential construction.
 * Each type has different thermal characteristics affecting heat loss.
 */
export type FoundationType =
  | 'slab'           // Concrete slab on grade
  | 'crawlspace'     // Vented or unvented crawlspace
  | 'basement'       // Full or partial basement
  | 'walkout';       // Walkout basement with exposed walls

/**
 * Wall construction types with different R-values and thermal mass.
 */
export type WallConstruction =
  | 'wood_frame_2x4'   // Standard 2x4 framing (3.5" cavity)
  | 'wood_frame_2x6'   // 2x6 framing (5.5" cavity)
  | 'masonry_block'    // Concrete masonry units
  | 'masonry_brick'    // Solid brick construction
  | 'sip'              // Structural insulated panels
  | 'icf';             // Insulated concrete forms

/**
 * Attic configurations affecting heat loss calculations.
 */
export type AtticType =
  | 'unconditioned'    // Standard vented attic
  | 'conditioned'      // Finished/conditioned attic space
  | 'cathedral'        // Cathedral/vaulted ceiling
  | 'flat_roof';       // Flat roof assembly

/**
 * Window frame materials with different U-factor contributions.
 */
export type WindowFrameType =
  | 'aluminum'         // Non-thermally-broken aluminum
  | 'aluminum_thermal' // Thermally-broken aluminum
  | 'vinyl'            // PVC/vinyl frames
  | 'wood'             // Solid wood frames
  | 'fiberglass'       // Fiberglass composite
  | 'composite';       // Wood-clad or composite

/**
 * Window glazing configurations.
 */
export type GlazingType =
  | 'single'           // Single pane
  | 'double'           // Double pane, air-filled
  | 'double_low_e'     // Double pane with low-e coating
  | 'double_argon'     // Double pane, argon-filled
  | 'double_low_e_argon' // Double pane, low-e, argon
  | 'triple_low_e_argon'; // Triple pane, low-e, argon

/**
 * Cardinal directions for orientation-specific calculations.
 */
export type Orientation = 'north' | 'south' | 'east' | 'west';

/**
 * Insulation materials with known R-values per inch.
 */
export type InsulationMaterial =
  | 'fiberglass_batt'    // Fiberglass batt insulation
  | 'fiberglass_blown'   // Blown fiberglass
  | 'cellulose_blown'    // Blown cellulose
  | 'mineral_wool'       // Mineral/rock wool
  | 'spray_foam_open'    // Open-cell spray foam
  | 'spray_foam_closed'  // Closed-cell spray foam
  | 'rigid_xps'          // Extruded polystyrene
  | 'rigid_eps'          // Expanded polystyrene
  | 'rigid_polyiso'      // Polyisocyanurate
  | 'none';              // No insulation

/**
 * Individual window specification.
 */
export interface Window {
  /** Unique identifier for the window */
  readonly id: string;
  /** Window location/orientation on the building */
  readonly orientation: Orientation;
  /** Window width in feet */
  readonly widthFt: number;
  /** Window height in feet */
  readonly heightFt: number;
  /** Frame material type */
  readonly frameType: WindowFrameType;
  /** Glass/glazing configuration */
  readonly glazingType: GlazingType;
  /** Number of windows with these specifications */
  readonly quantity: number;
  /** Year of installation (for age-based degradation) */
  readonly yearInstalled?: number;
}

/**
 * Exterior door specification.
 */
export interface Door {
  /** Unique identifier for the door */
  readonly id: string;
  /** Door location/orientation */
  readonly orientation: Orientation;
  /** Door width in feet */
  readonly widthFt: number;
  /** Door height in feet */
  readonly heightFt: number;
  /** Door type affects U-factor */
  readonly type: 'solid_wood' | 'solid_steel' | 'fiberglass' | 'glass' | 'steel_insulated';
  /** Whether door has weatherstripping */
  readonly hasWeatherstripping: boolean;
  /** Number of doors with these specifications */
  readonly quantity: number;
}

/**
 * Insulation specification for a building component.
 */
export interface InsulationSpec {
  /** Material type */
  readonly material: InsulationMaterial;
  /** Thickness in inches */
  readonly thicknessInches: number;
  /** Condition rating (affects effective R-value) */
  readonly condition: 'good' | 'fair' | 'poor';
}

/**
 * Wall assembly specification.
 */
export interface WallAssembly {
  /** Construction type */
  readonly construction: WallConstruction;
  /** Cavity insulation (if applicable) */
  readonly cavityInsulation: InsulationSpec | null;
  /** Continuous exterior insulation (if present) */
  readonly continuousInsulation: InsulationSpec | null;
  /** Gross wall area in square feet (including windows/doors) */
  readonly grossAreaSqFt: number;
}

/**
 * Attic/ceiling assembly specification.
 */
export interface AtticAssembly {
  /** Attic configuration type */
  readonly type: AtticType;
  /** Primary insulation */
  readonly insulation: InsulationSpec;
  /** Secondary insulation layer (if present) */
  readonly secondaryInsulation: InsulationSpec | null;
  /** Ceiling area in square feet */
  readonly areaSqFt: number;
  /** Whether radiant barrier is installed */
  readonly hasRadiantBarrier: boolean;
}

/**
 * Foundation assembly specification.
 */
export interface FoundationAssembly {
  /** Foundation type */
  readonly type: FoundationType;
  /** Foundation wall insulation (basement/crawlspace) */
  readonly wallInsulation: InsulationSpec | null;
  /** Floor/slab insulation */
  readonly floorInsulation: InsulationSpec | null;
  /** Perimeter insulation depth in feet (slab) */
  readonly perimeterInsulationDepthFt: number;
  /** Foundation area in square feet */
  readonly areaSqFt: number;
  /** Height of basement/crawlspace walls in feet */
  readonly wallHeightFt: number;
  /** Whether space is conditioned */
  readonly isConditioned: boolean;
}

/**
 * Complete building envelope specification.
 */
export interface BuildingEnvelope {
  /** Wall assemblies by orientation */
  readonly walls: Record<Orientation, WallAssembly>;
  /** Attic/ceiling assembly */
  readonly attic: AtticAssembly;
  /** Foundation assembly */
  readonly foundation: FoundationAssembly;
  /** All windows in the building */
  readonly windows: readonly Window[];
  /** All exterior doors */
  readonly doors: readonly Door[];
}

/**
 * Basic building characteristics.
 */
export interface BuildingCharacteristics {
  /** Year the building was constructed */
  readonly yearBuilt: number;
  /** Conditioned floor area in square feet */
  readonly conditionedAreaSqFt: number;
  /** Number of stories above grade */
  readonly stories: number;
  /** Average ceiling height in feet */
  readonly ceilingHeightFt: number;
  /** Number of bedrooms (affects occupancy estimates) */
  readonly bedrooms: number;
  /** Number of bathrooms (affects water usage estimates) */
  readonly bathrooms: number;
  /** Whether building has an attached garage */
  readonly hasAttachedGarage: boolean;
  /** Building envelope specification */
  readonly envelope: BuildingEnvelope;
}
