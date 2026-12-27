export type Locale = 'pt' | 'en';

export interface BiText {
  pt: string;
  en: string;
}

export type ScenarioId = 'br_coalition_2026' | 'br_exception_2026';

export type RegimeType =
  | 'FULL_DEMOCRACY'
  | 'FLAWED_DEMOCRACY'
  | 'HYBRID_REGIME'
  | 'COMPETITIVE_AUTOCRACY'
  | 'PERSONALIST_AUTOCRACY'
  | 'MILITARY_JUNTA';

export type SocialState =
  | 'PEACE'
  | 'UNREST'
  | 'GENERAL_STRIKE'
  | 'RIOTS'
  | 'INSURGENCY'
  | 'CIVIL_WAR'
  | 'COLLAPSED';

export type LogCategory =
  | 'SYS'
  | 'MKT'
  | 'FISC'
  | 'POL'
  | 'VOTE'
  | 'SEC'
  | 'INTL'
  | 'DIPL'
  | 'MIL'
  | 'CULT'
  | 'CRIT'
  | 'CMD';

export interface LogEntry {
  id: number;
  turn: number;
  year: number;
  month: number;
  category: LogCategory;
  severity: 1 | 2 | 3;
  text: BiText;
}

export interface MacroHistory {
  gdpGrowth: number[];
  inflation: number[];
  selic: number[];
  fx: number[];
  debtGdp: number[];
  primaryGdp: number[];
  approval: number[];
  coupRisk: number[];
  embi: number[];
  reserves: number[];
}

export interface MacroState {
  gdpNominalBrl: number; // Annualized BRL billions (e.g. 12750 = R$ 12.75T)
  gdpRealIndex: number; // Baseline 100.0
  gdpGrowthAnnual: number; // % YoY
  potentialGrowthAnnual: number; // % YoY
  outputGap: number; // % (actual - potential)
  inflationAnnual: number; // % 12m trailing
  inflationMonthly: number; // % MoM
  inflationExpectations: number; // % 12m forward
  inflationInertia: number; // % sticky baseline
  coreInflation: number; // %
  selicRate: number; // % p.a.
  neutralRealRate: number; // % p.a.
  inflationTarget: number; // % p.a.
  bcbIndependence: number; // 0..100
  bcbPressureMonths: number;
  fxUsdBrl: number; // BRL per 1 USD
  fxInterventionMonthlyUsdB: number; // USD billions/month sold (+) or bought (-)
  termsOfTradeIndex: number; // Baseline 100
  unemployment: number; // %
  informality: number; // %
  realWageGrowth: number; // % YoY
  productivityGrowth: number; // % YoY
  gini: number; // 0..1
  populationM: number; // millions
  exportsUsdB: number; // annualized USD billions
  importsUsdB: number; // annualized USD billions
  tradeBalanceUsdB: number; // annualized USD billions
  currentAccountPctGdp: number; // %
  fdiUsdB: number; // annualized USD billions
  reservesUsdB: number; // stock USD billions
  embiBps: number; // sovereign risk spread bps
  sovereignRating: string; // e.g. 'BB', 'BB+', 'BBB-', 'B-', 'D'
  creditSpread: number; // private lending spread over Selic
  investmentPctGdp: number; // %
  consumptionPctGdp: number; // %
  capitalFlightMonthlyUsdB: number; // USD billions/month
  energySecurity: number; // 0..100 (hydro reservoirs + grid margin)
  foodPriceShock: number; // annualized pp contribution
  commodityShock: number; // annualized pp contribution
  history: MacroHistory;
}

export interface TaxRates {
  consumption: number; // % effective indirect tax wedge
  income: number; // % effective PIT
  corporate: number; // % effective CIT
  payroll: number; // % effective payroll contribution
  financial: number; // % IOF/financial transaction levy
  exportDuty: number; // % commodity export tariff
}

export interface SpendingPlan {
  pensions: number; // INSS + civil service pensions (mandatory)
  payroll: number; // Active federal personnel (mandatory-rigid)
  health: number; // SUS constitutional floor
  education: number; // Constitutional floor
  socialAssistance: number; // Bolsa Família + BPC
  defense: number; // Core defense (incl. ~75% personnel/pensions)
  publicInvestment: number; // Infrastructure / capex
  securityIntel: number; // PF, ABIN, border & federal security
  subsidies: number; // Agro, industry, energy subsidies
  emendas: number; // Congressional pork/budget amendments
  discretionaryOps: number; // General government running costs
}

