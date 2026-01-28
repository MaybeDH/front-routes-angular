export interface Waypoints {
    createdAt:      Date;
    updatedAt:      Date;
    createdBy:      null;
    updatedBy:      null;
    id:             string;
    tenantId:       string;
    name:           string;
    contactName:    string;
    contactPhone:   string;
    address:        string;
    zone:           string;
    location:       Location;
    visitFrequency: VisitFrequency;
    status:         string;
    notes:          string;
}

export type VisitFrequency = 'daily'|'weekly'|'biweekly'|'monthly'


export interface Location {
    type:        string;
    coordinates: number[];
}
