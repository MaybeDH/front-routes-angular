export interface VisitFrequencyTemplate {
  templateId: string;
  templateName: string;
  scheduledDays: string[];
}

export interface VisitFrequencyItem {
  waypointId: string;
  waypointName: string;
  templatesCount: number;
  scheduledVisitsPerWeek: number;
  templates: VisitFrequencyTemplate[];
}