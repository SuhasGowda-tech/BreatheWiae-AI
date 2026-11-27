import { lookupHourlyAqi } from './demoAirQualityData';
import { HourlyPoint } from '../types/airQuality';
import {
  ChoiceOption,
  ChoiceSetting,
  EvaluatedChoiceOption,
  PreferencePriority,
  TradeOffScenario,
} from '../types/simulator';

export const PRESET_SCENARIOS: TradeOffScenario[] = [
  {
    id: 'college-commute-blr',
    category: 'college_commute',
    categoryLabel: 'College Commute',
    title: 'Morning College Travel Across Traffic Corridor',
    contextDescription:
      'A college student needs to reach campus for morning lectures across a busy arterial corridor with road dust and bus/two-wheeler traffic.',
    defaultCityId: 'bengaluru-koramangala',
    timeConstraintLabel: 'First lecture at 09:00 AM · Attendance matters',
    options: [
      {
        id: 'opt-a',
        slotLabel: 'Option A',
        title: 'Leave Now (08:00) via Bus / Two-Wheeler',
        summary: 'Direct arterial road travel during peak morning rush hour.',
        estimatedMinutes: 35,
        departureTime: '08:00',
        setting: 'outdoors',
        convenienceScore: 5,
        timeConstraint: 'on_time',
        whatYouGain: 'Arrives comfortably before 09:00 AM with a direct single-leg trip.',
        whatYouTradeOff:
          'Coincides with peak morning signal exhaust and open roadside dust (higher sample NAQI slot).',
        practicalStep: 'Wear a snug N95 mask under helmet or sit away from bus windows.',
      },
      {
        id: 'opt-b',
        slotLabel: 'Option B',
        title: 'Leave Later (10:00) After Peak Rush',
        summary: 'Attend first session online/notes and travel once traffic thins.',
        estimatedMinutes: 30,
        departureTime: '10:00',
        setting: 'mixed_transit',
        convenienceScore: 3,
        timeConstraint: 'tight',
        whatYouGain:
          'Avoids the heaviest morning inversion and bumper-to-bumper junction idling.',
        whatYouTradeOff:
          'Misses in-person attendance for the 09:00 AM class unless schedule permits.',
        practicalStep: 'Confirm morning lecture flexibility before delaying departure.',
      },
      {
        id: 'opt-c',
        slotLabel: 'Option C',
        title: 'Alternative Route (08:00) via Metro + Inner Lane',
        summary: 'Walk through quieter residential lanes to enclosed Metro coach.',
        estimatedMinutes: 48,
        departureTime: '08:00',
        setting: 'mixed_transit',
        convenienceScore: 4,
        timeConstraint: 'on_time',
        whatYouGain:
          'Spends most travel minutes inside enclosed AC coaches, away from open arterial road dust.',
        whatYouTradeOff: 'Adds ~13 minutes total travel time and a short last-mile walk.',
        practicalStep: 'Use shaded residential lanes rather than main flyover footpaths.',
      },
    ],
  },
  {
    id: 'outdoor-exercise-del',
    category: 'outdoor_exercise',
    categoryLabel: 'Outdoor Exercise',
    title: 'Daily Cardio & Cricket / Running Practice',
    contextDescription:
      'Planning a 45-minute cardio workout when stagnant morning haze or elevated particulates are present.',
    defaultCityId: 'delhi-anand-vihar',
    timeConstraintLabel: '45-min daily fitness slot before classes or work',
    options: [
      {
        id: 'opt-a',
        slotLabel: 'Option A',
        title: 'Outdoor Run Now (07:00) in Neighborhood Park',
        summary: 'Keep usual early-morning outdoor running routine.',
        estimatedMinutes: 45,
        departureTime: '07:00',
        setting: 'outdoors',
        convenienceScore: 5,
        timeConstraint: 'on_time',
        whatYouGain: 'Zero schedule disruption and outdoor sunlight/fresh air feel.',
        whatYouTradeOff:
          'Cool early-morning air often traps overnight particulates near ground level; deep breathing increases air intake.',
        practicalStep: 'Lower pace to conversational effort and stay deep inside tree cover.',
      },
      {
        id: 'opt-b',
        slotLabel: 'Option B',
        title: 'Shift Outdoors to Midday Dispersion (14:00)',
        summary: 'Move brisk walk or light drills to the afternoon dispersion window.',
        estimatedMinutes: 40,
        departureTime: '14:00',
        setting: 'outdoors',
        convenienceScore: 3,
        timeConstraint: 'flexible',
        whatYouGain:
          'Afternoon thermal mixing typically yields lower sample particulate levels than dawn or late evening.',
        whatYouTradeOff:
          'Harder to fit during work/college hours and requires sun/heat hydration.',
        practicalStep: 'Keep intensity moderate if afternoon ozone or heat rises.',
      },
      {
        id: 'opt-c',
        slotLabel: 'Option C',
        title: 'Indoor Switch (07:00) — Badminton / Home Circuit',
        summary: 'Replace outdoor run with indoor court play or home strength mobility.',
        estimatedMinutes: 45,
        departureTime: '07:00',
        setting: 'indoors',
        convenienceScore: 4,
        timeConstraint: 'on_time',
        whatYouGain:
          'Keeps your morning schedule intact while avoiding heavy outdoor particulate inhalation.',
        whatYouTradeOff: 'Trades open park scenery for an indoor room or court.',
        practicalStep: 'Keep roadside windows shut and run a fan/HEPA filter in the room.',
      },
    ],
  },
  {
    id: 'market-shopping-bom',
    category: 'shopping',
    categoryLabel: 'Shopping',
    title: 'Evening Sabzi Mandi & Grocery Run',
    contextDescription:
      'Picking up fresh groceries along a bustling market road with evening auto traffic and street dust.',
    defaultCityId: 'mumbai-bkc',
    timeConstraintLabel: 'Need groceries ready before dinner prep (~20:00)',
    options: [
      {
        id: 'opt-a',
        slotLabel: 'Option A',
        title: 'Walk Main Market Road at Peak (18:00)',
        summary: 'Usual evening walk along busy main street vendors.',
        estimatedMinutes: 40,
        departureTime: '18:00',
        setting: 'outdoors',
        convenienceScore: 5,
        timeConstraint: 'on_time',
        whatYouGain: 'Most convenient after-work timing with full stall variety.',
        whatYouTradeOff:
          'Peak 18:00–20:00 commute traffic kicks up roadside PM10 and exhaust fumes.',
        practicalStep: 'Carry a cloth bag + N95 mask and step off main intersections.',
      },
      {
        id: 'opt-b',
        slotLabel: 'Option B',
        title: 'Shop Earlier in Afternoon Window (14:00)',
        summary: 'Quick midday errand when road traffic is noticeably lighter.',
        estimatedMinutes: 30,
        departureTime: '14:00',
        setting: 'outdoors',
        convenienceScore: 3,
        timeConstraint: 'flexible',
        whatYouGain:
          'Shorter queue times and lower sample traffic-hour particulate buildup.',
        whatYouTradeOff: 'Requires stepping out midday; warmer sun exposure.',
        practicalStep: 'Batch 3–4 days of produce in one trip to cut repeat evening errands.',
      },
      {
        id: 'opt-c',
        slotLabel: 'Option C',
        title: 'Inner-Lane Store / Consolidated Delivery (18:00)',
        summary: 'Use residential neighborhood shop off main road or consolidated basket.',
        estimatedMinutes: 20,
        departureTime: '18:00',
        setting: 'mixed_transit',
        convenienceScore: 4,
        timeConstraint: 'on_time',
        whatYouGain:
          'Cuts outdoor roadside walking time in half while meeting dinner deadline.',
        whatYouTradeOff: 'Slightly narrower selection than the main mandi street.',
        practicalStep: 'Run kitchen exhaust fan while unpacking and prepping dinner.',
      },
    ],
  },
  {
    id: 'work-commute-pun',
    category: 'work_commute',
    categoryLabel: 'Work Commute',
    title: 'Office / Tech-Park Morning Commute',
    contextDescription:
      'Deciding how and when to travel across a high-density IT corridor for a 10:00 AM team stand-up.',
    defaultCityId: 'hyderabad-hitec',
    timeConstraintLabel: 'Stand-up at 10:00 AM · Laptop bag',
    options: [
      {
        id: 'opt-a',
        slotLabel: 'Option A',
        title: 'Two-Wheeler Arterial Ride (09:00)',
        summary: 'Fastest door-to-door ride on main highway/flyover.',
        estimatedMinutes: 32,
        departureTime: '09:00',
        setting: 'outdoors',
        convenienceScore: 5,
        timeConstraint: 'on_time',
        whatYouGain: 'Door-to-door flexibility and fastest typical point-to-point time.',
        whatYouTradeOff:
          'Direct exposure to diesel bus plumes, construction dust, and signal idling at 09:00.',
        practicalStep: 'Close full-face helmet visor and wear a well-sealed N95/FFP2.',
      },
      {
        id: 'opt-b',
        slotLabel: 'Option B',
        title: 'AC Metro / Office Shuttle (08:30)',
        summary: 'Leave slightly earlier using enclosed air-conditioned transit.',
        estimatedMinutes: 46,
        departureTime: '08:30',
        setting: 'mixed_transit',
        convenienceScore: 4,
        timeConstraint: 'on_time',
        whatYouGain:
          'Enclosed filtered cabin shields against coarse road dust and direct tailpipes.',
        whatYouTradeOff: 'Requires leaving 14 minutes earlier and short station walk.',
        practicalStep: 'Wait inside station concourse rather than curb-side bus bays.',
      },
      {
        id: 'opt-c',
        slotLabel: 'Option C',
        title: 'Remote Morning + Late Commute (12:00)',
        summary: 'Take 10 AM stand-up from home, travel midday when roads clear.',
        estimatedMinutes: 26,
        departureTime: '12:00',
        setting: 'indoors',
        convenienceScore: 3,
        timeConstraint: 'flexible',
        whatYouGain:
          'Skips morning traffic congestion completely and aligns travel with midday dispersion.',
        whatYouTradeOff: 'Requires hybrid-work approval for morning hours.',
        practicalStep: 'Keep home study windows closed during 08:00–10:00 rush.',
      },
    ],
  },
  {
    id: 'waiting-outdoors-jpr',
    category: 'waiting_outdoors',
    categoryLabel: 'Waiting Outdoors',
    title: '25-Minute Wait at Busy Roadside Junction',
    contextDescription:
      'Waiting for a pickup, intercity bus, or school van near an active traffic intersection.',
    defaultCityId: 'jaipur-mi-road',
    timeConstraintLabel: 'Fixed pickup arrival window · Need to stay nearby',
    options: [
      {
        id: 'opt-a',
        slotLabel: 'Option A',
        title: 'Wait Curbside at Main Signal (18:00)',
        summary: 'Stand directly at the road edge for instant boarding.',
        estimatedMinutes: 25,
        departureTime: '18:00',
        setting: 'outdoors',
        convenienceScore: 5,
        timeConstraint: 'on_time',
        whatYouGain: 'Zero risk of missing pickup; immediate visibility.',
        whatYouTradeOff:
          'Concentrated tailpipe NO₂, CO, and resuspended dust right beside idling vehicles.',
        practicalStep: 'Step at least 10–15 metres upwind from idling bus/auto exhausts.',
      },
      {
        id: 'opt-b',
        slotLabel: 'Option B',
        title: 'Wait Inside Adjacent Shop / Setback Canopy (18:00)',
        summary: 'Wait indoors or 20 m back from road edge until pickup calls.',
        estimatedMinutes: 25,
        departureTime: '18:00',
        setting: 'indoors',
        convenienceScore: 4,
        timeConstraint: 'on_time',
        whatYouGain:
          'Substantially cuts direct roadside dust and exhaust contact with zero time loss.',
        whatYouTradeOff: 'Requires watching phone/notification to step out when vehicle nears.',
        practicalStep: 'Ask pickup driver to call 2 minutes before reaching the junction.',
      },
      {
        id: 'opt-c',
        slotLabel: 'Option C',
        title: 'Walk 1 Block to Quiet Side Street Pickup (18:00)',
        summary: 'Coordinate pickup one lane off the main arterial road.',
        estimatedMinutes: 30,
        departureTime: '18:00',
        setting: 'outdoors',
        convenienceScore: 3,
        timeConstraint: 'tight',
        whatYouGain: 'Avoids congested signal bottleneck and speeds up vehicle turnaround.',
        whatYouTradeOff: 'Adds a 5-minute walk and quick coordination with driver.',
        practicalStep: 'Share live landmark pin on an inner street away from construction.',
      },
    ],
  },
];

