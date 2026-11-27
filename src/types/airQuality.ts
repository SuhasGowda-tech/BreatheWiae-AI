export type AqiCategoryKey =
  | 'good'
  | 'satisfactory'
  | 'moderate'
  | 'poor'
  | 'very_poor'
  | 'severe';

export interface AqiCategoryMeta {
  key: AqiCategoryKey;
  label: string;
  shortLabel: string;
  range: string;
  accentHex: string;
  textClass: string;
  surfaceClass: string;
  borderClass: string;
  description: string;
  everydayExample: string;
}

export type PollutantKey = 'pm25' | 'pm10' | 'o3' | 'no2' | 'so2' | 'co';

export interface PollutantReading {
  key: PollutantKey;
  symbol: string;
  name: string;
  category: 'particulate' | 'gas';
  value: number;
  unit: string;
  whoGuideline: number;
  cpcbLimit: number;
  whoPeriod: string;
  subIndexAqi: number;
  scaleAnalogy: string;
  primarySource: string;
  healthEffect: string;
  mitigationTip: string;
}

export interface HourlyPoint {
  hourLabel: string;
  hour24: number;
  aqi: number;
  pm25: number;
  o3: number;
  dominantPollutant: string;
  urbanFactor: string;
  isForecast?: boolean;
  timestampIso?: string;
}

export interface DailyPoint {
  dayLabel: string;
  dateLabel: string;
  aqi: number;
  aqiLow: number;
  aqiHigh: number;
  dominantPollutant: string;
  condition: string;
  isSimulated?: boolean;
}

export interface WeatherSnapshot {
  tempC: number;
  humidityPct: number;
  windKmh: number;
  windDirection: string;
  pressureHpa: number;
  uvIndex: number;
}

export type DataModeId = 'simulated_demo' | 'verified_live' | 'verified_historical';

export type DataProvenanceStatus =
  | 'live_verified'
  | 'historical_verified'
  | 'simulated_demo'
  | 'fallback_demo';

export type ProviderType = 'ground_station' | 'atmospheric_model' | 'simulated_demo';

export interface DataProvenance {
  status: DataProvenanceStatus;
  providerName: string;
  providerType: ProviderType;
  attribution: string;
  licenseNote?: string;
  observedAtIso: string;
  observedAtDisplay: string;
  locationLabel: string;
  coordinatesLabel: string;
  averagingNote: string;
  limitations: string;
  validPollutantCount: number;
  isCpcbSufficient: boolean;
  validationNote?: string | null;
  fallbackReason?: string | null;
  cacheHit?: boolean;
  stationName?: string | null;
  stationDistanceKm?: number | null;
}

export interface LiveAirQualityPayload {
  location: {
    city: string;
    lat: number;
    lng: number;
  };
  aqi: number;
  dominantPollutant: string;
  pollutants: Record<PollutantKey, number | null>;
  subIndices: Partial<Record<PollutantKey, number>>;
  hourlyTrend: HourlyPoint[];
  weeklyTrend: DailyPoint[];
  weather?: WeatherSnapshot | null;
  weatherSource?: string | null;
  provenance: DataProvenance;
}

export interface CityContextDetails {
  trafficInfluence: string;
  roadDustInfluence: string;
  constructionInfluence: string;
  industrialInfluence: string;
  seasonalPattern: string;
  weatherInfluence: string;
}

export interface UrbanLocationDemo {
  id: string;
  city: string;
  district: string;
  state: string;
  country: string;
  regionLabel: string;
  lat: number;
  lng: number;
  formattedAddress?: string;
  coordinatesLabel: string;
  dataSourceLabel: string;
  demoTimestamp: string;
  baseAqi: number;
  dominantPollutant: string;
  stationNote: string;
  weather: WeatherSnapshot;
  pollutants: Record<PollutantKey, number>;
  hourlyTrend: HourlyPoint[];
  weeklyForecast: DailyPoint[];
  cityContext?: CityContextDetails;
}

export type ScenarioId = 'baseline' | 'commute' | 'dust_smoke' | 'monsoon_washout';

export interface SimulationScenario {
  id: ScenarioId;
  label: string;
  shortNote: string;
  pmMultiplier: number;
  no2Multiplier: number;
  o3Multiplier: number;
  so2Multiplier: number;
  coMultiplier: number;
}

