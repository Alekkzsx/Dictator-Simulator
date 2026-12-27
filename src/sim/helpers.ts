import { bi } from '../i18n/strings';
import { clamp, round } from './rng';
import type {
  BiText,
  GameState,
  LogCategory,
  RegimeType,
  SocialState,
} from './types';

export function addLog(
  s: GameState,
  category: LogCategory,
  severity: 1 | 2 | 3,
  text: BiText,
  digest = false
): void {
  const id = s.nextId++;
  s.logs.unshift({
    id,
    turn: s.turn,
    year: s.year,
    month: s.month,
    category,
    severity,
    text,
  });
  if (s.logs.length > 260) {
    s.logs.length = 260;
  }
  if (digest) {
    s.lastTickDigest.push(text);
  }
}

export function scheduleEffect(
  s: GameState,
  delayMonths: number,
  kind: string,
  value: number,
  label: BiText
): void {
  s.delayedEffects.push({
    id: s.nextId++,
    triggerTurn: s.turn + Math.max(1, Math.round(delayMonths)),
    kind,
    value,
    label,
  });
}

export function totalSpending(s: GameState): number {
  const sp = s.fiscal.spending;
  return (
    sp.pensions +
    sp.payroll +
    sp.health +
    sp.education +
    sp.socialAssistance +
    sp.defense +
    sp.publicInvestment +
    sp.securityIntel +
    sp.subsidies +
    sp.emendas +
    sp.discretionaryOps
  );
}

export function computeRating(embiBps: number, debtPct: number, defaultRisk: number): string {
  const score = embiBps + Math.max(0, debtPct - 65) * 9 + defaultRisk * 8;
  if (score < 160) return 'BBB';
  if (score < 210) return 'BBB-';
  if (score < 260) return 'BB+';
  if (score < 330) return 'BB';
  if (score < 410) return 'BB-';
  if (score < 520) return 'B+';
  if (score < 660) return 'B';
  if (score < 850) return 'B-';
  if (score < 1100) return 'CCC';
  if (score < 1500) return 'CC';
  return 'D';
}

export function classifyRegime(s: GameState): RegimeType {
  const p = s.politics;
  const milControl = s.military.praetorianGuardK > 30 && s.military.armyLoyalty > 70 && p.democracyScore < 35;
  if (milControl && p.emergencyPowers > 65) return 'MILITARY_JUNTA';
  if (p.democracyScore >= 76 && p.ruleOfLaw >= 72) return 'FULL_DEMOCRACY';
  if (p.democracyScore >= 58 && p.electionIntegrity >= 65) return 'FLAWED_DEMOCRACY';
  if (p.democracyScore >= 40) return 'HYBRID_REGIME';
  if (p.democracyScore >= 24 && p.electionIntegrity >= 30) return 'COMPETITIVE_AUTOCRACY';
  return 'PERSONALIST_AUTOCRACY';
}

export function classifySocialState(s: GameState): SocialState {
  const p = s.politics;
  const sec = s.security;
  if (sec.insurgencyStrength >= 68 && p.protestIntensity >= 65) return 'CIVIL_WAR';
  if (sec.insurgencyStrength >= 42) return 'INSURGENCY';
  if (p.protestIntensity >= 72) return 'RIOTS';
  if (p.strikeIntensity >= 55) return 'GENERAL_STRIKE';
  if (p.protestIntensity >= 38 || p.strikeIntensity >= 32) return 'UNREST';
  return 'PEACE';
}

export function pushHistory(arr: number[], value: number, maxLen = 48): void {
  arr.push(round(value, 2));
  if (arr.length > maxLen) {
    arr.splice(0, arr.length - maxLen);
  }
}

export function getPerceivedValue(
  s: GameState,
  trueVal: number,
  flatterDir: 1 | -1,
  salt: number
): { displayed: number; distorted: boolean } {
  const noise = s.politics.statDistortionNoise;
  if (noise < 4) return { displayed: trueVal, distorted: false };
  // Deterministic distortion that flatters the leader under heavy censorship!
  const bias = (noise / 100) * Math.max(Math.abs(trueVal) * 0.16, 2.5) * flatterDir;
  const ripple = Math.sin((s.turn + 1) * 1.7 + salt) * (noise / 100) * 0.8;
  return { displayed: trueVal + bias + ripple, distorted: true };
}

export function coalitionSupportSeats(s: GameState): { chamber: number; senate: number } {
  let chamber = 0;
  let senate = 0;
  for (const b of s.politics.blocs) {
    const share = clamp(b.loyalty / 100, 0, 1);
    const activeFactor = b.inCoalition ? clamp(0.28 + 0.72 * share, 0, 1) : clamp(share * 0.68, 0, 1);
    chamber += b.chamberSeats * activeFactor;
    senate += b.senateSeats * activeFactor;
  }
  return { chamber: Math.round(chamber), senate: Math.round(senate) };
}

export function averageBrokerCompetence(s: GameState, roleFilter: string[]): number {
  const items = s.politics.brokers.filter((b) => roleFilter.includes(b.id) && b.status === 'active');
  if (items.length === 0) return 38; // Vacated / purged offices perform terribly!
  return items.reduce((acc, b) => acc + b.competence, 0) / items.length;
}

export function formatShortDate(s: GameState): string {
  return `${s.year}-${String(s.month).padStart(2, '0')}`;
}

export function actorById(s: GameState, id: string) {
  return s.actors.find((a) => a.id === id);
}

