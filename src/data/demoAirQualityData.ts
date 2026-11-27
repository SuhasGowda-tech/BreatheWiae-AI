import {
  ActivityCategory,
  ActivityPriority,
  AqiCategoryKey,
  AqiCategoryMeta,
  CityContextDetails,
  CommuteModeId,
  DailyPoint,
  DataProvenance,
  HourlyPoint,
  LifeModeId,
  PlannerConfidenceLevel,
  PlannerConstraint,
  PlannerTransportMethod,
  PollutantKey,
  PollutantReading,
  RemixSuggestion,
  ScenarioId,
  ScheduleActivity,
  SimulationScenario,
  UrbanLocationDemo,
  WeatherSnapshot,
} from '../types/airQuality';
import {
  CPCB_POLLUTANT_SPECS,
  calculateCpcbAqi,
  calculatePollutantSubIndex,
} from '../utils/cpcbAqi';

// Authentic Indian National Air Quality Index (CPCB NAQI) Categories
export const AQI_CATEGORIES: Record<AqiCategoryKey, AqiCategoryMeta> = {
  good: {
    key: 'good',
    label: 'Good',
    shortLabel: 'Good',
    range: '0–50',
    accentHex: '#22c55e',
    textClass: 'text-emerald-400',
    surfaceClass: 'bg-emerald-500/12',
    borderClass: 'border-emerald-400/35',
    description:
      'Minimal health impact. Clean air across parks, residential lanes, and open transit.',
    everydayExample:
      'Well suited for morning walks, outdoor sports practice, cross-ventilation, and cycling.',
  },
  satisfactory: {
    key: 'satisfactory',
    label: 'Satisfactory',
    shortLabel: 'Satisfactory',
    range: '51–100',
    accentHex: '#34d399',
    textClass: 'text-teal-300',
    surfaceClass: 'bg-teal-500/12',
    borderClass: 'border-teal-400/35',
    description:
      'May cause minor breathing discomfort to people with asthma or heightened respiratory sensitivity.',
    everydayExample:
      'Everyday errands and outdoor routines work well; prefer residential streets over heavy diesel junctions.',
  },
  moderate: {
    key: 'moderate',
    label: 'Moderately Polluted',
    shortLabel: 'Moderately Polluted',
    range: '101–200',
    accentHex: '#eab308',
    textClass: 'text-amber-300',
    surfaceClass: 'bg-amber-500/12',
    borderClass: 'border-amber-400/35',
    description:
      'May cause breathing discomfort to people with lung disease, asthma, heart disease, children, and older adults.',
    everydayExample:
      'Shift vigorous outdoor sports away from peak traffic hours; prefer metro/bus or wear N95 near construction dust.',
  },
  poor: {
    key: 'poor',
    label: 'Poor',
    shortLabel: 'Poor',
    range: '201–300',
    accentHex: '#f97316',
    textClass: 'text-orange-400',
    surfaceClass: 'bg-orange-500/12',
    borderClass: 'border-orange-400/35',
    description:
      'May cause breathing discomfort to most people on prolonged exposure, especially during outdoor exertion.',
    everydayExample:
      'Move intense running or cricket indoors, wear a well-fitted N95 on commutes, and close roadside windows.',
  },
  very_poor: {
    key: 'very_poor',
    label: 'Very Poor',
    shortLabel: 'Very Poor',
    range: '301–400',
    accentHex: '#ef4444',
    textClass: 'text-rose-400',
    surfaceClass: 'bg-rose-500/12',
    borderClass: 'border-rose-400/35',
    description:
      'May cause respiratory illness on prolonged exposure; risk increases for sensitive groups and outdoor workers.',
    everydayExample:
      'Keep windows sealed during peak traffic, use indoor HEPA filtration where available, and avoid heavy outdoor exertion.',
  },
  severe: {
    key: 'severe',
    label: 'Severe',
    shortLabel: 'Severe',
    range: '401–500',
    accentHex: '#e11d48',
    textClass: 'text-red-400',
    surfaceClass: 'bg-red-500/15',
    borderClass: 'border-red-400/40',
    description:
      'Affects healthy people and seriously impacts individuals with existing respiratory or cardiac conditions.',
    everydayExample:
      'Work or study indoors where feasible, minimize open roadside exposure, and follow local GRAP / public advisories.',
  },
};

export const ORDERED_AQI_TIERS: AqiCategoryMeta[] = [
  AQI_CATEGORIES.good,
  AQI_CATEGORIES.satisfactory,
  AQI_CATEGORIES.moderate,
  AQI_CATEGORIES.poor,
  AQI_CATEGORIES.very_poor,
  AQI_CATEGORIES.severe,
];

export function getAqiCategory(aqi: number): AqiCategoryMeta {
  if (aqi <= 50) return AQI_CATEGORIES.good;
  if (aqi <= 100) return AQI_CATEGORIES.satisfactory;
  if (aqi <= 200) return AQI_CATEGORIES.moderate;
  if (aqi <= 300) return AQI_CATEGORIES.poor;
  if (aqi <= 400) return AQI_CATEGORIES.very_poor;
  return AQI_CATEGORIES.severe;
}

export const TRANSPORT_LABELS: Record<PlannerTransportMethod, string> = {
  walking: 'Walking',
  two_wheeler: 'Two-Wheeler',
  public_transit: 'Metro / AC Bus',
  auto_cab: 'Auto / Cab',
  car: 'Private Car',
  none_indoor: 'Indoor / No Travel',
};

export const CONSTRAINT_LABELS: Record<PlannerConstraint, string> = {
  fixed: 'Fixed Time (Cannot Shift)',
  flexible_minor: 'Flexible (±1–2 hrs)',
  flexible_open: 'Fully Flexible',
};

export const PRIORITY_LABELS: Record<ActivityPriority, string> = {
  essential: 'Essential (Must-Do)',
  high: 'High Priority',
  medium: 'Medium Priority',
  low: 'Optional / Low',
};

export const ACTIVITY_CATEGORIES: { id: ActivityCategory; label: string }[] = [
  { id: 'commute', label: 'Going to College' },
  { id: 'work_commute', label: 'Travelling to Work' },
  { id: 'walking', label: 'Walking' },
  { id: 'sports', label: 'Outdoor Exercise / Sports' },
  { id: 'shopping', label: 'Shopping' },
  { id: 'visiting', label: 'Visiting Friends' },
  { id: 'travelling', label: 'Commuting by Public Transport' },
  { id: 'outdoor_work', label: 'Outdoor Field Work' },
  { id: 'indoor_study', label: 'Indoor Study / Work' },
];

export const COMMUTE_MODES: { id: CommuteModeId; label: string }[] = [
  { id: 'walking', label: 'Walking' },
  { id: 'two_wheeler', label: 'Two-Wheeler' },
  { id: 'metro_bus', label: 'Metro / AC Bus' },
  { id: 'auto_car', label: 'Auto / Car' },
];

export const POLLUTANT_METADATA: Record<
  PollutantKey,
  {
    symbol: string;
    name: string;
    category: 'particulate' | 'gas';
    unit: string;
    whoGuideline: number;
    cpcbLimit: number;
    whoPeriod: string;
    scaleAnalogy: string;
    primarySource: string;
    healthEffect: string;
    mitigationTip: string;
  }
