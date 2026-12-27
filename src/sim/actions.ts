import { BILL_CATALOG, SPENDING_FIELDS } from '../data/catalog';
import { bi } from '../i18n/strings';
import { actorById, addLog, scheduleEffect } from './helpers';
import { clamp, nextRand } from './rng';
import type {
  ActorId,
  DefenseDoctrine,
  GameState,
  SecurityOp,
  SpendingPlan,
  TaxRates,
  TheaterId,
} from './types';

export function actionSetSpending(s: GameState, alias: string, targetBrl: number): { ok: boolean; msg: { pt: string; en: string } } {
  const meta = SPENDING_FIELDS.find((x) => x.alias === alias || x.key === alias);
  if (!meta) {
    return {
      ok: false,
      msg: bi(
        `Rubrica desconhecida: "${alias}". Use: ${SPENDING_FIELDS.map((f) => f.alias).join(', ')}.`,
        `Unknown budget item: "${alias}". Valid: ${SPENDING_FIELDS.map((f) => f.alias).join(', ')}.`
      ),
    };
  }
  if (!Number.isFinite(targetBrl) || targetBrl < 0) {
    return { ok: false, msg: bi('Valor inválido.', 'Invalid amount.') };
  }
  const current = s.fiscal.spending[meta.key as keyof SpendingPlan];
  // Real constitutional rigidity unless emergency powers >= 60!
  const floorFactor = s.politics.emergencyPowers >= 60 ? meta.mandatoryFloorFactor * 0.72 : meta.mandatoryFloorFactor;
  const floor = Math.round(current * floorFactor);
  if (targetBrl < floor) {
    return {
      ok: false,
      msg: bi(
        `BLOQUEIO LEGAL/ORÇAMENTÁRIO: "${meta.label.pt}" exige piso mínimo de R$ ${floor}B agora (rigidez constitucional). Use PECs ou poderes de exceção.`,
        `LEGAL/BUDGET BLOCK: "${meta.label.en}" cannot drop below R$ ${floor}B now (constitutional rigidity). Pass a PEC or expand emergency powers.`
      ),
    };
  }
  const capped = Math.min(targetBrl, current * 1.45 + 60);
  s.fiscal.spending[meta.key as keyof SpendingPlan] = Math.round(capped);
  if (meta.key === 'emendas' && capped > current) {
    s.politics.blocs.find((b) => b.id === 'centrao')!.loyalty = clamp(s.politics.blocs.find((b) => b.id === 'centrao')!.loyalty + 5, 0, 100);
    s.politics.corruptionIndex = clamp(s.politics.corruptionIndex + 1.5, 0, 100);
  }
  const text = bi(
    `ORÇAMENTO: ${meta.label.pt} ajustado de R$ ${Math.round(current)}B -> R$ ${Math.round(capped)}B/ano.`,
    `BUDGET: ${meta.label.en} adjusted R$ ${Math.round(current)}B -> R$ ${Math.round(capped)}B/yr.`
  );
  addLog(s, 'FISC', 1, text);
  return { ok: true, msg: text };
}

export function actionSetTax(s: GameState, kind: string, rate: number): { ok: boolean; msg: { pt: string; en: string } } {
  const valid: (keyof TaxRates)[] = ['consumption', 'income', 'corporate', 'payroll', 'financial', 'exportDuty'];
  const map: Record<string, keyof TaxRates> = {
    consumption: 'consumption', cbs: 'consumption', icms: 'consumption',
    income: 'income', ir: 'income', pit: 'income',
    corporate: 'corporate', irpj: 'corporate', cit: 'corporate',
    payroll: 'payroll', inss: 'payroll',
    financial: 'financial', iof: 'financial',
    export: 'exportDuty', exportduty: 'exportDuty',
  };
  const key = map[kind.toLowerCase()];
  if (!key || !valid.includes(key)) {
    return { ok: false, msg: bi('Imposto inválido. Use: consumption, income, corporate, payroll, financial, export.', 'Invalid tax. Use: consumption, income, corporate, payroll, financial, export.') };
  }
  const maxByKey: Record<keyof TaxRates, number> = {
    consumption: 28,
    income: 35,
    corporate: 36,
    payroll: 34,
    financial: 8,
    exportDuty: 20,
  };
  const clamped = clamp(rate, 0, maxByKey[key]);
  const prev = s.fiscal.taxRates[key];
  s.fiscal.taxRates[key] = clamped;
  if (Math.abs(clamped - prev) >= 1.5 && clamped > prev) {
    s.politics.politicalCapital = clamp(s.politics.politicalCapital - 3, 0, 100);
    if (key === 'exportDuty') s.politics.blocs.find((b) => b.id === 'agro_rural')!.loyalty -= 10;
  }
  const text = bi(
    `TRIBUTOS: Alíquota efetiva [${key}] alterada ${prev.toFixed(1)}% -> ${clamped.toFixed(1)}%.`,
    `TAXES: Effective rate [${key}] changed ${prev.toFixed(1)}% -> ${clamped.toFixed(1)}%.`
  );
  addLog(s, 'FISC', 1, text);
  return { ok: true, msg: text };
}

