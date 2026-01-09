/**
 * Energy audit input and output type definitions.
 * These types represent the complete audit data and results.
 */

import type { BuildingCharacteristics } from './building';
import type { HVACSystem } from './hvac';
import type { DomesticHotWaterSystem } from './water-heating';
import type { LightingAndAppliances } from './lighting-appliances';
import type { AirSealingAssessment } from './air-sealing';

/**
 * Connecticut utility providers.
 */
export type ElectricUtility =
  | 'eversource'
  | 'united_illuminating'
  | 'municipal';

export type GasUtility =
  | 'eversource'
  | 'southern_ct_gas'
  | 'connecticut_natural_gas'
  | 'none';

/**
 * Utility rate structure.
 */
export interface UtilityRates {
  /** Electric utility provider */
  readonly electricUtility: ElectricUtility;
  /** Electricity rate in $/kWh */
  readonly electricityRateDollarPerKwh: number;
  /** Gas utility provider */
  readonly gasUtility: GasUtility;
  /** Natural gas rate in $/therm */
  readonly naturalGasRateDollarPerTherm?: number;
  /** Heating oil price in $/gallon */
  readonly heatingOilPricePerGallon?: number;
  /** Propane price in $/gallon */
  readonly propanePricePerGallon?: number;
  /** Wood price in $/cord */
  readonly woodPricePerCord?: number;
  /** Wood pellet price in $/ton */
  readonly woodPelletPricePerTon?: number;
}

/**
 * Historical utility usage data.
 */
export interface UtilityUsageHistory {
  /** Billing period start date (YYYY-MM) */
  readonly periodStart: string;
  /** Billing period end date (YYYY-MM) */
  readonly periodEnd: string;
  /** Electricity usage in kWh */
  readonly electricityKwh?: number;
  /** Natural gas usage in therms */
  readonly naturalGasTherms?: number;
  /** Heating oil usage in gallons */
  readonly heatingOilGallons?: number;
  /** Propane usage in gallons */
  readonly propaneGallons?: number;
}

/**
 * Complete utility information.
 */
export interface UtilityInfo {
  /** Current utility rates */
  readonly rates: UtilityRates;
  /** Historical usage (12 months if available) */
  readonly usageHistory: readonly UtilityUsageHistory[];
}

/**
 * Site and location information.
 */
export interface SiteInfo {
  /** Connecticut town/city name */
  readonly town: string;
  /** Connecticut county */
  readonly county: string;
  /** ZIP code */
  readonly zipCode: string;
  /** ASHRAE climate zone (Connecticut is 5A) */
  readonly climateZone: '5A';
  /** Heating degree days (base 65°F) - from local weather data */
  readonly heatingDegreeDays: number;
  /** Cooling degree days (base 65°F) - from local weather data */
  readonly coolingDegreeDays: number;
  /** Winter design temperature (°F) - 99% heating design temp */
  readonly winterDesignTempF: number;
  /** Summer design temperature (°F) - 1% cooling design temp */
  readonly summerDesignTempF: number;
}

/**
 * Occupancy information.
 */
export interface OccupancyInfo {
  /** Number of occupants */
  readonly occupantCount: number;
  /** Hours home is occupied on weekdays (average) */
  readonly weekdayOccupiedHours: number;
  /** Hours home is occupied on weekends (average) */
  readonly weekendOccupiedHours: number;
  /** Whether home is occupied during typical work hours */
  readonly occupiedDuringDay: boolean;
}

/**
 * Complete audit input data.
 */