> = {
  pm25: {
    symbol: 'PM2.5',
    name: 'Fine Particulate Matter',
    category: 'particulate',
    unit: 'µg/m³',
    whoGuideline: 15,
    cpcbLimit: 60,
    whoPeriod: '24-hr CPCB: 60 · WHO: 15 µg/m³',
    scaleAnalogy: '≤ 2.5 µm — roughly 1/30th the diameter of a human hair.',
    primarySource: 'Vehicle tailpipes, winter biomass/solid fuel smoke, secondary urban aerosols.',
    healthEffect: 'Penetrates deep into lung alveoli and bloodstream, irritating airways.',
    mitigationTip: 'Use a snug N95/FFP2 respirator near busy roads and wet-mop indoor dust.',
  },
  pm10: {
    symbol: 'PM10',
    name: 'Coarse Road & Construction Dust',
    category: 'particulate',
    unit: 'µg/m³',
    whoGuideline: 45,
    cpcbLimit: 100,
    whoPeriod: '24-hr CPCB: 100 · WHO: 45 µg/m³',
    scaleAnalogy: '≤ 10 µm — road dust, construction debris, and wind-blown soil.',
    primarySource: 'Unpaved road shoulders, metro/building construction, tyre and brake wear.',
    healthEffect: 'Irritates throat, sinuses, and eyes during open-air commuting.',
    mitigationTip: 'Wear protective glasses + mask on two-wheelers; keep roadside windows closed.',
  },
  no2: {
    symbol: 'NO₂',
    name: 'Nitrogen Dioxide',
    category: 'gas',
    unit: 'µg/m³',
    whoGuideline: 25,
    cpcbLimit: 80,
    whoPeriod: '24-hr CPCB: 80 · WHO: 25 µg/m³',
    scaleAnalogy: 'Reddish-brown tailpipe gas — spikes sharply near congested intersections.',
    primarySource: 'Diesel buses, trucks, bumper-to-bumper traffic, and diesel generators.',
    healthEffect: 'Inflames bronchial linings and worsens sensitivity for people with asthma.',
    mitigationTip: 'Step 10–15 m back from idling signal queues and walk parallel inner lanes.',
  },
  so2: {
    symbol: 'SO₂',
    name: 'Sulfur Dioxide',
    category: 'gas',
    unit: 'µg/m³',
    whoGuideline: 40,
    cpcbLimit: 80,
    whoPeriod: '24-hr CPCB: 80 · WHO: 40 µg/m³',
    scaleAnalogy: 'Sharp industrial & fuel-combustion gas near power or port corridors.',
    primarySource: 'Industrial boilers, heavy fuel combustion, and regional thermal emissions.',
    healthEffect: 'Can rapidly irritate airways during brief elevated plumes.',
    mitigationTip: 'Keep inhalers accessible if sensitive and switch vehicle AC to recirculate.',
  },
  co: {
    symbol: 'CO',
    name: 'Carbon Monoxide',
    category: 'gas',
    unit: 'mg/m³',
    whoGuideline: 4.0,
    cpcbLimit: 2.0,
    whoPeriod: '8-hr CPCB: 2.0 · WHO: 4.0 mg/m³',
    scaleAnalogy: 'Colorless, odorless combustion gas elevated in slow traffic tunnels and parking.',
    primarySource: 'Incomplete fuel combustion from idling vehicles and enclosed basements.',
    healthEffect: 'Reduces oxygen-carrying efficiency in blood, contributing to fatigue/headaches.',
    mitigationTip: 'Exit enclosed parking quickly and avoid standing beside idling exhausts.',
  },
  o3: {
    symbol: 'O₃',
    name: 'Ground-Level Ozone',
    category: 'gas',
    unit: 'µg/m³',
    whoGuideline: 100,
    cpcbLimit: 100,
    whoPeriod: '8-hr CPCB: 100 · WHO: 100 µg/m³',
    scaleAnalogy: 'Sunlight-formed secondary gas — peaks between noon and 4:00 PM on bright days.',
    primarySource: 'Photochemical reaction of traffic NOₓ and fuel vapors under strong sunlight.',
    healthEffect: 'Tightens airways and reduces stamina during midday outdoor sports.',
    mitigationTip: 'Keep intense outdoor exercise moderate during peak afternoon sun if O₃ climbs.',
  },
};

export const SIMULATION_SCENARIOS: SimulationScenario[] = [
  {
    id: 'baseline',
    label: 'Typical Day (Demo)',
    shortNote: 'Standard urban diurnal profile',
    pmMultiplier: 1.0,
    no2Multiplier: 1.0,
    o3Multiplier: 1.0,
    so2Multiplier: 1.0,
    coMultiplier: 1.0,
  },
  {
    id: 'commute',
    label: 'Peak Traffic',
    shortNote: 'Elevated arterial NO₂, CO & road dust',
    pmMultiplier: 1.24,
    no2Multiplier: 1.55,
    o3Multiplier: 1.06,
    so2Multiplier: 1.12,
    coMultiplier: 1.48,
  },
  {
    id: 'dust_smoke',
    label: 'Winter Smog / Dust',
    shortNote: 'Calm inversion trapping fine & coarse particulates',
    pmMultiplier: 1.75,
    no2Multiplier: 1.25,
    o3Multiplier: 1.12,
    so2Multiplier: 1.32,
    coMultiplier: 1.35,
  },
  {
    id: 'monsoon_washout',
    label: 'Post-Rain Washout',
    shortNote: 'Particulates settled by rain dispersion',
    pmMultiplier: 0.54,
    no2Multiplier: 0.72,
    o3Multiplier: 0.68,
    so2Multiplier: 0.75,
    coMultiplier: 0.76,
  },
];

// Realistic 24-hour Indian urban diurnal factors (concentrations computed via official CPCB breakpoints)
const DIURNAL_24H_SLOTS: {
  hourLabel: string;
  hour24: number;
  pmFactor: number;
  gasFactor: number;
  o3Factor: number;
  urbanFactor: string;
}[] = [
  { hourLabel: '00:00', hour24: 0, pmFactor: 1.14, gasFactor: 0.96, o3Factor: 0.52, urbanFactor: 'Cool night inversion + freight movement' },
  { hourLabel: '01:00', hour24: 1, pmFactor: 1.12, gasFactor: 0.88, o3Factor: 0.48, urbanFactor: 'Overnight calm surface layer' },
  { hourLabel: '02:00', hour24: 2, pmFactor: 1.08, gasFactor: 0.82, o3Factor: 0.46, urbanFactor: 'Minimal traffic; cool stagnant air' },
  { hourLabel: '03:00', hour24: 3, pmFactor: 1.05, gasFactor: 0.78, o3Factor: 0.44, urbanFactor: 'Pre-dawn cool boundary layer' },
  { hourLabel: '04:00', hour24: 4, pmFactor: 1.02, gasFactor: 0.80, o3Factor: 0.45, urbanFactor: 'Early milk & highway deliveries starting' },
  { hourLabel: '05:00', hour24: 5, pmFactor: 0.98, gasFactor: 0.86, o3Factor: 0.50, urbanFactor: 'Cool dawn air; light early traffic' },
  { hourLabel: '06:00', hour24: 6, pmFactor: 0.95, gasFactor: 0.95, o3Factor: 0.58, urbanFactor: 'Dawn walks; morning buses beginning' },
  { hourLabel: '07:00', hour24: 7, pmFactor: 1.06, gasFactor: 1.12, o3Factor: 0.68, urbanFactor: 'School & early office vehicles ramping up' },
  { hourLabel: '08:00', hour24: 8, pmFactor: 1.20, gasFactor: 1.32, o3Factor: 0.78, urbanFactor: 'Morning rush hour + trapped cool surface layer' },
  { hourLabel: '09:00', hour24: 9, pmFactor: 1.24, gasFactor: 1.36, o3Factor: 0.88, urbanFactor: 'Peak arterial commute & intersection idling' },
  { hourLabel: '10:00', hour24: 10, pmFactor: 1.08, gasFactor: 1.14, o3Factor: 1.02, urbanFactor: 'Solar warming begins lifting surface haze' },
  { hourLabel: '11:00', hour24: 11, pmFactor: 0.94, gasFactor: 0.96, o3Factor: 1.14, urbanFactor: 'Rising thermal mixing improves dispersion' },
  { hourLabel: '12:00', hour24: 12, pmFactor: 0.84, gasFactor: 0.86, o3Factor: 1.24, urbanFactor: 'Midday boundary layer lifts particulates' },
  { hourLabel: '13:00', hour24: 13, pmFactor: 0.78, gasFactor: 0.82, o3Factor: 1.32, urbanFactor: 'Good midday mixing (watch afternoon sun/O₃)' },
  { hourLabel: '14:00', hour24: 14, pmFactor: 0.74, gasFactor: 0.80, o3Factor: 1.36, urbanFactor: 'Cleanest afternoon dispersion window for PM' },
  { hourLabel: '15:00', hour24: 15, pmFactor: 0.77, gasFactor: 0.84, o3Factor: 1.34, urbanFactor: 'Warm afternoon breeze; peak ozone window' },
  { hourLabel: '16:00', hour24: 16, pmFactor: 0.85, gasFactor: 0.94, o3Factor: 1.22, urbanFactor: 'Early evening departures starting' },
  { hourLabel: '17:00', hour24: 17, pmFactor: 1.02, gasFactor: 1.15, o3Factor: 1.04, urbanFactor: 'Evening traffic buildup + road dust' },
  { hourLabel: '18:00', hour24: 18, pmFactor: 1.18, gasFactor: 1.34, o3Factor: 0.86, urbanFactor: 'Peak evening commute & market congestion' },
  { hourLabel: '19:00', hour24: 19, pmFactor: 1.26, gasFactor: 1.38, o3Factor: 0.74, urbanFactor: 'Cooling surface traps tailpipe & cooking smoke' },
  { hourLabel: '20:00', hour24: 20, pmFactor: 1.30, gasFactor: 1.32, o3Factor: 0.66, urbanFactor: 'Evening inversion + heavy corridor buildup' },
  { hourLabel: '21:00', hour24: 21, pmFactor: 1.26, gasFactor: 1.18, o3Factor: 0.60, urbanFactor: 'Nocturnal cooling + commercial delivery entry' },
  { hourLabel: '22:00', hour24: 22, pmFactor: 1.20, gasFactor: 1.08, o3Factor: 0.56, urbanFactor: 'Heavy freight corridor + calm wind' },
  { hourLabel: '23:00', hour24: 23, pmFactor: 1.16, gasFactor: 1.00, o3Factor: 0.54, urbanFactor: 'Late-night stagnant dispersion' },
];

