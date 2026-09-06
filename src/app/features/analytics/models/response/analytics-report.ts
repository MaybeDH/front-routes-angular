export interface AnalyticsMetric {
  value: number | null;
  numerator: number;
  denominator: number;
  unit: 'percent' | 'count' | 'minutes' | 'hours' | 'per_hour';
  unavailableReason?: string;
}
export interface AnalyticsComparisonMetric {
  value: number | null;
  absoluteChange: number | null;
  percentChange: number | null;
}
export interface AnalyticsComparison {
  available: boolean;
  previousPeriod: { startDate: string; endDate: string };
  metrics: Record<string, AnalyticsComparisonMetric>;
}
export interface AnalyticsMetrics {
  operationalCompliance: AnalyticsMetric;
  successRate: AnalyticsMetric;
  punctuality: AnalyticsMetric;
  durationDeviationPercent: AnalyticsMetric;
  durationDeviationMinutes: AnalyticsMetric;
  productivity: AnalyticsMetric;
  gpsCoverage: AnalyticsMetric;
  gpsCompliance: AnalyticsMetric;
  undetectedStops: AnalyticsMetric;
}
export interface AnalyticsReport {
  period: { startDate: string; endDate: string; timezone: string };
  hasData: boolean;
  routes: { completed: number; cancelled: number };
  visits: {
    plannedStops: number;
    completed: number;
    failedClosed: number;
    failedOther: number;
    skipped: number;
    attempted: number;
  };
  metrics: AnalyticsMetrics;
  comparison: AnalyticsComparison;
}
export interface ActivityCalendarDay {
  date: string;
  count: number;
  level: number;
}
export interface ActivityCalendar {
  period: { startDate: string; endDate: string; timezone: string };
  days: ActivityCalendarDay[];
  totalActions: number;
  maxDailyActions: number;
}
export type AnalyticsTrendMetric = 'operationalCompliance' | 'successRate' | 'punctuality';
export interface AnalyticsTrendDay {
  date: string;
  visits: { completed: number; failedClosed: number; failedOther: number; skipped: number; attempted: number };
  metrics: Record<AnalyticsTrendMetric, number | null>;
}
export interface AnalyticsTrend {
  period: { startDate: string; endDate: string; timezone: string };
  days: AnalyticsTrendDay[];
}
