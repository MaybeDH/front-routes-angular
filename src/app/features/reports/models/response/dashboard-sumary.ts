
export interface DashboardSumary {
    activeRoutes:  number;
    effectiveness: number;
    alerts:        Alerts;
    collaborators: Collaborators;
}

export interface Alerts {
    outOfRadius: number;
}

export interface Collaborators {
    activeToday: number;
}