export interface DebtComposition {
  selicFloating: number; // LFT share (0..1)
  inflationLinked: number; // NTN-B share (0..1)
  fixedRate: number; // LTN/NTN-F share (0..1)
  fxLinked: number; // External / FX-indexed share (0..1)
}

export interface ImfProgram {
  active: boolean;
  loanRemainingUsdB: number;
  conditionalityCompliance: number; // 0..100
  austerityMonths: number;
}

export interface FiscalState {
  taxRates: TaxRates;
  taxEvasionRate: number; // %
  revenueAnnualBrl: number; // general federal primary revenue (BRL B)
  totalTaxBurdenPctGdp: number; // general gov incl. states/municipalities (~32.4%)
  primaryExpAnnualBrl: number; // federal primary expenditure (BRL B)
  primaryBalanceBrl: number; // BRL B
  primaryBalancePctGdp: number; // % of GDP
  nominalBalancePctGdp: number; // % of GDP
  interestBillAnnualBrl: number; // BRL B
  grossDebtBrl: number; // general gov gross debt BRL B
  grossDebtPctGdp: number; // % of GDP
  netDebtPctGdp: number; // % of GDP
  avgDebtRate: number; // % effective nominal cost of gross debt
  debtMaturityYears: number; // years
  debtComposition: DebtComposition;
  spending: SpendingPlan;
  fiscalRuleCapGrowthPct: number; // real growth cap %
  fiscalRuleCredibility: number; // 0..100
  fiscalContingencyFreezeBrl: number; // frozen discretionary BRL B
  debtMonetizationLevel: number; // 0..100 (0 = none)
  imfProgram: ImfProgram;
}

export type BlocId = 'gov_left' | 'centrao' | 'opp_right' | 'agro_rural' | 'security_bloc' | 'independents';

export interface PoliticalBloc {
  id: BlocId;
  name: BiText;
  chamberSeats: number; // total 513
  senateSeats: number; // total 81
  loyalty: number; // 0..100
  ideologyEcon: number; // -100 state .. +100 market
  ideologySocial: number; // -100 progressive .. +100 conservative
  ideologyRegime: number; // -100 autocratic .. +100 democratic
  cohesion: number; // 0..100
  ministriesHeld: number;
  patronageMonthlyBrl: number;
  inCoalition: boolean;
}

export type PlotKind = 'none' | 'grumbling' | 'leak' | 'networking' | 'coup' | 'assassination';
export type PerceivedPlot = 'unknown' | 'clean' | 'suspicious' | 'leak_risk' | 'coup_risk';
export type BrokerStatus = 'active' | 'detained' | 'purged' | 'exiled' | 'deceased';

export interface PowerBroker {
  id: string;
  role: BiText;
  name: string;
  faction: string;
  loyalty: number; // 0..100
  competence: number; // 0..100
  ambition: number; // 0..100
  corruption: number; // 0..100
  ideologyEcon: number; // -100..+100
  leverage: number; // 0..100 (weight in winning coalition / coup power)
  status: BrokerStatus;
  hiddenPlot: PlotKind;
  plotProgress: number; // 0..100
  intelConfidence: number; // 0..100
  perceivedPlot: PerceivedPlot;
  monthsInOffice: number;
}

export type SocialClassId =
  | 'low_income'
  | 'working_class'
  | 'middle_class'
  | 'agro_elite'
  | 'industrial_capital'
  | 'public_servants';

export interface SocialClass {
  id: SocialClassId;
  name: BiText;
  share: number; // % of population/voters
  approval: number; // 0..100
  grievance: number; // 0..100
  mobilization: number; // 0..100
  realIncomeDelta: number; // % YoY
}

export type RegionId = 'north' | 'northeast' | 'center_west' | 'southeast' | 'south';

export interface RegionState {
  id: RegionId;
  name: BiText;
  gdpShare: number; // %
  popShare: number; // %
  approval: number; // 0..100
  unrest: number; // 0..100
  infraScore: number; // 0..100
  crimeControl: number; // 0..100
  separatistTension: number; // 0..100
  deforestationRate: number; // 0..100 (mainly north/center_west)
  droughtStress: number; // 0..100
}