export function sanitizeState(s: GameState): void {
  const m = s.macro;
  m.gdpNominalBrl = clamp(m.gdpNominalBrl, 3000, 200000);
  m.gdpRealIndex = clamp(m.gdpRealIndex, 20, 500);
  m.gdpGrowthAnnual = clamp(m.gdpGrowthAnnual, -25, 18);
  m.potentialGrowthAnnual = clamp(m.potentialGrowthAnnual, -1.5, 6.5);
  m.outputGap = clamp(m.outputGap, -18, 12);
  m.inflationAnnual = clamp(m.inflationAnnual, -4, 300);
  m.inflationMonthly = clamp(m.inflationMonthly, -2, 30);
  m.inflationExpectations = clamp(m.inflationExpectations, 0, 250);
  m.selicRate = clamp(m.selicRate, 1.5, 85);
  m.bcbIndependence = clamp(m.bcbIndependence, 0, 100);
  m.fxUsdBrl = clamp(m.fxUsdBrl, 2.5, 120);
  m.unemployment = clamp(m.unemployment, 2.2, 42);
  m.informality = clamp(m.informality, 15, 78);
  m.gini = clamp(m.gini, 0.28, 0.72);
  m.reservesUsdB = clamp(m.reservesUsdB, 0, 1200);
  m.embiBps = clamp(m.embiBps, 65, 6000);
  m.energySecurity = clamp(m.energySecurity, 10, 100);

  const f = s.fiscal;
  f.grossDebtBrl = Math.max(0, f.grossDebtBrl);
  f.grossDebtPctGdp = clamp(f.grossDebtPctGdp, 5, 400);
  f.netDebtPctGdp = clamp(f.netDebtPctGdp, -20, 380);
  f.fiscalRuleCredibility = clamp(f.fiscalRuleCredibility, 0, 100);
  f.debtMonetizationLevel = clamp(f.debtMonetizationLevel, 0, 100);

  const p = s.politics;
  p.democracyScore = clamp(p.democracyScore, 0, 100);
  p.ruleOfLaw = clamp(p.ruleOfLaw, 0, 100);
  p.judicialIndependence = clamp(p.judicialIndependence, 0, 100);
  p.stfAlignment = clamp(p.stfAlignment, 0, 100);
  p.electionIntegrity = clamp(p.electionIntegrity, 0, 100);
  p.emergencyPowers = clamp(p.emergencyPowers, 0, 100);
  p.politicalCapital = clamp(p.politicalCapital, 0, 100);
  p.corruptionIndex = clamp(p.corruptionIndex, 0, 100);
  p.protestIntensity = clamp(p.protestIntensity, 0, 100);
  p.strikeIntensity = clamp(p.strikeIntensity, 0, 100);
  p.repressionLevel = clamp(p.repressionLevel, 0, 100);
  p.mediaFreedom = clamp(p.mediaFreedom, 0, 100);
  p.censorshipLevel = clamp(p.censorshipLevel, 0, 100);
  p.surveillanceLevel = clamp(p.surveillanceLevel, 0, 100);
  p.coupRisk = clamp(p.coupRisk, 0, 100);
  p.coupProofingLevel = clamp(p.coupProofingLevel, 0, 100);
  p.revolutionRisk = clamp(p.revolutionRisk, 0, 100);
  p.statDistortionNoise = clamp(p.statDistortionNoise, 0, 100);

  const sec = s.security;
  sec.organizedCrimePower = clamp(sec.organizedCrimePower, 0, 100);
  sec.borderControl = clamp(sec.borderControl, 0, 100);
  sec.policeIntegrity = clamp(sec.policeIntegrity, 0, 100);
  sec.homicideRate = clamp(sec.homicideRate, 4, 80);
  sec.terrorThreat = clamp(sec.terrorThreat, 0, 100);
  sec.insurgencyStrength = clamp(sec.insurgencyStrength, 0, 100);
  sec.radicalization = clamp(sec.radicalization, 0, 100);
  sec.intelEfficiency = clamp(sec.intelEfficiency, 5, 100);
  sec.intelLoyalty = clamp(sec.intelLoyalty, 0, 100);

  const c = s.culture;
  c.cohesion = clamp(c.cohesion, 0, 100);
  c.polarization = clamp(c.polarization, 0, 100);
  c.trustInInstitutions = clamp(c.trustInInstitutions, 0, 100);
  c.disinformationIndex = clamp(c.disinformationIndex, 0, 100);
  c.youthAlienation = clamp(c.youthAlienation, 0, 100);

  const mil = s.military;
  mil.armyLoyalty = clamp(mil.armyLoyalty, 0, 100);
  mil.navyLoyalty = clamp(mil.navyLoyalty, 0, 100);
  mil.airForceLoyalty = clamp(mil.airForceLoyalty, 0, 100);
  mil.readiness = clamp(mil.readiness, 5, 100);
  mil.ammoWeeks = clamp(mil.ammoWeeks, 0, 52);
  mil.fuelWeeks = clamp(mil.fuelWeeks, 0, 52);
  mil.warExhaustion = clamp(mil.warExhaustion, 0, 100);
  mil.praetorianGuardK = clamp(mil.praetorianGuardK, 0, 80);
  mil.nuclearSubProgress = clamp(mil.nuclearSubProgress, 0, 100);
  mil.gripenFleetPct = clamp(mil.gripenFleetPct, 0, 100);
}

export function triggerEnding(
  s: GameState,
  reasonCode: NonNullable<GameState['ended']>['reasonCode'],
  title: BiText,
  summary: BiText
): void {
  if (s.ended) return;
  s.ended = { reasonCode, title, summary, turnEnded: s.turn };
  addLog(s, 'CRIT', 3, bi(`FIM: ${title.pt} — ${summary.pt}`, `END: ${title.en} — ${summary.en}`), true);
}
