/**
 * Recommendation Packages Builder.
 *
 * Groups recommendations into logical packages that represent
 * different levels of investment and savings.
 */

import type { Recommendation, RecommendationPackage } from '../types/audit';

/**
 * Build recommendation packages from individual recommendations.
 *
 * Packages are designed to group measures that work well together
 * and represent different investment levels.
 *
 * @param recommendations - All individual recommendations
 * @param totalBaselineCost - Total annual energy cost
 * @returns Array of recommendation packages
 */
export function buildPackages(
  recommendations: readonly Recommendation[],
  totalBaselineCost: number
): RecommendationPackage[] {
  const packages: RecommendationPackage[] = [];

  if (recommendations.length === 0) {
    return packages;
  }

  // Package 1: Quick Wins (low cost, quick payback)
  const quickWins = recommendations.filter(r =>
    r.simplePaybackYears < 3 &&
    (r.estimatedCostLow + r.estimatedCostHigh) / 2 < 1000
  );

  if (quickWins.length > 0) {
    packages.push(buildPackageFromRecommendations(
      'Quick Wins',
      'Low-cost improvements with fast payback. These measures offer immediate ' +
      'savings with minimal investment and are easy to implement.',
      quickWins,
      totalBaselineCost
    ));
  }

  // Package 2: Essential Upgrades (high priority measures)
  const essential = recommendations.filter(r =>
    r.priority === 'high' ||
    r.savingsToInvestmentRatio > 1.5
  );

  if (essential.length > 0) {
    packages.push(buildPackageFromRecommendations(
      'Essential Upgrades',
      'High-priority improvements that address the most significant energy waste. ' +
      'These measures have strong return on investment and meaningful savings.',
      essential,
      totalBaselineCost
    ));
  }

  // Package 3: Comprehensive Retrofit (all cost-effective measures)
  const comprehensive = recommendations.filter(r =>
    r.savingsToInvestmentRatio > 1.0 ||
    r.paybackAfterIncentivesYears < 10
  );

  if (comprehensive.length > 0 && comprehensive.length > essential.length) {
    packages.push(buildPackageFromRecommendations(
      'Comprehensive Retrofit',
      'A complete energy upgrade including all cost-effective measures. ' +
      'This package maximizes energy savings while maintaining positive returns.',
      comprehensive,
      totalBaselineCost
    ));
  }

  // Package 4: Deep Energy Retrofit (all measures)
  if (recommendations.length > comprehensive.length) {
    packages.push(buildPackageFromRecommendations(
      'Deep Energy Retrofit',
      'Maximum energy savings including all recommended improvements. ' +
      'This comprehensive approach achieves the greatest reduction in energy use, ' +
      'though some measures may have longer payback periods.',
      [...recommendations],
      totalBaselineCost
    ));
  }

  return packages;
}

/**
 * Build a package from a set of recommendations.
 */
function buildPackageFromRecommendations(
  name: string,
  description: string,
  recommendations: readonly Recommendation[],
  totalBaselineCost: number
): RecommendationPackage {
  // Calculate totals
  // Note: For interacting measures, we apply a 15% reduction factor
  // to account for reduced savings when multiple measures are combined

  const interactionFactor = calculateInteractionFactor(recommendations);

  const totalCostLow = recommendations.reduce(
    (sum, r) => sum + r.estimatedCostLow, 0
  );
  const totalCostHigh = recommendations.reduce(
    (sum, r) => sum + r.estimatedCostHigh, 0
  );

  const grossAnnualSavings = recommendations.reduce(
    (sum, r) => sum + r.annualCostSavingsDollars, 0
  );
  const totalAnnualSavingsDollars = grossAnnualSavings * interactionFactor;

  const totalSiteEnergySavings = recommendations.reduce(
    (sum, r) => sum + r.annualSiteEnergySavingsMmbtu, 0
  ) * interactionFactor;

  const totalIncentives = recommendations.reduce(
    (sum, r) => {
      const midCost = (r.estimatedCostLow + r.estimatedCostHigh) / 2;
      return sum + (midCost - r.netCostAfterIncentives);
    }, 0
  );

  const midCostTotal = (totalCostLow + totalCostHigh) / 2;
  const netCostAfterIncentives = midCostTotal - totalIncentives;

  const simplePaybackYears = totalAnnualSavingsDollars > 0
    ? midCostTotal / totalAnnualSavingsDollars
    : 99;

  // Calculate package SIR (weighted by savings)
  const totalSavingsWeight = recommendations.reduce(
    (sum, r) => sum + r.annualCostSavingsDollars, 0
  );
  const weightedSir = totalSavingsWeight > 0
    ? recommendations.reduce(
        (sum, r) => sum + r.savingsToInvestmentRatio * r.annualCostSavingsDollars, 0
      ) / totalSavingsWeight
    : 0;

  // Calculate percent energy reduction
  const percentEnergyReduction = totalBaselineCost > 0
    ? (totalAnnualSavingsDollars / totalBaselineCost) * 100
    : 0;

  return {
    name,
    description,
    recommendationIds: recommendations.map(r => r.id),
    totalCostLow,
    totalCostHigh,
    totalAnnualSavingsDollars,
    totalSiteEnergySavingsMmbtu: totalSiteEnergySavings,
    percentEnergyReduction,
    simplePaybackYears,
    totalIncentives,
    netCostAfterIncentives,
    packageSir: weightedSir * interactionFactor,
  };
}