export type BillKind = 'DECREE' | 'MP' | 'PL' | 'PLP' | 'PEC';

export interface PendingBill {
  id: number;
  kind: BillKind;
  title: BiText;
  monthsLeft: number;
  chamberRequired: number; // seats needed in 513
  senateRequired: number; // seats needed in 81
  effectKey: string;
  effectValue: number;
  supportBonus: number;
  constitutionalRisk: number; // 0..100 (STF suspension probability)
  econOrientation: number; // -100..+100
  socialOrientation: number; // -100..+100
  regimeOrientation: number; // -100..+100 (negative = authoritarian)
  blockedByStf?: boolean;
}

export interface ActiveScandal {
  severity: number; // 0..100
  title: BiText;
  monthsLeft: number;
  exposedByMedia: boolean;
}

export interface PoliticsState {
  regimeType: RegimeType;
  democracyScore: number; // 0..100
  ruleOfLaw: number; // 0..100
  judicialIndependence: number; // 0..100
  stfAlignment: number; // 0..100
  electionIntegrity: number; // 0..100
  emergencyPowers: number; // 0..100 (0 = constitutional normalcy)
  monthsToElection: number;
  blocs: PoliticalBloc[];
  brokers: PowerBroker[];
  classes: SocialClass[];
  regions: RegionState[];
  bills: PendingBill[];
  approvalOverall: number; // 0..100
  politicalCapital: number; // 0..100
  corruptionIndex: number; // 0..100 (higher = more corrupt)
  selectorateS: number; // 0..100
  winningCoalitionW: number; // 0..100
  socialState: SocialState;
  protestIntensity: number; // 0..100
  strikeIntensity: number; // 0..100
  repressionLevel: number; // 0..100
  mediaFreedom: number; // 0..100
  censorshipLevel: number; // 0..100
  surveillanceLevel: number; // 0..100
  statDistortionNoise: number; // 0..100 (fog-of-war lying under autocracy)
  coupRisk: number; // 0..100
  coupProofingLevel: number; // 0..100
  revolutionRisk: number; // 0..100
  activeScandal: ActiveScandal | null;
}

export interface SecurityOp {
  id: number;
  kind: 'surveillance' | 'anti_gang' | 'counter_terror' | 'border_surge' | 'audit_plots' | 'deradicalize';
  name: BiText;
  monthsLeft: number;
  monthlyCostBrl: number;
}

export interface SecurityState {
  organizedCrimePower: number; // 0..100
  borderControl: number; // 0..100
  policeIntegrity: number; // 0..100
  homicideRate: number; // per 100k
  terrorThreat: number; // 0..100
  extremistCells: number; // estimated count
  insurgencyStrength: number; // 0..100
  radicalization: number; // 0..100
  intelEfficiency: number; // 0..100
  intelLoyalty: number; // 0..100
  activeOps: SecurityOp[];
}

export interface CultureState {
  cohesion: number; // 0..100
  polarization: number; // 0..100
  traditionalism: number; // 0..100
  secularism: number; // 0..100
  nationalism: number; // 0..100
  trustInInstitutions: number; // 0..100
  religiousInfluence: number; // 0..100
  civicEngagement: number; // 0..100
  youthAlienation: number; // 0..100
  environmentalPriority: number; // 0..100
  disinformationIndex: number; // 0..100
}

export type ActorId = 'USA' | 'CHN' | 'EUR' | 'ARG' | 'RUS' | 'IND' | 'LATAM' | 'IMF';

export interface GlobalActor {
  id: ActorId;
  name: BiText;
  relation: number; // -100..+100
  tradeExportShare: number; // % of Brazil exports
  tradeImportShare: number; // % of Brazil imports
  gdpGrowth: number; // %
  policyRate: number; // %
  sanctionsLevel: number; // 0..5
  tariffRate: number; // % avg tariff on BR goods
  treaties: string[];
  covertHostility: number; // 0..100
  leverageOnUs: number; // 0..100
}

export interface CommodityPrices {
  soy: number; // USD/bu index (base ~100)
  ironOre: number; // USD/t (~100)
  brentOil: number; // USD/bbl (~75)
  fertilizer: number; // index (~100)
}

