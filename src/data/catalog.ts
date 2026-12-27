import { bi } from '../i18n/strings';
import type { BillKind, BiText } from '../sim/types';

export interface BillCatalogEntry {
  id: string;
  kind: BillKind;
  title: BiText;
  summary: BiText;
  monthsDelay: number;
  chamberRequired: number;
  senateRequired: number;
  constitutionalRisk: number;
  econOrientation: number;
  socialOrientation: number;
  regimeOrientation: number; // negative = authoritarian
  costPolitical: number;
  effectKey: string;
  effectValue: number;
}

export const BILL_CATALOG: BillCatalogEntry[] = [
  {
    id: 'pec_admin',
    kind: 'PEC',
    title: bi('PEC da Reforma Administrativa', 'Administrative Reform Amendment'),
    summary: bi(
      'Corta privilégios e limita crescimento da folha federal (-R$ 48B/ano), +produtividade, forte reação de servidores.',
      'Curbs civil-service perks and federal payroll growth (-R$ 48B/yr), +productivity, strong public-servant backlash.'
    ),
    monthsDelay: 5,
    chamberRequired: 308,
    senateRequired: 49,
    constitutionalRisk: 12,
    econOrientation: 62,
    socialOrientation: 10,
    regimeOrientation: 10,
    costPolitical: 14,
    effectKey: 'admin_reform',
    effectValue: 48,
  },
  {
    id: 'pec_prev',
    kind: 'PEC',
    title: bi('PEC da Nova Previdência / Idade Mínima', 'Pension Reform Amendment (2nd Round)'),
    summary: bi(
      'Alivia trajetória do INSS (-R$ 95B/ano progressivo) e derruba EMBI, porém gera greves e forte desgaste popular.',
      'Eases INSS pension trajectory (-R$ 95B/yr phased) and cuts EMBI spreads, triggers strikes and heavy approval hit.'
    ),
    monthsDelay: 6,
    chamberRequired: 308,
    senateRequired: 49,
    constitutionalRisk: 15,
    econOrientation: 78,
    socialOrientation: 20,
    regimeOrientation: 15,
    costPolitical: 22,
    effectKey: 'pension_reform',
    effectValue: 95,
  },
  {
    id: 'pec_desvincula',
    kind: 'PEC',
    title: bi('PEC da Desvinculação Orçamentária', 'Mandatory Floor De-indexation PEC'),
    summary: bi(
      'Flexibiliza pisos constitucionais (saúde/educação) e reduz rigidez do arcabouço, melhora credibilidade fiscal.',
      'Loosens constitutional health/education spending floors and fiscal rigidity; boosts fiscal rule credibility.'
    ),
    monthsDelay: 5,
    chamberRequired: 308,
    senateRequired: 49,
    constitutionalRisk: 28,
    econOrientation: 70,
    socialOrientation: 5,
    regimeOrientation: 0,
    costPolitical: 18,
    effectKey: 'deindex_floors',
    effectValue: 1,
  },
  {
    id: 'pl_tax_prog',
    kind: 'PL',
    title: bi('PL de Tributação de Dividendos / Renda Alta', 'Dividends & Top-Income Tax Bill'),
    summary: bi(
      'Aumenta progressividade (+IR, -Gini, +receita ~R$ 55B), mas provoca fuga de capital e queda de investimento privado.',
      'Raises tax progressivity (+PIT, -Gini, +~R$ 55B rev.), triggers capital flight and lower private investment.'
    ),
    monthsDelay: 3,
    chamberRequired: 257,
    senateRequired: 41,
    constitutionalRisk: 10,
    econOrientation: -65,
    socialOrientation: -35,
    regimeOrientation: 10,
    costPolitical: 10,
    effectKey: 'tax_progressive',
    effectValue: 55,
  },
  {
    id: 'plp_fiscal_tight',
    kind: 'PLP',
    title: bi('PLP de Gatilhos Rígidos no Arcabouço', 'Hard Fiscal Framework Triggers PLP'),
    summary: bi(
      'Reduz teto real de despesas para 1,2%, derruba juros futuros e prêmio de risco, restringe gasto discricionário.',
      'Lowers real spending cap to 1.2%, slashes yield curve and EMBI spread, squeezes discretionary budgets.'
    ),
    monthsDelay: 3,
    chamberRequired: 257,
    senateRequired: 41,
    constitutionalRisk: 8,
    econOrientation: 58,
    socialOrientation: 10,
    regimeOrientation: 10,
    costPolitical: 12,
    effectKey: 'tight_fiscal_rule',
    effectValue: 1.2,
  },
  {
    id: 'pl_mil_pension',
    kind: 'PL',
    title: bi('PL de Reforma da Previdência Militar', 'Military Pension Share Reform'),
    summary: bi(
      'Libera verba de defesa de 75%->64% pessoal para modernização e munição. Risco sério de insatisfação nos quartéis.',
      'Shifts defense personnel share 75%->64% to fund ammo & modernization. High risk of barracks backlash.'
    ),
    monthsDelay: 4,
    chamberRequired: 257,
    senateRequired: 41,
    constitutionalRisk: 10,
    econOrientation: 40,
    socialOrientation: -10,
    regimeOrientation: 20,
    costPolitical: 15,
    effectKey: 'mil_pension_reform',
    effectValue: 11,
  },
  {
    id: 'pl_eu_mercosur',
    kind: 'PL',
    title: bi('Ratificação Acordo UE-Mercosul', 'EU-Mercosur Treaty Ratification'),
    summary: bi(
      'Amplia acesso à UE (+exportações industriais/agro, +IDE), exige queda no desmatamento amazônico.',
      'Expands EU market access (+exports & FDI), requires measurable Amazon deforestation drop.'
    ),
    monthsDelay: 4,
    chamberRequired: 257,
    senateRequired: 41,
    constitutionalRisk: 5,
    econOrientation: 48,
    socialOrientation: -18,
    regimeOrientation: 25,
    costPolitical: 11,
    effectKey: 'ratify_eu_mercosur',
    effectValue: 1,
  },
  {
    id: 'mp_infra_pac',
    kind: 'MP',
    title: bi('MP de Concessões & Energia / Logística', 'Infrastructure & Grid Concessions MP'),
    summary: bi(
      'Acelera ferrovias/portos/reservatórios (+segurança energética e PIB potencial em 12–24 meses).',
      'Fast-tracks rail/ports/grid storage (+energy security and potential GDP over 12–24 months).'
    ),
    monthsDelay: 2,
    chamberRequired: 257,
    senateRequired: 41,
    constitutionalRisk: 8,
    econOrientation: 35,
    socialOrientation: 0,
    regimeOrientation: 5,
    costPolitical: 8,
    effectKey: 'infra_concessions',
    effectValue: 1,
  },
  {
    id: 'mp_anti_crime',
    kind: 'MP',
    title: bi('MP de Combate a Facções & Fronteiras', 'Anti-Cartel & Border Enforcement MP'),
    summary: bi(
      'Fortalece PF/Receita contra lavagem e tráfico nas fronteiras (+controle, reduz crime organizado).',
      'Empowers federal police & customs against cartels and smuggling (+border control, weakens crime).'
    ),
    monthsDelay: 2,
    chamberRequired: 257,
    senateRequired: 41,
    constitutionalRisk: 14,
    econOrientation: 15,
    socialOrientation: 45,
    regimeOrientation: -5,
    costPolitical: 8,
    effectKey: 'anti_crime_bill',
    effectValue: 1,
  },
  {
    id: 'decree_emergency',
    kind: 'DECREE',
    title: bi('Decreto de Emergência / Poderes Especiais', 'Emergency Decree / Special Powers'),
    summary: bi(
      'Ação imediata sem Congresso: amplia poderes executivos e censura, mas arrisca liminar do STF, protestos e sanções dos EUA/UE.',
      'Immediate bypass of Congress: expands executive & censorship powers, risks STF injunction, riots, US/EU sanctions.'
    ),
    monthsDelay: 1,
    chamberRequired: 0,
    senateRequired: 0,
    constitutionalRisk: 68,
    econOrientation: -30,
    socialOrientation: 55,
    regimeOrientation: -85,
    costPolitical: 16,
    effectKey: 'emergency_powers',
    effectValue: 22,
  },
  {
    id: 'decree_media_reg',
    kind: 'DECREE',
    title: bi('Decreto de Controle Informacional / Imprensa', 'Information & Press Control Decree'),
    summary: bi(
      'Restringe imprensa crítica e plataformas digitais (+censura, reduz escândalos visíveis, distorce estatísticas, derruba democracia).',
      'Curbs critical press & digital platforms (+censorship, mutes scandals, distorts stats, lowers democracy score).'
    ),
    monthsDelay: 1,
    chamberRequired: 0,
    senateRequired: 0,
    constitutionalRisk: 62,
    econOrientation: -25,
    socialOrientation: 40,
    regimeOrientation: -75,
    costPolitical: 12,
    effectKey: 'media_control',
    effectValue: 22,
  },
  {
    id: 'decree_praetorian',
    kind: 'DECREE',
    title: bi('Decreto de Guarda Presidencial Especial', 'Presidential Praetorian Guard Decree'),
    summary: bi(
      'Cria tropa lealista paralela (+12k tropas, reduz risco de golpe imediato), mas irrita o Alto Comando do Exército.',
      'Forms parallel loyalist guard (+12k troops, cuts immediate coup risk), angers regular Army High Command.'
    ),
    monthsDelay: 1,
    chamberRequired: 0,
    senateRequired: 0,
    constitutionalRisk: 48,
    econOrientation: -15,
    socialOrientation: 50,
    regimeOrientation: -70,
    costPolitical: 15,
    effectKey: 'create_praetorian',
    effectValue: 12,
  },
  {
    id: 'decree_stf_pack',
    kind: 'DECREE',
    title: bi('PEC / Medida de Aposentadoria Compulsória STF', 'Supreme Court Restructuring Measure'),
    summary: bi(
      'Tenta dobrar o Judiciário (+alinhamento STF, -independência judicial, choque brutal de risco-país e sanções).',
      'Attempts to bend the judiciary (+STF alignment, -judicial independence, massive EMBI shock and sanctions).'
    ),
    monthsDelay: 2,
    chamberRequired: 257,
    senateRequired: 41,
    constitutionalRisk: 78,
    econOrientation: -35,
    socialOrientation: 35,
    regimeOrientation: -90,
    costPolitical: 24,
    effectKey: 'pack_stf',
    effectValue: 1,
  },
  {
    id: 'pl_brics_local',
    kind: 'PL',
    title: bi('Acordo de Liquidação Comercial em Moeda Local (BRICS+)', 'BRICS+ Local-Currency Trade Settlement'),
    summary: bi(
      'Aumenta relação com China/Índia/Rússia e reduz vulnerabilidade parcial ao dólar, porém irrita Washington.',
      'Deepens China/India/Russia ties and hedges USD dependency, provokes Washington friction.'
    ),
    monthsDelay: 3,
    chamberRequired: 257,
    senateRequired: 41,
    constitutionalRisk: 6,
    econOrientation: -25,
    socialOrientation: -10,
    regimeOrientation: -15,
    costPolitical: 9,
    effectKey: 'brics_currency',
    effectValue: 1,
  },
];