/**
 * Calculate interaction factor for combined measures.
 *
 * When multiple measures are implemented together, their combined
 * savings may be less than the sum of individual savings due to
 * interactions (e.g., air sealing reduces savings from insulation).
 *
 * @param recommendations - Recommendations in the package
 * @returns Interaction factor (0-1) to apply to total savings
 */
function calculateInteractionFactor(recommendations: readonly Recommendation[]): number {
  // Count measures with interactions
  const hasAirSealing = recommendations.some(r => r.category === 'air_sealing');
  const hasInsulation = recommendations.some(r => r.category === 'insulation');
  const hasHvac = recommendations.some(r => r.category === 'heating' || r.category === 'cooling');

  let factor = 1.0;

  // Air sealing + insulation interaction
  if (hasAirSealing && hasInsulation) {
    factor *= 0.90; // 10% reduction
  }

  // Envelope + HVAC interaction (reduced load means less HVAC savings)
  if ((hasAirSealing || hasInsulation) && hasHvac) {
    factor *= 0.92; // 8% reduction
  }

  // Multiple envelope measures compound
  const envelopeMeasures = recommendations.filter(r =>
    r.category === 'air_sealing' ||
    r.category === 'insulation' ||
    r.category === 'windows_doors'
  ).length;

  if (envelopeMeasures > 2) {
    factor *= 0.95; // Additional 5% reduction
  }

  return factor;
}

/**
 * Create a custom package from selected recommendations.
 *
 * @param name - Custom package name
 * @param description - Custom package description
 * @param selectedIds - IDs of recommendations to include
 * @param allRecommendations - Full list of recommendations
 * @param totalBaselineCost - Total annual energy cost
 * @returns Custom package or null if no valid recommendations selected
 */
export function createCustomPackage(
  name: string,
  description: string,
  selectedIds: readonly string[],
  allRecommendations: readonly Recommendation[],
  totalBaselineCost: number
): RecommendationPackage | null {
  const selectedRecommendations = allRecommendations.filter(r =>
    selectedIds.includes(r.id)
  );

  if (selectedRecommendations.length === 0) {
    return null;
  }

  return buildPackageFromRecommendations(
    name,
    description,
    selectedRecommendations,
    totalBaselineCost
  );
}

/**
 * Rank packages by a specific metric.
 *
 * @param packages - Packages to rank
 * @param metric - Ranking metric
 * @returns Packages sorted by the specified metric
 */
export function rankPackages(
  packages: readonly RecommendationPackage[],
  metric: 'savings' | 'payback' | 'sir' | 'cost'
): RecommendationPackage[] {
  return [...packages].sort((a, b) => {
    switch (metric) {
      case 'savings':
        return b.totalAnnualSavingsDollars - a.totalAnnualSavingsDollars;
      case 'payback':
        return a.simplePaybackYears - b.simplePaybackYears;
      case 'sir':
        return b.packageSir - a.packageSir;
      case 'cost':
        return a.netCostAfterIncentives - b.netCostAfterIncentives;
      default:
        return 0;
    }
  });
}
