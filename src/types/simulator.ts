export type PreferencePriority = 'time' | 'balanced' | 'exposure';

export type ScenarioCategory =
  | 'college_commute'
  | 'outdoor_exercise'
  | 'shopping'
  | 'work_commute'
  | 'waiting_outdoors'
  | 'custom';

export type ChoiceSetting = 'outdoors' | 'mixed_transit' | 'indoors';

export type TimeConstraintFit = 'on_time' | 'tight' | 'flexible';

export interface ChoiceOption {
  id: string;
  slotLabel: string; // Option A, Option B, Option C
  title: string;
  summary: string;
  estimatedMinutes: number;
  departureTime: string; // e.g. "08:00"
  setting: ChoiceSetting;
  convenienceScore: number; // 1 to 5
  timeConstraint: TimeConstraintFit;
  whatYouGain: string;
  whatYouTradeOff: string;
  practicalStep: string;
}

export interface TradeOffScenario {
  id: string;
  category: ScenarioCategory;
  categoryLabel: string;
  title: string;
  contextDescription: string;
  defaultCityId: string;
  timeConstraintLabel: string;
  options: ChoiceOption[];
}

export interface EvaluatedChoiceOption extends ChoiceOption {
  sampleSlotAqi: number;
  sampleSlotFactor: string;
  timeEfficiencyScore: number; // 0-100 higher is faster/more convenient
  lowerExposureScore: number; // 0-100 higher means lower relative outdoor exposure consideration
  overallFitScore: number; // weighted by PreferencePriority
  relativeExposureTier: 'Lower Consideration' | 'Moderate Consideration' | 'Higher Consideration';
}