export interface GlobalEconomy {
  worldGrowth: number; // %
  fedFundsRate: number; // %
  commodityPrices: CommodityPrices;
  globalRiskIndex: number; // VIX-like (~18)
  shippingStress: number; // 0..100
  mercosurStrength: number; // 0..100
  bricsCohesion: number; // 0..100
  unStanding: number; // 0..100
  g20Standing: number; // 0..100
  euMercosurActive: boolean;
  bricsLocalCurrency: boolean;
}

export type TheaterId = 'amazon_north' | 'south_atlantic' | 'urban_pacification';
export type TheaterStatus = 'calm' | 'tension' | 'skirmish' | 'war' | 'counter_insurgency';

export interface MilitaryTheater {
  id: TheaterId;
  name: BiText;
  enemy: BiText;
  status: TheaterStatus;
  terrain: 'amazon' | 'maritime' | 'urban';
  ourDeploymentK: number; // thousands of troops
  enemyStrengthK: number; // thousands of fighters / eq
  frontControl: number; // -100..+100
  supplyEfficiency: number; // 0..100
  casualtiesOurs: number;
  casualtiesEnemy: number;
  monthsActive: number;
}

export type DefenseDoctrine = 'defensive' | 'deterrence' | 'counter_insurgency' | 'expeditionary';

export interface MilitaryState {
  activePersonnelK: number; // ~360k
  reservePersonnelK: number; // ~1340k
  praetorianGuardK: number; // loyalist parallel force
  armyLoyalty: number; // 0..100
  navyLoyalty: number; // 0..100
  airForceLoyalty: number; // 0..100
  readiness: number; // 0..100
  ammoWeeks: number; // weeks of high-intensity combat stockpile
  fuelWeeks: number; // weeks of operational fuel
  equipmentModernization: number; // 0..100
  navalAirDominance: number; // 0..100
  nuclearSubProgress: number; // 0..100 (PROSUB)
  gripenFleetPct: number; // 0..100
  personnelPensionSharePct: number; // % of defense budget eaten by salaries/pensions
  warExhaustion: number; // 0..100
  cyberCapability: number; // 0..100
  defenseDoctrine: DefenseDoctrine;
  theaters: MilitaryTheater[];
}

export interface DelayedEffect {
  id: number;
  triggerTurn: number;
  kind: string;
  value: number;
  label: BiText;
}

export interface EventChoice {
  id: string;
  label: BiText;
  summary: BiText;
  riskTag: 'LOW' | 'MOD' | 'HIGH' | 'EXTREME';
  requiresMinCapital?: number;
  requiresMinReserves?: number;
}

export interface ActiveEvent {
  templateId: string;
  title: BiText;
  category: LogCategory;
  severity: 1 | 2 | 3;
  body: BiText;
  choices: EventChoice[];
  issuedTurn: number;
  source: BiText;
}

export interface EndState {
  reasonCode:
    | 'COUP'
    | 'REVOLUTION'
    | 'IMPEACHMENT'
    | 'ELECTION_LOSS'
    | 'ASSASSINATION'
    | 'SOVEREIGN_DEFAULT'
    | 'TERM_SURVIVED';
  title: BiText;
  summary: BiText;
  turnEnded: number;
}

export interface GameState {
  version: number;
  seed: number;
  rngState: number;
  scenarioId: ScenarioId;
  locale: Locale;
  turn: number; // 0 = Jan 2026
  year: number;
  month: number; // 1..12
  countryCode: string;
  countryName: BiText;
  nextId: number;
  macro: MacroState;
  fiscal: FiscalState;
  politics: PoliticsState;
  security: SecurityState;
  culture: CultureState;
  actors: GlobalActor[];
  global: GlobalEconomy;
  military: MilitaryState;
  delayedEffects: DelayedEffect[];
  pendingEvent: ActiveEvent | null;
  eventCooldowns: Record<string, number>;
  logs: LogEntry[];
  ended: EndState | null;
  lastTickDigest: BiText[];
}

export interface CommandResult {
  ok: boolean;
  output: string;
  focusTab?: TabId;
  localeChanged?: Locale;
  resetScenario?: { scenarioId: ScenarioId; seed: number };
  exportSave?: boolean;
}

export type TabId =
  | 'exec'
  | 'econ'
  | 'fisc'
  | 'poli'
  | 'secu'
  | 'cult'
  | 'dipl'
  | 'mil'
  | 'logs'
  | 'model';
