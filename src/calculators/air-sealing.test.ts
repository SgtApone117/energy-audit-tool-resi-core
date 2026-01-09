/**
 * Unit tests for Air Sealing Calculations.
 */

import {
  estimateAch50FromVisual,
  convertAch50ToNatural,
  calculateInfiltrationCfm,
  calculateAnnualInfiltrationHeatingLoad,
  getTightnessRating,
  calculateTargetAch50,
  calculateAshrae622Cfm,
  analyzeAirSealing,
} from './air-sealing';
import type {
  VisualAirSealingAssessment,
  AirSealingAssessment,
} from '../types/air-sealing';
import type { BuildingCharacteristics } from '../types/building';
import type { SiteInfo } from '../types/audit';

describe('Air Sealing Calculations', () => {
  describe('convertAch50ToNatural', () => {
    it('should convert ACH50 to natural ACH for 1-story', () => {
      const achNatural = convertAch50ToNatural(10, 1);
      // N-factor for 1-story is 17
      expect(achNatural).toBeCloseTo(10 / 17, 2);
    });

    it('should convert ACH50 to natural ACH for 2-story', () => {
      const achNatural = convertAch50ToNatural(10, 2);
      // N-factor for 2-story is 19
      expect(achNatural).toBeCloseTo(10 / 19, 2);
    });

    it('should return lower natural ACH for taller buildings', () => {
      const ach1Story = convertAch50ToNatural(10, 1);
      const ach2Story = convertAch50ToNatural(10, 2);
      const ach3Story = convertAch50ToNatural(10, 3);

      expect(ach1Story).toBeGreaterThan(ach2Story);
      expect(ach2Story).toBeGreaterThan(ach3Story);
    });
  });

  describe('calculateInfiltrationCfm', () => {
    it('should calculate CFM from ACH and volume', () => {
      // 0.5 ACH × 15000 cuft / 60 = 125 CFM
      const cfm = calculateInfiltrationCfm(0.5, 15000);
      expect(cfm).toBe(125);
    });

    it('should return 0 for 0 ACH', () => {
      const cfm = calculateInfiltrationCfm(0, 15000);
      expect(cfm).toBe(0);
    });
  });

  describe('calculateAnnualInfiltrationHeatingLoad', () => {
    it('should calculate annual heating load in BTU', () => {
      // 100 CFM × 1.08 × 6000 HDD × 24 = 15,552,000 BTU
      const load = calculateAnnualInfiltrationHeatingLoad(100, 6000);
      expect(load).toBeCloseTo(15552000, -4);
    });

    it('should scale linearly with CFM', () => {
      const load100 = calculateAnnualInfiltrationHeatingLoad(100, 6000);
      const load200 = calculateAnnualInfiltrationHeatingLoad(200, 6000);
      expect(load200).toBeCloseTo(load100 * 2, 1);
    });

    it('should scale linearly with HDD', () => {
      const load6000 = calculateAnnualInfiltrationHeatingLoad(100, 6000);
      const load3000 = calculateAnnualInfiltrationHeatingLoad(100, 3000);
      expect(load6000).toBeCloseTo(load3000 * 2, 1);
    });
  });

  describe('getTightnessRating', () => {
    it('should return very_tight for ACH50 < 3', () => {
      expect(getTightnessRating(2)).toBe('very_tight');
      expect(getTightnessRating(2.9)).toBe('very_tight');
    });

    it('should return tight for ACH50 3-5', () => {
      expect(getTightnessRating(3)).toBe('tight');
      expect(getTightnessRating(4.9)).toBe('tight');
    });

    it('should return average for ACH50 5-10', () => {
      expect(getTightnessRating(5)).toBe('average');
      expect(getTightnessRating(9.9)).toBe('average');
    });

    it('should return leaky for ACH50 10-15', () => {
      expect(getTightnessRating(10)).toBe('leaky');
      expect(getTightnessRating(14.9)).toBe('leaky');
    });

    it('should return very_leaky for ACH50 >= 15', () => {
      expect(getTightnessRating(15)).toBe('very_leaky');
      expect(getTightnessRating(25)).toBe('very_leaky');
    });
  });

  describe('calculateAshrae622Cfm', () => {
    it('should calculate required ventilation per ASHRAE 62.2', () => {
      const building: Partial<BuildingCharacteristics> = {
        conditionedAreaSqFt: 2000,
        bedrooms: 3,
      };
      // 0.03 × 2000 + 7.5 × (3 + 1) = 60 + 30 = 90 CFM
      const cfm = calculateAshrae622Cfm(building as BuildingCharacteristics);
      expect(cfm).toBeCloseTo(90, 1);
    });

    it('should increase with floor area', () => {
      const small = calculateAshrae622Cfm({
        conditionedAreaSqFt: 1000,
        bedrooms: 2,
      } as BuildingCharacteristics);
      const large = calculateAshrae622Cfm({
        conditionedAreaSqFt: 3000,
        bedrooms: 2,
      } as BuildingCharacteristics);
      expect(large).toBeGreaterThan(small);
    });

    it('should increase with bedrooms', () => {
      const twoBr = calculateAshrae622Cfm({
        conditionedAreaSqFt: 2000,
        bedrooms: 2,
      } as BuildingCharacteristics);
      const fourBr = calculateAshrae622Cfm({
        conditionedAreaSqFt: 2000,
        bedrooms: 4,
      } as BuildingCharacteristics);
      expect(fourBr).toBeGreaterThan(twoBr);
    });
  });

  describe('estimateAch50FromVisual', () => {
    const createVisualAssessment = (
      leakageLevel: 'tight' | 'average' | 'leaky' | 'very_leaky',
      drafts: boolean = false
    ): VisualAirSealingAssessment => ({
      estimatedLeakageLevel: leakageLevel,
      siteAssessments: [],
      weatherstripping: [],
      caulking: [],
      draftsDetected: drafts,
      infraredScanPerformed: false,
    });

    const createBuilding = (yearBuilt: number): Partial<BuildingCharacteristics> => ({
      yearBuilt,
      conditionedAreaSqFt: 2000,
      ceilingHeightFt: 8,
      stories: 2,
      envelope: {
        foundation: { type: 'basement', isConditioned: false },
      } as any,
      hasAttachedGarage: false,
    });

    it('should estimate higher ACH50 for older homes', () => {
      const visual = createVisualAssessment('average');
      const oldHome = createBuilding(1940);
      const newHome = createBuilding(2015);

      const oldAch50 = estimateAch50FromVisual(visual, oldHome as BuildingCharacteristics);
      const newAch50 = estimateAch50FromVisual(visual, newHome as BuildingCharacteristics);

      expect(oldAch50).toBeGreaterThan(newAch50);
    });

    it('should estimate lower ACH50 for tight assessment', () => {
      const tight = createVisualAssessment('tight');
      const leaky = createVisualAssessment('leaky');
      const building = createBuilding(1990);

      const tightAch50 = estimateAch50FromVisual(tight, building as BuildingCharacteristics);
      const leakyAch50 = estimateAch50FromVisual(leaky, building as BuildingCharacteristics);

      expect(tightAch50).toBeLessThan(leakyAch50);
    });

    it('should increase estimate when drafts detected', () => {
      const noDrafts = createVisualAssessment('average', false);
      const drafts = createVisualAssessment('average', true);
      const building = createBuilding(1980);

      const noDraftsAch50 = estimateAch50FromVisual(noDrafts, building as BuildingCharacteristics);
      const draftsAch50 = estimateAch50FromVisual(drafts, building as BuildingCharacteristics);

      expect(draftsAch50).toBeGreaterThan(noDraftsAch50);
    });
  });

  describe('analyzeAirSealing', () => {
    const createTestAssessment = (): AirSealingAssessment => ({
      blowerDoorTest: {
        wasPerformed: true,
        cfm50: 2000,
        ach50: 8,
      },
      visualAssessment: {
        estimatedLeakageLevel: 'average',
        siteAssessments: [
          { site: 'attic_hatch', isPresent: true, condition: 'unsealed', quantity: 1 },
          { site: 'rim_joist', isPresent: true, condition: 'unsealed', quantity: 1 },
          { site: 'recessed_lights', isPresent: true, condition: 'unsealed', quantity: 6 },
        ],
        weatherstripping: [],
        caulking: [],
        draftsDetected: true,
        infraredScanPerformed: false,
      },
    });

    const createTestBuilding = (): Partial<BuildingCharacteristics> => ({
      yearBuilt: 1985,
      conditionedAreaSqFt: 2000,
      ceilingHeightFt: 8,
      stories: 2,
      bedrooms: 3,
      envelope: {
        foundation: { type: 'basement', isConditioned: false },
      } as any,
      hasAttachedGarage: false,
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

    it('should use blower door test ACH50 when available', () => {
      const assessment = createTestAssessment();
      const building = createTestBuilding();

      const result = analyzeAirSealing(
        assessment,
        building as BuildingCharacteristics,
        siteInfo
      );

      expect(result.ach50).toBe(8);
    });

    it('should calculate natural ACH from ACH50', () => {
      const assessment = createTestAssessment();
      const building = createTestBuilding();

      const result = analyzeAirSealing(
        assessment,
        building as BuildingCharacteristics,
        siteInfo
      );

      // N-factor for 2-story is 19
      expect(result.achNatural).toBeCloseTo(8 / 19, 2);
    });

    it('should calculate infiltration CFM', () => {
      const assessment = createTestAssessment();
      const building = createTestBuilding();

      const result = analyzeAirSealing(
        assessment,
        building as BuildingCharacteristics,
        siteInfo
      );

      const volume = 2000 * 8;
      const expectedCfm = (8 / 19) * volume / 60;
      expect(result.infiltrationCfm).toBeCloseTo(expectedCfm, 0);
    });

    it('should identify priority sealing sites', () => {
      const assessment = createTestAssessment();
      const building = createTestBuilding();

      const result = analyzeAirSealing(
        assessment,
        building as BuildingCharacteristics,
        siteInfo
      );

      expect(result.prioritySites.length).toBeGreaterThan(0);
      expect(result.prioritySites.some(s => s.site === 'attic_hatch')).toBe(true);
      expect(result.prioritySites.some(s => s.site === 'rim_joist')).toBe(true);
    });

    it('should calculate potential heating savings', () => {
      const assessment = createTestAssessment();
      const building = createTestBuilding();

      const result = analyzeAirSealing(
        assessment,
        building as BuildingCharacteristics,
        siteInfo
      );

      // Should have positive savings potential if above target
      if (result.ach50 > result.targetAch50) {
        expect(result.potentialHeatingSavingsBtu).toBeGreaterThan(0);
      }
    });

    it('should assess ventilation adequacy', () => {
      const assessment = createTestAssessment();
      const building = createTestBuilding();

      const result = analyzeAirSealing(
        assessment,
        building as BuildingCharacteristics,
        siteInfo
      );

      expect(result.ventilationAdequacy).toBeDefined();
      expect(result.ventilationAdequacy.requiredCfm).toBeGreaterThan(0);
    });
  });
});