export function buildIndian24HourSeries(
  pollutants: Record<PollutantKey, number>
): HourlyPoint[] {
  return DIURNAL_24H_SLOTS.map((slot) => {
    const scaled: Record<PollutantKey, number> = {
      pm25: Number((pollutants.pm25 * slot.pmFactor).toFixed(1)),
      pm10: Number((pollutants.pm10 * slot.pmFactor).toFixed(1)),
      no2: Number((pollutants.no2 * slot.gasFactor).toFixed(1)),
      so2: Number((pollutants.so2 * (0.9 + slot.gasFactor * 0.1)).toFixed(1)),
      co: Number((pollutants.co * slot.gasFactor).toFixed(2)),
      o3: Number((pollutants.o3 * slot.o3Factor).toFixed(1)),
    };

    const res = calculateCpcbAqi(scaled);
    return {
      hourLabel: slot.hourLabel,
      hour24: slot.hour24,
      aqi: res.aqi ?? 0,
      pm25: scaled.pm25,
      o3: Math.round(scaled.o3),
      dominantPollutant: res.dominantPollutantSymbol,
      urbanFactor: slot.urbanFactor,
    };
  });
}

// Dynamically generates dates starting from today — zero hardcoded dates
export function buildDynamicWeeklySeries(
  pollutants: Record<PollutantKey, number>
): DailyPoint[] {
  const dayProfiles = [
    { offset: 0, factor: 1.0, condition: 'Active simulated daily pattern' },
    { offset: 1, factor: 0.94, condition: 'Slightly stronger midday breeze (simulated)' },
    { offset: 2, factor: 0.86, condition: 'Lighter corridor load (simulated)' },
    { offset: 3, factor: 1.06, condition: 'Weekday peak commute buildup (simulated)' },
    { offset: 4, factor: 1.12, condition: 'Calm morning wind haze (simulated)' },
    { offset: 5, factor: 0.91, condition: 'Afternoon dispersion lift (simulated)' },
    { offset: 6, factor: 0.83, condition: 'Improved boundary mixing (simulated)' },
  ];

  const baseNow = new Date();
  const weekdayFmt = new Intl.DateTimeFormat('en-IN', { weekday: 'short' });
  const dateFmt = new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short' });

  return dayProfiles.map((p) => {
    const dt = new Date(baseNow);
    dt.setDate(baseNow.getDate() + p.offset);

    const dayPollutants: Record<PollutantKey, number> = {
      pm25: Number((pollutants.pm25 * p.factor).toFixed(1)),
      pm10: Number((pollutants.pm10 * p.factor).toFixed(1)),
      no2: Number((pollutants.no2 * (0.9 + p.factor * 0.1)).toFixed(1)),
      so2: Number((pollutants.so2 * p.factor).toFixed(1)),
      co: Number((pollutants.co * p.factor).toFixed(2)),
      o3: Number((pollutants.o3 * (0.95 + (1 - p.factor) * 0.25)).toFixed(1)),
    };
    const res = calculateCpcbAqi(dayPollutants);
    const aqi = res.aqi ?? 50;

    return {
      dayLabel: p.offset === 0 ? 'Today' : weekdayFmt.format(dt),
      dateLabel: dateFmt.format(dt),
      aqi,
      aqiLow: Math.max(18, Math.round(aqi * 0.8)),
      aqiHigh: Math.min(500, Math.round(aqi * 1.2)),
      dominantPollutant: res.dominantPollutantSymbol,
      condition: p.condition,
    };
  });
}

function makeDemoLocation(spec: {
  id: string;
  city: string;
  district: string;
  state: string;
  lat: number;
  lng: number;
  stationNote: string;
  weather: WeatherSnapshot;
  pollutants: Record<PollutantKey, number>;
  cityContext: CityContextDetails;
}): UrbanLocationDemo {
  const cpcb = calculateCpcbAqi(spec.pollutants);
  return {
    id: spec.id,
    city: spec.city,
    district: spec.district,
    state: spec.state,
    country: 'India',
    regionLabel: `${spec.city}, ${spec.state} · ${spec.district}`,
    lat: spec.lat,
    lng: spec.lng,
    coordinatesLabel: formatCoordinatesLabel(spec.lat, spec.lng),
    dataSourceLabel: 'BreatheWise Simulated Indian Urban Dataset (CPCB NAQI Formula)',
    demoTimestamp: new Date().toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
    }),
    baseAqi: cpcb.aqi ?? 100,
    dominantPollutant: cpcb.dominantPollutantSymbol,
    stationNote: spec.stationNote,
    weather: spec.weather,
    pollutants: spec.pollutants,
    hourlyTrend: buildIndian24HourSeries(spec.pollutants),
    weeklyForecast: buildDynamicWeeklySeries(spec.pollutants),
    cityContext: spec.cityContext,
  };
}

export function formatCoordinatesLabel(lat: number, lng: number): string {
  const latDir = lat >= 0 ? 'N' : 'S';
  const lngDir = lng >= 0 ? 'E' : 'W';
  return `${Math.abs(lat).toFixed(4)}° ${latDir}, ${Math.abs(lng).toFixed(4)}° ${lngDir}`;
}

