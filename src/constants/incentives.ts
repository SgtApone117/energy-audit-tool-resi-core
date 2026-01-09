/**
 * Connecticut Energy Incentives and Rebates.
 *
 * This file contains current incentive programs available in Connecticut.
 * Programs are subject to change and funding availability.
 *
 * IMPORTANT: These values should be verified and updated regularly.
 * Current data reflects 2024 program year.
 *
 * Source: Energize Connecticut, Connecticut Green Bank, federal programs
 */

import type { Incentive, RecommendationCategory } from '../types/audit';

/**
 * Energize Connecticut Home Energy Solutions (HES) program incentives.
 * Administered by Eversource and UI.
 */
export const HES_PROGRAM_INCENTIVES: Readonly<{
  auditCost: number;
  airSealingDiscount: number;
  insulationDiscountPercent: number;
  insulationMaxDiscount: number;
  lightingFree: boolean;
  waterSavingDevicesFree: boolean;
}> = {
  auditCost: 50,                    // Heavily subsidized audit cost
  airSealingDiscount: 0.75,         // 75% off air sealing
  insulationDiscountPercent: 0.75,  // 75% off insulation
  insulationMaxDiscount: 2500,      // Maximum insulation rebate
  lightingFree: true,               // Free LED bulbs at audit
  waterSavingDevicesFree: true,     // Free low-flow devices
} as const;

/**
 * HVAC equipment rebates through Energize Connecticut.
 */
export const ENERGIZE_CT_HVAC_REBATES: Readonly<{
  heatPumpDucted: { minHSPF2: number; rebatePerTon: number; maxRebate: number };
  heatPumpDuctless: { minHSPF2: number; rebatePerHead: number; maxHeads: number };
  groundSourceHeatPump: { minCOP: number; rebatePerTon: number; maxRebate: number };
  condensingFurnace: { minAFUE: number; rebate: number };
  condensingBoiler: { minAFUE: number; rebate: number };
  smartThermostat: { rebate: number };
  ductSealing: { rebate: number };
}> = {
  heatPumpDucted: {
    minHSPF2: 9.0,
    rebatePerTon: 750,
    maxRebate: 3000,
  },
  heatPumpDuctless: {
    minHSPF2: 10.0,
    rebatePerHead: 500,
    maxHeads: 6,
  },
  groundSourceHeatPump: {
    minCOP: 3.5,
    rebatePerTon: 1500,
    maxRebate: 7500,
  },
  condensingFurnace: {
    minAFUE: 0.95,
    rebate: 500,
  },
  condensingBoiler: {
    minAFUE: 0.90,
    rebate: 600,
  },
  smartThermostat: {
    rebate: 100,
  },
  ductSealing: {
    rebate: 300,
  },
} as const;

/**
 * Water heating rebates.
 */
export const ENERGIZE_CT_DHW_REBATES: Readonly<{
  heatPumpWaterHeater: { minUEF: number; rebate: number };
  solarWaterHeating: { rebatePercent: number; maxRebate: number };
  condensingGasWaterHeater: { minUEF: number; rebate: number };
  drainWaterHeatRecovery: { rebate: number };
}> = {
  heatPumpWaterHeater: {
    minUEF: 2.7,
    rebate: 750,
  },
  solarWaterHeating: {
    rebatePercent: 0.30,
    maxRebate: 4000,
  },
  condensingGasWaterHeater: {
    minUEF: 0.87,
    rebate: 350,
  },
  drainWaterHeatRecovery: {
    rebate: 150,
  },
} as const;

/**
 * Federal tax credits under Inflation Reduction Act (IRA) 25C.
 * Credits for energy efficiency improvements to primary residence.
 */
