/**
 * Engine module for the Connecticut Residential Energy Audit Engine.
 *
 * This module exports the main audit engine and supporting functions.
 */

export { runAudit, ENGINE_VERSION } from './audit-engine';
export { generateRecommendations } from './recommendations';
export { buildPackages, createCustomPackage, rankPackages } from './packages';