// 12 Major Indian Cities — concentrations use official CPCB units (µg/m³ for PM/NO2/SO2/O3, mg/m³ for CO)
export const DEMO_LOCATIONS: UrbanLocationDemo[] = [
  makeDemoLocation({
    id: 'bengaluru-koramangala',
    city: 'Bengaluru',
    district: 'Koramangala / Silk Board',
    state: 'Karnataka',
    lat: 12.9352,
    lng: 77.6245,
    stationNote: 'Simulated IT corridor traffic & metro construction dust profile',
    weather: { tempC: 24, humidityPct: 58, windKmh: 12, windDirection: 'ENE', pressureHpa: 1015, uvIndex: 6 },
    pollutants: { pm25: 44.2, pm10: 128.0, no2: 46.5, so2: 11.2, co: 1.15, o3: 68.0 },
    cityContext: {
      trafficInfluence: 'Dense morning and evening arterial bus, cab, and two-wheeler congestion on Ring Road corridors.',
      roadDustInfluence: 'Resuspended coarse dust (PM10) along busy flyover approaches and shoulder lanes.',
      constructionInfluence: 'Localized metro rail and commercial building activity contributes intermittent dust.',
      industrialInfluence: 'Generally low within residential core; peripheral estates add moderate background load.',
      seasonalPattern: 'Typically milder due to plateau elevation (~920 m), with dry winter mornings holding higher haze.',
      weatherInfluence: 'Moderate easterly breeze helps afternoon dispersion when wind exceeds 10 km/h.',
    },
  }),
  makeDemoLocation({
    id: 'delhi-anand-vihar',
    city: 'Delhi',
    district: 'Anand Vihar / ITO',
    state: 'Delhi NCR',
    lat: 28.6469,
    lng: 77.3160,
    stationNote: 'Simulated winter inversion, transport hub & regional particulate profile',
    weather: { tempC: 17, humidityPct: 68, windKmh: 4, windDirection: 'WNW', pressureHpa: 1018, uvIndex: 3 },
    pollutants: { pm25: 116.0, pm10: 274.0, no2: 78.0, so2: 24.5, co: 2.4, o3: 72.0 },
    cityContext: {
      trafficInfluence: 'Heavy inter-state bus terminals, arterial diesel freight corridors, and commuter bottlenecks.',
      roadDustInfluence: 'Dry alluvial soil and high vehicle volume drive elevated roadside PM10 concentrations.',
      constructionInfluence: 'Urban redevelopment and infrastructure works add coarse dust without strict suppression.',
      industrialInfluence: 'Regional NCR industrial belts and power/brick corridors contribute background particulates.',
      seasonalPattern: 'Post-monsoon and winter months experience strong shallow inversions trapping pollutants near ground level.',
      weatherInfluence: 'Low wind speed (< 6 km/h) and cool nights limit vertical mixing until midday sun warms the surface.',
    },
  }),
  makeDemoLocation({
    id: 'mumbai-bkc',
    city: 'Mumbai',
    district: 'Bandra Kurla Complex',
    state: 'Maharashtra',
    lat: 19.0653,
    lng: 72.8682,
    stationNote: 'Simulated coastal metro construction & arterial traffic profile',
    weather: { tempC: 29, humidityPct: 71, windKmh: 15, windDirection: 'W', pressureHpa: 1012, uvIndex: 7 },
    pollutants: { pm25: 58.0, pm10: 168.0, no2: 52.0, so2: 16.8, co: 1.32, o3: 78.0 },
    cityContext: {
      trafficInfluence: 'Sustained commercial office commute along Western Express Highway and BKC connectors.',
      roadDustInfluence: 'High construction haulage and road resurfacing create coarse dust spikes near intersections.',
      constructionInfluence: 'Active coastal and metro tunneling/redevelopment corridors influence local PM10.',
      industrialInfluence: 'Refinery, port, and eastern corridor emissions vary with coastal wind direction.',
      seasonalPattern: 'Monsoon rains wash down particulates sharply; dry winter land breezes raise haze between Nov–Feb.',
      weatherInfluence: 'Afternoon sea breeze typically improves dispersion compared to calm early mornings.',
    },
  }),
  makeDemoLocation({
    id: 'chennai-guindy',
    city: 'Chennai',
    district: 'Guindy / Adyar',
    state: 'Tamil Nadu',
    lat: 13.0067,
    lng: 80.2206,
    stationNote: 'Simulated coastal sea-breeze dispersion & campus corridor profile',
    weather: { tempC: 30, humidityPct: 74, windKmh: 18, windDirection: 'ESE', pressureHpa: 1011, uvIndex: 8 },
    pollutants: { pm25: 32.5, pm10: 74.0, no2: 34.0, so2: 14.5, co: 0.85, o3: 62.0 },
    cityContext: {
      trafficInfluence: 'Busy university, IT corridor, and arterial highway traffic concentrated at peak office hours.',
      roadDustInfluence: 'Moderate roadside dust around flyover junctions and dry suburban shoulders.',
      constructionInfluence: 'Localized metro and commercial expansion sites add intermittent coarse particles.',
      industrialInfluence: 'Guindy estate and northern port/industrial zones influence windward plumes.',
      seasonalPattern: 'Northeast monsoon and coastal winds generally keep averages lower than inland northern plains.',
      weatherInfluence: 'Consistent Bay of Bengal sea breeze aids daytime dilution; calm pre-dawn hours trap localized exhaust.',
    },
  }),
  makeDemoLocation({
    id: 'hyderabad-hitec',
    city: 'Hyderabad',
    district: 'Madhapur / HITEC City',
    state: 'Telangana',
    lat: 17.4435,
    lng: 78.3772,
    stationNote: 'Simulated tech-corridor rush hour & dry road dust profile',
    weather: { tempC: 27, humidityPct: 47, windKmh: 11, windDirection: 'E', pressureHpa: 1016, uvIndex: 7 },
    pollutants: { pm25: 43.0, pm10: 118.0, no2: 44.0, so2: 12.6, co: 1.08, o3: 82.0 },
    cityContext: {
      trafficInfluence: 'Concentrated IT campus commute peaks around 9–10 AM and 6–8 PM.',
      roadDustInfluence: 'Dry plateau air and fast-growing outer corridors resuspend coarse dust.',
      constructionInfluence: 'High-rise commercial and residential development adds steady local PM10.',
      industrialInfluence: 'Peripheral industrial estates sit outward from the western IT belt.',
      seasonalPattern: 'Dry winter and pre-summer months bring higher dust and afternoon ozone formation.',
      weatherInfluence: 'Warm sunny afternoons boost vertical mixing while increasing photochemical ozone potential.',
    },
  }),
  makeDemoLocation({
    id: 'kolkata-ballygunge',
    city: 'Kolkata',
    district: 'Ballygunge',
    state: 'West Bengal',
    lat: 22.5280,
    lng: 88.3659,
    stationNote: 'Simulated humid winter particulate & urban traffic profile',
    weather: { tempC: 23, humidityPct: 73, windKmh: 6, windDirection: 'N', pressureHpa: 1016, uvIndex: 4 },
    pollutants: { pm25: 84.5, pm10: 192.0, no2: 64.0, so2: 19.4, co: 1.75, o3: 66.0 },
    cityContext: {
      trafficInfluence: 'Dense mix of buses, taxis, autos, and narrow arterial intersections slows traffic flow.',
      roadDustInfluence: 'High humidity combined with urban road dust creates lingering hazy mornings.',
      constructionInfluence: 'Ongoing metro and civic infrastructure projects add localized coarse dust.',
      industrialInfluence: 'Gangetic plain regional haze and river-corridor industries contribute background PM2.5.',
      seasonalPattern: 'Calm winter months (Nov–Jan) show sharp nocturnal and early-morning particulate accumulation.',
      weatherInfluence: 'Weak winter winds and moist air slow dispersion until afternoon warming.',
    },
  }),
  makeDemoLocation({
    id: 'pune-shivajinagar',
    city: 'Pune',
    district: 'Shivajinagar',
    state: 'Maharashtra',
    lat: 18.5308,
    lng: 73.8475,
    stationNote: 'Simulated student corridor two-wheeler traffic & evening breeze profile',
    weather: { tempC: 25, humidityPct: 52, windKmh: 13, windDirection: 'NW', pressureHpa: 1015, uvIndex: 6 },
    pollutants: { pm25: 38.0, pm10: 96.0, no2: 41.0, so2: 10.2, co: 0.96, o3: 69.0 },
    cityContext: {
      trafficInfluence: 'High two-wheeler density around colleges, coaching centers, and inner city bridges.',
      roadDustInfluence: 'Metro corridor work and dry valley roads contribute moderate dust during rush hour.',
      constructionInfluence: 'Rapid suburban expansion creates intermittent coarse particle spikes.',
      industrialInfluence: 'Manufacturing hubs sit primarily in northern Pimpri-Chinchwad belts.',
      seasonalPattern: 'Pleasant monsoon and post-monsoon months; cool winter mornings trap valley mist and smoke.',
      weatherInfluence: 'Evening westerly breezes across the Deccan foothills assist clearing.',
    },
  }),
  makeDemoLocation({
    id: 'jaipur-mi-road',
    city: 'Jaipur',
    district: 'MI Road',
    state: 'Rajasthan',
    lat: 26.9157,
    lng: 75.8147,
    stationNote: 'Simulated arid road dust & evening traffic combustion profile',
    weather: { tempC: 24, humidityPct: 33, windKmh: 9, windDirection: 'WNW', pressureHpa: 1017, uvIndex: 6 },
    pollutants: { pm25: 68.0, pm10: 212.0, no2: 49.0, so2: 15.0, co: 1.42, o3: 84.0 },
    cityContext: {
      trafficInfluence: 'Busy commercial markets, tourist corridors, and arterial bus/auto congestion.',
      roadDustInfluence: 'Semi-arid climate and sandy soil naturally elevate PM10 during dry winds.',
      constructionInfluence: 'Expanding ring-road and commercial developments add mineral dust.',
      industrialInfluence: 'Stone-working and peripheral industrial areas contribute regional dust.',
      seasonalPattern: 'Dry pre-monsoon winds spike coarse dust; winter nights trap fine smoke.',
      weatherInfluence: 'Low humidity keeps dust suspended longer during busy daytime traffic.',
    },
  }),
  makeDemoLocation({
    id: 'lucknow-gomti-nagar',
    city: 'Lucknow',
    district: 'Gomti Nagar',
    state: 'Uttar Pradesh',
    lat: 26.8467,
    lng: 80.9462,
    stationNote: 'Simulated Indo-Gangetic plain winter haze & urban commute profile',
    weather: { tempC: 19, humidityPct: 66, windKmh: 5, windDirection: 'WNW', pressureHpa: 1017, uvIndex: 4 },
    pollutants: { pm25: 94.0, pm10: 235.0, no2: 61.0, so2: 17.5, co: 1.88, o3: 70.0 },
    cityContext: {
      trafficInfluence: 'Growing urban commuter corridors, tempos, buses, and evening arterial congestion.',
      roadDustInfluence: 'Fine Indo-Gangetic alluvial dust resuspends easily along active roadworks.',
      constructionInfluence: 'Residential and transit expansion projects raise localized coarse dust.',
      industrialInfluence: 'Regional plain-wide biomass and brick-kiln plumes affect winter background levels.',
      seasonalPattern: 'Cool Indo-Gangetic winter inversions hold particulates near the surface overnight and at dawn.',
      weatherInfluence: 'Light winds (< 6 km/h) reduce natural ventilation between evening and late morning.',
    },
  }),
  makeDemoLocation({
    id: 'ahmedabad-navrangpura',
    city: 'Ahmedabad',
    district: 'Navrangpura',
    state: 'Gujarat',
    lat: 23.0373,
    lng: 72.5613,
    stationNote: 'Simulated dry western urban corridor & university zone profile',
    weather: { tempC: 28, humidityPct: 39, windKmh: 10, windDirection: 'W', pressureHpa: 1015, uvIndex: 7 },
    pollutants: { pm25: 54.0, pm10: 158.0, no2: 47.0, so2: 18.2, co: 1.24, o3: 86.0 },
    cityContext: {
      trafficInfluence: 'Dense two-wheeler and BRTS corridor flow across university and commercial zones.',
      roadDustInfluence: 'Dry western climate elevates coarse road dust especially during afternoon traffic.',
      constructionInfluence: 'Ongoing riverfront, metro, and residential construction adds local PM10.',
      industrialInfluence: 'Eastern industrial estates can affect regional background depending on wind shifts.',
      seasonalPattern: 'Hot dry summers raise dust and daytime ozone; winter nights concentrate fine particulates.',
      weatherInfluence: 'Strong afternoon sunshine accelerates mixing while increasing afternoon O₃ potential.',
    },
  }),
  makeDemoLocation({
    id: 'kochi-ernakulam',
    city: 'Kochi',
    district: 'Ernakulam',
    state: 'Kerala',
    lat: 9.9816,
    lng: 76.2999,
    stationNote: 'Simulated coastal wind & rain-washed urban profile',
    weather: { tempC: 29, humidityPct: 79, windKmh: 16, windDirection: 'W', pressureHpa: 1010, uvIndex: 7 },
    pollutants: { pm25: 19.5, pm10: 44.0, no2: 24.0, so2: 9.4, co: 0.62, o3: 44.0 },
    cityContext: {
      trafficInfluence: 'Localized urban bridge and metro corridor traffic during office hours.',
      roadDustInfluence: 'Frequent coastal moisture and greenery keep coarse dust resuspension relatively low.',
      constructionInfluence: 'Localized civic and port projects create short-range dust near work zones.',
      industrialInfluence: 'Port and refinery corridors influence specific downwind industrial belts.',
      seasonalPattern: 'Abundant monsoon rainfall and steady sea winds generally keep NAQI in Good to Satisfactory bands.',
      weatherInfluence: 'Strong Arabian Sea breezes rapidly dilute traffic emissions throughout most of the day.',
    },
  }),
  makeDemoLocation({
    id: 'mysuru-vijayanagar',
    city: 'Mysuru',
    district: 'Vijayanagar / Hebbal',
    state: 'Karnataka',
    lat: 12.2958,
    lng: 76.6394,
    stationNote: 'Simulated heritage garden city & light commuter corridor profile',
    weather: { tempC: 25, humidityPct: 56, windKmh: 14, windDirection: 'ENE', pressureHpa: 1015, uvIndex: 6 },
    pollutants: { pm25: 22.8, pm10: 52.0, no2: 26.5, so2: 8.6, co: 0.68, o3: 54.0 },
    cityContext: {
      trafficInfluence: 'Moderate ring-road and university commuter traffic without extreme gridlock.',
      roadDustInfluence: 'Tree-lined avenues help buffer road dust outside active construction stretches.',
      constructionInfluence: 'Growing outer industrial and residential layouts create localized daytime dust.',
      industrialInfluence: 'Light manufacturing concentrated mainly around Hebbal industrial belt.',
      seasonalPattern: 'Generally Good to Satisfactory year-round, with mild morning haze in December–January.',
      weatherInfluence: 'Clean plateau breezes maintain reliable daytime ventilation.',
    },
  }),
];