export interface AuditInput {
  /** Unique audit identifier */
  readonly auditId: string;
  /** Date of audit (YYYY-MM-DD) */
  readonly auditDate: string;
  /** Auditor name/ID */
  readonly auditorId: string;
  /** Site and location information */
  readonly siteInfo: SiteInfo;
  /** Building characteristics */
  readonly building: BuildingCharacteristics;
  /** HVAC systems */
  readonly hvac: HVACSystem;
  /** Domestic hot water system */
  readonly dhw: DomesticHotWaterSystem;
  /** Lighting and appliances */
  readonly lightingAndAppliances: LightingAndAppliances;
  /** Air sealing assessment */
  readonly airSealing: AirSealingAssessment;
  /** Utility information */
  readonly utility: UtilityInfo;
  /** Occupancy information */
  readonly occupancy: OccupancyInfo;
}

/**
 * End use category for energy consumption breakdown.
 */
export type EndUseCategory =
  | 'heating'
  | 'cooling'
  | 'water_heating'
  | 'lighting'
  | 'appliances'
  | 'plug_loads'
  | 'pool_spa';

/**
 * Fuel consumption for a specific end use.
 */
export interface EndUseConsumption {
  /** End use category */
  readonly endUse: EndUseCategory;
  /** Electricity consumption in kWh/year */
  readonly electricityKwh: number;
  /** Natural gas consumption in therms/year */
  readonly naturalGasTherms: number;
  /** Heating oil consumption in gallons/year */
  readonly heatingOilGallons: number;
  /** Propane consumption in gallons/year */
  readonly propaneGallons: number;
  /** Annual cost in dollars */
  readonly annualCostDollars: number;
  /** Site energy in MMBtu/year */
  readonly siteEnergyMmbtu: number;
  /** Source energy in MMBtu/year */
  readonly sourceEnergyMmbtu: number;
}

/**
 * Complete baseline energy analysis results.
 */
export interface BaselineEnergyAnalysis {
  /** Total annual electricity consumption (kWh) */
  readonly totalElectricityKwh: number;
  /** Total annual natural gas consumption (therms) */
  readonly totalNaturalGasTherms: number;
  /** Total annual heating oil consumption (gallons) */
  readonly totalHeatingOilGallons: number;
  /** Total annual propane consumption (gallons) */
  readonly totalPropaneGallons: number;
  /** Total annual energy cost */
  readonly totalAnnualCostDollars: number;
  /** Total site energy (MMBtu) */
  readonly totalSiteEnergyMmbtu: number;
  /** Total source energy (MMBtu) */
  readonly totalSourceEnergyMmbtu: number;
  /** Energy Use Intensity - site (kBtu/sqft/year) */
  readonly siteEui: number;
  /** Energy Use Intensity - source (kBtu/sqft/year) */
  readonly sourceEui: number;
  /** Breakdown by end use */
  readonly endUseBreakdown: readonly EndUseConsumption[];
  /** Calculated heating load (BTU/hr) */
  readonly heatingLoadBtuHr: number;
  /** Calculated cooling load (BTU/hr) */
  readonly coolingLoadBtuHr: number;
  /** Estimated annual heating energy (MMBtu) */
  readonly annualHeatingMmbtu: number;
  /** Estimated annual cooling energy (MMBtu) */
  readonly annualCoolingMmbtu: number;
}

/**
 * Recommendation category.
 */
export type RecommendationCategory =
  | 'air_sealing'
  | 'insulation'
  | 'windows_doors'
  | 'heating'
  | 'cooling'
  | 'water_heating'
  | 'lighting'
  | 'appliances'
  | 'controls'
  | 'renewable';

/**
 * Recommendation priority level.
 */
export type RecommendationPriority = 'high' | 'medium' | 'low';

/**
 * Single energy efficiency recommendation.
 */
