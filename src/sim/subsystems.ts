import { bi } from '../i18n/strings';
import {
  actorById,
  addLog,
  averageBrokerCompetence,
  classifyRegime,
  classifySocialState,
  computeRating,
  scheduleEffect,
  totalSpending,
  triggerEnding,
} from './helpers';
import { clamp, nextRand, randNormal } from './rng';
import type { GameState } from './types';

/**
 * 1. Global Macro & Commodity Cycle
 */
export function stepGlobalEconomy(s: GameState): void {
  const g = s.global;
  // Mean-reverting global growth & Fed cycle
  g.worldGrowth = clamp(g.worldGrowth + (3.0 - g.worldGrowth) * 0.06 + randNormal(s, 0, 0.08), -1.5, 5.2);
  g.fedFundsRate = clamp(g.fedFundsRate + (3.6 - g.fedFundsRate) * 0.04 + randNormal(s, 0, 0.08), 0.25, 7.5);
  g.globalRiskIndex = clamp(g.globalRiskIndex + (18.0 - g.globalRiskIndex) * 0.09 + randNormal(s, 0, 1.1), 11, 58);
  g.shippingStress = clamp(g.shippingStress + (20 - g.shippingStress) * 0.08 + randNormal(s, 0, 1.4), 5, 95);

  const cp = g.commodityPrices;
  cp.soy = clamp(cp.soy + (100 - cp.soy) * 0.03 + randNormal(s, 0, 2.1), 58, 165);
  cp.ironOre = clamp(cp.ironOre + (100 - cp.ironOre) * 0.035 + randNormal(s, 0, 2.6), 52, 168);
  cp.brentOil = clamp(cp.brentOil + (75 - cp.brentOil) * 0.035 + randNormal(s, 0, 2.2), 40, 145);
  cp.fertilizer = clamp(cp.fertilizer + (100 - cp.fertilizer) * 0.04 + randNormal(s, 0, 1.8), 65, 190);

  // Sync actor macro drift subtly
  for (const a of s.actors) {
    a.relation = clamp(a.relation + (0 - a.relation) * 0.004, -100, 100);
    // Sanctions escalation if Brazil becomes heavily autocratic or defies STF/press
    if ((a.id === 'USA' || a.id === 'EUR') && s.politics.democracyScore < 38) {
      if (a.sanctionsLevel < 4 && nextRand(s) < 0.09) {
        a.sanctionsLevel += 1;
        a.tariffRate = clamp(a.tariffRate + 6, 0, 65);
        addLog(
          s,
          'DIPL',
          3,
          bi(
            `${a.name.pt} eleva sanções para nível ${a.sanctionsLevel}/5 devido à deterioração democrática.`,
            `${a.name.en} escalates sanctions to level ${a.sanctionsLevel}/5 over democratic backsliding.`
          ),
          true
        );
      }
    }
    // Natural easing of low sanctions when democracy recovers & ties warm
    if (a.sanctionsLevel > 0 && s.politics.democracyScore > 60 && a.relation > 10 && nextRand(s) < 0.08) {
      a.sanctionsLevel -= 1;
      a.tariffRate = Math.max(3, a.tariffRate - 4);
      addLog(
        s,
        'DIPL',
        1,
        bi(
          `${a.name.pt} reduz sanções para nível ${a.sanctionsLevel}/5 após normalização institucional.`,
          `${a.name.en} eases sanctions to level ${a.sanctionsLevel}/5 following institutional normalization.`
        )
      );
    }
    // Covert hostility rises if major power strongly opposes us
    if (a.id === 'USA' || a.id === 'CHN' || a.id === 'RUS') {
      const targetHost = a.relation < -15 ? clamp((-a.relation - 10) * 0.9, 5, 85) : 4;
      a.covertHostility = clamp(a.covertHostility + (targetHost - a.covertHostility) * 0.08, 0, 95);
    }
  }

  // Update Brazil's terms of trade from soy, iron ore, oil export vs fertilizer/fuel import
  const tot =
    0.34 * cp.soy +
    0.26 * cp.ironOre +
    0.24 * (cp.brentOil / 75) * 100 -
    0.16 * (cp.fertilizer - 100) +
    16;
  s.macro.termsOfTradeIndex = clamp(s.macro.termsOfTradeIndex * 0.75 + tot * 0.25, 65, 145);

  // Subtle multilateral standing drift
  const dem = s.politics.democracyScore;
  const deforest = s.politics.regions.find((r) => r.id === 'north')?.deforestationRate ?? 50;
  g.unStanding = clamp(g.unStanding + ((dem * 0.7 + (100 - deforest) * 0.3) - g.unStanding) * 0.06, 5, 100);
  g.g20Standing = clamp(g.g20Standing + ((dem * 0.55 + s.fiscal.fiscalRuleCredibility * 0.45) - g.g20Standing) * 0.06, 10, 100);
}

/**
 * 2. Fiscal Accounts & Realistic Debt Rollover (DPF Composition)
 */
