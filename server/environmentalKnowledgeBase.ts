export interface KnowledgeDocument {
  id: string;
  title: string;
  organization: 'CPCB' | 'WHO' | 'MoEFCC' | 'ICMR' | 'Atmospheric Science';
  sourceTitle: string;
  sourceYear: string;
  category: 'standards' | 'pollutants' | 'health' | 'meteorology' | 'mitigation' | 'monitoring';
  keywords: string[];
  summary: string;
  fullExcerpt: string;
  officialReference: string;
}

export const ENVIRONMENTAL_KNOWLEDGE_BASE: KnowledgeDocument[] = [
  {
    id: 'cpcb-naqi-standards',
    title: 'Indian National Air Quality Index (NAQI) Framework and Breakpoints',
    organization: 'CPCB',
    sourceTitle: 'National Air Quality Index Technical Report',
    sourceYear: '2014',
    category: 'standards',
    keywords: ['cpcb', 'naqi', 'aqi', 'breakpoint', 'standards', 'category', 'bands', 'good', 'satisfactory', 'moderate', 'poor', 'very poor', 'severe'],
    summary: 'Defines 6 official Indian AQI categories: Good (0–50), Satisfactory (51–100), Moderately Polluted (101–200), Poor (201–300), Very Poor (301–400), and Severe (401–500).',
    fullExcerpt: 'The National Air Quality Index (NAQI) transforms complex pollutant concentrations into a single numerical index from 0 to 500 across six categories: Good (0-50, minimal health impact), Satisfactory (51-100, minor breathing discomfort to sensitive people), Moderately Polluted (101-200, breathing discomfort to people with lung, asthma and heart diseases), Poor (201-300, breathing discomfort on prolonged exposure), Very Poor (301-400, respiratory illness on prolonged exposure), and Severe (401-500, affects healthy people and seriously impacts those with existing diseases). The index is governed by official sub-index linear interpolation algorithms.',
    officialReference: 'Central Pollution Control Board (CPCB), Ministry of Environment, Forest and Climate Change (MoEFCC), Govt. of India (2014).',
  },
  {
    id: 'cpcb-data-sufficiency',
    title: 'CPCB NAQI Data Sufficiency and Dominant Pollutant Rules',
    organization: 'CPCB',
    sourceTitle: 'NAQI Computation Protocol',
    sourceYear: '2015',
    category: 'standards',
    keywords: ['data sufficiency', 'calculation', 'dominant pollutant', 'pm2.5', 'pm10', 'sub-index', 'minimum pollutants', 'validity'],
    summary: 'CPCB methodology mandates minimum 3 valid pollutants with at least PM2.5 or PM10. Overall NAQI equals the maximum sub-index of the dominant pollutant.',
    fullExcerpt: 'According to official CPCB methodology, computing a valid National Air Quality Index requires readings for at least three pollutants, of which one must be either PM2.5 or PM10. The sub-index for each pollutant is calculated using piecewise linear interpolation across predefined concentration breakpoints. The maximum sub-index among all evaluated pollutants is declared as the overall AQI, and the corresponding pollutant is designated as the dominant pollutant.',
    officialReference: 'CPCB Guidelines for Real-Time Ambient Air Quality Monitoring.',
  },
  {
    id: 'who-guidelines-2021',
    title: 'WHO Global Air Quality Guidelines (2021) Health Benchmarks',
    organization: 'WHO',
    sourceTitle: 'WHO Global Air Quality Guidelines: Particulate Matter, Ozone, Nitrogen Dioxide, Sulfur Dioxide and Carbon Monoxide',
    sourceYear: '2021',
    category: 'health',
    keywords: ['who', 'world health organization', 'guidelines', 'limits', 'health limits', 'annual', '24-hour', 'exposure'],
    summary: 'WHO recommends 24-hour mean limits of 15 µg/m³ for PM2.5, 45 µg/m³ for PM10, and 25 µg/m³ for NO2, emphasizing that no safe threshold of particulate exposure exists.',
    fullExcerpt: 'The 2021 WHO Global Air Quality Guidelines updated critical health benchmarks based on extensive epidemiological evidence. The recommended 24-hour mean concentrations are: PM2.5 not to exceed 15 µg/m³ (annual 5 µg/m³), PM10 not to exceed 45 µg/m³ (annual 15 µg/m³), NO2 not to exceed 25 µg/m³ (annual 10 µg/m³), and 8-hour maximum Ozone (O3) not to exceed 100 µg/m³. Particulate matter has been classified by IARC as a Group 1 human carcinogen, with fine particles penetrating deep into pulmonary alveoli and systemic blood circulation.',
    officialReference: 'World Health Organization (WHO), Geneva (2021). ISBN 978-92-4-003422-8.',
  },
  {
    id: 'pollutants-pm25-pm10',
    title: 'Particulate Matter: PM2.5 vs PM10 Mechanics and Health Impacts',
    organization: 'ICMR',
    sourceTitle: 'India State-Level Disease Burden Initiative: Air Pollution Study',
    sourceYear: '2020',
    category: 'pollutants',
    keywords: ['pm2.5', 'pm10', 'particulate', 'fine particles', 'coarse dust', 'lungs', 'alveoli', 'health', 'heart', 'asthma'],
    summary: 'PM2.5 (≤2.5 µm) originates from combustion and penetrates pulmonary capillaries, while PM10 (≤10 µm) includes resuspended road dust irritating upper airways.',
    fullExcerpt: 'Particulate matter is categorized by aerodynamic diameter. PM10 (coarse particles ≤10 µm) mainly consists of resuspended road dust, construction debris, and agricultural soil. These deposit primarily in the nasal cavity, trachea, and bronchi, triggering cough, allergic rhinitis, and asthma exacerbations. PM2.5 (fine particles ≤2.5 µm, ~1/30th the diameter of a human hair) originates primarily from vehicular combustion, biomass burning, and secondary sulfate/nitrate formation. PM2.5 penetrates deep into lung alveoli, crosses the blood-air barrier, and causes systemic vascular inflammation, ischemic heart disease, stroke, and chronic obstructive pulmonary disease (COPD).',
    officialReference: 'Indian Council of Medical Research (ICMR) & Lancet Planetary Health (2020).',
  },
  {
    id: 'meteorology-inversion',
    title: 'Temperature Inversion and Boundary Layer Dynamics in Indian Cities',
    organization: 'Atmospheric Science',
    sourceTitle: 'Urban Boundary Layer and Pollution Dispersion in the Indo-Gangetic Plain',
    sourceYear: '2022',
    category: 'meteorology',
    keywords: ['temperature inversion', 'inversion', 'winter', 'meteorology', 'dispersion', 'boundary layer', 'calm wind', 'fog', 'smog', 'delhi'],
    summary: 'Winter nocturnal radiative cooling traps surface air beneath warm air caps, reducing planetary boundary layer height to 100–300 m and causing extreme pollution spikes.',
    fullExcerpt: 'During Indian winter months (especially November to February across northern and central India), surface radiational cooling under clear night skies creates strong thermal inversions, where colder, denser ground-level air is trapped beneath a warmer upper layer. The planetary boundary layer (mixing height) shrinks from ~1500–2000 meters in daytime down to 100–300 meters at dawn. Combined with calm surface winds (<5 km/h), this acts as an atmospheric lid, preventing vertical and horizontal dispersion of vehicular and heating emissions, causing severe morning AQI spikes that typically ease by midday as solar insolation breaks the inversion.',
    officialReference: 'Journal of Geophysical Research: Atmospheres / IMD Technical Review.',
  },
  {
    id: 'grap-emergency-ncap',
    title: 'Graded Response Action Plan (GRAP) and National Clean Air Programme (NCAP)',
    organization: 'MoEFCC',
    sourceTitle: 'Commission for Air Quality Management (CAQM) Guidelines',
    sourceYear: '2023',
    category: 'standards',
    keywords: ['grap', 'ncap', 'graded response', 'emergency', 'stage 1', 'stage 2', 'stage 3', 'stage 4', 'restrictions', 'construction ban'],
    summary: 'GRAP defines emergency response stages: Stage I (Poor: 201–300), Stage II (Very Poor: 301–400), Stage III (Severe: 401–450), and Stage IV (Severe+: >450) with tiered operational bans.',
    fullExcerpt: 'The Graded Response Action Plan (GRAP) implemented by the Commission for Air Quality Management (CAQM) mandates emergency municipal and industrial interventions across four severity tiers: Stage I (AQI 201-300: mechanized sweeping, water sprinkling, anti-smog guns); Stage II (AQI 301-400: diesel generator bans, synchronized traffic flow); Stage III (AQI 401-450: ban on non-essential construction, demolition, brick kilns, and BS-III petrol / BS-IV diesel cars); and Stage IV (AQI >450: ban on commercial truck entry, closure of schools, 50% remote work advisories).',
    officialReference: 'Ministry of Environment, Forest and Climate Change (MoEFCC) & CAQM Gazette Notification.',
  },
  {
    id: 'mitigation-n95-hepa',
    title: 'Personal Exposure Mitigation: N95/FFP2 Respirators and Indoor Filtration',
    organization: 'CPCB',
    sourceTitle: 'Advisory on Personal Protection and Indoor Air Quality',
    sourceYear: '2022',
    category: 'mitigation',
    keywords: ['n95', 'mask', 'respirator', 'hepa', 'purifier', 'protection', 'cloth mask', 'cadr', 'indoor air', 'ventilation'],
    summary: 'Standard cloth masks filter less than 30% of PM2.5, whereas certified N95/FFP2 respirators capture ≥95% of fine particulates. True HEPA filters capture 99.97% of particles down to 0.3 µm.',
    fullExcerpt: 'Ordinary cloth masks and surgical masks lack airtight perimeter facial seals and generally filter less than 25-35% of PM2.5 aerosols. Certified N95, KN95, or FFP2 respirators equipped with electrostatic melt-blown polypropylene filter media capture at least 95% of airborne particles down to 0.3 micrometers when tightly fitted across the nose bridge and chin. For indoor environments, high-efficiency particulate air (HEPA) purifiers certified for 99.97% removal efficiency at 0.3 µm should be sized according to room volume and Clean Air Delivery Rate (CADR). Cross-ventilation should be restricted during early morning and late evening inversion hours and maximized around midday when ambient AQI is lowest.',
    officialReference: 'CPCB Public Health Advisory & NIOSH Technical Bulletin.',
  },
  {
    id: 'monitoring-cams-vs-ground',
    title: 'Atmospheric Chemistry Grid Models (CAMS) vs Physical CAAQMS Ground Monitors',
    organization: 'Atmospheric Science',
    sourceTitle: 'Copernicus Atmosphere Monitoring Service (CAMS) Validation & Verification',
    sourceYear: '2023',
    category: 'monitoring',
    keywords: ['cams', 'copernicus', 'open-meteo', 'caaqms', 'ground station', 'sensor', 'model', 'resolution', 'grid', 'limitations'],
    summary: 'CAMS atmospheric models provide regional grid averages (~11–40 km) through satellite assimilation and chemical transport equations, whereas CAAQMS stations measure localized point concentrations.',
    fullExcerpt: 'Air quality intelligence systems utilize two complementary monitoring approaches. Continuous Ambient Air Quality Monitoring Stations (CAAQMS) deployed by CPCB and state boards utilize beta-attenuation monitors (BAM) and chemiluminescence analyzers to report ground-level point concentrations within a localized radius (~1-3 km). In contrast, the Copernicus Atmosphere Monitoring Service (CAMS) operated by ECMWF models atmospheric chemical transport, assimilating satellite aerosol optical depth (AOD) and meteorological reanalysis across regional grid cells (~11 km to 40 km). While CAMS provides uniform continuous spatial coverage, it smooths localized point emissions like street-level traffic junctions, which explains minor variances against physical station monitors.',
    officialReference: 'European Centre for Medium-Range Weather Forecasts (ECMWF) / CAMS Documentation.',
  },
];