export type LifeModeId = 'student' | 'family' | 'worker';
export type CommuteModeId = 'walking' | 'two_wheeler' | 'metro_bus' | 'auto_car';
export type OutdoorDurationId = 'short' | 'medium' | 'long';
export type LanguageCode = 'en' | 'kn' | 'hi' | 'ta' | 'te' | 'ml' | 'mr';

export type PlannerTransportMethod =
  | 'walking'
  | 'two_wheeler'
  | 'public_transit'
  | 'auto_cab'
  | 'car'
  | 'none_indoor';

export type PlannerConstraint = 'fixed' | 'flexible_minor' | 'flexible_open';

export interface LifeModeMeta {
  id: LifeModeId;
  label: string;
  audience: string;
  description: string;
  focusAreas: string[];
}

export type ActivityCategory =
  | 'commute'
  | 'work_commute'
  | 'walking'
  | 'sports'
  | 'outdoor_work'
  | 'shopping'
  | 'visiting'
  | 'travelling'
  | 'indoor_study';

export type ActivityPriority = 'essential' | 'high' | 'medium' | 'low';

export type PlannerConfidenceLevel = 'high' | 'moderate' | 'limited';

export interface ScheduleActivity {
  id: string;
  title: string;
  category: ActivityCategory;
  timeSlot: string; // e.g. "08:00"
  environment: 'outdoors' | 'mixed_transit' | 'indoors';
  transportMethod: PlannerTransportMethod;
  timeConstraint: PlannerConstraint;
  priority: ActivityPriority;
  durationMinutes: number;
  locationNote?: string;
}

export type RemixActionType =
  | 'change_time'
  | 'switch_indoor'
  | 'adapt_commute'
  | 'protect_indoor'
  | 'keep_as_is';

export interface RemixSuggestion {
  activityId: string;
  originalTitle: string;
  originalTime: string;
  originalEnvironment: 'outdoors' | 'mixed_transit' | 'indoors';
  originalTransport: PlannerTransportMethod;
  originalAqi: number | null;
  priority: ActivityPriority;
  isFixedConstraint: boolean;
  actionType: RemixActionType;
  suggestedTitle: string;
  suggestedTime: string;
  suggestedEnvironment: 'outdoors' | 'mixed_transit' | 'indoors';
  suggestedTransport: PlannerTransportMethod;
  suggestedAqi: number | null;
  aqiDelta: number | null;
  reason: string;
  timeTradeOff: string;
  exposureComparison: string;
  confidenceLevel: PlannerConfidenceLevel;
  confidenceReason: string;
  dataQualityNote: string;
  practicalAlternatives: string[];
  practicalTip: string;
  status: 'pending' | 'accepted' | 'rejected' | 'modified';
}

export interface DecisionCardItem {
  id: 'change_time' | 'switch_activity' | 'adapt_commute' | 'protect_indoor';
  title: string;
  headline: string;
  guidance: string;
  modeNote: string;
  tone: 'good' | 'caution' | 'alert';
}

export interface OutdoorActivityGuidance {
  id: string;
  activity: string;
  status: 'Recommended' | 'Modify Intensity' | 'Move Indoors';
  tone: 'good' | 'caution' | 'alert';
  bestWindow: string;
  guidance: string;
  indoorAlternative: string;
}

export interface IndoorTipItem {
  id: string;
  title: string;
  action: string;
  impactNote: string;
  priority: 'Essential' | 'Helpful' | 'Optional';
}

export interface KnowledgeSourceReference {
  title: string;
  organization: string;
  sourceTitle: string;
  sourceYear: string;
  officialReference: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  sources?: KnowledgeSourceReference[];
  language?: string;
}

// --- Module 1: Multi-City Comparison ---
export type ComparisonPeriodId = 'live_24h' | 'historical_7d' | 'simulated_24h';

export interface ComparisonCitySnapshot {
  city: UrbanLocationDemo;
  aqi: number | null;
  dominantPollutant: string;
  pollutants: Record<PollutantKey, number | null>;
  weather: WeatherSnapshot | null;
  hourlyTrend: HourlyPoint[];
  weeklyTrend: DailyPoint[];
  provenance: DataProvenance;
  loading?: boolean;
  error?: string | null;
}

