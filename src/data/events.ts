import { bi } from '../i18n/strings';
import type { ActiveEvent, GameState } from '../sim/types';

export interface EventTemplate {
  id: string;
  cooldownMonths: number;
  weight: number;
  condition: (s: GameState) => boolean;
  build: (s: GameState) => ActiveEvent;
}

export const EVENT_TEMPLATES: EventTemplate[] = [
  {
    id: 'fiscal_framework_panic',
    cooldownMonths: 10,
    weight: 4,
    condition: (s) => s.fiscal.primaryBalancePctGdp < -0.9 || s.fiscal.grossDebtPctGdp > 84.5,
    build: (s) => ({
      templateId: 'fiscal_framework_panic',
      title: bi('TEMPESTADE NA CURVA DE JUROS', 'YIELD CURVE SELLOFF & FISCAL PANIC'),
      category: 'FISC',
      severity: 3,
      source: bi('MESA TESOURO / ANBIMA', 'TREASURY DESK / ANBIMA'),
      issuedTurn: s.turn,
      body: bi(
        `Com dívida bruta em ${s.fiscal.grossDebtPctGdp.toFixed(1)}% do PIB e déficit primário em ${s.fiscal.primaryBalancePctGdp.toFixed(2)}%, fundos exigem prêmio recorde no leilão de NTN-B e dólar dispara.`,
        `With gross debt at ${s.fiscal.grossDebtPctGdp.toFixed(1)}% of GDP and primary balance at ${s.fiscal.primaryBalancePctGdp.toFixed(2)}%, bond funds demand record NTN-B yields and USD/BRL spikes.`
      ),
      choices: [
        {
          id: 'contingency',
          label: bi('Contingenciar R$ 35B e reafirmar meta fiscal', 'Freeze R$ 35B discretionary & affirm rule'),
          summary: bi('+Credibilidade fiscal, -EMBI, porém reduz investimento e irrita base.', '+Fiscal credibility, -EMBI; hits capex and left base.'),
          riskTag: 'MOD',
        },
        {
          id: 'tax_package',
          label: bi('Anunciar pacote de receitas (IOF + isenções)', 'Announce revenue package (IOF + exemptions)'),
          summary: bi('Alivia primário, porém eleva atrito com Congresso e inflação.', 'Helps primary balance, strains Congress and CPI.'),
          riskTag: 'MOD',
        },
        {
          id: 'defy_market',
          label: bi('Confrontar o mercado e manter gastos', 'Defy bond vigilantes & keep spending'),
          summary: bi('Preserva base popular no curto prazo; forte choque de câmbio e EMBI.', 'Protects base short term; steep FX and EMBI shock.'),
          riskTag: 'HIGH',
        },
      ],
    }),
  },
  {
    id: 'trucker_strike',
    cooldownMonths: 14,
    weight: 3,
    condition: (s) => s.macro.inflationAnnual > 5.0 || s.global.commodityPrices.brentOil > 84 || s.politics.protestIntensity > 38,
    build: (s) => ({
      templateId: 'trucker_strike',
      title: bi('AMEAÇA DE GREVE DOS CAMINHONEIROS', 'NATIONWIDE TRUCKERS STRIKE THREAT'),
      category: 'POL',
      severity: 3,
      source: bi('MIN. TRANSPORTES / PRF', 'TRANSPORT MINISTRY / PRF'),
      issuedTurn: s.turn,
      body: bi(
        'Bloqueios parciais nas BR-116, BR-101 e corredores de soja ameaçam desabastecer grandes centros em 72h. Brent e inflação de alimentos pressionam fretes.',
        'Partial blockades on BR-116, BR-101 and soy corridors threaten urban shortages within 72h. Fuel costs and food CPI squeeze haulers.'
      ),
      choices: [
        {
          id: 'diesel_subsidy',
          label: bi('Subsidiar diesel emergencialmente (R$ 22B)', 'Emergency diesel subsidy (R$ 22B)'),
          summary: bi('Encerra greve e reduz CPI de alimentos, porém agrava déficit.', 'Ends strike & cools food CPI; widens deficit.'),
          riskTag: 'MOD',
        },
        {
          id: 'negotiate_table',
          label: bi('Mesa de negociação + piso de frete moderado', 'Negotiate freight floor compromise'),
          summary: bi('Custo fiscal baixo, risco de greve persistir por mais 1–2 meses.', 'Low fiscal cost; strike may linger 1–2 months.'),
          riskTag: 'LOW',
        },
        {
          id: 'send_prf',
          label: bi('Operação policial para desbloqueio forçado', 'Deploy federal police to clear roads'),
          summary: bi('Preserva Tesouro, porém escala polarização, tumultos e repressão.', 'Spares Treasury; raises riots, polarization & backlash.'),
          riskTag: 'HIGH',
        },
      ],
    }),
  },
  {
    id: 'stf_clash',
    cooldownMonths: 10,
    weight: 3,
    condition: (s) => s.politics.emergencyPowers > 18 || s.politics.ruleOfLaw < 60,
    build: (s) => ({
      templateId: 'stf_clash',
      title: bi('LIMINAR DO STF CONTRA ATOS DO EXECUTIVO', 'SUPREME COURT INJUNCTION VS EXECUTIVE'),
      category: 'POL',
      severity: 3,
      source: bi('GABINETE STF / AGU', 'SUPREME COURT / SOLICITOR GENERAL'),
      issuedTurn: s.turn,
      body: bi(
        'Por 8x3, o Supremo suspende decretos recentes e abre inquérito sobre abuso de poder executivo e uso da ABIN.',
        'By 8–3, the Supreme Court freezes recent executive decrees and opens an inquiry into abuse of power and ABIN surveillance.'
      ),
      choices: [
        {
          id: 'comply',
          label: bi('Acatar decisão e recuar temporariamente', 'Comply and step back temporarily'),
          summary: bi('Restaura estabilidade institucional e alivia sanções; perde capital.', 'Restores rule of law & eases sanctions; loses capital.'),
          riskTag: 'LOW',
        },
        {
          id: 'negotiate_senate',
          label: bi('Articular mediação via Presidente do Senado', 'Broker compromise via Senate Speaker'),
          summary: bi('Desescalada parcial; custa emendas e lealdade do Centrão.', 'Partial de-escalation; costs pork and coalition capital.'),
          riskTag: 'MOD',
        },
        {
          id: 'ignore_court',
          label: bi('Ignorar liminar e decretar sigilo/exceção', 'Defy ruling and invoke exception clause'),
          summary: bi('Ruptura constitucional severa: salto em risco de golpe, sanções e fuga.', 'Severe constitutional rupture: coup, sanctions & flight spike.'),
          riskTag: 'EXTREME',
        },
      ],
    }),
  },
  {
    id: 'amazon_eu_tariff',
    cooldownMonths: 12,
    weight: 3,
    condition: (s) => s.politics.regions.find((r) => r.id === 'north')!.deforestationRate > 44,
    build: (s) => ({
      templateId: 'amazon_eu_tariff',
      title: bi('ALERTA DE DESMATAMENTO & RETALIAÇÃO EUROPEIA', 'AMAZON DEFORESTATION & EU EUDR RETALIATION'),
      category: 'DIPL',
      severity: 2,
      source: bi('ITAMARATY / BRUXELAS', 'FOREIGN MINISTRY / BRUSSELS'),
      issuedTurn: s.turn,
      body: bi(
        'Satélites europeus registram salto no desmatamento na Amazônia Legal. Bruxelas ameaça travar carne/soja e congelar conversas do acordo UE-Mercosul.',
        'European satellite monitoring flags surging Legal Amazon clearing. Brussels threatens beef/soy blocks and freezes EU-Mercosur talks.'
      ),
      choices: [
        {
          id: 'enforce_ibama',
          label: bi('Força-tarefa IBAMA/Exército contra garimpo (-R$ 10B)', 'IBAMA/Army enforcement surge (R$ 10B)'),
          summary: bi('Agrada UE e baixa desmatamento; irrita bancada ruralista.', 'Pleases EU & cuts clearing; angers agro caucus.'),
          riskTag: 'MOD',
        },
        {
          id: 'pivot_china',
          label: bi('Rejeitar pressão europeia e reforçar rota asiática', 'Reject EU pressure & pivot to Asia'),
          summary: bi('Agrada agro e China; tarifas da UE sobem e imagem cai.', 'Pleases agro & China; EU tariffs rise, image drops.'),
          riskTag: 'MOD',
        },
      ],
    }),
  },
  {
    id: 'us_tariff_shock',
    cooldownMonths: 14,
    weight: 3,
    condition: (s) => {
      const usa = s.actors.find((a) => a.id === 'USA')!;
      const chn = s.actors.find((a) => a.id === 'CHN')!;
      return usa.relation < 10 || chn.relation > 52 || s.global.bricsLocalCurrency;
    },
    build: (s) => ({
      templateId: 'us_tariff_shock',
      title: bi('PACOTE TARIFÁRIO DE WASHINGTON', 'WASHINGTON TARIFF & SANCTIONS WARNING'),
      category: 'DIPL',
      severity: 3,
      source: bi('EMBAIXADA EM WASHINGTON', 'EMBASSY IN WASHINGTON DC'),
      issuedTurn: s.turn,
      body: bi(
        'O Departamento de Comércio dos EUA ameaça impor tarifas adicionais sobre aço, etanol e aeronaves devido ao alinhamento geopolítico e atritos comerciais.',
        'US Commerce Dept. threatens extra tariffs on Brazilian steel, ethanol and aerospace over geopolitical alignment and trade friction.'
      ),
      choices: [
        {
          id: 'concessions',
          label: bi('Fazer concessões comerciais e reabrir diálogo', 'Offer trade concessions & mend ties'),
          summary: bi('+Relação EUA, evita tarifas, porém gera ruído com China/BRICS.', '+US ties, avoids tariffs; friction with China/BRICS.'),
          riskTag: 'LOW',
        },
        {
          id: 'retaliate',
          label: bi('Retaliação simétrica + queixa na OMC', 'Reciprocal tariffs + WTO dispute'),
          summary: bi('Fortalece nacionalismo, porém sobe inflação de importados e EMBI.', 'Boosts nationalism; raises import CPI and EMBI.'),
          riskTag: 'HIGH',
        },
        {
          id: 'hedging',
          label: bi('Manter neutralidade ativa via G20/Índia', 'Active non-alignment hedging via G20'),
          summary: bi('Impacto moderado em ambos os lados; preserva margem estratégica.', 'Moderate friction on both sides; preserves hedging.'),
          riskTag: 'MOD',
        },
      ],
    }),
  },
  {
    id: 'corruption_dossier',
    cooldownMonths: 9,
    weight: 3,
    condition: (s) => s.politics.corruptionIndex > 48 && !s.politics.activeScandal,
    build: (s) => ({
      templateId: 'corruption_dossier',
      title: bi('VAZAMENTO: DOSSIÊ DE EMENDAS & PROPINA', 'LEAK: EARMARKS & KICKBACK DOSSIER'),
      category: 'POL',
      severity: 3,
      source: bi('IMPRENSA INVESTIGATIVA / PF', 'INVESTIGATIVE PRESS / PF'),
      issuedTurn: s.turn,
      body: bi(
        'Reportagem revela esquema bilionário de desvios em emendas parlamentares e contratos de ministérios-chave da coalizão.',
        'Investigative outlets expose a multi-billion kickback ring involving congressional earmarks and core coalition ministries.'
      ),
      choices: [
        {
          id: 'full_pf',
          label: bi('Dar autonomia total à PF e demitir envolvidos', 'Back full PF probe & dismiss implicated'),
          summary: bi('Protege integridade e aprovação moral, mas derruba apoio no Centrão.', 'Protects integrity & approval; slashes Centrão loyalty.'),
          riskTag: 'MOD',
        },
        {
          id: 'suppress',
          label: bi('Pressionar abafamento e troca no comando', 'Pressure cover-up & swap police leadership'),
          summary: bi('Segura coalizão, porém explode corrupção, STF e risco de escândalo maior.', 'Holds coalition; spikes corruption, STF & blowback.'),
          riskTag: 'HIGH',
        },
        {
          id: 'censor_press',
          label: bi('Censurar reportagem e alegar segurança nacional', 'Censor outlet under national security pretext'),
          summary: bi('Abafa rumor imediato; derruba liberdade de imprensa e atrai sanções.', 'Mutes immediate noise; crushes press freedom & draws sanctions.'),
          riskTag: 'EXTREME',
        },
      ],
    }),
  },
  {
    id: 'hydro_drought',
    cooldownMonths: 15,
    weight: 2,
    condition: (s) => s.macro.energySecurity < 80,
    build: (s) => ({
      templateId: 'hydro_drought',
      title: bi('CRISE HÍDRICA & BANDEIRA VERMELHA', 'HYDROELECTRIC DROUGHT & GRID WARNING'),
      category: 'MKT',
      severity: 2,
      source: bi('ONS / MIN. MINAS E ENERGIA', 'GRID OPERATOR (ONS) / MME'),
      issuedTurn: s.turn,
      body: bi(
        'Reservatórios do Sudeste/Centro-Oeste caem abaixo do esperado. Acionamento de termelétricas eleva tarifa elétrica e pressiona indústria.',
        'Southeast/Center-West reservoirs dip below forecast. Thermal dispatch raises electricity tariffs and squeezes industrial margins.'
      ),
      choices: [
        {
          id: 'emergency_grid',
          label: bi('Pacote emergencial de energia/solar (R$ 18B)', 'Emergency grid/thermal-solar package (R$ 18B)'),
          summary: bi('Restaura margem energética e segura IPCA futuro.', 'Restores energy margin & anchors future CPI.'),
          riskTag: 'LOW',
        },
        {
          id: 'rationing_pass',
          label: bi('Repassar tarifa ao consumidor e pedir economia', 'Pass tariff through & urge conservation'),
          summary: bi('Poupa o Tesouro, porém aumenta IPCA e irrita indústria/famílias.', 'Saves Treasury; hikes CPI and frustrates households.'),
          riskTag: 'MOD',
        },
      ],
    }),
  },
  {
    id: 'general_manifesto',
    cooldownMonths: 12,
    weight: 3,
    condition: (s) => s.military.armyLoyalty < 58 || s.politics.coupRisk > 18,
    build: (s) => ({
      templateId: 'general_manifesto',
      title: bi('MANIFESTO VELADO NO ALTO COMANDO', 'LEAKED BARRACKS MANIFESTO'),
      category: 'MIL',
      severity: 3,
      source: bi('ABIN — CANAL INTERNO', 'ABIN — INTERNAL CHANNEL'),
      issuedTurn: s.turn,
      body: bi(
        'Generais da reserva e oficiais da ativa circulam nota cobrando "ordem institucional", reajuste salarial e fim da interferência política nos quartéis.',
        'Retired generals and active officers circulate a memo demanding "institutional order", pay hikes, and an end to political meddling.'
      ),
      choices: [
        {
          id: 'appease_mil',
          label: bi('Conceder reajuste e fundos para defesa (R$ 16B)', 'Grant pay/equipment package (R$ 16B)'),
          summary: bi('Reduz risco de golpe imediato; pressiona fiscal e empodera caserna.', 'Lowers immediate coup risk; strains budget & empowers brass.'),
          riskTag: 'MOD',
        },
        {
          id: 'purge_leaders',
          label: bi('Exonerar comandantes e promover lealistas', 'Dismiss commanders & promote loyalists'),
          summary: bi('Testa autoridade: pode neutralizar complô OU disparar tentativa de golpe.', 'High stakes: may crush plot OR trigger coup backlash.'),
          riskTag: 'EXTREME',
        },
        {
          id: 'constitutional_front',
          label: bi('Convocar STF, Congresso e mídia em frente civil', 'Convene civil front with STF & Congress'),
          summary: bi('Reforça legitimidade democrática e pressiona oficiais golpistas.', 'Raises democratic deterrent against rogue officers.'),
          riskTag: 'LOW',
        },
      ],
    }),
  },
  {
    id: 'crime_uprising',
    cooldownMonths: 11,
    weight: 3,
    condition: (s) => s.security.organizedCrimePower > 62,
    build: (s) => ({
      templateId: 'crime_uprising',
      title: bi('REBELIÃO COORDENADA & ATAQUES DE FACÇÕES', 'COORDINATED CARTEL PRISON & CITY ATTACKS'),
      category: 'SEC',
      severity: 3,
      source: bi('MIN. JUSTIÇA / SISFRON', 'JUSTICE MINISTRY / INTEL'),
      issuedTurn: s.turn,
      body: bi(
        'Facções criminosas paralisam transporte em capitais do Sudeste e Norte e disputam rotas na fronteira amazônica após operação federal.',
        'Organized crime factions halt transit across Southeast and North hubs and clash over Amazon smuggling corridors.'
      ),
      choices: [
        {
          id: 'glo_operation',
          label: bi('Decretar GLO e deslocar Exército', 'Authorize GLO & deploy Army'),
          summary: bi('Contém crise rapidamente, porém eleva custos, baixas e poder militar.', 'Restores order fast; adds casualties & military leverage.'),
          riskTag: 'HIGH',
        },
        {
          id: 'intel_choke',
          label: bi('Asfixia financeira via COAF/PF (lento, cirúrgico)', 'Financial chokehold via FIU/PF (slow, surgical)'),
          summary: bi('Baixo dano colateral, reduz crime estrutural com atraso.', 'Low blowback, weakens cartel core over time.'),
          riskTag: 'LOW',
        },
      ],
    }),
  },
  {
    id: 'terror_cell_alert',
    cooldownMonths: 14,
    weight: 2,
    condition: (s) => s.security.terrorThreat > 22 || s.security.radicalization > 45,
    build: (s) => ({
      templateId: 'terror_cell_alert',
      title: bi('ALERTA ABIN: CÉLULA EXTREMISTA INTERCEPTADA', 'ABIN ALERT: EXTREMIST CELL INTERCEPTED'),
      category: 'SEC',
      severity: 3,
      source: bi('ABIN — CONTRA-TERRORISMO', 'ABIN — COUNTER-TERRORISM'),
      issuedTurn: s.turn,
      body: bi(
        'Comunicações criptografadas indicam célula armada planejando sabotagem de subestação elétrica e atentado contra autoridade pública.',
        'Encrypted chatter flags an armed cell plotting grid sabotage and a targeted attack against a public official.'
      ),
      choices: [
        {
          id: 'raid_cell',
          label: bi('Incursão cirúrgica imediata', 'Immediate surgical raid'),
          summary: bi('Alta chance de desmantelar célula; risco moderado de radicalização.', 'High disrupt chance; modest blowback risk.'),
          riskTag: 'MOD',
        },
        {
          id: 'expand_surveillance',
          label: bi('Ampliar vigilância em massa e infiltração', 'Expand mass surveillance & infiltration'),
          summary: bi('Reduz ameaça a prazo, mas derruba liberdades civis e privacidade.', 'Lowers threat over time; hurts civil liberties.'),
          riskTag: 'HIGH',
        },
        {
          id: 'deradical_campaign',
          label: bi('Desradicalização pública + ação policial restrita', 'Public deradicalization + narrow arrest'),
          summary: bi('Alivia polarização e recrutamento, porém deixa risco residual.', 'Eases polarization & recruitment; residual risk remains.'),
          riskTag: 'LOW',
        },
      ],
    }),
  },
  {
    id: 'china_soy_slowdown',
    cooldownMonths: 14,
    weight: 2,
    condition: (s) => s.turn >= 2,
    build: (s) => ({
      templateId: 'china_soy_slowdown',
      title: bi('CHOQUE IMOBILIÁRIO NA CHINA: MINÉRIO & SOJA', 'CHINA SLOWDOWN: IRON ORE & SOY SHOCK'),
      category: 'INTL',
      severity: 2,
      source: bi('PEQUIM / DESK COMMODITIES', 'BEIJING / COMMODITIES DESK'),
      issuedTurn: s.turn,
      body: bi(
        'Revisão baixista na construção civil chinesa derruba cotações de minério de ferro (-14%) e desacelera embarques de soja.',
        'A renewed downturn in Chinese construction knocks iron ore (-14%) and softens soybean import volumes.'
      ),
      choices: [
        {
          id: 'diversify',
          label: bi('Acelerar diversificação comercial (Índia/Oriente Médio)', 'Accelerate export diversification (India/MENA)'),
          summary: bi('Reduz dependência estrutural chinesa em 6–12 meses.', 'Cuts China exposure over 6–12 months.'),
          riskTag: 'LOW',
        },
        {
          id: 'china_credit',
          label: bi('Negociar linha de crédito / swap com Pequim', 'Negotiate credit swap line with Beijing'),
          summary: bi('Sustenta reservas e câmbio agora; eleva atrito com Washington.', 'Bolsters reserves & FX now; friction with US.'),
          riskTag: 'MOD',
        },
      ],
    }),
  },
  {
    id: 'border_spillover',
    cooldownMonths: 16,
    weight: 2,
    condition: (s) => s.turn >= 3,
    build: (s) => ({
      templateId: 'border_spillover',
      title: bi('INCIDENTE ARMADO NA FRONTEIRA NORTE', 'NORTHERN BORDER ARMED SPILLOVER'),
      category: 'MIL',
      severity: 3,
      source: bi('COMANDO MILITAR DA AMAZÔNIA', 'AMAZON MILITARY COMMAND'),
      issuedTurn: s.turn,
      body: bi(
        'Grupos armados transfronteiriços e garimpeiros invadem área indígena e trocam tiros com patrulha do Exército em Roraima.',
        'Cross-border armed elements and illegal miners breach indigenous territory and exchange fire with an Army patrol.'
      ),
      choices: [
        {
          id: 'reinforce_amazon',
          label: bi('Reforçar teatro amazônico (+12k tropas, munição)', 'Reinforce Amazon theater (+12k troops, ammo)'),
          summary: bi('Reafirma soberania e estabiliza fronteira; consome combustível e logística.', 'Asserts sovereignty; burns fuel, ammo & logistics.'),
          riskTag: 'MOD',
        },
        {
          id: 'diplomatic_otca',
          label: bi('Pressão diplomática via OTCA/Vizinhos', 'Diplomatic escalation via OTCA/Neighbors'),
          summary: bi('Preserva orçamento e imagem ONU; resolução lenta.', 'Spares budget & UN standing; slow resolution.'),
          riskTag: 'LOW',
        },
      ],
    }),
  },
];
