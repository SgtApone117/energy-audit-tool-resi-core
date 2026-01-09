/**
 * Connecticut Residential Energy Audit Engine
 *
 * A deterministic calculation engine for residential energy audits
 * in Connecticut. This engine analyzes building characteristics,
 * HVAC systems, and usage patterns to produce energy consumption
 * baselines and efficiency recommendations.
 *
 * Key Features:
 * - Building envelope thermal analysis
 * - HVAC system performance calculations
 * - Water heating energy analysis
 * - Lighting and appliance load calculations
 * - Air sealing and infiltration analysis
 * - Connecticut-specific incentives and rebates
 *
 * Usage:
 * ```typescript
 * import { runAudit } from '@ct-energy/resi-core';
 *
 * const input: AuditInput = { ... };
 * const output = runAudit(input);
 * ```
 *
 * @packageDocumentation
 */

// Main engine exports
export { runAudit, ENGINE_VERSION } from './engine';

// Type exports
export type {
  // Building types
  BuildingCharacteristics,
  BuildingEnvelope,
  WallAssembly,
  AtticAssembly,
  FoundationAssembly,
  Window,
  Door,
  InsulationSpec,
  Orientation,
  FoundationType,
  WallConstruction,
  AtticType,
  WindowFrameType,
  GlazingType,
  InsulationMaterial,
} from './types/building';

export type {
  // HVAC types
  HVACSystem,
  HeatingSystem,
  CoolingSystem,
  DuctworkSpec,
  Thermostat,
  VentilationSystem,
  FuelType,
  HeatingSystemType,
  CoolingSystemType,
  DistributionType,
  DuctLocation,
  DuctInsulation,
  DuctSealingCondition,
  ThermostatType,
} from './types/hvac';

export type {
  // Water heating types
  DomesticHotWaterSystem,
  WaterHeater,
  HotWaterUsage,
  WaterHeaterType,
  WaterHeaterLocation,
} from './types/water-heating';

export type {
  // Lighting and appliance types
  LightingAndAppliances,
  LightingInventory,
  LightingFixture,
  ApplianceInventory,
  Refrigerator,
  ClothesDryer,
  PoolSpaEquipment,
  MiscellaneousLoads,
  LampType,
  LightingLocation,
} from './types/lighting-appliances';

export type {
  // Air sealing types
  AirSealingAssessment,
  BlowerDoorTest,
  VisualAirSealingAssessment,
  AirLeakageSiteAssessment,
  WeatherstripAssessment,
  CaulkingAssessment,
  AirLeakageSite,
} from './types/air-sealing';

export type {
  // Audit types
  AuditInput,
  AuditOutput,
  SiteInfo,
  UtilityInfo,
  UtilityRates,
  UtilityUsageHistory,
  OccupancyInfo,
  BaselineEnergyAnalysis,
  EndUseConsumption,
  EndUseCategory,
  Recommendation,
  RecommendationPackage,
  RecommendationCategory,
  RecommendationPriority,
  Incentive,
  ElectricUtility,
  GasUtility,
} from './types/audit';

// Calculator exports for advanced usage
export {
  analyzeEnvelope,
  calculateEnvelopeHeatingLoad,
  calculateEnvelopeCoolingLoad,
  calculateWallRValue,
  calculateCeilingRValue,
  calculateInsulationRValue,
} from './calculators/envelope';

export {
  analyzeHVAC,
  calculateTotalHeatingLoad,
  calculateTotalCoolingLoad,
  calculateDuctEfficiency,
  calculateEffectiveHeatingEfficiency,
} from './calculators/hvac';

export {
  analyzeWaterHeating,
  calculateDailyHotWaterUsage,
  calculateLowFlowSavings,
} from './calculators/water-heating';

export {
  analyzeLightingAndAppliances,
  analyzeLighting,
  analyzeRefrigeration,
  calculateLedRetrofitSavings,
} from './calculators/lighting-appliances';

export {
  analyzeAirSealing,
  estimateAch50FromVisual,
  convertAch50ToNatural,
  calculateAshrae622Cfm,
  calculateAirSealingSavings,
} from './calculators/air-sealing';

// Constants exports for reference
export {
  CONNECTICUT_CLIMATE_DEFAULTS,
  HEATING_DEGREE_DAYS_BY_COUNTY,
  COOLING_DEGREE_DAYS_BY_COUNTY,
} from './constants/connecticut-climate';

export {
  ELECTRICITY_RATES,
  NATURAL_GAS_RATES,
  HEATING_OIL_PRICE_PER_GALLON,
  PROPANE_PRICE_PER_GALLON,
  FUEL_ENERGY_CONTENT,
  SOURCE_ENERGY_FACTORS,
} from './constants/energy-rates';

export {
  INSULATION_R_PER_INCH,
  WINDOW_U_FACTORS,
  IECC_2021_REQUIREMENTS_5A,
} from './constants/thermal-properties';

export {
  FEDERAL_MINIMUM_EFFICIENCY,
  ENERGY_STAR_REQUIREMENTS,
  EQUIPMENT_LIFETIME_YEARS,
} from './constants/equipment-efficiency';

export {
  getApplicableIncentives,
  calculateTotalIncentiveValue,
  HES_PROGRAM_INCENTIVES,
  ENERGIZE_CT_HVAC_REBATES,
  FEDERAL_TAX_CREDITS_25C,
} from './constants/incentives';