export function evaluateScenarioOptions(
  options: ChoiceOption[],
  hourlyTrend: HourlyPoint[],
  preference: PreferencePriority
): EvaluatedChoiceOption[] {
  const maxMinutes = Math.max(45, ...options.map((o) => o.estimatedMinutes));
  const minMinutes = Math.min(...options.map((o) => o.estimatedMinutes));

  return options.map((opt) => {
    const slot = lookupHourlyAqi(hourlyTrend, opt.departureTime);

    // 1. Time & Convenience Score (0-100)
    const minuteRange = Math.max(15, maxMinutes - minMinutes);
    const speedFactor = 1 - (opt.estimatedMinutes - minMinutes) / (minuteRange * 1.4);
    const constraintBonus =
      opt.timeConstraint === 'on_time' ? 18 : opt.timeConstraint === 'tight' ? 6 : 0;
    const conveniencePart = (opt.convenienceScore / 5) * 42;
    const timeEfficiencyScore = Math.min(
      98,
      Math.max(18, Math.round(speedFactor * 40 + conveniencePart + constraintBonus))
    );

    // 2. Relative Lower-Exposure Score (0-100) — qualitative comparison index based on setting + sample slot NAQI
    const settingFactor =
      opt.setting === 'indoors' ? 0.35 : opt.setting === 'mixed_transit' ? 0.65 : 1.0;
    const durationFactor = Math.min(1.2, Math.max(0.75, opt.estimatedMinutes / 45));
    const relativeLoad = slot.aqi * settingFactor * durationFactor;
    const lowerExposureScore = Math.min(
      96,
      Math.max(14, Math.round(100 - (relativeLoad / 320) * 85))
    );

    // 3. Preference-Weighted Overall Fit
    let overallFitScore: number;
    if (preference === 'time') {
      overallFitScore = Math.round(timeEfficiencyScore * 0.72 + lowerExposureScore * 0.28);
    } else if (preference === 'exposure') {
      overallFitScore = Math.round(lowerExposureScore * 0.74 + timeEfficiencyScore * 0.26);
    } else {
      overallFitScore = Math.round(timeEfficiencyScore * 0.5 + lowerExposureScore * 0.5);
    }

    const relativeExposureTier: EvaluatedChoiceOption['relativeExposureTier'] =
      lowerExposureScore >= 68
        ? 'Lower Consideration'
        : lowerExposureScore >= 44
        ? 'Moderate Consideration'
        : 'Higher Consideration';

    return {
      ...opt,
      sampleSlotAqi: slot.aqi,
      sampleSlotFactor: slot.urbanFactor,
      timeEfficiencyScore,
      lowerExposureScore,
      overallFitScore,
      relativeExposureTier,
    };
  });
}