export interface Recommendation {
  /** Unique recommendation ID */
  readonly id: string;
  /** Category of improvement */
  readonly category: RecommendationCategory;
  /** Short title */
  readonly title: string;
  /** Detailed description */
  readonly description: string;
  /** Priority level */
  readonly priority: RecommendationPriority;
  /** Estimated installed cost (low end) */
  readonly estimatedCostLow: number;
  /** Estimated installed cost (high end) */
  readonly estimatedCostHigh: number;
  /** Annual electricity savings (kWh) */
  readonly annualElectricitySavingsKwh: number;
  /** Annual natural gas savings (therms) */
  readonly annualNaturalGasSavingsTherms: number;
  /** Annual heating oil savings (gallons) */
  readonly annualHeatingOilSavingsGallons: number;
  /** Annual propane savings (gallons) */
  readonly annualPropaneSavingsGallons: number;
  /** Annual cost savings (dollars) */
  readonly annualCostSavingsDollars: number;
  /** Annual site energy savings (MMBtu) */
  readonly annualSiteEnergySavingsMmbtu: number;
  /** Simple payback period (years) */
  readonly simplePaybackYears: number;
  /** Estimated useful life (years) */
  readonly estimatedLifeYears: number;
  /** Savings-to-Investment Ratio (SIR) */
  readonly savingsToInvestmentRatio: number;
  /** Available incentives/rebates */
  readonly availableIncentives: readonly Incentive[];
  /** Net cost after incentives (using midpoint of cost range) */
  readonly netCostAfterIncentives: number;
  /** Payback after incentives */
  readonly paybackAfterIncentivesYears: number;
  /** Whether measure interacts with other measures */
  readonly hasInteractions: boolean;
  /** IDs of measures this interacts with */
  readonly interactsWith: readonly string[];
  /** Technical notes and assumptions */
  readonly technicalNotes: string;
}

/**
 * Available incentive/rebate.
 */
export interface Incentive {
  /** Incentive program name */
  readonly programName: string;
  /** Type of incentive */
  readonly type: 'rebate' | 'tax_credit' | 'financing' | 'discount';
  /** Incentive amount (dollars or percentage) */
  readonly amount: number;
  /** Whether amount is a percentage */
  readonly isPercentage: boolean;
  /** Maximum incentive amount (if percentage) */
  readonly maxAmount?: number;
  /** Requirements or conditions */
  readonly requirements: string;
  /** Expiration date (if applicable) */
  readonly expirationDate?: string;
}

/**
 * Package of recommended measures.
 */
export interface RecommendationPackage {
  /** Package name (e.g., "Basic", "Comprehensive", "Deep Retrofit") */
  readonly name: string;
  /** Package description */
  readonly description: string;
  /** Included recommendation IDs */
  readonly recommendationIds: readonly string[];
  /** Total estimated cost (low) */
  readonly totalCostLow: number;
  /** Total estimated cost (high) */
  readonly totalCostHigh: number;
  /** Total annual savings */
  readonly totalAnnualSavingsDollars: number;
  /** Total site energy savings (MMBtu) */
  readonly totalSiteEnergySavingsMmbtu: number;
  /** Percentage reduction in energy use */
  readonly percentEnergyReduction: number;
  /** Package simple payback (years) */
  readonly simplePaybackYears: number;
  /** Total available incentives */
  readonly totalIncentives: number;
  /** Net cost after all incentives */
  readonly netCostAfterIncentives: number;
  /** Package SIR */
  readonly packageSir: number;
}

/**
 * Complete audit output/results.
 */
export interface AuditOutput {
  /** Reference to input audit ID */
  readonly auditId: string;
  /** Calculation engine version */
  readonly engineVersion: string;
  /** Calculation timestamp */
  readonly calculatedAt: string;
  /** Baseline energy analysis */
  readonly baseline: BaselineEnergyAnalysis;
  /** Individual recommendations */
  readonly recommendations: readonly Recommendation[];
  /** Pre-packaged recommendation sets */
  readonly packages: readonly RecommendationPackage[];
  /** Home Energy Score equivalent (1-10 scale) */
  readonly homeEnergyScore: number;
  /** Comparison to typical Connecticut home */
  readonly comparisonToTypical: {
    readonly percentBetterOrWorse: number;
    readonly isBetter: boolean;
  };
  /** Validation warnings (non-fatal issues) */
  readonly warnings: readonly string[];
}
