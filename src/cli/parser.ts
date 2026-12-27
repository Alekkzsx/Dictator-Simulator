import { BILL_CATALOG, SPENDING_FIELDS } from '../data/catalog';
import { fmtNum, fmtSigned, formatMonthYear, REGIME_LABEL, SOCIAL_LABEL, t } from '../i18n/strings';
import {
  actionBargainBloc,
  actionBroker,
  actionDiplomacy,
  actionIntroduceBill,
  actionLaunchSecurityOp,
  actionMilitary,
  actionPressureBcb,
  actionRequestImf,
  actionSetControlLever,
  actionSetFxIntervention,
  actionSetMonetization,
  actionSetSpending,
  actionSetTax,
} from '../sim/actions';
import { advanceMonths } from '../sim/engine';
import { coalitionSupportSeats } from '../sim/helpers';
import type { CommandResult, GameState, Locale, SecurityOp, TabId } from '../sim/types';

export interface ParsedCommandResult {
  nextState: GameState;
  result: CommandResult;
}

const HELP_PT = [
  'COMANDOS DISPONÍVEIS (BR26> ):',
  '  help                       Lista comandos',
  '  status                     Resumo executivo atual',
  '  next [N]                   Avança 1 ou N meses (max 12)',
  '  tab <exec|econ|fisc|poli|secu|cult|dipl|mil|logs|model>',
  '  lang <pt|en>               Alterna idioma em tempo real',
  '  budget                     Lista rubricas orçamentárias',
  '  spend <alias> <valorB>     Ajusta gasto anual em R$ B (ex: spend infra 95)',
  '  tax <tipo> <aliquota%>     consumption|income|corporate|payroll|financial|export',
  '  selic <taxa%>              Pressiona/força taxa Selic (custa independência BCB!)',
  '  fx <usdB>                  Intervenção cambial mensal (+ vende USD, - compra)',
  '  monetize <0..100>          Monetização da dívida (RISCO EXTREMO de inflação)',
  '  imf                        Solicita programa emergencial FMI (+US$ 30B)',
  '  bills                      Lista catálogo de PEC/PL/PLP/MP/DECRETOS',
  '  bill <id>                  Protocola projeto (ex: bill pec_admin)',
  '  bargain <bloc_id>          Emendas para bloco (gov_left, centrao, agro_rural...)',
  '  broker <id> <acao>         bribe|promote|investigate|purge|detain|reconcile',
  '  control <lever> <0..100>   repression|censorship|surveillance|emergency',
  '  op <tipo>                  surveillance|anti_gang|counter_terror|border_surge|audit_plots|deradicalize',
  '  dipl <ator> <acao>         improve|trade|tariff_up|tariff_down|defy|swap',
  '  mil <acao> [arg] [num]     buy_ammo|buy_fuel|doctrine|deploy|escalate|deescalate',
  '  export                     Baixa save JSON determinístico',
].join('\n');

const HELP_EN = [
  'AVAILABLE COMMANDS (BR26> ):',
  '  help                       List commands',
  '  status                     Executive snapshot',
  '  next [N]                   Advance 1 or N months (max 12)',
  '  tab <exec|econ|fisc|poli|secu|cult|dipl|mil|logs|model>',
  '  lang <pt|en>               Switch locale live',
  '  budget                     Show federal budget lines',
  '  spend <alias> <brlB>       Set annual spending R$ B (e.g. spend infra 95)',
  '  tax <kind> <rate%>         consumption|income|corporate|payroll|financial|export',
  '  selic <rate%>              Pressure/override Selic (hurts CB independence!)',
  '  fx <usdB>                  Monthly FX intervention (+ sell USD, - buy USD)',
  '  monetize <0..100>          Debt monetization (EXTREME hyperinflation risk)',
  '  imf                        Request IMF emergency line (+$30B reserves)',
  '  bills                      List PEC/PL/PLP/MP/DECREE catalog',
  '  bill <id>                  Submit bill (e.g. bill pec_admin)',
  '  bargain <bloc_id>          Release earmarks to bloc (centrao, agro_rural...)',
  '  broker <id> <action>       bribe|promote|investigate|purge|detain|reconcile',
  '  control <lever> <0..100>   repression|censorship|surveillance|emergency',
  '  op <kind>                  surveillance|anti_gang|counter_terror|border_surge|audit_plots|deradicalize',
  '  dipl <actor> <action>      improve|trade|tariff_up|tariff_down|defy|swap',
  '  mil <action> [arg] [num]   buy_ammo|buy_fuel|doctrine|deploy|escalate|deescalate',
  '  export                     Download deterministic JSON save',
].join('\n');

