/**
 * Air sealing and weatherization type definitions.
 * These types represent air infiltration characteristics and test results.
 */

/**
 * Blower door test results.
 * CFM50 is the standard measurement for air leakage.
 */
export interface BlowerDoorTest {
  /** Whether a blower door test was performed */
  readonly wasPerformed: boolean;
  /** Airflow at 50 Pascals in cubic feet per minute */
  readonly cfm50?: number;
  /** Air changes per hour at 50 Pascals (calculated from CFM50 and volume) */
  readonly ach50?: number;
  /** Effective Leakage Area in square inches */
  readonly ela?: number;
  /** Date of test */
  readonly testDate?: string;
}

/**
 * Air leakage site categories for targeted sealing.
 */
export type AirLeakageSite =
  | 'attic_hatch'           // Attic access hatch/door
  | 'attic_penetrations'    // Plumbing, electrical, chimney chases
  | 'recessed_lights'       // Recessed can lights in insulated ceiling
  | 'dropped_soffits'       // Kitchen/bath soffits
  | 'balloon_framing'       // Balloon-framed wall cavities
  | 'rim_joist'             // Rim/band joist area
  | 'basement_penetrations' // Utility penetrations through foundation
  | 'windows_doors'         // Window/door frames
  | 'electrical_outlets'    // Exterior wall outlets/switches
  | 'plumbing_penetrations' // Plumbing through exterior walls
  | 'fireplace'             // Fireplace damper/surround
  | 'whole_house_fan'       // Whole house fan cover
  | 'dryer_vent'            // Dryer vent penetration
  | 'range_hood'            // Kitchen exhaust penetration
  | 'bath_fans';            // Bathroom exhaust fans

/**
 * Condition assessment for an air leakage site.
 */
export interface AirLeakageSiteAssessment {
  /** Site type */
  readonly site: AirLeakageSite;
  /** Whether this site is present in the home */
  readonly isPresent: boolean;
  /** Current sealing condition */
  readonly condition: 'sealed' | 'partially_sealed' | 'unsealed' | 'not_accessible';
  /** Quantity (e.g., number of recessed lights) */
  readonly quantity: number;
  /** Notes from visual inspection */
  readonly notes?: string;
}

/**
 * Weatherstripping condition for doors and windows.
 */
export interface WeatherstripAssessment {
  /** Type of opening */
  readonly openingType: 'door' | 'window';
  /** Overall condition of weatherstripping */
  readonly condition: 'good' | 'fair' | 'poor' | 'missing';
  /** Number of openings in this condition */
  readonly count: number;
}

/**
 * Caulking condition assessment.
 */
export interface CaulkingAssessment {
  /** Location of caulking */
  readonly location: 'window_exterior' | 'door_exterior' | 'siding_penetrations' | 'foundation_sill';
  /** Overall condition */
  readonly condition: 'good' | 'fair' | 'poor' | 'missing';
  /** Linear feet affected (estimate) */
  readonly linearFeet: number;
}

/**
 * Visual air sealing assessment results.
 * Used when blower door test was not performed.
 */
export interface VisualAirSealingAssessment {
  /** Estimated air leakage level based on visual inspection */
  readonly estimatedLeakageLevel: 'tight' | 'average' | 'leaky' | 'very_leaky';
  /** Individual site assessments */
  readonly siteAssessments: readonly AirLeakageSiteAssessment[];
  /** Weatherstrip condition summary */
  readonly weatherstripping: readonly WeatherstripAssessment[];
  /** Caulking condition summary */
  readonly caulking: readonly CaulkingAssessment[];
  /** Whether obvious drafts were detected */
  readonly draftsDetected: boolean;
  /** Whether infrared scan was performed */
  readonly infraredScanPerformed: boolean;
}

/**
 * Complete air sealing assessment.
 */
export interface AirSealingAssessment {
  /** Blower door test results */
  readonly blowerDoorTest: BlowerDoorTest;
  /** Visual assessment (always performed) */
  readonly visualAssessment: VisualAirSealingAssessment;
  /** Calculated natural air changes per hour (ACHnat) */
  readonly achNatural?: number;
}
