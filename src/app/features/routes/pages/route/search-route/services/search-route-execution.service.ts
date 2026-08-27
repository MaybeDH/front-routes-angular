import { computed, inject, Injectable, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouteExecutionService } from '../../../../services/route-execution.service';
import { RouteStatus } from '../../../../models/route-execution/enums/route-status.enum';

@Injectable()
export class SearchRouteExecutionService {
  private readonly routeExecutionService = inject(RouteExecutionService);

  public readonly currentPage = signal(1);
  public readonly pageSize = signal(20);

  // Filtros que SÍ soporta el back:
  public readonly statusFilter = signal<RouteStatus | ''>('');
  public readonly scheduledDate = signal<string>('');

  // Búsqueda por nombre: solo cliente (el back no la soporta)
  public readonly searchTerm = signal<string>('');

  public readonly routeExecutionResource = rxResource({
    params: () => ({
      page: this.currentPage(),
      limit: this.pageSize(),
      status: this.statusFilter(),
      scheduledDate: this.scheduledDate(),
    }),
    stream: ({ params }) =>
      this.routeExecutionService.findAllRouteExecutions({
        page: params.page,
        limit: params.limit,
        ...(params.status && { status: params.status }),
        ...(params.scheduledDate && { scheduledDate: params.scheduledDate }),
      }),
  });

  // Items ya filtrados por nombre en el cliente
  public readonly filteredItems = computed(() => {
    const items = this.routeExecutionResource.value()?.items ?? [];
    const term = this.searchTerm().trim().toLowerCase();
    if (!term) return items;
    return items.filter((i) => i.templateName.toLowerCase().includes(term));
  });

  public cancelRoute(routeExecutionId: string) {
    this.routeExecutionService.changeStatus(routeExecutionId, RouteStatus.CANCELLED).subscribe({
      next: () => {
        this.routeExecutionResource.reload();
      },
      error: (err) => {
        console.error('Error al cancelar la ruta', err);
      },
    });
  }
}