export function buildTradeOffSummaryText(
  option: EvaluatedChoiceOption,
  allOptions: EvaluatedChoiceOption[],
  preference: PreferencePriority,
  city: string
): string {
  const bestExposure = [...allOptions].sort((a, b) => b.lowerExposureScore - a.lowerExposureScore)[0];
  const fastest = [...allOptions].sort((a, b) => a.estimatedMinutes - b.estimatedMinutes)[0];

  const prefLabel =
    preference === 'time'
      ? 'Prioritize Time'
      : preference === 'exposure'
      ? 'Reduce Outdoor Exposure'
      : 'Balance Both';

  const parts: string[] = [
    `Under "${prefLabel}" in ${city} (sample ${option.departureTime} slot ~NAQI ${option.sampleSlotAqi}), "${option.title}" scores ${option.overallFitScore}/100 overall.`,
  ];

  if (option.id === bestExposure.id && option.id === fastest.id) {
    parts.push(
      'It offers both the lowest relative exposure profile and the quickest estimated duration among your three choices.'
    );
  } else if (option.id === bestExposure.id) {
    parts.push(
      `Compared with ${fastest.title} (${fastest.estimatedMinutes} min), this option lowers relative outdoor contact—trading off ${
        option.estimatedMinutes > fastest.estimatedMinutes
          ? `${option.estimatedMinutes - fastest.estimatedMinutes} extra minutes`
          : 'some schedule flexibility'
      }.`
    );
  } else if (option.id === fastest.id) {
    parts.push(
      `It saves time (${option.estimatedMinutes} min) and maximizes convenience (${option.convenienceScore}/5), though ${bestExposure.title} offers lower relative outdoor exposure.`
    );
  } else {
    parts.push(
      `It sits as a middle-ground trade-off between ${fastest.title} (${fastest.estimatedMinutes} min) and ${bestExposure.title} (lowest relative exposure).`
    );
  }

  return parts.join(' ');
}

export const SETTING_LABELS: Record<ChoiceSetting, string> = {
  outdoors: 'Outdoors (Open Air)',
  mixed_transit: 'Mixed (Enclosed + Walk)',
  indoors: 'Indoors / Sheltered',
};
