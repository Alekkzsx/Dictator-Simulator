import { bi } from '../i18n/strings';
import type { BiText } from '../sim/types';

export interface AuditSection {
  title: BiText;
  items: BiText[];
}

export const MODEL_AUDIT_SECTIONS: AuditSection[] = [
  {
    title: bi('1. BASELINE CALIBRADO (BRASIL JAN/2026)', '1. CALIBRATED BASELINE (BRAZIL JAN 2026)'),
    items: [
      bi(
        'PIB Nominal: R$ 12,75 trilhões | População: 212,8 mi | Gini: 0,508 (IBGE / Banco Mundial)',
        'Nominal GDP: R$ 12.75T | Population: 212.8M | Gini: 0.508 (IBGE / World Bank)'
      ),
      bi(
        'Macro: Selic 13,25% | IPCA 4,5% | Meta 3,0% | Desemprego 5,8% | USD/BRL 5,55 | Reservas US$ 345B (BCB / Focus / FMI)',
        'Macro: Selic 13.25% | CPI 4.5% | Target 3.0% | Unemployment 5.8% | USD/BRL 5.55 | Reserves $345B (BCB / IMF)'
      ),
      bi(
        'Fiscal: Dívida Bruta 80,0% PIB | Primário -0,5% PIB | Nominal ~-9,4% PIB | Carga tributária geral 32,4% PIB (Tesouro / LOA)',
        'Fiscal: Gross Debt 80.0% GDP | Primary -0.5% GDP | Nominal ~-9.4% GDP | Tax Burden 32.4% GDP (Treasury / LOA)'
      ),
      bi(
        'Comércio: Exportações US$ 348,7B | Importações US$ 280,4B | Saldo +US$ 68,3B | China ~28,7%, UE ~14,5%, EUA ~10,9%, Arg ~5,2% (MDIC)',
        'Trade: Exports $348.7B | Imports $280.4B | Surplus +$68.3B | China ~28.7%, EU ~14.5%, US ~10.9%, Arg ~5.2% (MDIC)'
      ),
      bi(
        'Instituições: 513 Deputados Federais e 81 Senadores agrupados em 6 blocos programáticos/transacionais; Defesa ~360k ativos com ~75,5% pessoal/inativos.',
        'Institutions: 513 Deputies & 81 Senators grouped into 6 blocs; Defense ~360k active with ~75.5% payroll/pensions share.'
      ),
    ],
  },
  {
    title: bi('2. EQUAÇÕES MACRO & STOCK-FLOW', '2. MACRO & STOCK-FLOW EQUATIONS'),
    items: [
      bi(
        'Curva de Phillips: π_t = 0.52·π_inércia + 0.30·π_esperada + 0.42·hiato + 0.095·ΔFX_anual + choques(alimentos, energia, impostos, monetização).',
        'Phillips Curve: π_t = 0.52·π_inertia + 0.30·π_exp + 0.42·gap + 0.095·ΔFX_ann + shocks(food, energy, tax, monetization).'
      ),
      bi(
        'Regra de Taylor (BCopom autônomo): i* = r_neutro + π_meta + 1.55·(π_esp - π_meta) + 0.5·hiato + choque_EMBI. Cortar autonomia desancora expectativas!',
        'Taylor Rule (Autonomous CB): i* = r_neutral + π_target + 1.55·(π_exp - π_target) + 0.5·gap + EMBI_shock. Eroding CB autonomy de-anchors expectations!'
      ),
      bi(
        'Rolagem Real da Dívida (DPF): 45% LFT (pós-fixada Selic), 28% NTN-B (IPCA+), 22% Prefixada (maturidade 4,1a), 5% Cambial. Não há "dinheiro mágico".',
        'Real Debt Rollover (DPF): 45% floating Selic (LFT), 28% CPI-linked (NTN-B), 22% fixed (4.1y maturity), 5% FX. Zero magic money.'
      ),
      bi(
        'Multiplicador Fiscal Dependente de Ciclo: 0.72 em recessão (hiato < -1%), 0.42 normal, 0.18 em superaquecimento (hiato > +1.5%).',
        'State-Dependent Fiscal Multiplier: 0.72 in recession (gap < -1%), 0.42 normal, 0.18 overheating (gap > +1.5%).'
      ),
      bi(
        'Câmbio (UIP ajustado por risco): responde a carry real (Selic - FedFunds - EMBI), termos de troca (soja/minério/Brent), fuga de capitais e intervenção real em reservas.',
        'FX (Risk-Adjusted UIP): driven by real carry (Selic - FedFunds - EMBI), terms of trade (soy/iron/Brent), capital flight, and real reserve sales.'
      ),
    ],
  },
  {
    title: bi('3. TEORIA DO SELETORATO, NÉVOA & SEGURANÇA', '3. SELECTORATE, FOG OF WAR & SECURITY'),
    items: [
      bi(
        'Seletorato (Bueno de Mesquita): S (eleitorado) e W (coalizão vencedora). Sob censura e repressão, assessores distorcem relatórios oficiais (névoa estatística!).',
        'Selectorate (Bueno de Mesquita): S (selectorate) & W (winning coalition). Under censorship & repression, advisors flatter official stats (statistical fog!).'
      ),
      bi(
        'Conspirações Internas: 12 autoridades (ministros, comandantes, STF, Câmara/Senado, ABIN, oligarcas) tramam autonomamente (rumor -> vazamento -> rede -> golpe/atentado).',
        'Elite Plots: 12 power brokers (ministers, brass, Court, speakers, intel, moguls) plot autonomously (grumble -> leak -> network -> coup/assassination).'
      ),
      bi(
        'Blowback Securitário: repressão > 35 alimenta radicalização, células extremistas e insurgência armada; Guarda Pretoriana reduz golpe imediato, mas irrita Exército regular e reduz eficácia em combate.',
        'Security Blowback: repression > 35 fuels radicalization, extremist cells & insurgency; Praetorian Guard lowers immediate coup risk but angers regular Army and hurts combat efficiency.'
      ),
    ],
  },
  {
    title: bi('4. DETERMINISMO & LIMITES ASSUMIDOS', '4. DETERMINISM & KNOWN SIMPLIFICATIONS'),
    items: [
      bi(
        'PRNG Mulberry32 determinístico: mesma seed + mesmas ações = trajetória idêntica bit-a-bit. Zero LLM, 100% local e auditável.',
        'Deterministic Mulberry32 PRNG: same seed + same actions = bit-identical trajectory. Zero LLM, 100% local & auditable.'
      ),
      bi(
        'Simplificação explícita do protótipo: governos estaduais/municipais entram agregados (+13,9% carga tributária) e nomes dos 12 atores são arquétipos ficcionais para permitir ambos os cenários sem caricatura.',
        'Explicit MVP abstraction: states/municipalities are aggregated (+13.9% tax wedge) and the 12 broker names are fictional archetypes suitable for both scenarios.'
      ),
      bi(
        'Próxima expansão arquitetural: motor multi-país completo (~195 soberanias com matriz bilateral de comércio) e módulos setoriais de indústria/energia/agronegócio.',
        'Planned architectural expansion: full multi-country engine (~195 sovereigns with bilateral trade matrix) plus granular industry/energy/agro modules.'
      ),
    ],
  },
];