export function createCustomDemoLocationFromMap(params: {
  name: string;
  district?: string;
  formattedAddress?: string;
  lat: number;
  lng: number;
  sourceMethod: 'places_search' | 'map_click';
}): UrbanLocationDemo {
  const cleanName = params.name.trim() || 'Selected India Location';
  const latFixed = Number(params.lat.toFixed(5));
  const lngFixed = Number(params.lng.toFixed(5));
  const coordKey = `${latFixed.toFixed(2)},${lngFixed.toFixed(2)}`;
  let hash = 0;
  const seedStr = `${cleanName}|${coordKey}`;
  for (let i = 0; i < seedStr.length; i++) {
    hash = (hash * 31 + seedStr.charCodeAt(i)) % 10000;
  }

  // Latitude-aware synthetic concentration profile calculated via official CPCB NAQI
  const northFactor = latFixed > 24 ? 32 : latFixed > 19 ? 14 : 0;
  const pm25 = Number((22 + northFactor + (hash % 55)).toFixed(1));
  const pm10 = Number((pm25 * 2.15).toFixed(1));
  const no2 = Number((26 + (hash % 38)).toFixed(1));
  const so2 = Number((9 + (hash % 14)).toFixed(1));
  const co = Number((0.75 + (hash % 12) * 0.1).toFixed(2));
  const o3 = Number((46 + (hash % 36)).toFixed(1));

  const pollutants: Record<PollutantKey, number> = { pm25, pm10, no2, so2, co, o3 };
  const cpcb = calculateCpcbAqi(pollutants);
  const coordsLabel = formatCoordinatesLabel(latFixed, lngFixed);
  const districtText =
    params.district?.trim() ||
    (params.sourceMethod === 'places_search' ? 'Google Places Selection' : 'Map Pin Selection');

  return {
    id: `map-${latFixed.toFixed(4)}-${lngFixed.toFixed(4)}`,
    city: cleanName,
    district: districtText,
    state: 'India (Map Selection)',
    country: 'India',
    regionLabel: params.formattedAddress || `${cleanName} · ${coordsLabel}`,
    lat: latFixed,
    lng: lngFixed,
    formattedAddress: params.formattedAddress,
    coordinatesLabel: coordsLabel,
    dataSourceLabel:
      params.sourceMethod === 'places_search'
        ? 'Google Places Location + Simulated CPCB NAQI Profile'
        : 'Map Pin Coordinates + Simulated CPCB NAQI Profile',
    demoTimestamp: new Date().toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
    }),
    baseAqi: cpcb.aqi ?? 95,
    dominantPollutant: cpcb.dominantPollutantSymbol,
    stationNote:
      'Simulated Indian urban demo curve linked to your selected map location (not live CPCB station telemetry)',
    weather: {
      tempC: latFixed > 25 ? 19 + (hash % 8) : 24 + (hash % 8),
      humidityPct: 40 + (hash % 38),
      windKmh: 5 + (hash % 14),
      windDirection: ['NW', 'W', 'SW', 'ENE'][hash % 4],
      pressureHpa: 1012 + (hash % 7),
      uvIndex: 3 + (hash % 6),
    },
    pollutants,
    hourlyTrend: buildIndian24HourSeries(pollutants),
    weeklyForecast: buildDynamicWeeklySeries(pollutants),
    cityContext: {
      trafficInfluence: 'General urban corridor traffic can create peak-hour NO₂ and CO elevation within 100 m of major roads.',
      roadDustInfluence: 'Unpaved road shoulders and dry surfaces contribute coarse PM10 particles during busy daytime movement.',
      constructionInfluence: 'Active local building or civic roadworks can cause short-range particulate spikes.',
      industrialInfluence: 'Regional industrial or fuel-combustion plumes vary depending on surrounding land use and wind direction.',
      seasonalPattern: 'Cooler dry seasons typically trap overnight emissions closer to ground level than breezy or rainy periods.',
      weatherInfluence: 'Low wind speeds concentrate local pollutants, while midday solar warming and stronger breezes improve dispersion.',
    },
  };
}