export interface ComparisonInsightResult {
  summary: string;
  lowestCityNote: string;
  pollutantDifferences: string;
  hourlyComparison: string;
  environmentalContext: string;
  limitations: string;
}

// --- Module 2: Pollution Trend Prediction Engine ---
export type PredictionHorizonHours = 6 | 12 | 24;
export type TrendDirection = 'increasing' | 'decreasing' | 'relatively_stable' | 'insufficient_data';

export interface PredictionSeriesPoint {
  label: string;
  timestampIso?: string;
  observedAqi: number | null;
  predictedAqi: number | null;
  aqiLow: number | null;
  aqiHigh: number | null;
  pm25: number | null;
  o3: number | null;
  isPredicted: boolean;
}

export interface PollutionPredictionResult {
  canPredict: boolean;
  isSimulatedOnly: boolean;
  insufficiencyReason: string | null;
  cityLabel: string;
  horizonHours: PredictionHorizonHours;
  generatedAtIso: string;
  generatedAtDisplay: string;
  observedAtDisplay: string;
  dataSourceLabel: string;
  dataSourceStatus: DataProvenanceStatus;
  modelType: string;
  trendDirection: TrendDirection;
  currentObservedAqi: number | null;
  predictedNextAqi: number | null;
  predictedPeakAqi: number | null;
  predictedLowAqi: number | null;
  predictedCategoryLabel: string | null;
  uncertaintyHalfWidth: number | null;
  validObservationCount: number;
  missingObservationCount: number;
  variableContributions: string[];
  limitations: string[];
  series: PredictionSeriesPoint[];
}

export interface PredictionAiExplanation {
  trendExplanation: string;
  influencingVariables: string;
  reliabilityAssessment: string;
  limitationsNote: string;
}

// --- Module 3: Reports & Analytics ---
export type ReportSectionKey =
  | 'overview_location'
  | 'pollutants'
  | 'weather'
  | 'hourly_trend'
  | 'weekly_trend'
  | 'city_comparison'
  | 'ai_planner'
  | 'tradeoff_simulator'
  | 'aqi_prediction';

export interface ReportCustomizationConfig {
  cityId: string;
  periodLabel: string;
  includeCharts: boolean;
  sections: Record<ReportSectionKey, boolean>;
}

export interface AnalyticsMetricsSummary {
  validHourlyCount: number;
  missingHourlyCount: number;
  averageAqi: number | null;
  highestAqi: { value: number; label: string } | null;
  lowestAqi: { value: number; label: string } | null;
  hourlySpread: number | null;
  categoryDistribution: Array<{
    key: AqiCategoryKey;
    label: string;
    count: number;
    percent: number;
    accentHex: string;
  }>;
  predictionVsObservedDelta: number | null;
  dataCompatibilityNote: string;
}

// --- Module 4: Smart AQI Alerts & Notifications ---
export type AlertSeverity = 'info' | 'warning' | 'high' | 'critical';
export type AlertKind =
  | 'threshold_crossing'
  | 'category_change'
  | 'significant_trend'
  | 'pollutant_threshold'
  | 'prediction_change';

export type AlertFrequency = 'every_check' | 'hourly_digest' | 'critical_only';

export interface AlertRulePreference {
  id: string;
  cityId: string;
  cityName: string;
  aqiThreshold: number;
  pollutantKey: PollutantKey;
  pollutantThreshold: number;
  frequency: AlertFrequency;
  enabled: boolean;
  categories: {
    threshold: boolean;
    categoryChange: boolean;
    trend: boolean;
    pollutant: boolean;
    prediction: boolean;
  };
  createdAtIso: string;
}

export interface SmartAlertItem {
  id: string;
  eventKey: string;
  ruleId: string;
  cityId: string;
  cityName: string;
  kind: AlertKind;
  severity: AlertSeverity;
  sourceBasis: 'observed' | 'predicted';
  isSimulatedPreview: boolean;
  title: string;
  message: string;
  triggerMetricLabel: string;
  dataSource: string;
  timestampDisplay: string;
  createdAtIso: string;
  read: boolean;
  dismissed: boolean;
  aiExplanation?: string | null;
}


