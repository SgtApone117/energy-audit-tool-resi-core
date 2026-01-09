/**
 * Unit tests for Water Heating Calculations.
 */

import {
  calculateDailyHotWaterUsage,
  calculateDistributionEfficiency,
  calculateRecoveryEfficiency,
  analyzeWaterHeating,
  calculateLowFlowSavings,
} from './water-heating';
import type {
  HotWaterUsage,
  WaterHeater,
  DomesticHotWaterSystem,
} from '../types/water-heating';
import type { UtilityRates } from '../types/audit';

describe('Water Heating Calculations', () => {
  describe('calculateDailyHotWaterUsage', () => {
    const createBaseUsage = (): HotWaterUsage => ({
      occupants: 3,
      gallonsPerDayPerPerson: 20,
      standardShowerheads: 2,
      lowFlowShowerheads: 0,
      standardFaucets: 4,
      lowFlowFaucets: 0,
      dishwasherLoadsPerWeek: 5,
      dishwasherIsEnergyStar: false,
      clothesWasherLoadsPerWeek: 4,
      clothesWasherIsEnergyStar: false,
      pipeRunLengthFt: 30,
      hasRecirculatingPump: false,
      recirculatingPumpHasTimer: false,
    });

    it('should calculate base usage from occupants', () => {
      const usage = createBaseUsage();
      const daily = calculateDailyHotWaterUsage(usage);

      // Should be at least base usage
      expect(daily).toBeGreaterThanOrEqual(usage.occupants * 10);
    });

    it('should reduce usage with low-flow fixtures', () => {
      const standard = createBaseUsage();
      const lowFlow: HotWaterUsage = {
        ...standard,
        standardShowerheads: 0,
        lowFlowShowerheads: 2,
        standardFaucets: 0,
        lowFlowFaucets: 4,
      };

      const standardDaily = calculateDailyHotWaterUsage(standard);
      const lowFlowDaily = calculateDailyHotWaterUsage(lowFlow);

      expect(lowFlowDaily).toBeLessThan(standardDaily);
    });

    it('should increase with more occupants', () => {
      const twoOccupants = { ...createBaseUsage(), occupants: 2 };
      const fourOccupants = { ...createBaseUsage(), occupants: 4 };

      const twoDaily = calculateDailyHotWaterUsage(twoOccupants);
      const fourDaily = calculateDailyHotWaterUsage(fourOccupants);

      expect(fourDaily).toBeGreaterThan(twoDaily);
    });

    it('should add dishwasher usage', () => {
      const noDishwasher = { ...createBaseUsage(), dishwasherLoadsPerWeek: 0 };
      const withDishwasher = { ...createBaseUsage(), dishwasherLoadsPerWeek: 7 };

      const noDaily = calculateDailyHotWaterUsage(noDishwasher);
      const withDaily = calculateDailyHotWaterUsage(withDishwasher);

      expect(withDaily).toBeGreaterThan(noDaily);
    });

    it('should reduce dishwasher usage for ENERGY STAR', () => {
      const standard = { ...createBaseUsage(), dishwasherIsEnergyStar: false };
      const energyStar = { ...createBaseUsage(), dishwasherIsEnergyStar: true };

      const standardDaily = calculateDailyHotWaterUsage(standard);
      const energyStarDaily = calculateDailyHotWaterUsage(energyStar);

      expect(energyStarDaily).toBeLessThan(standardDaily);
    });
  });

  describe('calculateDistributionEfficiency', () => {
    const createWaterHeater = (): WaterHeater => ({
      id: 'wh1',
      type: 'storage_tank',
      fuelType: 'natural_gas',
      tankCapacityGallons: 50,
      efficiencyRating: 0.62,
      efficiencyType: 'uef',
      inputCapacity: 40000,
      inputCapacityUnit: 'btu',
      location: 'basement',
      yearInstalled: 2015,
      hasInsulationBlanket: false,
      hasPipeInsulation: false,
      setpointF: 120,
    });

    const createUsage = (): HotWaterUsage => ({
      occupants: 3,
      gallonsPerDayPerPerson: 20,
      standardShowerheads: 2,
      lowFlowShowerheads: 0,
      standardFaucets: 4,
      lowFlowFaucets: 0,
      dishwasherLoadsPerWeek: 5,
      dishwasherIsEnergyStar: false,
      clothesWasherLoadsPerWeek: 4,
      clothesWasherIsEnergyStar: false,
      pipeRunLengthFt: 30,
      hasRecirculatingPump: false,
      recirculatingPumpHasTimer: false,
    });

    it('should return higher efficiency with pipe insulation', () => {
      const withoutInsulation = createWaterHeater();
      const withInsulation: WaterHeater = {
        ...withoutInsulation,
        hasPipeInsulation: true,
      };
      const usage = createUsage();

      const effWithout = calculateDistributionEfficiency(usage, withoutInsulation);
      const effWith = calculateDistributionEfficiency(usage, withInsulation);

      expect(effWith).toBeGreaterThan(effWithout);
    });

    it('should reduce efficiency for long pipe runs', () => {
      const shortRun: HotWaterUsage = { ...createUsage(), pipeRunLengthFt: 20 };
      const longRun: HotWaterUsage = { ...createUsage(), pipeRunLengthFt: 80 };
      const wh = createWaterHeater();

      const shortEff = calculateDistributionEfficiency(shortRun, wh);
      const longEff = calculateDistributionEfficiency(longRun, wh);

      expect(shortEff).toBeGreaterThan(longEff);
    });

    it('should account for recirculating pump', () => {
      const noRecirc: HotWaterUsage = {
        ...createUsage(),
        hasRecirculatingPump: false,
      };
      const withRecirc: HotWaterUsage = {
        ...createUsage(),
        hasRecirculatingPump: true,
        recirculatingPumpHasTimer: false,
      };
      const withTimedRecirc: HotWaterUsage = {
        ...createUsage(),
        hasRecirculatingPump: true,
        recirculatingPumpHasTimer: true,
      };
      const wh = createWaterHeater();

      const noRecircEff = calculateDistributionEfficiency(noRecirc, wh);
      const recircEff = calculateDistributionEfficiency(withRecirc, wh);
      const timedRecircEff = calculateDistributionEfficiency(withTimedRecirc, wh);

      // Continuous recirc reduces efficiency
      expect(recircEff).toBeLessThan(noRecircEff);
      // Timed recirc is better than continuous
      expect(timedRecircEff).toBeGreaterThan(recircEff);
    });
  });

  describe('calculateRecoveryEfficiency', () => {
    it('should return rated efficiency for new equipment', () => {
      const wh: WaterHeater = {
        id: 'wh1',
        type: 'storage_tank',
        fuelType: 'natural_gas',
        tankCapacityGallons: 50,
        efficiencyRating: 0.67,
        efficiencyType: 'uef',
        inputCapacity: 40000,
        inputCapacityUnit: 'btu',
        location: 'basement',
        yearInstalled: new Date().getFullYear() - 2,
        hasInsulationBlanket: false,
        hasPipeInsulation: false,
        setpointF: 120,
      };

      const efficiency = calculateRecoveryEfficiency(wh);
      expect(efficiency).toBeCloseTo(0.67, 2);
    });

    it('should reduce efficiency for old equipment', () => {
      const newWh: WaterHeater = {
        id: 'wh1',
        type: 'storage_tank',
        fuelType: 'natural_gas',
        tankCapacityGallons: 50,
        efficiencyRating: 0.67,
        efficiencyType: 'uef',
        inputCapacity: 40000,
        inputCapacityUnit: 'btu',
        location: 'basement',
        yearInstalled: new Date().getFullYear() - 5,
        hasInsulationBlanket: false,
        hasPipeInsulation: false,
        setpointF: 120,
      };

      const oldWh: WaterHeater = {
        ...newWh,
        yearInstalled: new Date().getFullYear() - 18,
      };

      const newEff = calculateRecoveryEfficiency(newWh);
      const oldEff = calculateRecoveryEfficiency(oldWh);

      expect(oldEff).toBeLessThan(newEff);
    });
  });

  describe('analyzeWaterHeating', () => {
    const createTestSystem = (): DomesticHotWaterSystem => ({
      primaryWaterHeater: {
        id: 'wh1',
        type: 'storage_tank',
        fuelType: 'natural_gas',
        tankCapacityGallons: 50,
        efficiencyRating: 0.62,
        efficiencyType: 'uef',
        inputCapacity: 40000,
        inputCapacityUnit: 'btu',
        location: 'basement',
        yearInstalled: 2015,
        hasInsulationBlanket: false,
        hasPipeInsulation: false,
        setpointF: 120,
      },
      usage: {
        occupants: 3,
        gallonsPerDayPerPerson: 20,
        standardShowerheads: 2,
        lowFlowShowerheads: 0,
        standardFaucets: 4,
        lowFlowFaucets: 0,
        dishwasherLoadsPerWeek: 5,
        dishwasherIsEnergyStar: false,
        clothesWasherLoadsPerWeek: 4,
        clothesWasherIsEnergyStar: false,
        pipeRunLengthFt: 30,
        hasRecirculatingPump: false,
        recirculatingPumpHasTimer: false,
      },
    });

    const rates: UtilityRates = {
      electricUtility: 'eversource',
      electricityRateDollarPerKwh: 0.28,
      gasUtility: 'eversource',
      naturalGasRateDollarPerTherm: 1.85,
    };

    it('should calculate daily and annual usage', () => {
      const system = createTestSystem();
      const result = analyzeWaterHeating(system, rates);

      expect(result.dailyUsageGallons).toBeGreaterThan(0);
      expect(result.annualUsageGallons).toBeCloseTo(
        result.dailyUsageGallons * 365, 0
      );
    });

    it('should calculate annual energy delivered', () => {
      const system = createTestSystem();
      const result = analyzeWaterHeating(system, rates);

      expect(result.annualEnergyDeliveredBtu).toBeGreaterThan(0);
    });

    it('should calculate fuel consumption', () => {
      const system = createTestSystem();
      const result = analyzeWaterHeating(system, rates);

      // Gas water heater should have gas consumption
      expect(result.annualConsumption.naturalGasTherms).toBeGreaterThan(0);
      expect(result.annualConsumption.electricityKwh).toBe(0);
    });

    it('should calculate annual cost', () => {
      const system = createTestSystem();
      const result = analyzeWaterHeating(system, rates);

      expect(result.annualCost).toBeGreaterThan(0);
      // Cost should be roughly therms × rate
      expect(result.annualCost).toBeCloseTo(
        result.annualConsumption.naturalGasTherms * rates.naturalGasRateDollarPerTherm!,
        -1
      );
    });

    it('should provide efficiency metrics', () => {
      const system = createTestSystem();
      const result = analyzeWaterHeating(system, rates);

      expect(result.efficiencyMetrics.equipmentEfficiency).toBeGreaterThan(0);
      expect(result.efficiencyMetrics.distributionEfficiency).toBeGreaterThan(0);
      expect(result.efficiencyMetrics.systemEfficiency).toBeGreaterThan(0);
    });

    it('should provide heater details', () => {
      const system = createTestSystem();
      const result = analyzeWaterHeating(system, rates);

      expect(result.heaterDetails.length).toBe(1);
      expect(result.heaterDetails[0]?.heaterId).toBe('wh1');
    });
  });

  describe('calculateLowFlowSavings', () => {
    const createUsage = (): HotWaterUsage => ({
      occupants: 3,
      gallonsPerDayPerPerson: 20,
      standardShowerheads: 2,
      lowFlowShowerheads: 0,
      standardFaucets: 4,
      lowFlowFaucets: 0,
      dishwasherLoadsPerWeek: 5,
      dishwasherIsEnergyStar: false,
      clothesWasherLoadsPerWeek: 4,
      clothesWasherIsEnergyStar: false,
      pipeRunLengthFt: 30,
      hasRecirculatingPump: false,
      recirculatingPumpHasTimer: false,
    });

    it('should calculate savings from low-flow showerheads', () => {
      const usage = createUsage();
      const savings = calculateLowFlowSavings(usage, 2, 0);

      expect(savings.gallonsSaved).toBeGreaterThan(0);
      expect(savings.energySavedBtu).toBeGreaterThan(0);
    });

    it('should calculate savings from low-flow faucets', () => {
      const usage = createUsage();
      const savings = calculateLowFlowSavings(usage, 0, 4);

      expect(savings.gallonsSaved).toBeGreaterThan(0);
      expect(savings.energySavedBtu).toBeGreaterThan(0);
    });

    it('should calculate combined savings', () => {
      const usage = createUsage();
      const showerOnly = calculateLowFlowSavings(usage, 2, 0);
      const faucetOnly = calculateLowFlowSavings(usage, 0, 4);
      const combined = calculateLowFlowSavings(usage, 2, 4);

      // Combined should be approximately sum (may be slightly less due to interactions)
      expect(combined.gallonsSaved).toBeGreaterThan(
        Math.max(showerOnly.gallonsSaved, faucetOnly.gallonsSaved)
      );
    });

    it('should return zero savings if already all low-flow', () => {
      const usage: HotWaterUsage = {
        ...createUsage(),
        standardShowerheads: 0,
        lowFlowShowerheads: 2,
        standardFaucets: 0,
        lowFlowFaucets: 4,
      };
      const savings = calculateLowFlowSavings(usage, 0, 0);

      expect(savings.gallonsSaved).toBe(0);
    });
  });
});
