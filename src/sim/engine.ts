import { EVENT_TEMPLATES } from '../data/events';
import { addLog, pushHistory, sanitizeState } from './helpers';
import { nextRand } from './rng';
import {
  processDelayedEffects,
  stepFiscal,
  stepGlobalEconomy,
  stepMacro,
  stepPoliticsAndCulture,
  stepSecurityAndIntrigues,
} from './subsystems';
import type { GameState } from './types';

function maybeTriggerEvent(s: GameState): void {
  if (s.pendingEvent || s.ended || s.turn < 1) return;
  const candidates = EVENT_TEMPLATES.filter((ev) => {
    const cd = s.eventCooldowns[ev.id] ?? -999;
    return s.turn - cd >= ev.cooldownMonths && ev.condition(s);
  });
  if (candidates.length === 0) return;

  // Higher crisis pressure raises event cadence slightly, never spamming every single month
  const crisisFactor = s.politics.coupRisk > 30 || s.macro.embiBps > 350 ? 0.36 : 0.25;
  if (nextRand(s) > crisisFactor) return;

  const totalWeight = candidates.reduce((acc, ev) => acc + ev.weight, 0);
  let r = nextRand(s) * totalWeight;
  let chosen = candidates[0];
  for (const ev of candidates) {
    r -= ev.weight;
    if (r <= 0) {
      chosen = ev;
      break;
    }
  }
  s.pendingEvent = chosen.build(s);
  s.eventCooldowns[chosen.id] = s.turn;
  addLog(
    s,
    s.pendingEvent.category,
    s.pendingEvent.severity,
    {
      pt: `DESPACHO URGENTE: ${s.pendingEvent.title.pt} — decisão exigida.`,
      en: `URGENT DISPATCH: ${s.pendingEvent.title.en} — decision required.`,
    },
    true
  );
}

/**
 * Advances the simulation by exactly 1 month (deterministic).
 * Purely mutates a cloned state or returns a new state object.
 */
export function advanceTurn(prev: GameState): GameState {
  if (prev.ended) return prev;
  const s: GameState = structuredClone(prev);
  if (s.pendingEvent) {
    return s; // Must resolve urgent crisis before advancing
  }

  s.lastTickDigest = [];
  s.turn += 1;
  s.month += 1;
  if (s.month > 12) {
    s.month = 1;
    s.year += 1;
  }

  // Causal tick order
  processDelayedEffects(s);
  stepGlobalEconomy(s);
  stepFiscal(s);
  stepMacro(s);
  stepPoliticsAndCulture(s);
  if (!s.ended) {
    stepSecurityAndIntrigues(s);
  }
  sanitizeState(s);

  // Record sparkline history
  pushHistory(s.macro.history.gdpGrowth, s.macro.gdpGrowthAnnual);
  pushHistory(s.macro.history.inflation, s.macro.inflationAnnual);
  pushHistory(s.macro.history.selic, s.macro.selicRate);
  pushHistory(s.macro.history.fx, s.macro.fxUsdBrl);
  pushHistory(s.macro.history.debtGdp, s.fiscal.grossDebtPctGdp);
  pushHistory(s.macro.history.primaryGdp, s.fiscal.primaryBalancePctGdp);
  pushHistory(s.macro.history.approval, s.politics.approvalOverall);
  pushHistory(s.macro.history.coupRisk, s.politics.coupRisk);
  pushHistory(s.macro.history.embi, s.macro.embiBps);
  pushHistory(s.macro.history.reserves, s.macro.reservesUsdB);

  maybeTriggerEvent(s);
  return s;
}

export function advanceMonths(prev: GameState, count: number): GameState {
  let curr = prev;
  const safe = Math.max(1, Math.min(24, Math.floor(count)));
  for (let i = 0; i < safe; i++) {
    if (curr.ended || curr.pendingEvent) break;
    curr = advanceTurn(curr);
  }
  return curr;
}

/**
 * Pure helper to execute an immutable player action callback cleanly.
 */
export function applyStateMutation<T>(
  prev: GameState,
  fn: (draft: GameState) => T
): { state: GameState; result: T } {
  const draft: GameState = structuredClone(prev);
  const result = fn(draft);
  sanitizeState(draft);
  return { state: draft, result };
}