export interface KnowledgeRetrievalResult {
  query: string;
  matchedDocuments: KnowledgeDocument[];
  topSources: Array<{
    title: string;
    organization: string;
    sourceTitle: string;
    sourceYear: string;
    officialReference: string;
  }>;
}

export function retrieveRelevantKnowledge(query: string, maxResults = 3): KnowledgeRetrievalResult {
  const normalized = query.toLowerCase().trim();
  const tokens = normalized.split(/[\s,?.!;:()"-]+/).filter((t) => t.length >= 2);

  const scored = ENVIRONMENTAL_KNOWLEDGE_BASE.map((doc) => {
    let score = 0;

    // Check title match
    const titleLower = doc.title.toLowerCase();
    for (const token of tokens) {
      if (titleLower.includes(token)) score += 5;
    }

    // Check keywords
    for (const kw of doc.keywords) {
      if (tokens.includes(kw.toLowerCase())) {
        score += 8;
      } else if (normalized.includes(kw.toLowerCase())) {
        score += 4;
      }
    }

    // Check summary & full excerpt
    const excerptLower = doc.fullExcerpt.toLowerCase();
    for (const token of tokens) {
      if (excerptLower.includes(token)) score += 1;
    }

    return { doc, score };
  });

  scored.sort((a, b) => b.score - a.score);

  // Return documents with positive match score, or top default documents if no specific match
  const selected = scored
    .filter((item) => item.score > 0)
    .slice(0, maxResults)
    .map((item) => item.doc);

  const finalDocs =
    selected.length > 0
      ? selected
      : [ENVIRONMENTAL_KNOWLEDGE_BASE[0], ENVIRONMENTAL_KNOWLEDGE_BASE[3]];

  return {
    query,
    matchedDocuments: finalDocs,
    topSources: finalDocs.map((d) => ({
      title: d.title,
      organization: d.organization,
      sourceTitle: d.sourceTitle,
      sourceYear: d.sourceYear,
      officialReference: d.officialReference,
    })),
  };
}
