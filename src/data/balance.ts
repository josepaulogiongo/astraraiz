/**
 * Centralized tunable balance constants for Astraraiz Layer 1–3 pacing.
 * Adjusting values here allows calibrating the 30-day headless balance simulator
 * without touching simulation logic in `src/core/`.
 */

// Smooth proportional conduit (Trunk & Canopy) stage scaling starting above level 30,
// eliminating the old Lv 25–75 dead-zone while keeping early-game levels 1–30 exact.
export const CONDUIT_STAGE_START_LEVEL = 30;
export const CONDUIT_STAGE_EXP_PER_10 = 1.85;

// Deep Root Mastery stage scaling strictly above level 60 so Root #30+ scales
// proportionally alongside Trunk & Canopy across Planets 2–5 and Endless Mode.
export const ROOT_STAGE_START_LEVEL = 60;
export const ROOT_STAGE_EXP_PER_10 = 1.75;

// Stellar Bridge charging after collecting all 5 Core Fragments.
export const STELLAR_BRIDGE_BASE_CHARGE_SEC = 180;
export const STELLAR_BRIDGE_PULSE_PERCENT = 5;

// Endless Mode — Transcendence (NG+) scaling.
export const TRANSCENDENCE_BASE_LUMEN = '1e165';
export const TRANSCENDENCE_STEP_EXP = 40;
export const TRANSCENDENCE_MULT_EXP_PER_CYCLE = 2;

// Planet awakening lumen/dew targets & barrier scales (calibrated via balance-sim.test.ts).
export const PLANET_BALANCE_CONFIG = {
  gaia: {
    barrierCostScale: 1,
    starDewCostScale: 1,
    awakeningLumenCost: '1e35',
    awakeningStarDewCost: 300,
    cosMultiplier: 1,
    passiveFlowBase: 3.0,
    costRatioAdd: 0,
  },
  cristalia: {
    barrierCostScale: 1e6,
    starDewCostScale: 2.5,
    awakeningLumenCost: '1e60',
    awakeningStarDewCost: 1500,
    cosMultiplier: 2.5,
    passiveFlowBase: 4.5,
    costRatioAdd: 0.012,
  },
  ignis: {
    barrierCostScale: 1e12,
    starDewCostScale: 4,
    awakeningLumenCost: '1e88',
    awakeningStarDewCost: 4500,
    cosMultiplier: 4.5,
    passiveFlowBase: 7.0,
    costRatioAdd: 0.018,
  },
  vespera: {
    barrierCostScale: 1e18,
    starDewCostScale: 6,
    awakeningLumenCost: '1e114',
    awakeningStarDewCost: 10000,
    cosMultiplier: 8,
    passiveFlowBase: 11.0,
    costRatioAdd: 0.024,
  },
  eter: {
    barrierCostScale: 1e24,
    starDewCostScale: 8,
    awakeningLumenCost: '1e138',
    awakeningStarDewCost: 20000,
    cosMultiplier: 14,
    passiveFlowBase: 18.0,
    costRatioAdd: 0.026,
  },
} as const;