export function actionPressureBcb(s: GameState, targetRate: number): { ok: boolean; msg: { pt: string; en: string } } {
  const m = s.macro;
  const clamped = clamp(targetRate, 2.0, 45.0);
  const gap = Math.abs(m.selicRate - clamped);
  if (m.bcbIndependence > 68 && s.politics.emergencyPowers < 40) {
    m.bcbIndependence = clamp(m.bcbIndependence - 6, 0, 100);
    m.inflationExpectations += 0.35;
    m.embiBps += 18;
    const text = bi(
      `BCB REJEITA PRESSÃO: Autonomia legal impede imposição direta da Selic (${m.selicRate.toFixed(2)}%), mas sua fala eleva expectativas e EMBI (+18 bps).`,
      `CB REJECTS PRESSURE: Statutory independence blocks direct Selic override (${m.selicRate.toFixed(2)}%), yet jawboning lifts exp. CPI & EMBI (+18 bps).`
    );
    addLog(s, 'MKT', 2, text);
    return { ok: false, msg: text };
  }
  m.selicRate = clamped;
  m.bcbPressureMonths = 4;
  m.bcbIndependence = clamp(m.bcbIndependence - clamp(gap * 4, 4, 22), 0, 100);
  m.inflationExpectations += gap * 0.45;
  m.embiBps += gap * 28;
  const text = bi(
    `INTERFERÊNCIA NO BCB: Selic forçada para ${clamped.toFixed(2)}%. Autonomia cai para ${m.bcbIndependence.toFixed(0)}; expectativas e câmbio pressionados.`,
    `CB INTERFERENCE: Selic forced to ${clamped.toFixed(2)}%. Independence drops to ${m.bcbIndependence.toFixed(0)}; expectations & FX jolted.`
  );
  addLog(s, 'MKT', 3, text, true);
  return { ok: true, msg: text };
}

export function actionSetFxIntervention(s: GameState, monthlyUsdB: number): { ok: boolean; msg: { pt: string; en: string } } {
  const clamped = clamp(monthlyUsdB, -6, 12);
  s.macro.fxInterventionMonthlyUsdB = clamped;
  const text = bi(
    `MESA DE CÂMBIO: Intervenção mensal ajustada para ${clamped >= 0 ? `vender US$ ${clamped.toFixed(1)}B/mês` : `comprar US$ ${Math.abs(clamped).toFixed(1)}B/mês`} (reservas: US$ ${s.macro.reservesUsdB.toFixed(1)}B).`,
    `FX DESK: Monthly intervention set to ${clamped >= 0 ? `sell $${clamped.toFixed(1)}B/mo` : `buy $${Math.abs(clamped).toFixed(1)}B/mo`} (reserves: $${s.macro.reservesUsdB.toFixed(1)}B).`
  );
  addLog(s, 'MKT', 1, text);
  return { ok: true, msg: text };
}

export function actionSetMonetization(s: GameState, level: number): { ok: boolean; msg: { pt: string; en: string } } {
  const clamped = clamp(level, 0, 100);
  s.fiscal.debtMonetizationLevel = clamped;
  if (clamped > 0) {
    s.macro.bcbIndependence = clamp(s.macro.bcbIndependence - 16, 0, 100);
    s.fiscal.fiscalRuleCredibility = clamp(s.fiscal.fiscalRuleCredibility - 20, 0, 100);
  }
  const text = bi(
    clamped > 0
      ? `ALERTA MONETÁRIO: Monetização da dívida em ${clamped}% — risco agudo de disparada inflacionária e fuga de capitais!`
      : `Monetização da dívida desativada (0%).`,
    clamped > 0
      ? `MONETARY ALERT: Debt monetization at ${clamped}% — acute hyperinflation & capital flight risk!`
      : `Debt monetization disabled (0%).`
  );
  addLog(s, 'MKT', clamped > 0 ? 3 : 1, text, clamped > 0);
  return { ok: true, msg: text };
}

export function actionRequestImf(s: GameState): { ok: boolean; msg: { pt: string; en: string } } {
  if (s.fiscal.imfProgram.active) {
    return { ok: false, msg: bi('Acordo com FMI já está ativo.', 'An IMF program is already active.') };
  }
  if (s.politics.democracyScore < 32) {
    return { ok: false, msg: bi('FMI recusa linha de crédito sob sanções/ruptura democrática severa.', 'IMF rejects credit line under severe autocracy/sanctions.') };
  }
  s.fiscal.imfProgram = {
    active: true,
    loanRemainingUsdB: 30,
    conditionalityCompliance: 85,
    austerityMonths: 0,
  };
  s.macro.reservesUsdB += 30;
  s.macro.embiBps = Math.max(100, s.macro.embiBps - 75);
  s.politics.approvalOverall = clamp(s.politics.approvalOverall - 4, 4, 92);
  const text = bi(
    'ACORDO FMI ASSINADO: +US$ 30B em reservas imediatas e queda de -75 bps no EMBI. Condicionalidade exige superávit primário >= +0,4% PIB.',
    'IMF PROGRAM SIGNED: +$30B immediate reserves & -75 bps EMBI. Conditionality requires primary surplus >= +0.4% GDP.'
  );
  addLog(s, 'FISC', 2, text, true);
  return { ok: true, msg: text };
}