export function applyScenarioToLocation(
  location: UrbanLocationDemo,
  scenarioId: ScenarioId
): {
  aqi: number;
  dominantPollutant: string;
  pollutants: PollutantReading[];
  hourlyTrend: HourlyPoint[];
  weeklyForecast: DailyPoint[];
  scenario: SimulationScenario;
} {
  const scenario =
    SIMULATION_SCENARIOS.find((s) => s.id === scenarioId) ?? SIMULATION_SCENARIOS[0];

  const scaledValues: Record<PollutantKey, number> = {
    pm25: Number((location.pollutants.pm25 * scenario.pmMultiplier).toFixed(1)),
    pm10: Number((location.pollutants.pm10 * scenario.pmMultiplier).toFixed(1)),
    no2: Number((location.pollutants.no2 * scenario.no2Multiplier).toFixed(1)),
    so2: Number((location.pollutants.so2 * scenario.so2Multiplier).toFixed(1)),
    co: Number((location.pollutants.co * scenario.coMultiplier).toFixed(2)),
    o3: Number((location.pollutants.o3 * scenario.o3Multiplier).toFixed(1)),
  };

  const cpcb = calculateCpcbAqi(scaledValues);
  const aqi = cpcb.aqi ?? location.baseAqi;

  const pollutants: PollutantReading[] = (Object.keys(POLLUTANT_METADATA) as PollutantKey[]).map(
    (key) => {
      const meta = POLLUTANT_METADATA[key];
      const value = scaledValues[key];
      const subIndexAqi = calculatePollutantSubIndex(key, value) ?? 0;
      return {
        key,
        ...meta,
        cpcbLimit: CPCB_POLLUTANT_SPECS[key].cpcbStandard24hOr8h,
        whoGuideline: CPCB_POLLUTANT_SPECS[key].whoGuideline,
        value,
        subIndexAqi,
      };
    }
  );

  const hourlyTrend = buildIndian24HourSeries(scaledValues);
  const weeklyForecast = buildDynamicWeeklySeries(scaledValues).map((day, idx) =>
    idx === 0
      ? {
          ...day,
          condition: scenario.id === 'baseline' ? day.condition : `${scenario.label} (simulated)`,
        }
      : day
  );

  return {
    aqi,
    dominantPollutant: cpcb.dominantPollutantSymbol,
    pollutants,
    hourlyTrend,
    weeklyForecast,
    scenario,
  };
}

export function lookupHourlyAqi(hourlyTrend: HourlyPoint[], timeSlot: string): HourlyPoint {
  if (!hourlyTrend || hourlyTrend.length === 0) {
    return {
      hourLabel: timeSlot,
      hour24: Number(timeSlot.split(':')[0] ?? 8),
      aqi: 0,
      pm25: 0,
      o3: 0,
      dominantPollutant: 'Unavailable',
      urbanFactor: 'Hourly data unavailable',
    };
  }
  const hourNum = Number(timeSlot.split(':')[0] ?? 8);
  let best = hourlyTrend[0];
  let bestDiff = Math.abs(best.hour24 - hourNum);
  for (const pt of hourlyTrend) {
    const diff = Math.abs(pt.hour24 - hourNum);
    if (diff < bestDiff) {
      best = pt;
      bestDiff = diff;
    }
  }
  return best;
}

export function lookupHourlySlotExact(
  hourlyTrend: HourlyPoint[],
  timeSlot: string
): HourlyPoint | null {
  if (!Array.isArray(hourlyTrend) || hourlyTrend.length === 0) return null;
  const hourNum = Number(timeSlot.split(':')[0]);
  if (!Number.isFinite(hourNum)) return null;
  const match = hourlyTrend.find((pt) => pt.hour24 === hourNum);
  if (!match || typeof match.aqi !== 'number' || !Number.isFinite(match.aqi) || match.aqi <= 0) {
    return null;
  }
  return match;
}

export function getDefaultActivitiesForCity(): ScheduleActivity[] {
  return [
    {
      id: 'act-1',
      title: 'Going to college / morning lecture',
      category: 'commute',
      timeSlot: '08:00',
      environment: 'outdoors',
      transportMethod: 'two_wheeler',
      timeConstraint: 'fixed',
      priority: 'essential',
      durationMinutes: 40,
      locationNote: 'Main arterial commute corridor',
    },
    {
      id: 'act-2',
      title: 'Afternoon shopping / market errand',
      category: 'shopping',
      timeSlot: '17:00',
      environment: 'outdoors',
      transportMethod: 'walking',
      timeConstraint: 'flexible_minor',
      priority: 'medium',
      durationMinutes: 35,
      locationNote: 'Neighborhood market',
    },
    {
      id: 'act-3',
      title: 'Evening outdoor exercise / run',
      category: 'sports',
      timeSlot: '19:00',
      environment: 'outdoors',
      transportMethod: 'walking',
      timeConstraint: 'flexible_open',
      priority: 'high',
      durationMinutes: 45,
      locationNote: 'Local park / open track',
    },
    {
      id: 'act-4',
      title: 'Visiting friends indoors',
      category: 'visiting',
      timeSlot: '20:00',
      environment: 'indoors',
      transportMethod: 'public_transit',
      timeConstraint: 'flexible_minor',
      priority: 'low',
      durationMinutes: 60,
    },
  ];
}

function slotToMinutes(timeSlot: string): number {
  const [hStr, mStr] = timeSlot.split(':');
  const h = Number(hStr ?? 0);
  const m = Number(mStr ?? 0);
  return (Number.isFinite(h) ? h : 0) * 60 + (Number.isFinite(m) ? m : 0);
}

function intervalsOverlap(aStart: number, aDur: number, bStart: number, bDur: number): boolean {
  const aEnd = aStart + Math.max(15, aDur);
  const bEnd = bStart + Math.max(15, bDur);
  return aStart < bEnd && bStart < aEnd;
}

export function derivePlannerConfidence(
  provenance: DataProvenance | undefined,
  hourlyTrend: HourlyPoint[],
  exactSlotFound: boolean
): {
  level: PlannerConfidenceLevel;
  reason: string;
  dataQualityNote: string;
} {
  const validHours = hourlyTrend.filter(
    (h) => typeof h.aqi === 'number' && Number.isFinite(h.aqi) && h.aqi > 0
  );
  const coverageText = `${validHours.length}/24 hourly slots`;

  if (!exactSlotFound || validHours.length < 12) {
    return {
      level: 'limited',
      reason: !exactSlotFound
        ? 'No valid AQI reading exists for this exact hour in the current dataset; no missing slot values were fabricated.'
        : `Only ${coverageText} contain valid AQI values, limiting full-day slot comparison.`,
      dataQualityNote: `${provenance?.providerName || 'Active Dataset'} · ${coverageText} available (${provenance?.observedAtDisplay || 'Unverified timestamp'}).`,
    };
  }

  if (
    provenance?.status === 'live_verified' ||
    provenance?.status === 'historical_verified'
  ) {
    const isFull = validHours.length >= 22;
    return {
      level: isFull ? 'high' : 'moderate',
      reason: isFull
        ? `Based on ${coverageText} from ${provenance.providerName} (${provenance.observedAtDisplay}). Remember CAMS represents regional ~11–40 km grid estimates rather than roadside point sensors.`
        : `Partial verified coverage (${coverageText}) from ${provenance.providerName}.`,
      dataQualityNote: `${provenance.status === 'historical_verified' ? 'Historical Verified' : 'Live Verified'} · ${coverageText} · ${provenance.observedAtDisplay}.`,
    };
  }

  return {
    level: 'moderate',
    reason:
      provenance?.status === 'fallback_demo'
        ? `Using Simulated Demo Fallback (${coverageText}) because live data was unavailable. Reflects illustrative Indian diurnal curves, not live observations.`
        : `Using Simulated Demonstration Pattern (${coverageText}) built with CPCB NAQI formulas—illustrative only, not live station telemetry.`,
    dataQualityNote: `${provenance?.status === 'fallback_demo' ? 'Simulated Demo Fallback' : 'Simulated Demo'} · ${coverageText}.`,
  };
}

