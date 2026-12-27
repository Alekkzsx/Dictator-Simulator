import type { BiText, Locale, RegimeType, SocialState, TabId } from './types';

export function t(locale: Locale, text: BiText): string {
  return locale === 'pt' ? text.pt : text.en;
}

export function bi(pt: string, en: string): BiText {
  return { pt, en };
}

export const REGIME_LABEL: Record<RegimeType, BiText> = {
  FULL_DEMOCRACY: bi('DEMOCRACIA PLENA', 'FULL DEMOCRACY'),
  FLAWED_DEMOCRACY: bi('DEMOCRACIA IMPERFEITA', 'FLAWED DEMOCRACY'),
  HYBRID_REGIME: bi('REGIME HÍBRIDO', 'HYBRID REGIME'),
  COMPETITIVE_AUTOCRACY: bi('AUTOCRACIA COMPETITIVA', 'COMPETITIVE AUTOCRACY'),
  PERSONALIST_AUTOCRACY: bi('AUTOCRACIA PERSONALISTA', 'PERSONALIST AUTOCRACY'),
  MILITARY_JUNTA: bi('JUNTA MILITAR', 'MILITARY JUNTA'),
};

export const SOCIAL_LABEL: Record<SocialState, BiText> = {
  PEACE: bi('ESTABILIDADE', 'STABLE'),
  UNREST: bi('AGITAÇÃO SOCIAL', 'SOCIAL UNREST'),
  GENERAL_STRIKE: bi('GREVE GERAL', 'GENERAL STRIKE'),
  RIOTS: bi('TUMULTOS URBANOS', 'URBAN RIOTS'),
  INSURGENCY: bi('INSURGÊNCIA ARMADA', 'ARMED INSURGENCY'),
  CIVIL_WAR: bi('GUERRA CIVIL', 'CIVIL WAR'),
  COLLAPSED: bi('COLAPSO DO REGIME', 'REGIME COLLAPSE'),
};

export const TAB_LABELS: Record<TabId, { key: string; label: BiText }> = {
  exec: { key: 'F1', label: bi('EXECUTIVO', 'EXECUTIVE') },
  econ: { key: 'F2', label: bi('MACRO / BCB', 'MACRO / CB') },
  fisc: { key: 'F3', label: bi('FISCAL / DÍVIDA', 'FISCAL / DEBT') },
  poli: { key: 'F4', label: bi('POLÍTICA / ELITE', 'POLITICS / ELITE') },
  secu: { key: 'F5', label: bi('SEGURANÇA / ABIN', 'SECURITY / INTEL') },
  cult: { key: 'F6', label: bi('CULTURA / SOCIEDADE', 'CULTURE / SOCIETY') },
  dipl: { key: 'F7', label: bi('DIPLOMACIA / COM.', 'DIPLOMACY / TRADE') },
  mil: { key: 'F8', label: bi('DEFESA / GUERRA', 'DEFENSE / WAR') },
  logs: { key: 'F9', label: bi('DIÁRIO / WIRE', 'DISPATCH / LOGS') },
  model: { key: 'F10', label: bi('MODELO / AUDITORIA', 'MODEL / AUDIT') },
};

export const UI = {
  appSubtitle: bi(
    'SIMULADOR DETERMINÍSTICO DE ESTADO, ECONOMIA & GEOPOLÍTICA',
    'DETERMINISTIC STATECRAFT, MACRO & GEOPOLITICS SIMULATOR'
  ),
  startTitle: bi('SELEÇÃO DE CENÁRIO INICIAL', 'INITIAL SCENARIO SELECTION'),
  startSeed: bi('SEMENTE DETERMINÍSTICA (SEED)', 'DETERMINISTIC SEED'),
  launch: bi('INICIAR MANDATO', 'ASSUME OFFICE'),
  resume: bi('CONTINUAR SESSÃO SALVA', 'RESUME SAVED SESSION'),
  advance1m: bi('+1 MÊS', '+1 MO'),
  advance3m: bi('+3 MESES', '+3 MO'),
  advance1y: bi('+12 MESES', '+12 MO'),
  cmdPlaceholder: bi(
    'Digite comando (ex: help, next, selic 12.75, spend infra 85, bill pec_admin)...',
    'Type command (e.g. help, next, selic 12.75, spend infra 85, bill pec_admin)...'
  ),
  wireHeader: bi('WIRE / INTELIGÊNCIA EM TEMPO REAL', 'LIVE WIRE / INTELLIGENCE FEED'),
  alertsHeader: bi('ALERTAS ESTRUTURAIS', 'STRUCTURAL ALERTS'),
  pendingBillHeader: bi('PROJETOS EM TRAMITAÇÃO', 'LEGISLATIVE PIPELINE'),
  decisionRequired: bi('DESPACHO URGENTE — DECISÃO EXIGIDA', 'URGENT DISPATCH — DECISION REQUIRED'),
  fogWarning: bi(
    'AVISO DE NÉVOA ESTATÍSTICA: censura/coerção distorce relatórios oficiais',
    'STATISTICAL FOG WARNING: censorship/coercion distorts official reports'
  ),
  noAlerts: bi('Nenhum alerta crítico imediato.', 'No immediate critical alerts.'),
  noBills: bi('Nenhum projeto ativo no Congresso.', 'No active bills in Congress.'),
  endTitle: bi('FIM DE REGIME / MANDATO', 'END OF REGIME / TERM'),
  restart: bi('NOVO CENÁRIO', 'NEW SCENARIO'),
  exportJson: bi('EXPORTAR JSON', 'EXPORT JSON'),
  importJson: bi('IMPORTAR JSON', 'IMPORT JSON'),
};

export function fmtNum(n: number, decimals = 1, locale: Locale = 'pt'): string {
  if (!Number.isFinite(n)) return '—';
  return n.toLocaleString(locale === 'pt' ? 'pt-BR' : 'en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export function fmtSigned(n: number, decimals = 1, suffix = '', locale: Locale = 'pt'): string {
  const sign = n > 0 ? '+' : '';
  return `${sign}${fmtNum(n, decimals, locale)}${suffix}`;
}

export function asciiBar(val: number, max = 100, width = 12): string {
  const clamped = Math.max(0, Math.min(max, val));
  const filled = Math.round((clamped / max) * width);
  return '█'.repeat(filled) + '░'.repeat(Math.max(0, width - filled));
}

export function sparkline(values: number[]): string {
  const glyphs = '▁▂▃▄▅▆▇█';
  if (values.length === 0) return '';
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min;
  if (span < 1e-6) return glyphs[3].repeat(values.length);
  return values
    .map((v) => {
      const idx = Math.min(glyphs.length - 1, Math.max(0, Math.round(((v - min) / span) * (glyphs.length - 1))));
      return glyphs[idx];
    })
    .join('');
}

export function formatMonthYear(year: number, month: number, locale: Locale): string {
  const pt = ['JAN', 'FEV', 'MAR', 'ABR', 'MAI', 'JUN', 'JUL', 'AGO', 'SET', 'OUT', 'NOV', 'DEZ'];
  const en = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
  const arr = locale === 'pt' ? pt : en;
  return `${year}-${arr[Math.max(0, Math.min(11, month - 1))]}`;
}