export function actionIntroduceBill(s: GameState, billId: string): { ok: boolean; msg: { pt: string; en: string } } {
  const entry = BILL_CATALOG.find((b) => b.id === billId);
  if (!entry) {
    return {
      ok: false,
      msg: bi(
        `Projeto inválido: "${billId}". Use "bills" para listar opções.`,
        `Invalid bill id: "${billId}". Run "bills" to list catalog.`
      ),
    };
  }
  if (s.politics.bills.some((b) => b.effectKey === entry.effectKey)) {
    return { ok: false, msg: bi('Este projeto já está em tramitação.', 'This bill is already in the legislative pipeline.') };
  }
  if (s.politics.politicalCapital < entry.costPolitical) {
    return {
      ok: false,
      msg: bi(
        `Capital político insuficiente (${s.politics.politicalCapital.toFixed(0)} < ${entry.costPolitical}).`,
        `Insufficient political capital (${s.politics.politicalCapital.toFixed(0)} < ${entry.costPolitical}).`
      ),
    };
  }
  s.politics.politicalCapital = clamp(s.politics.politicalCapital - entry.costPolitical, 0, 100);
  s.politics.bills.push({
    id: s.nextId++,
    kind: entry.kind,
    title: entry.title,
    monthsLeft: entry.monthsDelay,
    chamberRequired: entry.chamberRequired,
    senateRequired: entry.senateRequired,
    effectKey: entry.effectKey,
    effectValue: entry.effectValue,
    supportBonus: entry.kind === 'DECREE' ? 0 : 4,
    constitutionalRisk: entry.constitutionalRisk,
    econOrientation: entry.econOrientation,
    socialOrientation: entry.socialOrientation,
    regimeOrientation: entry.regimeOrientation,
  });
  const text = bi(
    `PROTOCOLADO [${entry.kind}]: "${entry.title.pt}" (${entry.monthsDelay}m até votação/análise).`,
    `SUBMITTED [${entry.kind}]: "${entry.title.en}" (${entry.monthsDelay}mo to vote/review).`
  );
  addLog(s, 'VOTE', 2, text);
  return { ok: true, msg: text };
}

export function actionBargainBloc(s: GameState, blocId: string): { ok: boolean; msg: { pt: string; en: string } } {
  const b = s.politics.blocs.find((x) => x.id === blocId);
  if (!b) return { ok: false, msg: bi(`Bloco inválido: ${blocId}.`, `Unknown bloc: ${blocId}.`) };
  const cost = 8; // BRL B/yr added to emendas
  s.fiscal.spending.emendas += cost;
  b.loyalty = clamp(b.loyalty + 14, 0, 100);
  b.inCoalition = true;
  s.politics.corruptionIndex = clamp(s.politics.corruptionIndex + 2.5, 0, 100);
  const text = bi(
    `ARTICULAÇÃO: +R$ ${cost}B em emendas para "${b.name.pt}" (lealdade ${b.loyalty.toFixed(0)}%, corrupção +2,5).`,
    `BARGAIN: +R$ ${cost}B earmarks to "${b.name.en}" (loyalty ${b.loyalty.toFixed(0)}%, corruption +2.5).`
  );
  addLog(s, 'POL', 1, text);
  return { ok: true, msg: text };
}