export function generateLocalDailyPlan(
  activities: ScheduleActivity[],
  hourlyTrend: HourlyPoint[],
  dominantPollutant: string,
  options?: {
    earliestHour?: number;
    latestHour?: number;
    provenance?: DataProvenance;
    cityName?: string;
  }
): RemixSuggestion[] {
  const earliestHour = options?.earliestHour ?? 6;
  const latestHour = options?.latestHour ?? 22;
  const cityName = options?.cityName ?? 'selected city';
  const isVerifiedSource =
    options?.provenance?.status === 'live_verified' ||
    options?.provenance?.status === 'historical_verified';
  const sourceAdjective = isVerifiedSource ? 'verified' : 'simulated';

  const validHours = hourlyTrend.filter(
    (h) =>
      typeof h.aqi === 'number' &&
      Number.isFinite(h.aqi) &&
      h.aqi > 0 &&
      h.hour24 >= earliestHour &&
      h.hour24 <= latestHour
  );

  // Track fixed commitments so flexible activities never collide with fixed events
  const fixedIntervals = activities
    .filter((a) => a.timeConstraint === 'fixed')
    .map((a) => ({
      id: a.id,
      startMin: slotToMinutes(a.timeSlot),
      duration: a.durationMinutes,
    }));

  // Also reserve already-placed flexible slots as we process high-priority items first
  const priorityRank: Record<ActivityPriority, number> = {
    essential: 0,
    high: 1,
    medium: 2,
    low: 3,
  };
  const orderedIds = [...activities]
    .sort((a, b) => priorityRank[a.priority] - priorityRank[b.priority])
    .map((a) => a.id);

  const reservedByPlanner: Array<{ id: string; startMin: number; duration: number }> = [
    ...fixedIntervals,
  ];
  const suggestionMap = new Map<string, RemixSuggestion>();

  for (const actId of orderedIds) {
    const act = activities.find((a) => a.id === actId);
    if (!act) continue;

    const currentSlot = lookupHourlySlotExact(hourlyTrend, act.timeSlot);
    const currentAqi = currentSlot ? currentSlot.aqi : null;
    const confidence = derivePlannerConfidence(
      options?.provenance,
      hourlyTrend,
      currentSlot !== null
    );

    if (currentAqi === null || !currentSlot) {
      suggestionMap.set(act.id, {
        activityId: act.id,
        originalTitle: act.title,
        originalTime: act.timeSlot,
        originalEnvironment: act.environment,
        originalTransport: act.transportMethod,
        originalAqi: null,
        priority: act.priority,
        isFixedConstraint: act.timeConstraint === 'fixed',
        actionType: 'keep_as_is',
        suggestedTitle: act.title,
        suggestedTime: act.timeSlot,
        suggestedEnvironment: act.environment,
        suggestedTransport: act.transportMethod,
        suggestedAqi: null,
        aqiDelta: null,
        reason: `Hourly AQI data for ${act.timeSlot} in ${cityName} is currently unavailable in the active feed. BreatheWise does not invent missing AQI values; keeping your slot unchanged.`,
        timeTradeOff: 'No schedule shift applied due to missing hourly telemetry.',
        exposureComparison:
          'Unable to estimate slot-to-slot relative comparison without a verified or modeled reading for this hour.',
        confidenceLevel: 'limited',
        confidenceReason: confidence.reason,
        dataQualityNote: confidence.dataQualityNote,
        practicalAlternatives: [
          'Refresh live data or switch to Simulated Demo mode to explore typical diurnal curves.',
          'Carry an N95 mask when commuting near heavy traffic as a general precaution.',
        ],
        practicalTip: 'Check nearby hours with available readings before heading outdoors.',
        status: 'pending',
      });
      continue;
    }

    if (act.environment === 'indoors') {
      suggestionMap.set(act.id, {
        activityId: act.id,
        originalTitle: act.title,
        originalTime: act.timeSlot,
        originalEnvironment: act.environment,
        originalTransport: act.transportMethod,
        originalAqi: currentAqi,
        priority: act.priority,
        isFixedConstraint: act.timeConstraint === 'fixed',
        actionType: currentAqi >= 150 ? 'protect_indoor' : 'keep_as_is',
        suggestedTitle: act.title,
        suggestedTime: act.timeSlot,
        suggestedEnvironment: 'indoors',
        suggestedTransport: act.transportMethod,
        suggestedAqi: currentAqi,
        aqiDelta: 0,
        reason:
          currentAqi >= 150
            ? `In ${cityName}, ${sourceAdjective} outdoor NAQI at ${act.timeSlot} is ${currentAqi} (${getAqiCategory(currentAqi).label}; ${currentSlot.urbanFactor.toLowerCase()}). Staying indoors during this ${act.durationMinutes}-minute ${PRIORITY_LABELS[act.priority].toLowerCase()} block avoids direct street dust.`
            : `Already scheduled indoors at ${act.timeSlot} (${sourceAdjective} outdoor NAQI ${currentAqi}, ${getAqiCategory(currentAqi).shortLabel}). No timing change needed.`,
        timeTradeOff: 'Zero schedule delay; keeps your planned time.',
        exposureComparison:
          'Indoor settings generally experience less coarse roadside dust than open streets; this is a relative setting comparison, not a medical risk or dose guarantee.',
        confidenceLevel: confidence.level,
        confidenceReason: confidence.reason,
        dataQualityNote: confidence.dataQualityNote,
        practicalAlternatives: [
          'Keep street-facing windows closed during busy traffic hours.',
          'Use kitchen exhaust ventilation and damp-mop indoor dust.',
        ],
        practicalTip: 'Consider brief cross-ventilation during lower-NAQI afternoon hours if outdoor air looks clearer.',
        status: 'pending',
      });
      continue;
    }

    // Fixed time constraint — NEVER change suggestedTime away from user time!
    if (act.timeConstraint === 'fixed') {
      const isOpenTransport =
        act.transportMethod === 'two_wheeler' || act.transportMethod === 'walking';

      if (currentAqi >= 120 && isOpenTransport) {
        suggestionMap.set(act.id, {
          activityId: act.id,
          originalTitle: act.title,
          originalTime: act.timeSlot,
          originalEnvironment: act.environment,
          originalTransport: act.transportMethod,
          originalAqi: currentAqi,
          priority: act.priority,
          isFixedConstraint: true,
          actionType: 'adapt_commute',
          suggestedTitle: `${act.title} (Enclosed Transit or N95 + Inner Lane)`,
          suggestedTime: act.timeSlot,
          suggestedEnvironment: 'mixed_transit',
          suggestedTransport: 'public_transit',
          suggestedAqi: currentAqi,
          aqiDelta: 0,
          reason: `${act.timeSlot} is a fixed ${PRIORITY_LABELS[act.priority].toLowerCase()} commitment (${act.durationMinutes} min) when ${cityName}'s ${sourceAdjective} NAQI is ${currentAqi} (${dominantPollutant} dominant; ${currentSlot.urbanFactor.toLowerCase()}). Because timing cannot shift, adapting from open ${TRANSPORT_LABELS[act.transportMethod].toLowerCase()} to enclosed transit is recommended.`,
          timeTradeOff: 'Preserves your exact arrival deadline; Metro/AC bus may add ~10–15 min door-to-door.',
          exposureComparison:
            'Enclosed transit reduces direct roadside dust contact compared to an open two-wheeler or walk (qualitative comparison only—not actual inhaled dose).',
          confidenceLevel: confidence.level,
          confidenceReason: confidence.reason,
          dataQualityNote: confidence.dataQualityNote,
          practicalAlternatives: [
            'Take Metro / AC bus if your route corridor is served.',
            'If riding a two-wheeler is essential, wear a snug N95 respirator under a closed helmet visor and choose parallel inner streets.',
          ],
          practicalTip: 'Wait inside station concourses or shaded side lanes rather than beside idling buses.',
          status: 'pending',
        });
        continue;
      }

      if (act.category === 'sports' && currentAqi >= 201) {
        suggestionMap.set(act.id, {
          activityId: act.id,
          originalTitle: act.title,
          originalTime: act.timeSlot,
          originalEnvironment: act.environment,
          originalTransport: act.transportMethod,
          originalAqi: currentAqi,
          priority: act.priority,
          isFixedConstraint: true,
          actionType: 'switch_indoor',
          suggestedTitle: `${act.title} — Move to Indoor Court / Home Circuit`,
          suggestedTime: act.timeSlot,
          suggestedEnvironment: 'indoors',
          suggestedTransport: 'none_indoor',
          suggestedAqi: currentAqi,
          aqiDelta: 0,
          reason: `${act.timeSlot} is fixed, and ${cityName}'s ${sourceAdjective} NAQI reaches ${currentAqi} (${getAqiCategory(currentAqi).label}). Higher breathing rates over ${act.durationMinutes} minutes outdoors increase air intake, so moving the session indoors keeps the slot intact.`,
          timeTradeOff: 'Preserves your exact workout time with zero schedule shift.',
          exposureComparison:
            'Swapping vigorous outdoor cardio for an indoor workout reduces sustained outdoor particulate intake relative to running roadside (not a guarantee of zero exposure).',
          confidenceLevel: confidence.level,
          confidenceReason: confidence.reason,
          dataQualityNote: confidence.dataQualityNote,
          practicalAlternatives: [
            'Use an indoor badminton/table-tennis court or gym.',
            'Run a 30-minute bodyweight mobility circuit at home.',
          ],
          practicalTip: 'Stay hydrated and monitor breathing comfort during exertion.',
          status: 'pending',
        });
        continue;
      }

      suggestionMap.set(act.id, {
        activityId: act.id,
        originalTitle: act.title,
        originalTime: act.timeSlot,
        originalEnvironment: act.environment,
        originalTransport: act.transportMethod,
        originalAqi: currentAqi,
        priority: act.priority,
        isFixedConstraint: true,
        actionType: 'keep_as_is',
        suggestedTitle: act.title,
        suggestedTime: act.timeSlot,
        suggestedEnvironment: act.environment,
        suggestedTransport: act.transportMethod,
        suggestedAqi: currentAqi,
        aqiDelta: 0,
        reason: `Your fixed ${act.timeSlot} slot (${act.durationMinutes} min) sits at ${sourceAdjective} NAQI ${currentAqi} (${getAqiCategory(currentAqi).shortLabel}) in ${cityName}. Your timing and ${TRANSPORT_LABELS[act.transportMethod].toLowerCase()} setting remain practical without needing a shift.`,
        timeTradeOff: 'No timing or transport change required.',
        exposureComparison:
          'Slot NAQI aligns reasonably with your fixed schedule constraints; still not a guarantee of zero roadside exposure.',
        confidenceLevel: confidence.level,
        confidenceReason: confidence.reason,
        dataQualityNote: confidence.dataQualityNote,
        practicalAlternatives: [
          'Use AC recirculation mode in cabs/cars through congested intersections.',
          'Keep a spare N95 mask ready if passing active construction dust.',
        ],
        practicalTip: 'Avoid lingering right behind idling exhaust pipes at red lights.',
        status: 'pending',
      });
      continue;
    }

    // Flexible activity — search available non-colliding slots within user availability & flexibility bounds
    const currentHour = currentSlot.hour24;
    const candidateHours = validHours.filter((h) => {
      if (act.timeConstraint === 'flexible_minor' && Math.abs(h.hour24 - currentHour) > 2) {
        return false;
      }
      const candStartMin = h.hour24 * 60;
      const collides = reservedByPlanner.some(
        (res) => res.id !== act.id && intervalsOverlap(candStartMin, act.durationMinutes, res.startMin, res.duration)
      );
      return !collides;
    });

    // Prefer morning/afternoon cleaner slots (avoiding afternoon high-O3 heat for vigorous sports if morning is clean)
    const rankedCandidates = [...candidateHours].sort((a, b) => {
      const aPenalty = act.category === 'sports' && a.hour24 >= 12 && a.hour24 <= 15 && a.o3 > 95 ? 15 : 0;
      const bPenalty = act.category === 'sports' && b.hour24 >= 12 && b.hour24 <= 15 && b.o3 > 95 ? 15 : 0;
      return a.aqi + aPenalty - (b.aqi + bPenalty);
    });

    const bestCandidate = rankedCandidates[0] ?? currentSlot;

    if (act.category === 'sports' && currentAqi >= 220 && bestCandidate.aqi >= 190) {
      reservedByPlanner.push({
        id: act.id,
        startMin: slotToMinutes(act.timeSlot),
        duration: act.durationMinutes,
      });
      suggestionMap.set(act.id, {
        activityId: act.id,
        originalTitle: act.title,
        originalTime: act.timeSlot,
        originalEnvironment: act.environment,
        originalTransport: act.transportMethod,
        originalAqi: currentAqi,
        priority: act.priority,
        isFixedConstraint: false,
        actionType: 'switch_indoor',
        suggestedTitle: `${act.title} (Indoor Workout Switch)`,
        suggestedTime: act.timeSlot,
        suggestedEnvironment: 'indoors',
        suggestedTransport: 'none_indoor',
        suggestedAqi: currentAqi,
        aqiDelta: 0,
        reason: `Across available ${earliestHour}:00–${latestHour}:00 slots in ${cityName}, ${sourceAdjective} NAQI stays elevated (${bestCandidate.aqi}–${currentAqi}). Moving this ${act.durationMinutes}-minute workout indoors is more helpful than shifting outdoor times.`,
        timeTradeOff: 'Zero schedule shift; swaps outdoor park/road setting for an indoor space.',
        exposureComparison:
          'Avoids sustained heavy-breathing outdoor particulate contact compared to exercising in Poor/Very Poor ambient air (illustrative comparison, not medical dose).',
        confidenceLevel: confidence.level,
        confidenceReason: confidence.reason,
        dataQualityNote: confidence.dataQualityNote,
        practicalAlternatives: [
          'Indoor badminton, squash, yoga, or home strength training.',
          'Resume outdoor runs once hourly NAQI drops below elevated bands.',
        ],
        practicalTip: 'Monitor breathing comfort and keep indoor floors damp-wiped.',
        status: 'pending',
      });
      continue;
    }

    const aqiImprovement = currentAqi - bestCandidate.aqi;
    if (aqiImprovement >= 10 && bestCandidate.hourLabel !== act.timeSlot) {
      reservedByPlanner.push({
        id: act.id,
        startMin: bestCandidate.hour24 * 60,
        duration: act.durationMinutes,
      });
      const hourDiff = bestCandidate.hour24 - currentHour;
      const shiftDesc =
        hourDiff > 0
          ? `${hourDiff} hr${hourDiff === 1 ? '' : 's'} later`
          : `${Math.abs(hourDiff)} hr${Math.abs(hourDiff) === 1 ? '' : 's'} earlier`;

      suggestionMap.set(act.id, {
        activityId: act.id,
        originalTitle: act.title,
        originalTime: act.timeSlot,
        originalEnvironment: act.environment,
        originalTransport: act.transportMethod,
        originalAqi: currentAqi,
        priority: act.priority,
        isFixedConstraint: false,
        actionType: 'change_time',
        suggestedTitle: act.title,
        suggestedTime: bestCandidate.hourLabel,
        suggestedEnvironment: act.environment,
        suggestedTransport: act.transportMethod,
        suggestedAqi: bestCandidate.aqi,
        aqiDelta: bestCandidate.aqi - currentAqi,
        reason: `In ${cityName}, ${sourceAdjective} NAQI at ${act.timeSlot} is ${currentAqi} (${currentSlot.urbanFactor.toLowerCase()}). Shifting to ${bestCandidate.hourLabel} (${shiftDesc}) moves this ${act.durationMinutes}-min activity to a relatively lower NAQI slot (${bestCandidate.aqi}) without overlapping your fixed commitments.`,
        timeTradeOff: `Moves activity ${shiftDesc} (${act.timeSlot} → ${bestCandidate.hourLabel}) within your ${CONSTRAINT_LABELS[act.timeConstraint].toLowerCase()} window.`,
        exposureComparison: `Slot NAQI is ${aqiImprovement} points lower (${currentAqi} → ${bestCandidate.aqi}). Lower slot NAQI suggests relatively reduced ambient particulate concentration, though not a guarantee of safety or personal inhaled dose.`,
        confidenceLevel: confidence.level,
        confidenceReason: confidence.reason,
        dataQualityNote: confidence.dataQualityNote,
        practicalAlternatives: [
          'Choose shaded inner lanes away from arterial diesel queues.',
          'Bundle errands into one trip to reduce repeated roadside minutes.',
        ],
        practicalTip:
          bestCandidate.hour24 >= 12 && bestCandidate.hour24 <= 15
            ? 'Carry water and sun protection during midday mixing hours.'
            : 'Keep pace moderate near dusty intersections.',
        status: 'pending',
      });
      continue;
    }

    reservedByPlanner.push({
      id: act.id,
      startMin: slotToMinutes(act.timeSlot),
      duration: act.durationMinutes,
    });
    suggestionMap.set(act.id, {
      activityId: act.id,
      originalTitle: act.title,
      originalTime: act.timeSlot,
      originalEnvironment: act.environment,
      originalTransport: act.transportMethod,
      originalAqi: currentAqi,
      priority: act.priority,
      isFixedConstraint: false,
      actionType: 'keep_as_is',
      suggestedTitle: act.title,
      suggestedTime: act.timeSlot,
      suggestedEnvironment: act.environment,
      suggestedTransport: act.transportMethod,
      suggestedAqi: currentAqi,
      aqiDelta: 0,
      reason: `At ${act.timeSlot}, ${cityName}'s ${sourceAdjective} NAQI is ${currentAqi} (${getAqiCategory(currentAqi).shortLabel}), which is already within ~10 NAQI points of your best non-conflicting window (${bestCandidate.hourLabel}: NAQI ${bestCandidate.aqi}).`,
      timeTradeOff: 'No schedule shift required.',
      exposureComparison:
        'Current slot is already near the lowest available NAQI among open non-overlapping hours (not a guarantee of zero exposure).',
      confidenceLevel: confidence.level,
      confidenceReason: confidence.reason,
      dataQualityNote: confidence.dataQualityNote,
      practicalAlternatives: [
        'Prefer tree-lined or inner parallel streets over main highway corridors.',
        'Carry an N95 mask if walking past active construction sites.',
      ],
      practicalTip: 'Stay hydrated and step back from idling signal queues.',
      status: 'pending',
    });
  }

  // Return in original user timeline order
  return activities
    .map((a) => suggestionMap.get(a.id))
    .filter((s): s is RemixSuggestion => Boolean(s));
}

