/**
 * Unit tests for Building Envelope Calculations.
 */

import {
  calculateInsulationRValue,
  calculateWallRValue,
  calculateCeilingRValue,
  calculateWindowUFactor,
  calculateWindowArea,
  analyzeEnvelope,
} from './envelope';
import type {
  InsulationSpec,
  WallAssembly,
  AtticAssembly,
  Window,
  BuildingEnvelope,
} from '../types/building';
import type { SiteInfo } from '../types/audit';

describe('Envelope Calculations', () => {
  describe('calculateInsulationRValue', () => {
    it('should return 0 for null insulation', () => {
      expect(calculateInsulationRValue(null)).toBe(0);
    });

    it('should return 0 for no insulation material', () => {
      const spec: InsulationSpec = {
        material: 'none',
        thicknessInches: 6,
        condition: 'good',
      };
      expect(calculateInsulationRValue(spec)).toBe(0);
    });

    it('should calculate correct R-value for fiberglass batt', () => {
      const spec: InsulationSpec = {
        material: 'fiberglass_batt',
        thicknessInches: 3.5,
        condition: 'good',
      };
      // R-3.2 per inch × 3.5 inches × 1.0 condition factor = 11.2
      expect(calculateInsulationRValue(spec)).toBeCloseTo(11.2, 1);
    });

    it('should apply condition factor for poor condition', () => {
      const spec: InsulationSpec = {
        material: 'fiberglass_batt',
        thicknessInches: 3.5,
        condition: 'poor',
      };
      // R-3.2 × 3.5 × 0.6 = 6.72
      expect(calculateInsulationRValue(spec)).toBeCloseTo(6.72, 1);
    });

    it('should calculate correct R-value for spray foam', () => {
      const spec: InsulationSpec = {
        material: 'spray_foam_closed',
        thicknessInches: 2,
        condition: 'good',
      };
      // R-6.5 per inch × 2 inches = 13
      expect(calculateInsulationRValue(spec)).toBeCloseTo(13, 1);
    });
  });

  describe('calculateWallRValue', () => {
    it('should calculate R-value for uninsulated 2x4 wall', () => {
      const wall: WallAssembly = {
        construction: 'wood_frame_2x4',
        cavityInsulation: null,
        continuousInsulation: null,
        grossAreaSqFt: 100,
      };
      // Should be base R-value plus air films
      const rValue = calculateWallRValue(wall);
      expect(rValue).toBeGreaterThan(3);
      expect(rValue).toBeLessThan(6);
    });

    it('should calculate R-value for insulated 2x4 wall', () => {
      const wall: WallAssembly = {
        construction: 'wood_frame_2x4',
        cavityInsulation: {
          material: 'fiberglass_batt',
          thicknessInches: 3.5,
          condition: 'good',
        },
        continuousInsulation: null,
        grossAreaSqFt: 100,
      };
      const rValue = calculateWallRValue(wall);
      // Should be roughly R-13 whole-wall with framing factor
      expect(rValue).toBeGreaterThan(10);
      expect(rValue).toBeLessThan(16);
    });

    it('should calculate higher R-value with continuous insulation', () => {
      const wallWithoutCi: WallAssembly = {
        construction: 'wood_frame_2x4',
        cavityInsulation: {
          material: 'fiberglass_batt',
          thicknessInches: 3.5,
          condition: 'good',
        },
        continuousInsulation: null,
        grossAreaSqFt: 100,
      };

      const wallWithCi: WallAssembly = {
        construction: 'wood_frame_2x4',
        cavityInsulation: {
          material: 'fiberglass_batt',
          thicknessInches: 3.5,
          condition: 'good',
        },
        continuousInsulation: {
          material: 'rigid_xps',
          thicknessInches: 1,
          condition: 'good',
        },
        grossAreaSqFt: 100,
      };

      const rWithout = calculateWallRValue(wallWithoutCi);
      const rWith = calculateWallRValue(wallWithCi);

      // Continuous insulation should add ~R-5
      expect(rWith - rWithout).toBeGreaterThan(4);
      expect(rWith - rWithout).toBeLessThan(6);
    });
  });

  describe('calculateCeilingRValue', () => {
    it('should calculate R-value for unconditioned attic', () => {
      const attic: AtticAssembly = {
        type: 'unconditioned',
        insulation: {
          material: 'cellulose_blown',
          thicknessInches: 10,
          condition: 'good',
        },
        secondaryInsulation: null,
        areaSqFt: 1500,
        hasRadiantBarrier: false,
      };
      const rValue = calculateCeilingRValue(attic);
      // R-3.5 × 10 = R-35 plus air film
      expect(rValue).toBeGreaterThan(35);
      expect(rValue).toBeLessThan(40);
    });

    it('should add secondary insulation R-value', () => {
      const attic: AtticAssembly = {
        type: 'unconditioned',
        insulation: {
          material: 'fiberglass_batt',
          thicknessInches: 6,
          condition: 'good',
        },
        secondaryInsulation: {
          material: 'cellulose_blown',
          thicknessInches: 6,
          condition: 'good',
        },
        areaSqFt: 1500,
        hasRadiantBarrier: false,
      };
      const rValue = calculateCeilingRValue(attic);
      // Combined should be higher than single layer
      expect(rValue).toBeGreaterThan(35);
    });

    it('should add radiant barrier benefit for cooling', () => {
      const attic: AtticAssembly = {
        type: 'unconditioned',
        insulation: {
          material: 'fiberglass_batt',
          thicknessInches: 10,
          condition: 'good',
        },
        secondaryInsulation: null,
        areaSqFt: 1500,
        hasRadiantBarrier: true,
      };
      const heatingR = calculateCeilingRValue(attic, false);
      const coolingR = calculateCeilingRValue(attic, true);

      // Radiant barrier more effective in cooling
      expect(coolingR).toBeGreaterThan(heatingR);
    });
  });

  describe('calculateWindowUFactor', () => {
    it('should return correct U-factor for single pane', () => {
      const window: Window = {
        id: 'w1',
        orientation: 'south',
        widthFt: 3,
        heightFt: 4,
        frameType: 'aluminum',
        glazingType: 'single',
        quantity: 1,
      };
      const uFactor = calculateWindowUFactor(window);
      expect(uFactor).toBeCloseTo(1.30, 1);
    });

    it('should return lower U-factor for double low-e argon', () => {
      const window: Window = {
        id: 'w1',
        orientation: 'south',
        widthFt: 3,
        heightFt: 4,
        frameType: 'vinyl',
        glazingType: 'double_low_e_argon',
        quantity: 1,
      };
      const uFactor = calculateWindowUFactor(window);
      expect(uFactor).toBeCloseTo(0.27, 1);
    });

    it('should increase U-factor for old windows with failed seals', () => {
      const oldWindow: Window = {
        id: 'w1',
        orientation: 'south',
        widthFt: 3,
        heightFt: 4,
        frameType: 'vinyl',
        glazingType: 'double',
        quantity: 1,
        yearInstalled: 1990,
      };
      const newWindow: Window = {
        ...oldWindow,
        yearInstalled: 2020,
      };
      const oldU = calculateWindowUFactor(oldWindow);
      const newU = calculateWindowUFactor(newWindow);
      expect(oldU).toBeGreaterThan(newU);
    });
  });

  describe('calculateWindowArea', () => {
    it('should calculate correct area for single window', () => {
      const window: Window = {
        id: 'w1',
        orientation: 'south',
        widthFt: 3,
        heightFt: 4,
        frameType: 'vinyl',
        glazingType: 'double',
        quantity: 1,
      };
      expect(calculateWindowArea(window)).toBe(12);
    });

    it('should multiply by quantity', () => {
      const window: Window = {
        id: 'w1',
        orientation: 'south',
        widthFt: 3,
        heightFt: 4,
        frameType: 'vinyl',
        glazingType: 'double',
        quantity: 3,
      };
      expect(calculateWindowArea(window)).toBe(36);
    });
  });

  describe('analyzeEnvelope', () => {
    const createTestEnvelope = (): BuildingEnvelope => ({
      walls: {
        north: {
          construction: 'wood_frame_2x4',
          cavityInsulation: { material: 'fiberglass_batt', thicknessInches: 3.5, condition: 'good' },
          continuousInsulation: null,
          grossAreaSqFt: 400,
        },
        south: {
          construction: 'wood_frame_2x4',
          cavityInsulation: { material: 'fiberglass_batt', thicknessInches: 3.5, condition: 'good' },
          continuousInsulation: null,
          grossAreaSqFt: 400,
        },
        east: {
          construction: 'wood_frame_2x4',
          cavityInsulation: { material: 'fiberglass_batt', thicknessInches: 3.5, condition: 'good' },
          continuousInsulation: null,
          grossAreaSqFt: 300,
        },
        west: {
          construction: 'wood_frame_2x4',
          cavityInsulation: { material: 'fiberglass_batt', thicknessInches: 3.5, condition: 'good' },
          continuousInsulation: null,
          grossAreaSqFt: 300,
        },
      },
      attic: {
        type: 'unconditioned',
        insulation: { material: 'fiberglass_batt', thicknessInches: 10, condition: 'good' },
        secondaryInsulation: null,
        areaSqFt: 1500,
        hasRadiantBarrier: false,
      },
      foundation: {
        type: 'basement',
        wallInsulation: null,
        floorInsulation: null,
        perimeterInsulationDepthFt: 0,
        areaSqFt: 1500,
        wallHeightFt: 8,
        isConditioned: false,
      },
      windows: [
        { id: 'w1', orientation: 'south', widthFt: 3, heightFt: 5, frameType: 'vinyl', glazingType: 'double', quantity: 4 },
        { id: 'w2', orientation: 'north', widthFt: 3, heightFt: 4, frameType: 'vinyl', glazingType: 'double', quantity: 2 },
        { id: 'w3', orientation: 'east', widthFt: 2, heightFt: 3, frameType: 'vinyl', glazingType: 'double', quantity: 2 },
        { id: 'w4', orientation: 'west', widthFt: 2, heightFt: 3, frameType: 'vinyl', glazingType: 'double', quantity: 2 },
      ],
      doors: [
        { id: 'd1', orientation: 'south', widthFt: 3, heightFt: 7, type: 'steel_insulated', hasWeatherstripping: true, quantity: 1 },
      ],
    });

    const siteInfo: SiteInfo = {
      town: 'Hartford',
      county: 'hartford',
      zipCode: '06103',
      climateZone: '5A',
      heatingDegreeDays: 6100,
      coolingDegreeDays: 750,
      winterDesignTempF: 4,
      summerDesignTempF: 89,
    };

    it('should calculate total UA value', () => {
      const envelope = createTestEnvelope();
      const result = analyzeEnvelope(envelope, siteInfo);

      // Total UA should be positive
      expect(result.totalUA).toBeGreaterThan(0);
      // Should be sum of components
      expect(result.totalUA).toBeCloseTo(
        result.totalWallUA + result.windowUA + result.doorUA +
        result.ceilingUA + result.foundationUA,
        0.1
      );
    });

    it('should calculate window areas by orientation', () => {
      const envelope = createTestEnvelope();
      const result = analyzeEnvelope(envelope, siteInfo);

      expect(result.windowAreaByOrientation.south).toBe(60); // 4 × 3 × 5
      expect(result.windowAreaByOrientation.north).toBe(24); // 2 × 3 × 4
      expect(result.windowAreaByOrientation.east).toBe(12);  // 2 × 2 × 3
      expect(result.windowAreaByOrientation.west).toBe(12);  // 2 × 2 × 3
    });

    it('should calculate effective envelope R-value', () => {
      const envelope = createTestEnvelope();
      const result = analyzeEnvelope(envelope, siteInfo);

      // Effective R should be reasonable for this construction
      expect(result.effectiveEnvelopeR).toBeGreaterThan(3);
      expect(result.effectiveEnvelopeR).toBeLessThan(20);
    });

    it('should provide component breakdown', () => {
      const envelope = createTestEnvelope();
      const result = analyzeEnvelope(envelope, siteInfo);

      expect(result.componentBreakdown.length).toBeGreaterThan(0);

      // Percentages should sum to 100
      const totalPercent = result.componentBreakdown.reduce(
        (sum, c) => sum + c.percentOfTotal, 0
      );
      expect(totalPercent).toBeCloseTo(100, 0);
    });
  });
});