export function actionBroker(
  s: GameState,
  brokerId: string,
  op: 'bribe' | 'promote' | 'investigate' | 'purge' | 'detain' | 'reconcile'
): { ok: boolean; msg: { pt: string; en: string } } {
  const b = s.politics.brokers.find((x) => x.id === brokerId);
  if (!b) return { ok: false, msg: bi(`Autoridade inválida: ${brokerId}.`, `Unknown broker: ${brokerId}.`) };
  if (b.status !== 'active' && op !== 'reconcile') {
    return { ok: false, msg: bi(`${b.name} não está ativo (${b.status}).`, `${b.name} is not active (${b.status}).`) };
  }

  if (op === 'bribe') {
    s.fiscal.spending.emendas += 4;
    b.loyalty = clamp(b.loyalty + 18, 0, 100);
    b.corruption = clamp(b.corruption + 8, 0, 100);
    s.politics.corruptionIndex = clamp(s.politics.corruptionIndex + 2, 0, 100);
    const text = bi(`COOPTAÇÃO: Benefícios direcionados a ${b.name} (+18 lealdade, +corrupção).`, `PATRONAGE: Favors directed to ${b.name} (+18 loyalty, +corruption).`);
    addLog(s, 'POL', 1, text);
    return { ok: true, msg: text };
  }
  if (op === 'promote') {
    b.loyalty = clamp(b.loyalty + 12, 0, 100);
    b.ambition = clamp(b.ambition + 6, 0, 100);
    s.politics.politicalCapital = clamp(s.politics.politicalCapital - 3, 0, 100);
    const text = bi(`PROMOÇÃO: ${b.name} prestigiado (+12 lealdade, +6 ambição).`, `PROMOTE: ${b.name} elevated (+12 loyalty, +6 ambition).`);
    addLog(s, 'POL', 1, text);
    return { ok: true, msg: text };
  }
  if (op === 'investigate') {
    b.intelConfidence = clamp(b.intelConfidence + 35, 0, 100);
    if (b.hiddenPlot === 'none') b.perceivedPlot = 'clean';
    else if (b.hiddenPlot === 'coup' || b.hiddenPlot === 'assassination') b.perceivedPlot = 'coup_risk';
    else if (b.hiddenPlot === 'leak') b.perceivedPlot = 'leak_risk';
    else b.perceivedPlot = 'suspicious';
    const text = bi(
      `DOSSIÊ ABIN (${b.name}): confiança ${b.intelConfidence.toFixed(0)}%, avaliação [${b.perceivedPlot.toUpperCase()}].`,
      `ABIN DOSSIER (${b.name}): confidence ${b.intelConfidence.toFixed(0)}%, status [${b.perceivedPlot.toUpperCase()}].`
    );
    addLog(s, 'SEC', 2, text);
    return { ok: true, msg: text };
  }
  if (op === 'purge') {
    const wasPlotting = b.hiddenPlot === 'coup' || b.hiddenPlot === 'assassination';
    b.status = 'purged';
    b.plotProgress = 0;
    s.politics.politicalCapital = clamp(s.politics.politicalCapital - 7, 0, 100);
    if (!wasPlotting) {
      // Panic effect on survivors when purging innocents!
      for (const other of s.politics.brokers) {
        if (other.status === 'active') other.loyalty = clamp(other.loyalty - 6, 0, 100);
      }
      s.politics.coupRisk = clamp(s.politics.coupRisk + 5, 0, 100);
    } else {
      s.politics.coupRisk = clamp(s.politics.coupRisk - 10, 0, 100);
    }
    const text = bi(
      wasPlotting
        ? `EXPURGO CIRÚRGICO: ${b.name} exonerado — evidências confirmam conspiração desarticulada!`
        : `EXPURGO ARRISCADO: ${b.name} afastado sem prova cabal — sobreviventes ficam paranoicos (-6 lealdade geral).`,
      wasPlotting
        ? `SURGICAL PURGE: ${b.name} ousted — evidence confirms disrupted plot!`
        : `RISKY PURGE: ${b.name} removed without hard proof — survivors panic (-6 loyalty across elite).`
    );
    addLog(s, 'POL', 3, text, true);
    return { ok: true, msg: text };
  }
  if (op === 'detain') {
    if (s.politics.emergencyPowers < 30 && b.hiddenPlot !== 'coup' && b.hiddenPlot !== 'assassination') {
      return {
        ok: false,
        msg: bi(
          'BLOQUEIO LEGAL: Detenção arbitrária de autoridade requer poderes de emergência >= 30 ou prova de golpe.',
          'LEGAL BLOCK: Arbitrary detention requires emergency powers >= 30 or confirmed coup plot.'
        ),
      };
    }
    b.status = 'detained';
    b.plotProgress = 0;
    s.politics.ruleOfLaw = clamp(s.politics.ruleOfLaw - 8, 0, 100);
    s.politics.democracyScore = clamp(s.politics.democracyScore - 6, 0, 100);
    s.politics.protestIntensity = clamp(s.politics.protestIntensity + 8, 0, 100);
    const text = bi(`PRISÃO POLÍTICA: ${b.name} detido! Estado de direito recua (-8).`, `POLITICAL ARREST: ${b.name} detained! Rule of law drops (-8).`);
    addLog(s, 'SEC', 3, text, true);
    return { ok: true, msg: text };
  }
  // reconcile / replace with neutral technocrat
  b.status = 'active';
  b.loyalty = 60;
  b.competence = 56;
  b.hiddenPlot = 'none';
  b.plotProgress = 0;
  b.perceivedPlot = 'clean';
  const text = bi(`NOMEAÇÃO: Novo quadro técnico substitui cadeira de ${b.role.pt} (lealdade 60, comp. 56).`, `APPOINTMENT: New technocrat fills ${b.role.en} (loyalty 60, comp. 56).`);
  addLog(s, 'POL', 1, text);
  return { ok: true, msg: text };
}

export function actionSetControlLever(
  s: GameState,
  lever: 'repression' | 'censorship' | 'surveillance' | 'emergency',
  val: number
): { ok: boolean; msg: { pt: string; en: string } } {
  const clamped = clamp(val, 0, 100);
  if (lever === 'repression') s.politics.repressionLevel = clamped;
  else if (lever === 'censorship') s.politics.censorshipLevel = clamped;
  else if (lever === 'surveillance') s.politics.surveillanceLevel = clamped;
  else s.politics.emergencyPowers = clamped;

  if (clamped >= 45 && (lever === 'censorship' || lever === 'emergency')) {
    s.macro.embiBps += 18;
    s.politics.protestIntensity = clamp(s.politics.protestIntensity + 6, 0, 100);
  }
  const text = bi(
    `CONTROLE DE ESTADO: [${lever}] ajustado para ${clamped.toFixed(0)}/100.`,
    `STATE CONTROL: [${lever}] set to ${clamped.toFixed(0)}/100.`
  );
  addLog(s, 'SEC', clamped >= 50 ? 2 : 1, text);
  return { ok: true, msg: text };
}