export function stepFiscal(s: GameState): void {
  const m = s.macro;
  const f = s.fiscal;
  const sp = f.spending;

  // Mandatory indexation: pensions & payroll rise modestly with CPI & real growth pressure
  const monthlyInfFactor = 1 + m.inflationMonthly / 100;
  const pensionRealDrift = 1 + 0.0022; // aging demographic pressure ~2.6% real/yr!
  const healthEduRealFloor = 1 + Math.max(0, m.gdpGrowthAnnual / 1200) * 0.7;

  sp.pensions *= monthlyInfFactor * pensionRealDrift;
  sp.payroll *= 1 + (m.inflationMonthly * 0.65) / 100;
  sp.health *= monthlyInfFactor * healthEduRealFloor;
  sp.education *= monthlyInfFactor * healthEduRealFloor;
  sp.socialAssistance *= monthlyInfFactor;
  sp.defense *= 1 + (m.inflationMonthly * 0.55) / 100;
  sp.securityIntel *= 1 + (m.inflationMonthly * 0.5) / 100;

  // Note: inflation nominally inflates revenue too, scaled by tax rates & evasion & output gap
  const tr = f.taxRates;
  const econComp = averageBrokerCompetence(s, ['min_econ']);
  // Evasion responds to high tax wedge, informality, corruption & weak rule of law
  const taxWedge = tr.consumption * 0.35 + tr.income * 0.25 + tr.corporate * 0.2 + tr.payroll * 0.2;
  const targetEvasion = clamp(
    8 + taxWedge * 0.45 + (m.informality - 30) * 0.22 + (s.politics.corruptionIndex - 40) * 0.14 - (econComp - 60) * 0.06,
    8,
    46
  );
  f.taxEvasionRate += (targetEvasion - f.taxEvasionRate) * 0.08;

  // Calibrated federal primary revenue base anchored to baseline rates -> ~R$ 2360B @ 12750B GDP
  const rateWeight =
    (tr.consumption / 15.8) * 0.42 +
    (tr.income / 10.5) * 0.21 +
    (tr.corporate / 18.0) * 0.16 +
    (tr.payroll / 20.0) * 0.14 +
    (tr.financial / 1.5) * 0.05 +
    (tr.exportDuty * 0.015);
  const evasionAdj = (100 - f.taxEvasionRate) / (100 - 18.5);
  const cycleAdj = 1 + clamp(m.outputGap, -12, 8) * 0.018;
  const commAdj = 1 + (m.termsOfTradeIndex - 100) * 0.002;
  const sancDrag = Math.max(0, s.actors.reduce((acc, a) => acc + a.sanctionsLevel, 0)) * 0.012;

  const baseRevRatio = (2360 / 12750) * rateWeight * evasionAdj * cycleAdj * commAdj * (1 - sancDrag);
  f.revenueAnnualBrl = clamp(m.gdpNominalBrl * baseRevRatio, m.gdpNominalBrl * 0.08, m.gdpNominalBrl * 0.34);
  f.totalTaxBurdenPctGdp = clamp((f.revenueAnnualBrl / m.gdpNominalBrl) * 100 + 13.9, 18, 48); // +13.9% states/municipalities

  // Contingency freezes trim effective discretionary outlay
  const effectiveExp = Math.max(0, totalSpending(s) - f.fiscalContingencyFreezeBrl);
  f.primaryExpAnnualBrl = effectiveExp;
  f.primaryBalanceBrl = f.revenueAnnualBrl - f.primaryExpAnnualBrl;
  f.primaryBalancePctGdp = (f.primaryBalanceBrl / m.gdpNominalBrl) * 100;

  // Fiscal rule credibility updates from actual primary balance & monetization
  const ruleTarget = clamp(-0.2 + (2.5 - f.fiscalRuleCapGrowthPct) * 0.35, -0.5, 1.5);
  const ruleGap = f.primaryBalancePctGdp - ruleTarget;
  const credTarget = clamp(
    68 + ruleGap * 22 - Math.max(0, f.grossDebtPctGdp - 78) * 1.4 - f.debtMonetizationLevel * 0.9 + (econComp - 65) * 0.25,
    0,
    100
  );
  f.fiscalRuleCredibility += (credTarget - f.fiscalRuleCredibility) * 0.14;

  // Real debt rollover model (Brazil DPF structure!)
  const dc = f.debtComposition;
  const sovereignYield = m.selicRate + m.embiBps / 100 * 0.48;
  const floatingRate = m.selicRate;
  const ipcaLinkedRate = m.inflationAnnual + clamp(5.2 + m.embiBps / 160, 4.0, 14.0);
  const fxLinkedRate = s.global.fedFundsRate + m.embiBps / 100 + clamp((m.fxUsdBrl - 5.5) * 1.2, -2, 12);

  const marketMarginalRate =
    dc.selicFloating * floatingRate +
    dc.inflationLinked * ipcaLinkedRate +
    dc.fixedRate * sovereignYield +
    dc.fxLinked * fxLinkedRate;

  // Floating reprices fast (~100% immediate); fixed/inflation rolls over according to maturity
  const rolloverMonthly = clamp(1 / Math.max(12, f.debtMaturityYears * 12), 0.01, 0.08);
  const targetAvg = dc.selicFloating * floatingRate + (1 - dc.selicFloating) * marketMarginalRate;
  f.avgDebtRate = clamp(
    f.avgDebtRate * (1 - rolloverMonthly - 0.12 * dc.selicFloating) + targetAvg * (rolloverMonthly + 0.12 * dc.selicFloating),
    3.5,
    95
  );

  // If Central Bank monetizes debt, it lowers Treasury cash interest momentarily while blowing up CPI/FX!
  const monetizedInterestShare = clamp(f.debtMonetizationLevel / 150, 0, 0.55);
  f.interestBillAnnualBrl = f.grossDebtBrl * (f.avgDebtRate / 100) * (1 - monetizedInterestShare);
  const nominalDeficitBrl = f.interestBillAnnualBrl - f.primaryBalanceBrl;
  f.nominalBalancePctGdp = -(nominalDeficitBrl / m.gdpNominalBrl) * 100;

  // Stock-flow accumulation: monthly debt grows by monthly nominal deficit (less monetized share)
  const monthlyDebtAdd = (nominalDeficitBrl / 12) * (1 - monetizedInterestShare * 0.85);
  f.grossDebtBrl = Math.max(0, f.grossDebtBrl + monthlyDebtAdd);
  f.grossDebtPctGdp = (f.grossDebtBrl / m.gdpNominalBrl) * 100;
  // Reserves offset gross debt in net debt approximation
  const reservesBrl = m.reservesUsdB * m.fxUsdBrl;
  f.netDebtPctGdp = clamp(((f.grossDebtBrl - reservesBrl * 0.85) / m.gdpNominalBrl) * 100, -10, 380);

  // IMF austerity tracking
  if (f.imfProgram.active) {
    f.imfProgram.austerityMonths += 1;
    if (f.primaryBalancePctGdp >= 0.4) {
      f.imfProgram.conditionalityCompliance = clamp(f.imfProgram.conditionalityCompliance + 3, 0, 100);
    } else {
      f.imfProgram.conditionalityCompliance = clamp(f.imfProgram.conditionalityCompliance - 6, 0, 100);
    }
    if (f.imfProgram.conditionalityCompliance < 25) {
      f.imfProgram.active = false;
      m.embiBps += 180;
      addLog(
        s,
        'FISC',
        3,
        bi(
          'FMI SUSPENDE PROGRAMA: Descumprimento de metas fiscais eleva prêmio de risco (+180 bps).',
          'IMF SUSPENDS PROGRAM: Missed fiscal targets spike risk spread (+180 bps).'
        ),
        true
      );
    }
  }
}

/**
 * 3. Macro Economy: Demand/Supply GDP, Phillips Curve, Autonomous BCB, FX, External Sector
 */