function buildStatus(s: GameState, locale: Locale): string {
  const m = s.macro;
  const f = s.fiscal;
  const p = s.politics;
  const seats = coalitionSupportSeats(s);
  return [
    `[${formatMonthYear(s.year, s.month, locale)}] ${t(locale, REGIME_LABEL[p.regimeType])} | ${t(locale, SOCIAL_LABEL[p.socialState])} | SEED ${s.seed}`,
    `PIB/GDP ${fmtSigned(m.gdpGrowthAnnual, 2, '%', locale)} | IPCA/CPI ${fmtNum(m.inflationAnnual, 2, locale)}% | SELIC ${fmtNum(m.selicRate, 2, locale)}% | USD/BRL ${fmtNum(m.fxUsdBrl, 2, locale)}`,
    `DÍVIDA/DEBT ${fmtNum(f.grossDebtPctGdp, 1, locale)}% PIB | PRIM ${fmtSigned(f.primaryBalancePctGdp, 2, '%', locale)} | NOM ${fmtSigned(f.nominalBalancePctGdp, 2, '%', locale)} | EMBI ${Math.round(m.embiBps)} bps (${m.sovereignRating})`,
    `RES US$ ${fmtNum(m.reservesUsdB, 1, locale)}B | DESEMP/UNEMP ${fmtNum(m.unemployment, 1, locale)}% | GINI ${fmtNum(m.gini, 3, locale)}`,
    `APROV ${fmtNum(p.approvalOverall, 1, locale)}% | CÂMARA ~${seats.chamber}/513 | SENADO ~${seats.senate}/81 | GOLPE/COUP ${fmtNum(p.coupRisk, 1, locale)}% | REV ${fmtNum(p.revolutionRisk, 1, locale)}%`,
  ].join('\n');
}