export function actionLaunchSecurityOp(s: GameState, kind: SecurityOp['kind']): { ok: boolean; msg: { pt: string; en: string } } {
  if (s.security.activeOps.some((o) => o.kind === kind)) {
    return { ok: false, msg: bi('Operação deste tipo já está em andamento.', 'An operation of this type is already active.') };
  }
  const defs: Record<SecurityOp['kind'], { months: number; cost: number; name: { pt: string; en: string } }> = {
    surveillance: { months: 4, cost: 3, name: bi('Operação Escuta / Ciberintel', 'Signals & Cyber Surveillance') },
    anti_gang: { months: 4, cost: 6, name: bi('Operação Asfixia Facções', 'Cartel Financial & Tactical Sweep') },
    counter_terror: { months: 3, cost: 4, name: bi('Operação Contraterror ABIN', 'ABIN Counter-Terror Sweep') },
    border_surge: { months: 4, cost: 5, name: bi('Operação SISFRON Fronteira', 'SISFRON Border Surge') },
    audit_plots: { months: 2, cost: 2, name: bi('Contrainteligência do Planalto', 'Inner-Circle Plot Audit') },
    deradicalize: { months: 4, cost: 3, name: bi('Programa Desradicalização & Coesão', 'Deradicalization & Civic Accord') },
  };
  const d = defs[kind];
  if (!d) return { ok: false, msg: bi('Operação inválida.', 'Invalid op.') };
  s.security.activeOps.push({
    id: s.nextId++,
    kind,
    name: d.name,
    monthsLeft: d.months,
    monthlyCostBrl: d.cost,
  });
  s.fiscal.spending.securityIntel += d.cost * 0.5;
  const text = bi(
    `OPERAÇÃO INICIADA: ${d.name.pt} (${d.months} meses, +R$ ${(d.cost * 0.5).toFixed(1)}B alocado).`,
    `OPERATION LAUNCHED: ${d.name.en} (${d.months} mo, +R$ ${(d.cost * 0.5).toFixed(1)}B allocated).`
  );
  addLog(s, 'SEC', 2, text);
  return { ok: true, msg: text };
}

export function actionDiplomacy(
  s: GameState,
  actorIdRaw: string,
  op: 'improve' | 'trade' | 'tariff_up' | 'tariff_down' | 'defy' | 'swap'
): { ok: boolean; msg: { pt: string; en: string } } {
  const actor = actorById(s, actorIdRaw.toUpperCase() as ActorId);
  if (!actor) return { ok: false, msg: bi(`Ator inválido: ${actorIdRaw}. Use: USA, CHN, EUR, ARG, RUS, IND, LATAM, IMF.`, `Unknown actor: ${actorIdRaw}.`) };

  if (op === 'improve') {
    actor.relation = clamp(actor.relation + 10, -100, 100);
    // Realistic US-China geopolitical triangle friction!
    if (actor.id === 'CHN') { const usa = actorById(s, 'USA'); if (usa) usa.relation = clamp(usa.relation - 3, -100, 100); }
    if (actor.id === 'USA') { const chn = actorById(s, 'CHN'); if (chn) chn.relation = clamp(chn.relation - 3, -100, 100); }
    const text = bi(`DIPLOMACIA: Aproximação com ${actor.name.pt} (relação ${actor.relation.toFixed(0)}).`, `DIPLOMACY: Outreach to ${actor.name.en} (relation ${actor.relation.toFixed(0)}).`);
    addLog(s, 'DIPL', 1, text);
    return { ok: true, msg: text };
  }
  if (op === 'trade') {
    actor.relation = clamp(actor.relation + 7, -100, 100);
    actor.tariffRate = Math.max(0, actor.tariffRate - 1.5);
    actor.tradeExportShare = clamp(actor.tradeExportShare + 0.6, 0, 40);
    const text = bi(`MISSÃO COMERCIAL (${actor.id}): tarifas -1,5 pp e acesso ampliado (+0,6% share).`, `TRADE MISSION (${actor.id}): tariffs -1.5 pp and wider access (+0.6% share).`);
    addLog(s, 'DIPL', 1, text);
    return { ok: true, msg: text };
  }
  if (op === 'tariff_up') {
    actor.tariffRate = clamp(actor.tariffRate + 5, 0, 65);
    actor.relation = clamp(actor.relation - 12, -100, 100);
    s.macro.inflationExpectations += 0.15;
    const text = bi(`RETALIAÇÃO TARIFÁRIA (${actor.id}): tarifa recíproca +5 pp; atrito bilateral aumenta.`, `TARIFF RETALIATION (${actor.id}): reciprocal +5 pp tariff; bilateral tension climbs.`);
    addLog(s, 'DIPL', 2, text);
    return { ok: true, msg: text };
  }
  if (op === 'tariff_down') {
    actor.tariffRate = Math.max(0, actor.tariffRate - 4);
    actor.relation = clamp(actor.relation + 9, -100, 100);
    const text = bi(`REDUÇÃO TARIFÁRIA (${actor.id}): tarifas -4 pp; melhora relação e reduz pressão inflacionária.`, `TARIFF CUT (${actor.id}): tariffs -4 pp; warms ties and eases CPI.`);
    addLog(s, 'DIPL', 1, text);
    return { ok: true, msg: text };
  }
  if (op === 'defy') {
    actor.relation = clamp(actor.relation - 20, -100, 100);
    s.culture.nationalism = clamp(s.culture.nationalism + 5, 0, 100);
    s.politics.approvalOverall = clamp(s.politics.approvalOverall + 2, 0, 92);
    if (actor.id === 'USA' || actor.id === 'EUR') actor.sanctionsLevel = Math.min(5, actor.sanctionsLevel + 1);
    const text = bi(`DISCURSO DURO CONTRA ${actor.id}: +nacionalismo interno, porém relação cai (-20) e risco de sanção sobe.`, `DEFIANCE VS ${actor.id}: +domestic nationalism, ties drop (-20) & sanctions risk climbs.`);
    addLog(s, 'DIPL', 3, text, true);
    return { ok: true, msg: text };
  }
  // swap line (CHN / USA)
  if (actor.id !== 'CHN' && actor.id !== 'USA') {
    return { ok: false, msg: bi('Linhas de swap cambial relevantes apenas com USA ou CHN.', 'Relevant FX swap lines only available with USA or CHN.') };
  }
  s.macro.reservesUsdB += 15;
  actor.leverageOnUs = clamp(actor.leverageOnUs + 12, 0, 100);
  const rival = actorById(s, actor.id === 'CHN' ? 'USA' : 'CHN');
  if (rival) rival.relation = clamp(rival.relation - 10, -100, 100);
  const text = bi(`SWAP CAMBIAL (${actor.id}): +US$ 15B em liquidez externa; dependência/alavancagem sobe.`, `FX SWAP (${actor.id}): +$15B external liquidity; foreign leverage rises.`);
  addLog(s, 'INTL', 2, text, true);
  return { ok: true, msg: text };
}

