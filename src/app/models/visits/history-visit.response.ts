import { VisitStatus } from "./enums/status-visit.enum";
import { SyncStatus } from "./enums/sync-status.enum";

export interface HistoryVisits {
    id:                 string;
    waypointName:       string;
    waypointAddress:       string;
    arrivalTimestamp:   Date;
    departureTimestamp: Date;
    syncStatus:         SyncStatus;
    status:             VisitStatus;
}