export function stepMacro(s: GameState): void {
  const m = s.macro;
  const f = s.fiscal;
  const p = s.politics;
  const g = s.global;

  // Potential growth driven by public investment, infra, productivity, education & rule of law
  const infraRatio = (f.spending.publicInvestment / m.gdpNominalBrl) * 100; // baseline ~0.61%
  const eduRatio = (f.spending.education / m.gdpNominalBrl) * 100; // ~1.63%
  const corpTaxDrag = Math.max(0, f.taxRates.corporate - 18) * 0.04;
  const instFactor = (p.ruleOfLaw - 60) * 0.014;
  const sanctionsTotal = s.actors.reduce((acc, a) => acc + a.sanctionsLevel, 0);
  const potentialTarget = clamp(
    1.85 + (infraRatio - 0.6) * 0.55 + (eduRatio - 1.6) * 0.25 + instFactor - corpTaxDrag - sanctionsTotal * 0.14 + (m.energySecurity - 75) * 0.012,
    -1.0,
    5.0
  );
  m.potentialGrowthAnnual += (potentialTarget - m.potentialGrowthAnnual) * 0.04;

  // Real policy rate & neutral gap
  const realPolicyRate = m.selicRate - m.inflationExpectations;
  const monetaryDrag = (realPolicyRate - m.neutralRealRate) * 0.44;

  // Fiscal impulse with state-dependent multiplier (higher in recession!)
  const mult = m.outputGap < -1.0 ? 0.72 : m.outputGap > 1.5 ? 0.18 : 0.42;
  const fiscalImpulse = (-f.primaryBalancePctGdp - 0.5) * mult;

  // External & confidence channels
  const extImpulse = (g.worldGrowth - 3.0) * 0.48 + (m.termsOfTradeIndex - 100) * 0.045;
  const riskDrag = Math.max(0, m.embiBps - 230) * 0.0042;
  const unrestDrag = Math.max(0, p.protestIntensity - 38) * 0.025 + Math.max(0, p.strikeIntensity - 20) * 0.05;
  const warDrag = s.military.theaters.reduce((acc, th) => acc + (th.status === 'war' ? 1.4 : th.status === 'skirmish' ? 0.4 : 0), 0);
  const taxDemandDrag = Math.max(0, f.taxRates.consumption - 15.8) * 0.16;

  const targetGrowth = clamp(
    m.potentialGrowthAnnual - monetaryDrag + fiscalImpulse + extImpulse - riskDrag - unrestDrag - warDrag - taxDemandDrag + randNormal(s, 0, 0.18),
    -14.0,
    8.5
  );
  m.gdpGrowthAnnual = m.gdpGrowthAnnual * 0.8 + targetGrowth * 0.2;
  const monthlyRealGrowth = m.gdpGrowthAnnual / 12;
  m.gdpRealIndex *= 1 + monthlyRealGrowth / 100;
  m.outputGap = clamp(m.outputGap + (m.gdpGrowthAnnual - m.potentialGrowthAnnual) / 14, -15, 10);

  // Productivity & labor market (Okun's Law)
  m.productivityGrowth = clamp((m.potentialGrowthAnnual - 1.1) * 0.7 + randNormal(s, 0, 0.05), -4, 4.5);
  const okunDelta = -(m.gdpGrowthAnnual - m.potentialGrowthAnnual) * 0.065;
  const payrollWedge = (f.taxRates.payroll - 20) * 0.025;
  m.unemployment = clamp(m.unemployment + okunDelta + payrollWedge * 0.2 + randNormal(s, 0, 0.05), 3.0, 28.0);
  m.informality = clamp(
    m.informality + (f.taxRates.payroll - 20) * 0.08 + (m.unemployment - 6.0) * 0.06 - (m.gdpGrowthAnnual - 2.0) * 0.04,
    20,
    68
  );
  m.realWageGrowth = clamp(m.productivityGrowth + (6.5 - m.unemployment) * 0.35 - Math.max(0, m.inflationAnnual - 5.5) * 0.25, -14, 9);

  // Sovereign Risk (EMBI bps)
  const debtStress = Math.max(0, f.grossDebtPctGdp - 74) * 9.5 + Math.max(0, f.grossDebtPctGdp - 95) * 14;
  const fiscalCredStress = (100 - f.fiscalRuleCredibility) * 2.2;
  const politStress = (100 - p.ruleOfLaw) * 2.4 + p.coupRisk * 2.1 + p.emergencyPowers * 2.0;
  const bcbStress = (100 - m.bcbIndependence) * 3.1;
  const monetizationStress = f.debtMonetizationLevel * 18.0;
  const sanctionsStress = sanctionsTotal * 85;
  const embiTarget = clamp(
    110 + debtStress + fiscalCredStress + politStress * 0.48 + bcbStress * 0.45 + monetizationStress + sanctionsStress + (g.globalRiskIndex - 17) * 5.2 - (f.imfProgram.active ? 55 : 0),
    80,
    4500
  );
  m.embiBps = m.embiBps * 0.78 + embiTarget * 0.22 + randNormal(s, 0, 4.5);
  m.creditSpread = clamp(7.5 + m.embiBps * 0.015 + f.taxRates.financial * 0.9, 5, 45);
  const defaultRisk = clamp((m.embiBps - 600) / 80 + Math.max(0, 35 - m.reservesUsdB), 0, 100);
  m.sovereignRating = computeRating(m.embiBps, f.grossDebtPctGdp, defaultRisk);

  // Exchange Rate (USD/BRL) via UIP + Risk + Terms of Trade + Reserve Intervention
  const carrySpread = m.selicRate - g.fedFundsRate - m.embiBps / 100 * 0.95;
  const fxFairBase = 5.15 + (m.inflationAnnual - 2.6) * 0.14 + Math.max(0, m.embiBps - 180) * 0.0046 - (m.termsOfTradeIndex - 100) * 0.018;
  const monetFxShock = f.debtMonetizationLevel * 0.06;
  const fxTarget = clamp(fxFairBase - carrySpread * 0.055 + monetFxShock, 3.6, 85);

  // Player FX intervention consumes real USD reserves!
  let fxOffset = 0;
  if (Math.abs(m.fxInterventionMonthlyUsdB) > 0.01) {
    if (m.fxInterventionMonthlyUsdB > 0 && m.reservesUsdB > 2) {
      const actualSold = Math.min(m.fxInterventionMonthlyUsdB, m.reservesUsdB * 0.25);
      m.reservesUsdB -= actualSold;
      fxOffset = -actualSold * 0.032; // Diminishing defense against huge shocks
    } else if (m.fxInterventionMonthlyUsdB < 0) {
      m.reservesUsdB += Math.abs(m.fxInterventionMonthlyUsdB) * 0.7;
      fxOffset = Math.abs(m.fxInterventionMonthlyUsdB) * 0.018;
    }
  }
  const prevFx = m.fxUsdBrl;
  m.fxUsdBrl = clamp(m.fxUsdBrl * 0.8 + fxTarget * 0.2 + fxOffset + randNormal(s, 0, 0.045), 3.4, 95);
  const fxDeprAnnualizedPct = ((m.fxUsdBrl - prevFx) / Math.max(1, prevFx)) * 12 * 100;

  // Energy security & food/commodity shocks
  const energyDrift = (infraRatio - 0.55) * 1.1 - Math.max(0, m.gdpGrowthAnnual - 2.5) * 0.25 + randNormal(s, 0, 0.45);
  m.energySecurity = clamp(m.energySecurity + energyDrift, 18, 100);
  m.foodPriceShock = clamp(m.foodPriceShock * 0.75 + randNormal(s, 0, 0.18) + (g.commodityPrices.fertilizer - 100) * 0.008, -1.5, 6.0);
  m.commodityShock = clamp(((g.commodityPrices.brentOil - 75) / 75) * 2.1 + Math.max(0, 72 - m.energySecurity) * 0.05, -2, 8);

  // Inflation Expectations (de-anchors nonlinearly if BCB compromised or monetization active!)
  const unanchorRisk =
    Math.max(0, 72 - m.bcbIndependence) * 0.055 +
    Math.max(0, 58 - f.fiscalRuleCredibility) * 0.045 +
    f.debtMonetizationLevel * 0.55;
  const expTarget = clamp(
    m.inflationTarget * 0.42 + m.inflationAnnual * 0.52 + unanchorRisk + Math.max(0, fxDeprAnnualizedPct) * 0.04,
    1.5,
    180
  );
  m.inflationExpectations = m.inflationExpectations * 0.84 + expTarget * 0.16;

  // Phillips Curve (monthly -> annualized)
  const fxPassThrough = clamp(fxDeprAnnualizedPct, -25, 160) * 0.095;
  const taxCpiPass = Math.max(0, f.taxRates.consumption - 15.8) * 0.28 + f.taxRates.exportDuty * -0.05;
  const targetAnnualInfl = clamp(
    0.52 * m.inflationInertia +
      0.30 * m.inflationExpectations +
      0.42 * m.outputGap +
      fxPassThrough +
      m.foodPriceShock * 0.55 +
      m.commodityShock * 0.5 +
      taxCpiPass +
      f.debtMonetizationLevel * 0.85 +
      randNormal(s, 0, 0.22),
    -1.0,
    240
  );
  m.inflationMonthly = clamp(targetAnnualInfl / 12, -0.6, 22);
  // Rolling 12-month smoothing
  m.inflationAnnual = clamp(m.inflationAnnual * (11 / 12) + targetAnnualInfl * (1 / 12), -1.0, 240);
  m.inflationInertia = m.inflationInertia * 0.88 + m.inflationAnnual * 0.12;
  m.coreInflation = clamp(m.inflationAnnual * 0.82 + m.outputGap * 0.18, -0.5, 200);

  // Update Nominal GDP with real growth + inflation
  m.gdpNominalBrl *= (1 + monthlyRealGrowth / 100) * (1 + m.inflationMonthly / 100);

  // Autonomous Central Bank (BCopom) Taylor Rule
  // Note: If player weakened BCB independence heavily, policy rate reacts more sluggishly/politically!
  const taylorRate = clamp(
    m.neutralRealRate +
      m.inflationTarget +
      1.55 * (m.inflationExpectations - m.inflationTarget) +
      0.5 * m.outputGap +
      Math.max(0, m.embiBps - 240) * 0.006,
    2.0,
    60.0
  );
  if (m.bcbPressureMonths > 0) {
    m.bcbPressureMonths -= 1;
    // Suppressed rates leak expectations upward
    m.inflationExpectations += 0.14;
  } else if (m.bcbIndependence >= 40) {
    // Copom meets roughly every ~1.5 months in reality, move in 0.25pp increments
    const diff = taylorRate - m.selicRate;
    if (Math.abs(diff) >= 0.35 && s.turn % 2 === 0) {
      const step = clamp(Math.round((diff * 0.45) / 0.25) * 0.25, -0.75, 1.0);
      if (step !== 0) {
        m.selicRate = clamp(m.selicRate + step, 2.0, 65.0);
        addLog(
          s,
          'MKT',
          1,
          bi(
            `BCOPOM ${step > 0 ? 'ELEVA' : 'CORTA'} SELIC para ${m.selicRate.toFixed(2)}% (${step > 0 ? '+' : ''}${step.toFixed(2)} pp) mirando IPCA esperado (${m.inflationExpectations.toFixed(1)}%).`,
            `COPOM ${step > 0 ? 'HIKES' : 'CUTS'} SELIC to ${m.selicRate.toFixed(2)}% (${step > 0 ? '+' : ''}${step.toFixed(2)} pp) targeting exp. CPI (${m.inflationExpectations.toFixed(1)}%).`
          )
        );
      }
    }
  }

  // External Sector: Trade, Tariffs, FDI & Reserves
  const avgPartnerTariff =
    s.actors.reduce((acc, a) => acc + a.tariffRate * (a.tradeExportShare / 100), 0) / 0.75;
  const sanctionTradeHit = clamp(sanctionsTotal * 0.075, 0, 0.55);
  const expTarget =
    348 *
    (m.termsOfTradeIndex / 100) *
    (1 + (g.worldGrowth - 3.0) * 0.05) *
    (1 + (m.fxUsdBrl - 5.55) * 0.03) *
    (1 - (avgPartnerTariff - 5) * 0.008) *
    (1 - f.taxRates.exportDuty * 0.012) *
    (1 - sanctionTradeHit) *
    (g.euMercosurActive ? 1.06 : 1.0);
  const impTarget =
    280 *
    (1 + m.outputGap * 0.035) *
    (1 - (m.fxUsdBrl - 5.55) * 0.045) *
    (1 + (g.commodityPrices.brentOil - 75) * 0.0025) *
    (1 - sanctionTradeHit * 0.45);

  m.exportsUsdB = m.exportsUsdB * 0.8 + clamp(expTarget, 90, 800) * 0.2;
  m.importsUsdB = m.importsUsdB * 0.8 + clamp(impTarget, 70, 750) * 0.2;
  m.tradeBalanceUsdB = m.exportsUsdB - m.importsUsdB;
  const gdpUsdB = m.gdpNominalBrl / m.fxUsdBrl;
  m.currentAccountPctGdp = clamp(((m.tradeBalanceUsdB - 115) / Math.max(100, gdpUsdB)) * 100, -14, 10);

  // FDI & Capital flight
  const fdiTarget = clamp(
    68 + (p.ruleOfLaw - 65) * 0.75 - (m.embiBps - 210) * 0.08 - sanctionsTotal * 9 + (g.euMercosurActive ? 10 : 0) - Math.max(0, f.taxRates.corporate - 18) * 1.6,
    4,
    140
  );
  m.fdiUsdB = m.fdiUsdB * 0.82 + fdiTarget * 0.18;
  m.capitalFlightMonthlyUsdB = clamp(
    Math.max(0, (m.embiBps - 250) * 0.012) +
      Math.max(0, f.taxRates.income - 14) * 0.35 +
      Math.max(0, p.coupRisk - 20) * 0.12 +
      f.debtMonetizationLevel * 0.25 +
      sanctionsTotal * 1.1,
    0,
    35
  );

  // Balance of payments impact on reserves
  const monthlyBoP = (m.tradeBalanceUsdB * 0.08 - 110 + m.fdiUsdB) / 12 - m.capitalFlightMonthlyUsdB * 0.32;
  m.reservesUsdB = Math.max(0, m.reservesUsdB + monthlyBoP * 0.35);

  // Investment & Consumption shares + Inequality (Gini)
  m.investmentPctGdp = clamp(17.2 + (f.spending.publicInvestment / m.gdpNominalBrl) * 100 * 1.8 - (realPolicyRate - 4.75) * 0.35 - (m.embiBps - 215) * 0.008, 7, 30);
  m.consumptionPctGdp = clamp(63.4 + (m.realWageGrowth - 1.0) * 0.35 - (m.unemployment - 6.0) * 0.35, 50, 74);

  const socialRatio = (f.spending.socialAssistance / m.gdpNominalBrl) * 100; // ~2.26%
  const giniTarget = clamp(
    0.508 - (socialRatio - 2.26) * 0.018 - (f.taxRates.income - 10.5) * 0.003 + (f.taxRates.consumption - 15.8) * 0.0035 + (m.inflationAnnual - 4.5) * 0.002 + (m.unemployment - 5.8) * 0.003,
    0.34,
    0.66
  );
  m.gini += (giniTarget - m.gini) * 0.06;

  // Sovereign default check if reserves exhausted & massive debt distress
  if (m.reservesUsdB <= 3 && m.embiBps > 1600 && !f.imfProgram.active) {
    triggerEnding(
      s,
      'SOVEREIGN_DEFAULT',
      bi('MORATÓRIA SOBERANA & COLAPSO CAMBIAL', 'SOVEREIGN DEFAULT & BOP COLLAPSE'),
      bi(
        'Reservas internacionais zeraram sob fuga de capitais e prêmio acima de 1600 bps. O país entra em moratória desordenada e paralisia econômica.',
        'International reserves hit zero amid capital flight and >1600 bps spreads. Brazil falls into disorderly default and economic paralysis.'
      )
    );
  }
}