export function executeCommand(current: GameState, rawInput: string): ParsedCommandResult {
  const trimmed = rawInput.trim();
  const locale = current.locale;
  if (!trimmed) {
    return { nextState: current, result: { ok: true, output: '' } };
  }

  const parts = trimmed.split(/\s+/);
  const cmd = parts[0].toLowerCase();
  const args = parts.slice(1);

  if (cmd === 'help' || cmd === '?') {
    return { nextState: current, result: { ok: true, output: locale === 'pt' ? HELP_PT : HELP_EN } };
  }
  if (cmd === 'status' || cmd === 'stat') {
    return { nextState: current, result: { ok: true, output: buildStatus(current, locale), focusTab: 'exec' } };
  }
  if (cmd === 'tab' && args[0]) {
    const valid: TabId[] = ['exec', 'econ', 'fisc', 'poli', 'secu', 'cult', 'dipl', 'mil', 'logs', 'model'];
    const target = args[0].toLowerCase() as TabId;
    if (valid.includes(target)) {
      return { nextState: current, result: { ok: true, output: `-> [${target.toUpperCase()}]`, focusTab: target } };
    }
    return { nextState: current, result: { ok: false, output: `Tab inválida / invalid tab: ${args[0]}` } };
  }
  if (cmd === 'lang' && (args[0] === 'pt' || args[0] === 'en')) {
    const draft = structuredClone(current);
    draft.locale = args[0];
    return {
      nextState: draft,
      result: {
        ok: true,
        output: args[0] === 'pt' ? 'Idioma definido: Português (BR).' : 'Locale set: English.',
        localeChanged: args[0],
      },
    };
  }
  if (cmd === 'export') {
    return {
      nextState: current,
      result: {
        ok: true,
        output: locale === 'pt' ? 'Exportando snapshot JSON...' : 'Exporting JSON snapshot...',
        exportSave: true,
      },
    };
  }
  if (cmd === 'next' || cmd === 'step' || cmd === 'n') {
    if (current.pendingEvent) {
      return {
        nextState: current,
        result: {
          ok: false,
          output:
            locale === 'pt'
              ? 'Há um despacho urgente pendente — resolva antes de avançar.'
              : 'An urgent dispatch is pending — resolve it before advancing.',
        },
      };
    }
    const n = args[0] ? Math.max(1, Math.min(12, Number.parseInt(args[0], 10) || 1)) : 1;
    const next = advanceMonths(current, n);
    return {
      nextState: next,
      result: { ok: true, output: buildStatus(next, next.locale) },
    };
  }
  if (cmd === 'budget') {
    const lines = SPENDING_FIELDS.map(
      (f) =>
        `  ${f.alias.padEnd(10)} R$ ${String(Math.round(current.fiscal.spending[f.key])).padStart(4)}B  ${t(locale, f.label)}`
    );
    return { nextState: current, result: { ok: true, output: lines.join('\n'), focusTab: 'fisc' } };
  }
  if (cmd === 'bills') {
    const lines = BILL_CATALOG.map(
      (b) => `  ${b.id.padEnd(18)} [${b.kind.padEnd(6)}] ${t(locale, b.title)}`
    );
    return { nextState: current, result: { ok: true, output: lines.join('\n'), focusTab: 'poli' } };
  }

  // Mutable simulation actions clone cleanly
  const draft = structuredClone(current);
  let res: { ok: boolean; msg: { pt: string; en: string } };
  let focusTab: TabId | undefined;

  switch (cmd) {
    case 'spend': {
      if (args.length < 2) {
        return { nextState: current, result: { ok: false, output: 'Uso: spend <alias> <valorB>' } };
      }
      res = actionSetSpending(draft, args[0], Number(args[1].replace(',', '.')));
      focusTab = 'fisc';
      break;
    }
    case 'tax': {
      if (args.length < 2) {
        return { nextState: current, result: { ok: false, output: 'Uso: tax <tipo> <aliquota%>' } };
      }
      res = actionSetTax(draft, args[0], Number(args[1].replace(',', '.')));
      focusTab = 'fisc';
      break;
    }
    case 'selic': {
      if (!args[0]) return { nextState: current, result: { ok: false, output: 'Uso: selic <taxa%>' } };
      res = actionPressureBcb(draft, Number(args[0].replace(',', '.')));
      focusTab = 'econ';
      break;
    }
    case 'fx': {
      if (!args[0]) return { nextState: current, result: { ok: false, output: 'Uso: fx <usdB_mensal>' } };
      res = actionSetFxIntervention(draft, Number(args[0].replace(',', '.')));
      focusTab = 'econ';
      break;
    }
    case 'monetize': {
      if (!args[0]) return { nextState: current, result: { ok: false, output: 'Uso: monetize <0..100>' } };
      res = actionSetMonetization(draft, Number(args[0]));
      focusTab = 'econ';
      break;
    }
    case 'imf': {
      res = actionRequestImf(draft);
      focusTab = 'fisc';
      break;
    }
    case 'bill': {
      if (!args[0]) return { nextState: current, result: { ok: false, output: 'Uso: bill <id> (use "bills" para listar)' } };
      res = actionIntroduceBill(draft, args[0]);
      focusTab = 'poli';
      break;
    }
    case 'bargain': {
      if (!args[0]) return { nextState: current, result: { ok: false, output: 'Uso: bargain <bloc_id>' } };
      res = actionBargainBloc(draft, args[0]);
      focusTab = 'poli';
      break;
    }
    case 'broker': {
      const validOps = ['bribe', 'promote', 'investigate', 'purge', 'detain', 'reconcile'];
      if (args.length < 2 || !validOps.includes(args[1])) {
        return {
          nextState: current,
          result: { ok: false, output: `Uso: broker <id> <${validOps.join('|')}>` },
        };
      }
      res = actionBroker(draft, args[0], args[1] as Parameters<typeof actionBroker>[2]);
      focusTab = 'poli';
      break;
    }
    case 'control': {
      const validLevers = ['repression', 'censorship', 'surveillance', 'emergency'];
      if (args.length < 2 || !validLevers.includes(args[0])) {
        return { nextState: current, result: { ok: false, output: `Uso: control <${validLevers.join('|')}> <0..100>` } };
      }
      res = actionSetControlLever(draft, args[0] as Parameters<typeof actionSetControlLever>[1], Number(args[1]));
      focusTab = 'secu';
      break;
    }
    case 'op': {
      const validOps: SecurityOp['kind'][] = [
        'surveillance',
        'anti_gang',
        'counter_terror',
        'border_surge',
        'audit_plots',
        'deradicalize',
      ];
      if (!args[0] || !validOps.includes(args[0] as SecurityOp['kind'])) {
        return { nextState: current, result: { ok: false, output: `Uso: op <${validOps.join('|')}>` } };
      }
      res = actionLaunchSecurityOp(draft, args[0] as SecurityOp['kind']);
      focusTab = 'secu';
      break;
    }
    case 'dipl': {
      const validOps = ['improve', 'trade', 'tariff_up', 'tariff_down', 'defy', 'swap'];
      if (args.length < 2 || !validOps.includes(args[1])) {
        return { nextState: current, result: { ok: false, output: `Uso: dipl <USA|CHN|EUR|ARG|RUS|IND|LATAM|IMF> <${validOps.join('|')}>` } };
      }
      res = actionDiplomacy(draft, args[0], args[1] as Parameters<typeof actionDiplomacy>[2]);
      focusTab = 'dipl';
      break;
    }
    case 'mil': {
      const validOps = ['buy_ammo', 'buy_fuel', 'doctrine', 'deploy', 'escalate', 'deescalate'];
      if (!args[0] || !validOps.includes(args[0])) {
        return { nextState: current, result: { ok: false, output: `Uso: mil <${validOps.join('|')}> [arg] [num]` } };
      }
      res = actionMilitary(
        draft,
        args[0] as Parameters<typeof actionMilitary>[1],
        args[1],
        args[2] ? Number(args[2]) : undefined
      );
      focusTab = 'mil';
      break;
    }
    default:
      return {
        nextState: current,
        result: {
          ok: false,
          output:
            locale === 'pt'
              ? `Comando desconhecido: "${cmd}". Digite "help".`
              : `Unknown command: "${cmd}". Type "help".`,
        },
      };
  }

  return {
    nextState: draft,
    result: { ok: res.ok, output: t(locale, res.msg), focusTab },
  };
}