export interface SpendingFieldMeta {
  key: keyof import('../sim/types').SpendingPlan;
  alias: string;
  label: BiText;
  mandatoryFloorFactor: number; // minimum share of current baseline allowed without rupture
  description: BiText;
}

export const SPENDING_FIELDS: SpendingFieldMeta[] = [
  {
    key: 'pensions',
    alias: 'pensions',
    label: bi('Previdência (INSS/RPPS)', 'Pensions (INSS/Civil)'),
    mandatoryFloorFactor: 0.96,
    description: bi('Obrigatório — só cai com PEC previdenciária', 'Mandatory — requires pension PEC'),
  },
  {
    key: 'payroll',
    alias: 'payroll',
    label: bi('Folha Federal Ativa', 'Federal Active Payroll'),
    mandatoryFloorFactor: 0.94,
    description: bi('Rígido — cortes exigem reforma administrativa', 'Rigid — cuts require admin reform'),
  },
  {
    key: 'health',
    alias: 'health',
    label: bi('Saúde (SUS)', 'Public Health (SUS)'),
    mandatoryFloorFactor: 0.92,
    description: bi('Piso constitucional vinculado à receita', 'Constitutional floor tied to revenue'),
  },
  {
    key: 'education',
    alias: 'education',
    label: bi('Educação', 'Public Education'),
    mandatoryFloorFactor: 0.92,
    description: bi('Piso constitucional vinculado à receita', 'Constitutional floor tied to revenue'),
  },
  {
    key: 'socialAssistance',
    alias: 'social',
    label: bi('Bolsa Família & BPC', 'Bolsa Família & Welfare'),
    mandatoryFloorFactor: 0.78,
    description: bi('Impacto imediato em pobreza, Gini e aprovação', 'Immediate poverty, Gini & approval effect'),
  },
  {
    key: 'defense',
    alias: 'defense',
    label: bi('Defesa / Forças Armadas', 'Defense / Armed Forces'),
    mandatoryFloorFactor: 0.80,
    description: bi('~75% consumido por pessoal/inativos; restante munição/PROSUB', '~75% consumed by payroll/pensions'),
  },
  {
    key: 'publicInvestment',
    alias: 'infra',
    label: bi('Investimento Público / Infra', 'Public Investment / Infra'),
    mandatoryFloorFactor: 0.35,
    description: bi('Eleva PIB potencial e energia com defasagem', 'Raises potential GDP & grid with lag'),
  },
  {
    key: 'securityIntel',
    alias: 'intel',
    label: bi('Segurança Federal & ABIN', 'Federal Security & Intel'),
    mandatoryFloorFactor: 0.60,
    description: bi('Reduz névoa sobre conspirações, crime e terrorismo', 'Reduces plot fog, crime & terror risk'),
  },
  {
    key: 'subsidies',
    alias: 'subsidies',
    label: bi('Subsídios (Agro/Indústria)', 'Subsidies (Agro/Industry)'),
    mandatoryFloorFactor: 0.40,
    description: bi('Agrada elites, porém pesa no fiscal', 'Pleases elites, weighs on primary balance'),
  },
  {
    key: 'emendas',
    alias: 'emendas',
    label: bi('Emendas Parlamentares', 'Congressional Earmarks'),
    mandatoryFloorFactor: 0.30,
    description: bi('Compra lealdade do Centrão, eleva corrupção', 'Buys Centrão loyalty, raises corruption'),
  },
  {
    key: 'discretionaryOps',
    alias: 'ops',
    label: bi('Custeio Discricionário', 'Discretionary Operations'),
    mandatoryFloorFactor: 0.45,
    description: bi('Operação dos ministérios; corte excessivo gera paralisia', 'Agency ops; deep cuts cause paralysis'),
  },
];