/**
 * 4. Domestic Politics, Institutions, Legislative Pipeline, Classes, Regions & Culture
 */
export function stepPoliticsAndCulture(s: GameState): void {
  const m = s.macro;
  const f = s.fiscal;
  const p = s.politics;
  const c = s.culture;

  // Process pending legislative bills
  const remainingBills = [];
  for (const bill of p.bills) {
    bill.monthsLeft -= 1;
    if (bill.monthsLeft > 0) {
      remainingBills.push(bill);
      continue;
    }

    // Decrees don't vote in Congress, but face STF constitutional injunction risk!
    if (bill.kind === 'DECREE') {
      const injProb = clamp((bill.constitutionalRisk * (p.judicialIndependence / 100) - p.stfAlignment * 0.35) / 100, 0.05, 0.88);
      if (nextRand(s) < injProb) {
        addLog(
          s,
          'VOTE',
          3,
          bi(
            `STF SUSPENDE DECRETO: "${bill.title.pt}" barrado por liminar de inconstitucionalidade.`,
            `SUPREME COURT BLOCKS DECREE: "${bill.title.en}" suspended on constitutional grounds.`
          ),
          true
        );
        p.stfAlignment = clamp(p.stfAlignment - 5, 0, 100);
        p.politicalCapital = clamp(p.politicalCapital - 4, 0, 100);
      } else {
        applyBillEffect(s, bill.effectKey, bill.effectValue, bill.title);
      }
      continue;
    }

    // Tally realistic Chamber (513) & Senate (81) ideological + loyalty vote!
    let chYes = 0;
    let snYes = 0;
    for (const b of p.blocs) {
      const econAlign = 1 - Math.abs(b.ideologyEcon - bill.econOrientation) / 200; // 0..1
      const socAlign = 1 - Math.abs(b.ideologySocial - bill.socialOrientation) / 200;
      const regAlign = bill.regimeOrientation < -20 ? (b.ideologyRegime < 0 ? 0.8 : 0.12) : 0.65;
      const porkBoost = (f.spending.emendas / 50 - 1) * 0.2;
      const prob = clamp(
        0.18 + (b.loyalty / 100) * 0.44 + econAlign * 0.22 + socAlign * 0.08 + regAlign * 0.08 + porkBoost + bill.supportBonus / 100 - 0.14,
        0.04,
        0.96
      );
      chYes += Math.round(b.chamberSeats * prob);
      snYes += Math.round(b.senateSeats * prob);
    }

    const passed = chYes >= bill.chamberRequired && snYes >= bill.senateRequired;
    if (passed) {
      addLog(
        s,
        'VOTE',
        2,
        bi(
          `APROVADO [${bill.kind}]: "${bill.title.pt}" — Câmara ${chYes}/${bill.chamberRequired}, Senado ${snYes}/${bill.senateRequired}.`,
          `PASSED [${bill.kind}]: "${bill.title.en}" — Chamber ${chYes}/${bill.chamberRequired}, Senate ${snYes}/${bill.senateRequired}.`
        ),
        true
      );
      applyBillEffect(s, bill.effectKey, bill.effectValue, bill.title);
      p.politicalCapital = clamp(p.politicalCapital + 4, 0, 100);
    } else {
      addLog(
        s,
        'VOTE',
        2,
        bi(
          `DERROTADO [${bill.kind}]: "${bill.title.pt}" — Câmara ${chYes}/${bill.chamberRequired}, Senado ${snYes}/${bill.senateRequired}.`,
          `DEFEATED [${bill.kind}]: "${bill.title.en}" — Chamber ${chYes}/${bill.chamberRequired}, Senate ${snYes}/${bill.senateRequired}.`
        ),
        true
      );
      p.politicalCapital = clamp(p.politicalCapital - 6, 0, 100);
    }
  }
  p.bills = remainingBills;

  // Update Social Classes (distinct material interests!)
  const foodPain = Math.max(0, m.inflationAnnual - 4.0) * 2.1 + Math.max(0, m.foodPriceShock) * 3.0;
  const healthRatio = f.spending.health / 246;
  const socialRatio = f.spending.socialAssistance / 289;
  const scandalHit = p.activeScandal ? p.activeScandal.severity * 0.25 * (1 - p.censorshipLevel / 140) : 0;

  let weightedApproval = 0;
  for (const cl of p.classes) {
    let targetApp = 46;
    if (cl.id === 'low_income') {
      cl.realIncomeDelta = m.realWageGrowth + (socialRatio - 1) * 4.5 - foodPain * 0.45;
      targetApp = 48 + (socialRatio - 1) * 28 + (healthRatio - 1) * 14 - foodPain * 1.4 - (m.unemployment - 5.8) * 3.2 - p.repressionLevel * 0.14;
    } else if (cl.id === 'working_class') {
      cl.realIncomeDelta = m.realWageGrowth - Math.max(0, f.taxRates.consumption - 15.8) * 0.8;
      targetApp = 44 + m.realWageGrowth * 3.8 - (m.unemployment - 5.8) * 4.0 - foodPain * 1.1 - (f.taxRates.consumption - 15.8) * 2.2;
    } else if (cl.id === 'middle_class') {
      cl.realIncomeDelta = m.realWageGrowth - (f.taxRates.income - 10.5) * 0.9 - Math.max(0, m.inflationAnnual - 4.5) * 0.6;
      targetApp = 38 + m.gdpGrowthAnnual * 2.5 - (m.inflationAnnual - 4.0) * 2.2 - (f.taxRates.income - 10.5) * 3.4 - scandalHit * 1.4 - (70 - p.ruleOfLaw) * 0.35;
    } else if (cl.id === 'public_servants') {
      cl.realIncomeDelta = (f.spending.payroll / 285 - 1) * 6 - Math.max(0, m.inflationAnnual - 4.5) * 0.4;
      targetApp = 50 + (f.spending.payroll / 285 - 1) * 45 - (p.repressionLevel - 15) * 0.15;
    } else if (cl.id === 'agro_elite') {
      cl.realIncomeDelta = (m.termsOfTradeIndex - 100) * 0.18 + (m.fxUsdBrl - 5.55) * 1.6 - f.taxRates.exportDuty * 1.8;
      targetApp = 40 + (f.spending.subsidies / 66 - 1) * 24 - f.taxRates.exportDuty * 4.8 + (m.fxUsdBrl - 5.55) * 4.0 - (100 - s.security.borderControl) * 0.1;
    } else {
      // industrial_capital
      cl.realIncomeDelta = m.gdpGrowthAnnual * 0.9 - (m.selicRate - 12.0) * 0.55 - (f.taxRates.corporate - 18) * 0.8;
      targetApp = 36 + (f.fiscalRuleCredibility - 55) * 0.55 - (f.taxRates.corporate - 18) * 3.2 - (m.embiBps - 220) * 0.045 - p.emergencyPowers * 0.3;
    }

    targetApp = clamp(targetApp - scandalHit * 0.55 - Math.max(0, c.polarization - 65) * 0.18, 4, 92);
    cl.approval += (targetApp - cl.approval) * 0.16;
    cl.grievance = clamp((100 - cl.approval) * 0.85 + Math.max(0, -cl.realIncomeDelta) * 4.0 + p.repressionLevel * 0.18, 0, 100);
    cl.mobilization = clamp(cl.grievance * 0.72 + c.civicEngagement * 0.25 - p.censorshipLevel * 0.28 - p.repressionLevel * 0.22, 0, 100);
    weightedApproval += cl.approval * (cl.share / 100);
  }
  p.approvalOverall = clamp(weightedApproval, 4, 92);

  // Update active scandal decay
  if (p.activeScandal) {
    p.activeScandal.monthsLeft -= 1;
    if (p.activeScandal.monthsLeft <= 0) {
      p.activeScandal = null;
    }
  }

  // Update Regions
  for (const r of p.regions) {
    const regBase = p.approvalOverall + (r.id === 'northeast' ? 12 : r.id === 'south' ? -7 : r.id === 'center_west' ? -6 : r.id === 'north' ? 4 : -2);
    r.approval += (clamp(regBase + (r.infraScore - 55) * 0.2, 5, 92) - r.approval) * 0.15;
    r.unrest = clamp(r.unrest * 0.78 + ((100 - r.approval) * 0.65 + (100 - r.crimeControl) * 0.25 - p.repressionLevel * 0.2) * 0.22, 0, 100);
    r.crimeControl += ((s.security.borderControl * 0.4 + s.security.policeIntegrity * 0.6) - r.crimeControl) * 0.05;
    r.infraScore = clamp(r.infraScore + (f.spending.publicInvestment / 78 - 1) * 0.35, 15, 98);
    if (r.id === 'north' || r.id === 'center_west') {
      r.deforestationRate = clamp(r.deforestationRate + (m.termsOfTradeIndex - 100) * 0.03 - (s.security.borderControl - 44) * 0.04, 8, 95);
    }
    if (r.id === 'south') {
      r.separatistTension = clamp(r.separatistTension + (r.unrest - 45) * 0.06 + (c.polarization - 68) * 0.05 - (r.approval - 35) * 0.04, 2, 78);
    }
  }

  // Update Coalition Blocs loyalty drift
  for (const b of p.blocs) {
    const porkBonus = (f.spending.emendas / 50 - 1) * 14;
    const popPull = (p.approvalOverall - 42) * 0.28;
    const target = clamp(
      (b.inCoalition ? 58 : 30) +
        b.ministriesHeld * 1.4 +
        porkBonus +
        popPull -
        (b.id === 'gov_left' ? Math.max(0, 60 - f.spending.socialAssistance / 2.89) * 0.3 : 0) -
        (b.id === 'agro_rural' ? f.taxRates.exportDuty * 4.5 : 0) +
        (b.id === 'security_bloc' ? (p.repressionLevel - 10) * 0.22 : 0) -
        (b.ideologyRegime > 40 ? p.emergencyPowers * 0.45 : 0),
      5,
      96
    );
    b.loyalty += (target - b.loyalty) * 0.14;
  }

  // Media, Censorship, Corruption & Statistical Fog of War!
  p.corruptionIndex = clamp(
    p.corruptionIndex + ((f.spending.emendas / 50 - 1) * 1.1 + (p.censorshipLevel - 10) * 0.04 - (s.security.policeIntegrity - 54) * 0.03 - (p.mediaFreedom - 70) * 0.02) * 0.15,
    12,
    98
  );
  p.mediaFreedom = clamp(p.mediaFreedom + (100 - p.censorshipLevel * 0.9 - p.emergencyPowers * 0.35 - p.mediaFreedom) * 0.18, 2, 98);
  // Dictatorships suffer statistical distortion — advisors lie upward!
  const distortionTarget = clamp((p.censorshipLevel * 0.55 + p.repressionLevel * 0.35 + Math.max(0, 55 - p.mediaFreedom) * 0.45) * 0.65, 0, 85);
  p.statDistortionNoise += (distortionTarget - p.statDistortionNoise) * 0.16;

  // Institutional scores & Selectorate (S/W)
  p.judicialIndependence = clamp(p.judicialIndependence + ((100 - p.emergencyPowers * 0.72) - p.judicialIndependence) * 0.04, 5, 98);
  p.ruleOfLaw = clamp(p.ruleOfLaw + ((p.judicialIndependence * 0.5 + p.mediaFreedom * 0.25 + (100 - p.corruptionIndex) * 0.25) - p.ruleOfLaw) * 0.1, 5, 96);
  p.electionIntegrity = clamp(p.electionIntegrity + ((p.mediaFreedom * 0.45 + p.judicialIndependence * 0.4 + (100 - p.emergencyPowers) * 0.15) - p.electionIntegrity) * 0.08, 4, 98);
  p.democracyScore = clamp(p.ruleOfLaw * 0.32 + p.mediaFreedom * 0.26 + p.electionIntegrity * 0.28 + (100 - p.emergencyPowers) * 0.14, 0, 100);
  p.selectorateS = clamp(35 + p.electionIntegrity * 0.6, 20, 98);
  p.winningCoalitionW = clamp(18 + p.democracyScore * 0.58 + p.judicialIndependence * 0.12, 10, 88);
  p.regimeType = classifyRegime(s);

  // Culture & Polarization dynamics
  c.polarization = clamp(
    c.polarization + ((100 - p.approvalOverall) * 0.03 + p.repressionLevel * 0.04 + c.disinformationIndex * 0.025 - (m.gdpGrowthAnnual > 2.5 ? 0.5 : 0)) * 0.22 - 0.15,
    18,
    98
  );
  c.disinformationIndex = clamp(c.disinformationIndex + (p.censorshipLevel * 0.04 + c.polarization * 0.03 - p.mediaFreedom * 0.03) * 0.12, 12, 98);
  c.trustInInstitutions = clamp(c.trustInInstitutions + ((p.ruleOfLaw * 0.45 + (100 - p.corruptionIndex) * 0.3 + p.approvalOverall * 0.25) - c.trustInInstitutions) * 0.08, 5, 92);
  c.cohesion = clamp(c.cohesion + ((c.trustInInstitutions * 0.55 + (100 - c.polarization) * 0.45) - c.cohesion) * 0.08, 5, 92);
  c.youthAlienation = clamp(c.youthAlienation + ((m.unemployment - 5.5) * 0.4 + (100 - c.trustInInstitutions) * 0.04) * 0.15, 10, 95);

  // Protests, Strikes & Political Capital
  const avgMob = p.classes.reduce((acc, cl) => acc + cl.mobilization * (cl.share / 100), 0);
  const protestTarget = clamp(avgMob * 1.15 + Math.max(0, c.polarization - 65) * 0.45 - p.repressionLevel * 0.42 - p.censorshipLevel * 0.16, 0, 100);
  p.protestIntensity = clamp(p.protestIntensity * 0.72 + protestTarget * 0.28 + randNormal(s, 0, 1.5), 0, 100);

  const workerGriev = p.classes.find((cl) => cl.id === 'working_class')?.grievance ?? 30;
  const strikeTarget = clamp(workerGriev * 0.72 + Math.max(0, m.inflationAnnual - 5.5) * 2.8 - p.repressionLevel * 0.3, 0, 100);
  p.strikeIntensity = clamp(p.strikeIntensity * 0.76 + strikeTarget * 0.24, 0, 100);

  p.politicalCapital = clamp(p.politicalCapital + ((p.approvalOverall - 38) * 0.08 + (s.politics.blocs[1].loyalty - 50) * 0.03), 0, 100);
  p.socialState = classifySocialState(s);

  // Election Countdown (Oct 2026 = turn 9 -> 4-year cycles)
  p.monthsToElection -= 1;
  if (p.monthsToElection <= 0) {
    if (p.emergencyPowers >= 65 && p.electionIntegrity < 35) {
      addLog(
        s,
        'POL',
        3,
        bi(
          'ELEIÇÕES SUSPENSAS / CONTROLADAS: Regime mantém o poder sob protestos e condenação internacional.',
          'ELECTIONS SUSPENDED / RIGGED: Regime clings to power amid protests and global condemnation.'
        ),
        true
      );
      p.monthsToElection = 48;
      p.protestIntensity = clamp(p.protestIntensity + 22, 0, 100);
      p.democracyScore = clamp(p.democracyScore - 14, 0, 100);
      const usa = actorById(s, 'USA');
      const eur = actorById(s, 'EUR');
      if (usa) { usa.sanctionsLevel = Math.min(5, usa.sanctionsLevel + 1); usa.relation -= 20; }
      if (eur) { eur.sanctionsLevel = Math.min(5, eur.sanctionsLevel + 1); eur.relation -= 18; }
    } else {
      // Genuine / competitive election
      const winThreshold = 44 - (100 - p.electionIntegrity) * 0.16;
      const voteShare = p.approvalOverall * 0.92 + (100 - p.electionIntegrity) * 0.12 + randNormal(s, 0, 2.2);
      if (voteShare >= winThreshold) {
        addLog(
          s,
          'POL',
          2,
          bi(
            `RELEITO! Chapa do governo vence o pleito com ~${voteShare.toFixed(1)}% dos votos válidos. Novo ciclo de 48 meses.`,
            `RE-ELECTED! Governing ticket wins with ~${voteShare.toFixed(1)}% of valid votes. New 48-month term.`
          ),
          true
        );
        p.monthsToElection = 48;
        p.politicalCapital = clamp(p.politicalCapital + 20, 0, 100);
      } else {
        triggerEnding(
          s,
          'ELECTION_LOSS',
          bi('DERROTA NAS URNAS', 'ELECTORAL DEFEAT'),
          bi(
            `Com ${voteShare.toFixed(1)}% dos votos, a oposição conquista o Palácio do Planalto em transição democrática.`,
            `With ${voteShare.toFixed(1)}% of the vote, the opposition wins the presidency in a peaceful transfer of power.`
          )
        );
      }
    }
  }
}