export const FEDERAL_TAX_CREDITS_25C: Readonly<{
  annualLimit: number;
  insulationAndAirSealing: { creditPercent: number; maxCredit: number };
  windows: { creditPercent: number; maxCredit: number };
  doors: { creditPercent: number; exteriorMaxEach: number };
  heatPump: { creditPercent: number; maxCredit: number };
  heatPumpWaterHeater: { creditPercent: number; maxCredit: number };
  biomassStove: { creditPercent: number; maxCredit: number };
  electricPanel: { creditPercent: number; maxCredit: number };
  homeEnergyAudit: { creditPercent: number; maxCredit: number };
}> = {
  annualLimit: 3200,                  // Total annual limit for most measures
  insulationAndAirSealing: {
    creditPercent: 0.30,
    maxCredit: 1200,
  },
  windows: {
    creditPercent: 0.30,
    maxCredit: 600,
  },
  doors: {
    creditPercent: 0.30,
    exteriorMaxEach: 250,
  },
  heatPump: {
    creditPercent: 0.30,
    maxCredit: 2000,
  },
  heatPumpWaterHeater: {
    creditPercent: 0.30,
    maxCredit: 2000,
  },
  biomassStove: {
    creditPercent: 0.30,
    maxCredit: 2000,
  },
  electricPanel: {
    creditPercent: 0.30,
    maxCredit: 600,
  },
  homeEnergyAudit: {
    creditPercent: 0.30,
    maxCredit: 150,
  },
} as const;

/**
 * Connecticut Green Bank financing programs.
 */
export const GREEN_BANK_FINANCING: Readonly<{
  smartELoan: { minAmount: number; maxAmount: number; termYears: number; apr: number };
  cozyHomeLoan: { minAmount: number; maxAmount: number; termYears: number; apr: number };
}> = {
  smartELoan: {
    minAmount: 500,
    maxAmount: 40000,
    termYears: 12,
    apr: 0.0499,    // 4.99% APR
  },
  cozyHomeLoan: {
    minAmount: 500,
    maxAmount: 25000,
    termYears: 10,
    apr: 0.0499,
  },
} as const;

/**
 * Appliance rebates through Energize Connecticut.
 */
export const ENERGIZE_CT_APPLIANCE_REBATES: Readonly<{
  clothesWasher: { rebate: number; requirement: string };
  dryer: { rebate: number; requirement: string };
  refrigerator: { rebate: number; requirement: string };
  dehumidifier: { rebate: number; requirement: string };
  poolPump: { rebate: number; requirement: string };
}> = {
  clothesWasher: {
    rebate: 100,
    requirement: 'ENERGY STAR Most Efficient',
  },
  dryer: {
    rebate: 100,
    requirement: 'Heat pump or ENERGY STAR',
  },
  refrigerator: {
    rebate: 50,
    requirement: 'ENERGY STAR',
  },
  dehumidifier: {
    rebate: 25,
    requirement: 'ENERGY STAR',
  },
  poolPump: {
    rebate: 250,
    requirement: 'Variable speed',
  },
} as const;

/**
 * Builds a list of applicable incentives for a recommendation category.
 *
 * @param category - The recommendation category
 * @param isEnergyStar - Whether equipment meets ENERGY STAR requirements
 * @returns Array of applicable incentives
 */
