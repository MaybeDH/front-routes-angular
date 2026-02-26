export enum VisitFrequency {
    Daily = 'daily',
    Weekly = 'weekly',
    Biweekly = 'biweekly',
    Monthly = 'monthly'
}

export const VisitFrequencyLabel: Record<VisitFrequency, string> = {
    [VisitFrequency.Daily]: 'Diario',
    [VisitFrequency.Weekly]: 'Semanal',
    [VisitFrequency.Biweekly]: 'Quincenal',
    [VisitFrequency.Monthly]: 'Mensual'
}
