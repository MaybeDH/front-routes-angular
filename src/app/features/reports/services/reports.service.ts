import { inject, Injectable } from '@angular/core';
import { environment } from '../../../../environments/environment';
import { ApiPaginatedResponse, ApiSuccessResponse } from '../../../models/api-response.model';

import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { DashboardSumary } from '../models/response/dashboard-sumary';
import { CollaboratorLive } from '../../routes/models/route-execution/dtos/request/collaborators-live';
import { ActivityFeedFilters } from '../models/request/activity-feed-filters';
import { ActivityFeedItem } from '../models/response/activity-feed';
const baseUrl = `${environment.baseUrl}`;

export interface KpiFilters {
  startDate?: string;
  endDate?: string;
  collaboratorId?: string;
}

export interface VisitProofFilters {
  status?: string;
  startDate?: string;
  endDate?: string;
  collaboratorId?: string;
  page?: number;
  limit?: number;
}

export interface AuditLogFilters {
  startDate?: string;
  endDate?: string;
  userId?: string;
  action?: string;
  entity?: string;
  page?: number;
  limit?: number;
}

export interface VisitProof {
  id: string;
  proofNumber: string;
  status: 'pending' | 'generated' | 'sent' | string;
  visitId: string;
  createdAt: string;
  generatedAt: string | null;
  pdfUrl: string | null;
  emailAddress: string;
  collaboratorId: string;
}

export interface AuditMapData {
  visitId: string;
  timestamp: string;
  validationStatus: string;
  distanceCalculatedMeters: number;
  isWithinRadius: boolean;
  collaborator: { id: string | null; name: string | null };
  geoData: {
    clientOfficialLocation: { lat: number; lng: number };
    collaboratorActualLocation: { lat: number; lng: number };
    tenantValidationRadiusMeters: number;
  };
}

export interface AuditLog {
  id: string;
  action: string;
  entity: string;
  userId: string;
  createdAt: string;
  changes: Record<string, unknown>;
}
export interface AuditLogPage {
  count: number;
  items: AuditLog[];
}

export interface KpiFilters {
  startDate?: string;
  endDate?: string;
  userTenantId?: string;
}

export interface KpiRoutes {
  completed: number;
  cancelled: number;
}

export interface KpiVisits {
  completed: number;
  failed_closed: number;
  failed_other: number;
  skipped: number;
}

export interface KpiData {
  routes: KpiRoutes;
  visits: KpiVisits;
}

@Injectable({ providedIn: 'root' })
export class ReportsService {
  private readonly http = inject(HttpClient);

  getKpis(filters: KpiFilters = {}): Observable<ApiSuccessResponse<KpiData>> {
    return this.http.get<ApiSuccessResponse<KpiData>>(`${baseUrl}/reports/kpis`, {
      params: {
        ...(filters.startDate && { startDate: filters.startDate }),
        ...(filters.endDate && { endDate: filters.endDate }),
        ...(filters.collaboratorId && { collaboratorId: filters.collaboratorId }),
      },
    });
  }

  getVisitProofs(filters: VisitProofFilters = {}): Observable<ApiPaginatedResponse<VisitProof>> {
    return this.http.get<ApiPaginatedResponse<VisitProof>>(`${baseUrl}/visit-proofs`, {
      params: {
        page: filters.page ?? 1,
        limit: filters.limit ?? 10,
        ...(filters.status && { status: filters.status }),
        ...(filters.startDate && { startDate: filters.startDate }),
        ...(filters.endDate && { endDate: filters.endDate }),
        ...(filters.collaboratorId && { collaboratorId: filters.collaboratorId }),
      },
    });
  }

  getAuditMap(visitId: string): Observable<ApiSuccessResponse<AuditMapData>> {
    return this.http.get<ApiSuccessResponse<AuditMapData>>(`${baseUrl}/visit/${visitId}/audit-map`);
  }

  getAuditLogs(filters: AuditLogFilters = {}): Observable<ApiPaginatedResponse<AuditLog>> {
    return this.http.get<ApiPaginatedResponse<AuditLog>>(`${baseUrl}/audit-logs`, {
      params: {
        page: filters.page ?? 1,
        limit: filters.limit ?? 10,
        ...(filters.startDate && { startDate: filters.startDate }),
        ...(filters.endDate && { endDate: filters.endDate }),
        ...(filters.userId && { userId: filters.userId }),
        ...(filters.action && { action: filters.action }),
        ...(filters.entity && { entity: filters.entity }),
      },
    });
  }

  public getLiveCollaborators(): Observable<ApiSuccessResponse<CollaboratorLive[]>> {
    return this.http.get<ApiSuccessResponse<CollaboratorLive[]>>(
      `${baseUrl}/reports/collaborators-live`,
    );
  }
  public getDashboardSummary(): Observable<ApiSuccessResponse<DashboardSumary>> {
    return this.http.get<ApiSuccessResponse<DashboardSumary>>(
      `${baseUrl}/reports/dashboard-summary`,
    );
  }

  public getActivityFeed(
  filters: ActivityFeedFilters = {}
): Observable<ApiSuccessResponse<ActivityFeedItem[]>> {
  return this.http.get<ApiSuccessResponse<ActivityFeedItem[]>>(
    `${baseUrl}/reports/activity-feed`,
    {
      params: {
        ...(filters.limit && { limit: filters.limit }),
        ...(filters.fromDate && { fromDate: filters.fromDate }),
      },
    }
  );
}

}