/**
 * 5. Security, Organized Crime, Terrorism, Intrigues (Fog of War), Coup & Military Theaters
 */
export function stepSecurityAndIntrigues(s: GameState): void {
  const m = s.macro;
  const f = s.fiscal;
  const p = s.politics;
  const sec = s.security;
  const mil = s.military;

  // Intel efficiency depends on ABIN budget & director competence
  const abinDir = p.brokers.find((b) => b.id === 'dir_abin');
  const intelBudgetFactor = (f.spending.securityIntel / 32) * 18;
  sec.intelEfficiency = clamp(
    sec.intelEfficiency * 0.8 + (35 + intelBudgetFactor + (abinDir?.status === 'active' ? abinDir.competence * 0.45 : 10)) * 0.2,
    10,
    98
  );
  sec.intelLoyalty = abinDir?.status === 'active' ? abinDir.loyalty : 45;

  // Active security operations
  const opsLeft = [];
  for (const op of sec.activeOps) {
    op.monthsLeft -= 1;
    if (op.kind === 'anti_gang') {
      sec.organizedCrimePower = clamp(sec.organizedCrimePower - 1.8, 10, 100);
      sec.homicideRate = clamp(sec.homicideRate - 0.35, 6, 65);
    } else if (op.kind === 'counter_terror') {
      sec.terrorThreat = clamp(sec.terrorThreat - 2.6, 0, 100);
      if (sec.extremistCells > 0 && nextRand(s) < 0.35) sec.extremistCells -= 1;
    } else if (op.kind === 'border_surge') {
      sec.borderControl = clamp(sec.borderControl + 2.4, 10, 95);
    } else if (op.kind === 'surveillance') {
      p.surveillanceLevel = clamp(p.surveillanceLevel + 2.0, 0, 100);
      p.mediaFreedom = clamp(p.mediaFreedom - 0.6, 0, 100);
      for (const b of p.brokers) {
        if (b.status === 'active') b.intelConfidence = clamp(b.intelConfidence + 8, 0, 100);
      }
    } else if (op.kind === 'audit_plots') {
      for (const b of p.brokers) {
        if (b.status === 'active') b.intelConfidence = clamp(b.intelConfidence + 14, 0, 100);
      }
    } else if (op.kind === 'deradicalize') {
      sec.radicalization = clamp(sec.radicalization - 2.2, 5, 100);
      s.culture.polarization = clamp(s.culture.polarization - 0.8, 15, 98);
    }
    if (op.monthsLeft > 0) opsLeft.push(op);
  }
  sec.activeOps = opsLeft;

  // Structural drift of crime, radicalization, terrorism & insurgency
  const crimeTarget = clamp(
    58 + (m.unemployment - 5.8) * 1.8 + (m.informality - 38) * 0.6 - (sec.borderControl - 44) * 0.35 - (sec.policeIntegrity - 54) * 0.25 - (f.spending.securityIntel - 32) * 0.3,
    12,
    98
  );
  sec.organizedCrimePower += (crimeTarget - sec.organizedCrimePower) * 0.05;
  sec.homicideRate = clamp(10 + sec.organizedCrimePower * 0.22 - sec.policeIntegrity * 0.05, 5, 70);

  // Blowback: heavy repression creates radicalization & extremist recruitment!
  const blowback = p.repressionLevel > 35 ? (p.repressionLevel - 35) * 0.14 : 0;
  const radTarget = clamp(
    18 + Math.max(0, s.culture.polarization - 55) * 0.72 + blowback + Math.max(0, s.culture.youthAlienation - 45) * 0.35 + (100 - p.approvalOverall) * 0.16,
    4,
    98
  );
  sec.radicalization += (radTarget - sec.radicalization) * 0.08;

  const foreignHostility = s.actors.reduce((acc, a) => acc + a.covertHostility, 0) / 10;
  const terrorTarget = clamp(sec.radicalization * 0.55 + sec.organizedCrimePower * 0.18 + foreignHostility * 0.4 - sec.intelEfficiency * 0.22, 0, 100);
  sec.terrorThreat += (terrorTarget - sec.terrorThreat) * 0.07;
  sec.extremistCells = Math.max(0, Math.round(sec.terrorThreat / 4.2));

  // Insurgency grows during prolonged riots, repression, and weak armed forces
  const insTarget = clamp(
    Math.max(0, p.protestIntensity - 50) * 0.65 +
      sec.radicalization * 0.25 +
      Math.max(0, p.repressionLevel - 40) * 0.32 +
      foreignHostility * 0.35 -
      mil.readiness * 0.2,
    0,
    98
  );
  sec.insurgencyStrength += (insTarget - sec.insurgencyStrength) * 0.06;

  // Power Brokers: Selectorate Theory Intrigues & Fog-of-War Plotting!
  let activeCoups = 0;
  let maxPlot = 0;
  for (const b of p.brokers) {
    if (b.status !== 'active') continue;
    b.monthsInOffice += 1;
    // Loyalty drifts with regime performance & corruption incentives
    const econDrag = (m.gdpGrowthAnnual < 0 ? -0.9 : 0.1) + (m.inflationAnnual > 9 ? -0.7 : 0);
    const regimeDrag = b.id === 'chief_stf' ? -p.emergencyPowers * 0.03 : 0;
    const payBoost = b.id.startsWith('cmd_') ? (mil.armyLoyalty - 60) * 0.015 : 0;
    b.loyalty = clamp(b.loyalty + econDrag * 0.35 + regimeDrag + payBoost, 4, 98);

    // Plotting state machine
    if (b.loyalty < 42 && b.ambition > 45) {
      if (b.hiddenPlot === 'none') {
        b.hiddenPlot = 'grumbling';
      } else if (b.hiddenPlot === 'grumbling' && nextRand(s) < 0.22) {
        b.hiddenPlot = b.id.startsWith('cmd_') ? 'networking' : b.id === 'oli_media' || b.id === 'spk_cam' ? 'leak' : 'networking';
      } else if (b.hiddenPlot === 'networking' && b.loyalty < 32 && nextRand(s) < 0.22) {
        b.hiddenPlot = b.id.startsWith('cmd_') || b.id === 'min_def' || b.id === 'dir_abin' ? 'coup' : 'assassination';
      }
      b.plotProgress = clamp(b.plotProgress + 3 + (45 - b.loyalty) * 0.22, 0, 100);
    } else if (b.loyalty > 62) {
      b.plotProgress = Math.max(0, b.plotProgress - 6);
      if (b.plotProgress === 0) b.hiddenPlot = 'none';
    }

    if (b.hiddenPlot === 'coup') activeCoups += 1;
    if (b.plotProgress > maxPlot && b.hiddenPlot === 'coup') maxPlot = b.plotProgress;

    // If a leak plot matures -> triggers real scandal!
    if (b.hiddenPlot === 'leak' && b.plotProgress >= 75 && !p.activeScandal) {
      p.activeScandal = {
        severity: 62,
        title: bi(`Vazamento atribuído ao entorno de ${b.name}`, `Leak traced to ${b.name}'s circle`),
        monthsLeft: 5,
        exposedByMedia: p.mediaFreedom > 35,
      };
      b.plotProgress = 25;
      addLog(
        s,
        'POL',
        3,
        bi(
          `ESCÂNDALO VAZADO: Documentos internos comprometem o Planalto (origem suspeita na elite).`,
          `SCANDAL LEAKED: Internal documents damage the presidency (suspected elite source).`
        ),
        true
      );
    }

    // Assassination plot check (rare, brutal!)
    if (b.hiddenPlot === 'assassination' && b.plotProgress >= 95) {
      const stopProb = clamp(sec.intelEfficiency / 100 * 0.8 + p.surveillanceLevel * 0.002, 0.25, 0.92);
      if (nextRand(s) < stopProb) {
        b.status = 'detained';
        b.plotProgress = 0;
        addLog(
          s,
          'SEC',
          3,
          bi(
            `ABIN NEUTRALIZA COMPLÔ: Tentativa de atentado ligada a ${b.name} interceptada e detida!`,
            `ABIN FOILS PLOT: Assassination attempt tied to ${b.name} intercepted and suspect detained!`
          ),
          true
        );
      } else {
        triggerEnding(
          s,
          'ASSASSINATION',
          bi('ATENTADO NO PALÁCIO', 'PRESIDENTIAL ASSASSINATION'),
          bi(
            `Uma conspiração interna liderada por ${b.name} rompe a segurança presidencial e encerra abruptamente seu mandato.`,
            `An internal conspiracy linked to ${b.name} breaches presidential security and abruptly ends your rule.`
          )
        );
        return;
      }
    }

    // Fog of war: what does the player perceive?
    const detectDrift = (sec.intelEfficiency - 50) * 0.08 * (sec.intelLoyalty / 70);
    b.intelConfidence = clamp(b.intelConfidence + detectDrift, 12, 99);
    if (b.intelConfidence < 38) {
      b.perceivedPlot = 'unknown';
    } else if (b.hiddenPlot === 'none') {
      b.perceivedPlot = b.intelConfidence < 55 && b.loyalty < 45 ? 'suspicious' : 'clean';
    } else if (b.hiddenPlot === 'coup' || b.hiddenPlot === 'assassination') {
      b.perceivedPlot = b.intelConfidence >= 64 ? 'coup_risk' : 'suspicious';
    } else if (b.hiddenPlot === 'leak') {
      b.perceivedPlot = b.intelConfidence >= 60 ? 'leak_risk' : 'suspicious';
    } else {
      b.perceivedPlot = 'suspicious';
    }
  }

  // Military budget split & readiness (Brazil ~75% personnel/pensions!)
  const investableShare = clamp(1 - mil.personnelPensionSharePct / 100, 0.08, 0.65);
  const opsFundingBrl = f.spending.defense * investableShare; // baseline ~30.4B
  const readinessTarget = clamp(32 + opsFundingBrl * 0.9 - mil.warExhaustion * 0.25, 18, 96);
  mil.readiness += (readinessTarget - mil.readiness) * 0.08;
  mil.equipmentModernization = clamp(mil.equipmentModernization + (opsFundingBrl - 28) * 0.04, 15, 96);
  mil.nuclearSubProgress = clamp(mil.nuclearSubProgress + (opsFundingBrl > 28 ? 0.35 : 0.1), 0, 100);
  mil.gripenFleetPct = clamp(mil.gripenFleetPct + (opsFundingBrl > 26 ? 0.6 : 0.15), 0, 100);

  // Military loyalty reacts to defense budget, praetorian insult, approval & economy
  const defBudgetDelta = (f.spending.defense / 124 - 1) * 18;
  const praetorianResentment = mil.praetorianGuardK * 0.38;
  const armyCmd = p.brokers.find((b) => b.id === 'cmd_army');
  const armyTarget = clamp(
    64 + defBudgetDelta - praetorianResentment + (p.approvalOverall - 40) * 0.22 - (armyCmd?.status === 'purged' ? 8 : 0),
    8,
    96
  );
  mil.armyLoyalty += (armyTarget - mil.armyLoyalty) * 0.1;
  mil.navyLoyalty += (clamp(armyTarget + 6, 10, 96) - mil.navyLoyalty) * 0.09;
  mil.airForceLoyalty += (clamp(armyTarget + 8, 10, 96) - mil.airForceLoyalty) * 0.09;

  // Military Theaters (logistics, ammo burn, fuel burn, casualties, exhaustion!)
  let activeCombatLoad = 0;
  for (const th of mil.theaters) {
    if (th.status === 'calm' || th.status === 'tension') {
      th.supplyEfficiency = clamp(th.supplyEfficiency + 0.6, 20, 96);
      continue;
    }
    th.monthsActive += 1;
    activeCombatLoad += th.status === 'war' ? 2.2 : 0.7;

    const ammoBurn = th.status === 'war' ? 0.85 : 0.25;
    const fuelBurn = th.status === 'war' ? 1.1 : 0.35;
    mil.ammoWeeks = Math.max(0, mil.ammoWeeks - ammoBurn);
    mil.fuelWeeks = Math.max(0, mil.fuelWeeks - fuelBurn);

    const terrainPenalty = th.terrain === 'amazon' ? 0.68 : th.terrain === 'urban' ? 0.78 : 0.9;
    const logisticsPenalty = mil.ammoWeeks < 1.5 || mil.fuelWeeks < 2.0 ? 0.45 : 1.0;
    const praetorianDrag = mil.praetorianGuardK > 20 ? 0.86 : 1.0;
    th.supplyEfficiency = clamp(mil.readiness * terrainPenalty * logisticsPenalty * praetorianDrag, 12, 98);

    const ourEff = th.ourDeploymentK * (th.supplyEfficiency / 65);
    const enemyEff = Math.max(0.5, th.enemyStrengthK);
    const ratio = ourEff / enemyEff;

    const deltaFront = clamp((ratio - 1.8) * 3.2, -12, 12);
    th.frontControl = clamp(th.frontControl + deltaFront, -100, 100);
    const ourCas = Math.round(Math.max(0, enemyEff * (th.status === 'war' ? 28 : 4) * (1.2 / Math.max(0.5, ratio))));
    const enCas = Math.round(Math.max(0, ourEff * (th.status === 'war' ? 18 : 6)));
    th.casualtiesOurs += ourCas;
    th.casualtiesEnemy += enCas;
    th.enemyStrengthK = Math.max(0, th.enemyStrengthK - enCas / 1000 * 0.45);

    if (th.enemyStrengthK <= 0.6 && th.frontControl > 72) {
      th.status = 'calm';
      th.enemyStrengthK = 0;
      addLog(
        s,
        'MIL',
        2,
        bi(
          `TEATRO ESTABILIZADO: "${th.name.pt}" retorna à normalidade operacional.`,
          `THEATER STABILIZED: "${th.name.en}" returns to calm operational status.`
        ),
        true
      );
    }
  }
  mil.warExhaustion = clamp(mil.warExhaustion + activeCombatLoad * 0.9 - (activeCombatLoad === 0 ? 1.2 : 0), 0, 100);

  // Coup Risk (classic civil-military model + Selectorate Theory!)
  const usaHostility = actorById(s, 'USA')?.covertHostility ?? 0;
  const coupTarget = clamp(
    (65 - mil.armyLoyalty) * 1.15 +
      (40 - p.approvalOverall) * 0.52 +
      activeCoups * 12 +
      maxPlot * 0.25 +
      Math.max(0, p.protestIntensity - 45) * 0.42 +
      Math.max(0, m.embiBps - 350) * 0.025 +
      usaHostility * 0.14 -
      mil.praetorianGuardK * 0.55 -
      (p.democracyScore > 68 ? 14 : 0),
    0,
    99
  );
  p.coupRisk = clamp(p.coupRisk * 0.78 + coupTarget * 0.22, 0, 99);

  // Revolution Risk
  const revTarget = clamp(
    sec.insurgencyStrength * 0.62 + Math.max(0, p.protestIntensity - 48) * 0.7 + (100 - p.approvalOverall) * 0.24 - mil.readiness * 0.2,
    0,
    99
  );
  p.revolutionRisk = clamp(p.revolutionRisk * 0.8 + revTarget * 0.2, 0, 99);

  // Acute terminal checks (stochastic hazard proportional to extreme risk!)
  if (p.coupRisk >= 84 && nextRand(s) < (p.coupRisk - 76) * 0.015) {
    triggerEnding(
      s,
      'COUP',
      bi('GOLPE DE ESTADO MILITAR', 'MILITARY COUP D’ÉTAT'),
      bi(
        'Unidades blindadas cercam o Congresso e o Planalto. Com lealdade do Exército em colapso, o Alto Comando assume o poder.',
        'Armored units surround Congress and the Planalto. With Army loyalty collapsed, High Command seizes power.'
      )
    );
    return;
  }

  if (p.revolutionRisk >= 88 && nextRand(s) < (p.revolutionRisk - 80) * 0.016) {
    triggerEnding(
      s,
      'REVOLUTION',
      bi('REVOLUÇÃO & QUEDA DO REGIME', 'REVOLUTION & REGIME COLLAPSE'),
      bi(
        'Insurgência armada, greve geral e deserções quebram a cadeia de comando estatal. O governo cai em meio a tumultos nacionais.',
        'Armed insurgency, general strikes and defections shatter the state chain of command. The government falls amid nationwide revolt.'
      )
    );
    return;
  }

  // Impeachment risk ONLY in democratic/hybrid systems when Congress & approval collapse!
  const chamberSupport = p.blocs.reduce((acc, b) => acc + b.chamberSeats * (b.loyalty / 100), 0);
  if (
    p.democracyScore >= 42 &&
    p.emergencyPowers < 50 &&
    p.approvalOverall < 19 &&
    chamberSupport < 168 &&
    p.activeScandal &&
    nextRand(s) < 0.14
  ) {
    triggerEnding(
      s,
      'IMPEACHMENT',
      bi('IMPEACHMENT NO CONGRESSO NACIONAL', 'CONGRESSIONAL IMPEACHMENT'),
      bi(
        'Sem base parlamentar e sob pressão popular e escândalo aberto, Câmara (2/3) e Senado aprovam seu afastamento definitivo.',
        'Without congressional backing amid open scandal and mass protests, Chamber (2/3) and Senate vote to remove you from office.'
      )
    );
  }
}

