import { VisitStatus } from "../../../routes/models/visit/visit.model";
import { SyncStatus } from "../sync-status.enum";

export interface HistoryVisits {
    id:                 string;
    waypointName:       string;
    waypointAddress:       string;
    arrivalTimestamp:   Date;
    departureTimestamp: Date;
    syncStatus:         SyncStatus;
    status:             VisitStatus;
}