export function actionMilitary(
  s: GameState,
  op: 'buy_ammo' | 'buy_fuel' | 'doctrine' | 'deploy' | 'escalate' | 'deescalate',
  arg?: string,
  num?: number
): { ok: boolean; msg: { pt: string; en: string } } {
  const mil = s.military;
  if (op === 'buy_ammo') {
    mil.ammoWeeks = clamp(mil.ammoWeeks + 4, 0, 52);
    s.fiscal.spending.defense += 8;
    const text = bi(`ESTOQUE BÉLICO: +4 semanas de munição (total: ${mil.ammoWeeks.toFixed(1)} sem., +R$ 8B defesa).`, `ORDNANCE STOCK: +4 weeks ammo (total: ${mil.ammoWeeks.toFixed(1)} wks, +R$ 8B defense).`);
    addLog(s, 'MIL', 1, text);
    return { ok: true, msg: text };
  }
  if (op === 'buy_fuel') {
    mil.fuelWeeks = clamp(mil.fuelWeeks + 5, 0, 52);
    s.fiscal.spending.defense += 4;
    const text = bi(`COMBUSTÍVEL ESTRATÉGICO: +5 semanas (total: ${mil.fuelWeeks.toFixed(1)} sem., +R$ 4B defesa).`, `STRATEGIC FUEL: +5 weeks (total: ${mil.fuelWeeks.toFixed(1)} wks, +R$ 4B defense).`);
    addLog(s, 'MIL', 1, text);
    return { ok: true, msg: text };
  }
  if (op === 'doctrine') {
    const valid: DefenseDoctrine[] = ['defensive', 'deterrence', 'counter_insurgency', 'expeditionary'];
    if (!arg || !valid.includes(arg as DefenseDoctrine)) {
      return { ok: false, msg: bi(`Doutrina inválida. Use: ${valid.join(', ')}.`, `Invalid doctrine. Use: ${valid.join(', ')}.`) };
    }
    mil.defenseDoctrine = arg as DefenseDoctrine;
    const text = bi(`DOUTRINA MILITAR alterada para [${arg.toUpperCase()}].`, `DEFENSE DOCTRINE shifted to [${arg.toUpperCase()}].`);
    addLog(s, 'MIL', 1, text);
    return { ok: true, msg: text };
  }
  const th = mil.theaters.find((x) => x.id === (arg as TheaterId));
  if (!th) return { ok: false, msg: bi('Teatro inválido. Use: amazon_north, south_atlantic, urban_pacification.', 'Invalid theater: amazon_north, south_atlantic, urban_pacification.') };

  if (op === 'deploy') {
    const troops = clamp(num ?? 10, 0, 120);
    th.ourDeploymentK = troops;
    const text = bi(`MOBILIZAÇÃO: ${troops}k tropas desdobradas em "${th.name.pt}".`, `DEPLOYMENT: ${troops}k troops assigned to "${th.name.en}".`);
    addLog(s, 'MIL', 2, text);
    return { ok: true, msg: text };
  }
  if (op === 'escalate') {
    th.status = th.terrain === 'urban' ? 'counter_insurgency' : 'skirmish';
    if (th.enemyStrengthK < 3) th.enemyStrengthK = 6;
    const text = bi(`ESCALADA OPERACIONAL em "${th.name.pt}" — status [${th.status.toUpperCase()}].`, `OPERATIONAL ESCALATION in "${th.name.en}" — status [${th.status.toUpperCase()}].`);
    addLog(s, 'MIL', 3, text, true);
    return { ok: true, msg: text };
  }
  th.status = 'calm';
  const text = bi(`DESESCALADA em "${th.name.pt}" — cessar-fogo/recuo operacional.`, `DE-ESCALATION in "${th.name.en}" — stand-down/ceasefire.`);
  addLog(s, 'MIL', 1, text);
  return { ok: true, msg: text };
}