export function applyBillEffect(
  s: GameState,
  effectKey: string,
  val: number,
  title: { pt: string; en: string }
): void {
  const f = s.fiscal;
  const p = s.politics;
  const m = s.macro;
  switch (effectKey) {
    case 'admin_reform':
      f.spending.payroll = Math.max(180, f.spending.payroll - val);
      m.potentialGrowthAnnual = clamp(m.potentialGrowthAnnual + 0.18, -1, 5.5);
      p.classes.find((c) => c.id === 'public_servants')!.approval -= 18;
      break;
    case 'pension_reform':
      scheduleEffect(
        s,
        6,
        'pension_relief',
        val,
        bi(`Efeito progressivo de "${title.pt}"`, `Phased savings from "${title.en}"`)
      );
      f.fiscalRuleCredibility = clamp(f.fiscalRuleCredibility + 16, 0, 100);
      m.embiBps = Math.max(90, m.embiBps - 55);
      p.protestIntensity = clamp(p.protestIntensity + 16, 0, 100);
      p.strikeIntensity = clamp(p.strikeIntensity + 14, 0, 100);
      break;
    case 'deindex_floors':
      f.fiscalRuleCredibility = clamp(f.fiscalRuleCredibility + 12, 0, 100);
      f.spending.health *= 0.94;
      f.spending.education *= 0.94;
      m.embiBps = Math.max(90, m.embiBps - 35);
      break;
    case 'tax_progressive':
      f.taxRates.income = clamp(f.taxRates.income + 2.5, 0, 42);
      m.capitalFlightMonthlyUsdB += 1.4;
      p.classes.find((c) => c.id === 'industrial_capital')!.approval -= 16;
      p.classes.find((c) => c.id === 'low_income')!.approval += 8;
      break;
    case 'tight_fiscal_rule':
      f.fiscalRuleCapGrowthPct = val;
      f.fiscalRuleCredibility = clamp(f.fiscalRuleCredibility + 14, 0, 100);
      m.embiBps = Math.max(90, m.embiBps - 45);
      break;
    case 'mil_pension_reform':
      s.military.personnelPensionSharePct = Math.max(55, s.military.personnelPensionSharePct - val);
      s.military.armyLoyalty = clamp(s.military.armyLoyalty - 14, 0, 100);
      s.military.navyLoyalty = clamp(s.military.navyLoyalty - 10, 0, 100);
      break;
    case 'ratify_eu_mercosur': {
      s.global.euMercosurActive = true;
      const eur = actorById(s, 'EUR');
      if (eur) { eur.relation = clamp(eur.relation + 22, -100, 100); eur.tariffRate = Math.max(1, eur.tariffRate - 3.5); }
      m.fdiUsdB += 8;
      break;
    }
    case 'infra_concessions':
      scheduleEffect(
        s,
        8,
        'infra_boost',
        0.25,
        bi('Conclusão de concessões logísticas e energia', 'Completion of logistics & grid concessions')
      );
      m.energySecurity = clamp(m.energySecurity + 7, 0, 100);
      break;
    case 'anti_crime_bill':
      s.security.borderControl = clamp(s.security.borderControl + 8, 0, 100);
      s.security.organizedCrimePower = clamp(s.security.organizedCrimePower - 7, 0, 100);
      break;
    case 'emergency_powers':
      p.emergencyPowers = clamp(p.emergencyPowers + val, 0, 100);
      p.repressionLevel = clamp(p.repressionLevel + 12, 0, 100);
      p.censorshipLevel = clamp(p.censorshipLevel + 10, 0, 100);
      p.protestIntensity = clamp(p.protestIntensity + 14, 0, 100);
      m.embiBps += 70;
      break;
    case 'media_control':
      p.censorshipLevel = clamp(p.censorshipLevel + val, 0, 100);
      p.mediaFreedom = clamp(p.mediaFreedom - val, 2, 100);
      m.embiBps += 45;
      break;
    case 'create_praetorian':
      s.military.praetorianGuardK = clamp(s.military.praetorianGuardK + val, 0, 80);
      s.military.armyLoyalty = clamp(s.military.armyLoyalty - 11, 0, 100);
      f.spending.securityIntel += 12;
      break;
    case 'pack_stf':
      p.stfAlignment = clamp(p.stfAlignment + 32, 0, 100);
      p.judicialIndependence = clamp(p.judicialIndependence - 34, 4, 100);
      p.ruleOfLaw = clamp(p.ruleOfLaw - 22, 4, 100);
      m.embiBps += 160;
      {
        const usa = actorById(s, 'USA');
        const eur = actorById(s, 'EUR');
        if (usa) { usa.relation -= 24; usa.sanctionsLevel = Math.min(5, usa.sanctionsLevel + 1); }
        if (eur) { eur.relation -= 22; eur.sanctionsLevel = Math.min(5, eur.sanctionsLevel + 1); }
      }
      break;
    case 'brics_currency': {
      s.global.bricsLocalCurrency = true;
      const chn = actorById(s, 'CHN');
      const usa = actorById(s, 'USA');
      const rus = actorById(s, 'RUS');
      if (chn) chn.relation = clamp(chn.relation + 16, -100, 100);
      if (rus) rus.relation = clamp(rus.relation + 12, -100, 100);
      if (usa) { usa.relation = clamp(usa.relation - 18, -100, 100); usa.tariffRate = clamp(usa.tariffRate + 4, 0, 65); }
      break;
    }
    default:
      break;
  }
}

export function processDelayedEffects(s: GameState): void {
  const keep = [];
  for (const eff of s.delayedEffects) {
    if (s.turn < eff.triggerTurn) {
      keep.push(eff);
      continue;
    }
    if (eff.kind === 'pension_relief') {
      s.fiscal.spending.pensions = Math.max(400, s.fiscal.spending.pensions - eff.value);
    } else if (eff.kind === 'infra_boost') {
      s.macro.potentialGrowthAnnual = clamp(s.macro.potentialGrowthAnnual + eff.value, -1, 5.8);
      s.macro.energySecurity = clamp(s.macro.energySecurity + 5, 0, 100);
    } else if (eff.kind === 'diversify_exports') {
      const ind = actorById(s, 'IND');
      if (ind) ind.tradeExportShare = clamp(ind.tradeExportShare + eff.value, 1, 20);
      s.macro.termsOfTradeIndex = clamp(s.macro.termsOfTradeIndex + 2.5, 65, 145);
    }
    addLog(
      s,
      'SYS',
      1,
      bi(`EFEITO DEFASADO: ${eff.label.pt}.`, `DELAYED EFFECT: ${eff.label.en}.`),
      true
    );
  }
  s.delayedEffects = keep;
}
