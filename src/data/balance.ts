/**
 * Centralized tunable balance constants for Astraraiz Layer 1–3 pacing.
 * Adjusting values here allows calibrating the 30-day headless balance simulator
 * without touching simulation logic in `src/core/`.
 */

// Conduit stage scaling kicks in strictly above level 70 so low-level unit tests
// and early-game feel stay identical to the core doc formula, hitting 1st Pollination in 2–4h.
export const CONDUIT_STAGE_START_LEVEL = 75;
export const CONDUIT_STAGE_EXP_PER_10 = 1.95;

// Stellar Bridge charging after collecting all 5 Core Fragments.
export const STELLAR_BRIDGE_BASE_CHARGE_SEC = 180;
export const STELLAR_BRIDGE_PULSE_PERCENT = 5;

// Endless Mode — Transcendence (NG+) scaling.
export const TRANSCENDENCE_BASE_LUMEN = '1e210';
export const TRANSCENDENCE_STEP_EXP = 55;
export const TRANSCENDENCE_MULT_EXP_PER_CYCLE = 2;

// Planet awakening lumen/dew targets & barrier scales (calibrated via balance-sim.test.ts).
export const PLANET_BALANCE_CONFIG = {
  gaia: {
    barrierCostScale: 1,
    starDewCostScale: 1,
    awakeningLumenCost: '1e35',
    awakeningStarDewCost: 300,
    cosMultiplier: 1,
    passiveFlowBase: 2.5,
    costRatioAdd: 0,
  },
  cristalia: {
    barrierCostScale: 1e8,
    starDewCostScale: 3,
    awakeningLumenCost: '1e84',
    awakeningStarDewCost: 2200,
    cosMultiplier: 2.2,
    passiveFlowBase: 3.5,
    costRatioAdd: 0.012,
  },
  ignis: {
    barrierCostScale: 1e16,
    starDewCostScale: 5,
    awakeningLumenCost: '1e116',
    awakeningStarDewCost: 6000,
    cosMultiplier: 4,
    passiveFlowBase: 5,
    costRatioAdd: 0.02,
  },
  vespera: {
    barrierCostScale: 1e22,
    starDewCostScale: 7,
    awakeningLumenCost: '1e134',
    awakeningStarDewCost: 13000,
    cosMultiplier: 7,
    passiveFlowBase: 8,
    costRatioAdd: 0.026,
  },
  eter: {
    barrierCostScale: 1e26,
    starDewCostScale: 10,
    awakeningLumenCost: '1e148',
    awakeningStarDewCost: 26000,
    cosMultiplier: 12,
    passiveFlowBase: 12,
    costRatioAdd: 0.028,
  },
} as const;