export function resolveEvent(s: GameState, choiceId: string): { ok: boolean; msg: { pt: string; en: string } } {
  const ev = s.pendingEvent;
  if (!ev) return { ok: false, msg: bi('Nenhum despacho aguardando decisão.', 'No pending dispatch awaiting decision.') };
  const ch = ev.choices.find((c) => c.id === choiceId);
  if (!ch) return { ok: false, msg: bi('Opção inválida.', 'Invalid choice.') };

  const m = s.macro;
  const f = s.fiscal;
  const p = s.politics;

  switch (`${ev.templateId}:${choiceId}`) {
    case 'fiscal_framework_panic:contingency':
      f.fiscalContingencyFreezeBrl += 35;
      f.fiscalRuleCredibility = clamp(f.fiscalRuleCredibility + 16, 0, 100);
      m.embiBps = Math.max(95, m.embiBps - 45);
      p.blocs.find((b) => b.id === 'gov_left')!.loyalty -= 8;
      break;
    case 'fiscal_framework_panic:tax_package':
      f.taxRates.financial = clamp(f.taxRates.financial + 1.2, 0, 8);
      f.fiscalRuleCredibility = clamp(f.fiscalRuleCredibility + 8, 0, 100);
      m.inflationExpectations += 0.25;
      break;
    case 'fiscal_framework_panic:defy_market':
      f.fiscalRuleCredibility = clamp(f.fiscalRuleCredibility - 18, 0, 100);
      m.embiBps += 110;
      m.fxUsdBrl += 0.35;
      p.classes.find((c) => c.id === 'low_income')!.approval += 5;
      break;

    case 'trucker_strike:diesel_subsidy':
      f.spending.subsidies += 22;
      p.strikeIntensity = Math.max(0, p.strikeIntensity - 28);
      m.foodPriceShock = Math.max(-0.5, m.foodPriceShock - 0.6);
      break;
    case 'trucker_strike:negotiate_table':
      f.spending.subsidies += 5;
      p.strikeIntensity = Math.max(0, p.strikeIntensity - 12);
      break;
    case 'trucker_strike:send_prf':
      p.strikeIntensity = Math.max(0, p.strikeIntensity - 22);
      p.protestIntensity = clamp(p.protestIntensity + 14, 0, 100);
      p.repressionLevel = clamp(p.repressionLevel + 8, 0, 100);
      break;

    case 'stf_clash:comply':
      p.emergencyPowers = Math.max(0, p.emergencyPowers - 16);
      p.ruleOfLaw = clamp(p.ruleOfLaw + 10, 0, 100);
      p.stfAlignment = clamp(p.stfAlignment + 10, 0, 100);
      p.politicalCapital = clamp(p.politicalCapital - 8, 0, 100);
      break;
    case 'stf_clash:negotiate_senate':
      f.spending.emendas += 12;
      p.emergencyPowers = Math.max(0, p.emergencyPowers - 6);
      p.stfAlignment = clamp(p.stfAlignment + 6, 0, 100);
      break;
    case 'stf_clash:ignore_court':
      p.emergencyPowers = clamp(p.emergencyPowers + 18, 0, 100);
      p.judicialIndependence = clamp(p.judicialIndependence - 20, 4, 100);
      p.coupRisk = clamp(p.coupRisk + 14, 0, 99);
      m.embiBps += 140;
      {
        const usa = actorById(s, 'USA');
        if (usa) { usa.sanctionsLevel = Math.min(5, usa.sanctionsLevel + 1); usa.relation -= 18; }
      }
      break;

    case 'amazon_eu_tariff:enforce_ibama':
      f.spending.securityIntel += 10;
      p.regions.find((r) => r.id === 'north')!.deforestationRate = Math.max(12, p.regions.find((r) => r.id === 'north')!.deforestationRate - 14);
      actorById(s, 'EUR')!.relation = clamp(actorById(s, 'EUR')!.relation + 14, -100, 100);
      p.blocs.find((b) => b.id === 'agro_rural')!.loyalty -= 10;
      break;
    case 'amazon_eu_tariff:pivot_china':
      actorById(s, 'EUR')!.tariffRate = clamp(actorById(s, 'EUR')!.tariffRate + 6, 0, 65);
      actorById(s, 'EUR')!.relation -= 14;
      actorById(s, 'CHN')!.relation = clamp(actorById(s, 'CHN')!.relation + 10, -100, 100);
      p.blocs.find((b) => b.id === 'agro_rural')!.loyalty += 6;
      break;

    case 'us_tariff_shock:concessions':
      actorById(s, 'USA')!.relation = clamp(actorById(s, 'USA')!.relation + 18, -100, 100);
      actorById(s, 'USA')!.tariffRate = Math.max(2, actorById(s, 'USA')!.tariffRate - 4);
      actorById(s, 'CHN')!.relation -= 7;
      break;
    case 'us_tariff_shock:retaliate':
      actorById(s, 'USA')!.relation -= 22;
      actorById(s, 'USA')!.tariffRate = clamp(actorById(s, 'USA')!.tariffRate + 8, 0, 65);
      m.inflationExpectations += 0.45;
      m.embiBps += 42;
      s.culture.nationalism = clamp(s.culture.nationalism + 6, 0, 100);
      break;
    case 'us_tariff_shock:hedging':
      actorById(s, 'IND')!.relation = clamp(actorById(s, 'IND')!.relation + 8, -100, 100);
      actorById(s, 'USA')!.relation -= 4;
      actorById(s, 'CHN')!.relation += 2;
      break;

    case 'corruption_dossier:full_pf':
      p.corruptionIndex = clamp(p.corruptionIndex - 8, 0, 100);
      p.blocs.find((b) => b.id === 'centrao')!.loyalty -= 14;
      p.classes.find((c) => c.id === 'middle_class')!.approval += 8;
      break;
    case 'corruption_dossier:suppress':
      p.corruptionIndex = clamp(p.corruptionIndex + 10, 0, 100);
      p.ruleOfLaw = clamp(p.ruleOfLaw - 8, 0, 100);
      p.blocs.find((b) => b.id === 'centrao')!.loyalty += 6;
      break;
    case 'corruption_dossier:censor_press':
      p.censorshipLevel = clamp(p.censorshipLevel + 18, 0, 100);
      p.mediaFreedom = clamp(p.mediaFreedom - 18, 2, 100);
      actorById(s, 'USA')!.relation -= 12;
      break;

    case 'hydro_drought:emergency_grid':
      f.spending.publicInvestment += 18;
      m.energySecurity = clamp(m.energySecurity + 14, 0, 100);
      break;
    case 'hydro_drought:rationing_pass':
      m.inflationExpectations += 0.4;
      p.classes.find((c) => c.id === 'working_class')!.approval -= 6;
      break;

    case 'general_manifesto:appease_mil':
      f.spending.defense += 16;
      s.military.armyLoyalty = clamp(s.military.armyLoyalty + 14, 0, 100);
      p.coupRisk = Math.max(0, p.coupRisk - 10);
      break;
    case 'general_manifesto:purge_leaders':
      if (nextRand(s) < 0.52) {
        s.military.armyLoyalty = clamp(s.military.armyLoyalty + 8, 0, 100);
        p.coupRisk = Math.max(0, p.coupRisk - 14);
        addLog(s, 'MIL', 2, bi('Troca no Alto Comando bem-sucedida: núcleo conspirador afastado.', 'Command shakeup succeeded: plotting faction sidelined.'), true);
      } else {
        s.military.armyLoyalty = clamp(s.military.armyLoyalty - 18, 0, 100);
        p.coupRisk = clamp(p.coupRisk + 22, 0, 99);
        addLog(s, 'MIL', 3, bi('REAÇÕES NOS QUARTÉIS: Oficiais se fecham contra a exoneração!', 'BARRACKS BACKLASH: Officers rally against the dismissal!'), true);
      }
      break;
    case 'general_manifesto:constitutional_front':
      p.democracyScore = clamp(p.democracyScore + 5, 0, 100);
      p.coupRisk = Math.max(0, p.coupRisk - 8);
      break;

    case 'crime_uprising:glo_operation':
      s.security.organizedCrimePower = clamp(s.security.organizedCrimePower - 8, 0, 100);
      s.military.theaters.find((t) => t.id === 'urban_pacification')!.status = 'counter_insurgency';
      s.military.theaters.find((t) => t.id === 'urban_pacification')!.ourDeploymentK = 22;
      break;
    case 'crime_uprising:intel_choke':
      s.security.organizedCrimePower = clamp(s.security.organizedCrimePower - 5, 0, 100);
      s.security.policeIntegrity = clamp(s.security.policeIntegrity + 4, 0, 100);
      break;

    case 'terror_cell_alert:raid_cell':
      s.security.terrorThreat = Math.max(0, s.security.terrorThreat - 12);
      s.security.extremistCells = Math.max(0, s.security.extremistCells - 2);
      break;
    case 'terror_cell_alert:expand_surveillance':
      p.surveillanceLevel = clamp(p.surveillanceLevel + 16, 0, 100);
      s.security.terrorThreat = Math.max(0, s.security.terrorThreat - 8);
      p.mediaFreedom = clamp(p.mediaFreedom - 6, 0, 100);
      break;
    case 'terror_cell_alert:deradical_campaign':
      s.security.radicalization = Math.max(0, s.security.radicalization - 10);
      s.culture.polarization = Math.max(15, s.culture.polarization - 5);
      break;

    case 'china_soy_slowdown:diversify':
      scheduleEffect(s, 8, 'diversify_exports', 2.2, bi('Expansão de exportações para Índia/Oriente Médio', 'Expanded exports to India/MENA'));
      break;
    case 'china_soy_slowdown:china_credit':
      m.reservesUsdB += 12;
      actorById(s, 'CHN')!.relation = clamp(actorById(s, 'CHN')!.relation + 10, -100, 100);
      actorById(s, 'USA')!.relation -= 8;
      break;

    case 'border_spillover:reinforce_amazon': {
      const th = s.military.theaters.find((t) => t.id === 'amazon_north')!;
      th.ourDeploymentK += 12;
      th.status = 'skirmish';
      th.enemyStrengthK = Math.max(th.enemyStrengthK, 6);
      s.military.ammoWeeks = Math.max(0, s.military.ammoWeeks - 0.8);
      break;
    }
    case 'border_spillover:diplomatic_otca':
      actorById(s, 'LATAM')!.relation = clamp(actorById(s, 'LATAM')!.relation + 10, -100, 100);
      break;
    default:
      break;
  }

  s.pendingEvent = null;
  const text = bi(
    `DECISÃO [${ev.title.pt}] -> "${ch.label.pt}"`,
    `DECISION [${ev.title.en}] -> "${ch.label.en}"`
  );
  addLog(s, ev.category, ev.severity, text, true);
  return { ok: true, msg: text };
}
