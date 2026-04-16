import { computed, inject, Injectable, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { of, tap } from 'rxjs';
import { RouteTemplateService } from '../../../../services/route-template.service';
import { WeekDay, WeekDayLabels } from '../../../../../../models/enums/week-day.enum';
import { RouteTemplateResponse } from '../../../../models/route-template/dtos/response/route-template.response';
import { RouteTemplateStopResponse } from '../../../../models/route-template/dtos/response/route-template-stop.response';
import { RtPaginatorData } from '../../../../../../shared/components/rt-paginator/interfaces/paginator-data.interface';
import { PageChangeEvent } from '../../../../../../shared/components/rt-paginator/interfaces/page-change-event.interface';

export interface WeekDayFilterOption {
  value: WeekDay;
  label: string;
}

@Injectable()
export class SearchRouteTemplateService {
  private readonly routeTemplateService = inject(RouteTemplateService);

  private readonly selectedRouteTemplateSignal = signal<RouteTemplateResponse | null>(null);
  private readonly selectedStopSignal = signal<RouteTemplateStopResponse | null>(null);

  private readonly routeTemplatesResource = rxResource({
    stream: () =>
      this.routeTemplateService.findAllRouteTemplates().pipe(
        tap((response) => {
          const firstRouteTemplate = response.data.items[0];
          if (firstRouteTemplate && !this.selectedRouteTemplateSignal()) {
            this.selectedRouteTemplateSignal.set(firstRouteTemplate);
          }
        }),
      ),
  });

  private readonly routeTemplateStopsResource = rxResource({
    params: () => ({ routeTemplateId: this.selectedRouteTemplateSignal()?.id }),
    stream: ({ params }) => {
      if (!params.routeTemplateId) {
        return of({ success: true as const, data: [] as RouteTemplateStopResponse[] });
      }

      return this.routeTemplateService.findStopsByRouteTemplateId(params.routeTemplateId);
    },
    defaultValue: { success: true as const, data: [] as RouteTemplateStopResponse[] },
  });

  public readonly searchTerm = signal('');
  public readonly weekDayFilterOptions: WeekDayFilterOption[] = Object.values(WeekDay).map(
    (value) => ({
      value,
      label: WeekDayLabels[value],
    }),
  );
  public readonly selectedWeekDayFilters = signal<WeekDayFilterOption[]>([]);
  public readonly isCardCollapsed = signal(false);

  public readonly selectedRouteTemplate = computed(() => this.selectedRouteTemplateSignal());
  public readonly selectedStop = computed(() => this.selectedStopSignal());
  public readonly isRouteTemplatesLoading = computed(() => this.routeTemplatesResource.isLoading());
  public readonly isRouteTemplateStopsLoading = computed(() =>
    this.routeTemplateStopsResource.isLoading(),
  );

  public readonly routeTemplatesPagination = computed<RtPaginatorData | undefined>(() => {
    const paginatedData = this.routeTemplatesResource.value()?.data;
    if (!paginatedData) {
      return undefined;
    }

    return {
      page: paginatedData.page,
      limit: paginatedData.limit,
      total: paginatedData.total,
      totalPages: paginatedData.totalPages,
    };
  });

  public readonly filteredRouteTemplates = computed(() => {
    const routeTemplates = this.routeTemplatesResource.value()?.data.items ?? [];
    const searchTerm = this.searchTerm().trim().toLowerCase();
    const selectedWeekDays = this.selectedWeekDayFilters().map((day) => day.value);

    return routeTemplates.filter((routeTemplate) => {
      const matchesSearch = !searchTerm || routeTemplate.name.toLowerCase().includes(searchTerm);
      const matchesWeekDays =
        selectedWeekDays.length === 0 ||
        routeTemplate.scheduledDays.some((scheduledDay) => selectedWeekDays.includes(scheduledDay));

      return matchesSearch && matchesWeekDays;
    });
  });

  public readonly templateStops = computed(() => {
    const stops = this.routeTemplateStopsResource.value()?.data ?? [];
    return [...stops].sort((a, b) => a.stopOrder - b.stopOrder);
  });

  public onTemplateRouteSelected(routeTemplate: RouteTemplateResponse): void {
    this.selectedRouteTemplateSignal.set(routeTemplate);
    this.selectedStopSignal.set(null);
  }

  public onStopSelected(stop: RouteTemplateStopResponse): void {
    this.selectedStopSignal.set(stop);
  }

  public onWeekDayFilterChange(
    selectedOptions: WeekDayFilterOption | WeekDayFilterOption[] | null,
  ): void {
    if (!selectedOptions) {
      this.selectedWeekDayFilters.set([]);
      return;
    }

    this.selectedWeekDayFilters.set(
      Array.isArray(selectedOptions) ? selectedOptions : [selectedOptions],
    );
  }

  public toggleCardCollapsed(): void {
    this.isCardCollapsed.update((isCollapsed) => !isCollapsed);
  }

  public onTemplateRoutesPageChange(_event: PageChangeEvent): void {
    // TODO: wire backend pagination params when endpoint supports page/limit.
  }
}