export function getApplicableIncentives(
  category: RecommendationCategory,
  isEnergyStar: boolean = false
): readonly Incentive[] {
  const incentives: Incentive[] = [];

  switch (category) {
    case 'air_sealing':
      incentives.push({
        programName: 'Energize CT HES',
        type: 'discount',
        amount: 75,
        isPercentage: true,
        requirements: 'Must be installed through HES program',
      });
      incentives.push({
        programName: 'Federal 25C Tax Credit',
        type: 'tax_credit',
        amount: 30,
        isPercentage: true,
        maxAmount: FEDERAL_TAX_CREDITS_25C.insulationAndAirSealing.maxCredit,
        requirements: 'Primary residence, meets IECC requirements',
      });
      break;

    case 'insulation':
      incentives.push({
        programName: 'Energize CT HES',
        type: 'rebate',
        amount: 75,
        isPercentage: true,
        maxAmount: HES_PROGRAM_INCENTIVES.insulationMaxDiscount,
        requirements: 'Must be installed through HES program',
      });
      incentives.push({
        programName: 'Federal 25C Tax Credit',
        type: 'tax_credit',
        amount: 30,
        isPercentage: true,
        maxAmount: FEDERAL_TAX_CREDITS_25C.insulationAndAirSealing.maxCredit,
        requirements: 'Primary residence, meets IECC requirements',
      });
      break;

    case 'windows_doors':
      incentives.push({
        programName: 'Federal 25C Tax Credit',
        type: 'tax_credit',
        amount: 30,
        isPercentage: true,
        maxAmount: FEDERAL_TAX_CREDITS_25C.windows.maxCredit,
        requirements: 'ENERGY STAR certified, primary residence',
      });
      break;

    case 'heating':
      incentives.push({
        programName: 'Energize CT Heat Pump Rebate',
        type: 'rebate',
        amount: ENERGIZE_CT_HVAC_REBATES.heatPumpDucted.rebatePerTon,
        isPercentage: false,
        maxAmount: ENERGIZE_CT_HVAC_REBATES.heatPumpDucted.maxRebate,
        requirements: `HSPF2 >= ${ENERGIZE_CT_HVAC_REBATES.heatPumpDucted.minHSPF2}`,
      });
      incentives.push({
        programName: 'Federal 25C Tax Credit',
        type: 'tax_credit',
        amount: 30,
        isPercentage: true,
        maxAmount: FEDERAL_TAX_CREDITS_25C.heatPump.maxCredit,
        requirements: 'ENERGY STAR certified heat pump',
      });
      break;

    case 'water_heating':
      if (isEnergyStar) {
        incentives.push({
          programName: 'Energize CT HPWH Rebate',
          type: 'rebate',
          amount: ENERGIZE_CT_DHW_REBATES.heatPumpWaterHeater.rebate,
          isPercentage: false,
          requirements: `UEF >= ${ENERGIZE_CT_DHW_REBATES.heatPumpWaterHeater.minUEF}`,
        });
      }
      incentives.push({
        programName: 'Federal 25C Tax Credit',
        type: 'tax_credit',
        amount: 30,
        isPercentage: true,
        maxAmount: FEDERAL_TAX_CREDITS_25C.heatPumpWaterHeater.maxCredit,
        requirements: 'Heat pump water heater, UEF >= 2.2',
      });
      break;

    case 'controls':
      incentives.push({
        programName: 'Energize CT Smart Thermostat',
        type: 'rebate',
        amount: ENERGIZE_CT_HVAC_REBATES.smartThermostat.rebate,
        isPercentage: false,
        requirements: 'ENERGY STAR certified smart thermostat',
      });
      break;
  }

  // Add Green Bank financing option for all categories
  if (category !== 'lighting' && category !== 'controls') {
    incentives.push({
      programName: 'CT Green Bank Smart-E Loan',
      type: 'financing',
      amount: GREEN_BANK_FINANCING.smartELoan.apr * 100,
      isPercentage: false,
      maxAmount: GREEN_BANK_FINANCING.smartELoan.maxAmount,
      requirements: 'Credit approval required',
    });
  }

  return incentives;
}

/**
 * Calculate total incentive value for a measure.
 *
 * @param incentives - Array of applicable incentives
 * @param measureCost - Gross cost of the measure
 * @returns Total incentive value in dollars
 */
export function calculateTotalIncentiveValue(
  incentives: readonly Incentive[],
  measureCost: number
): number {
  let total = 0;

  for (const incentive of incentives) {
    // Skip financing options in incentive calculation
    if (incentive.type === 'financing') {
      continue;
    }

    let value: number;
    if (incentive.isPercentage) {
      value = measureCost * (incentive.amount / 100);
      if (incentive.maxAmount !== undefined) {
        value = Math.min(value, incentive.maxAmount);
      }
    } else {
      value = incentive.amount;
      if (incentive.maxAmount !== undefined) {
        value = Math.min(value, incentive.maxAmount);
      }
    }

    total += value;
  }

  // Total incentives cannot exceed measure cost
  return Math.min(total, measureCost);
}
