import { computed, inject, Injectable, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { of, tap } from 'rxjs';
import { RouteTemplateService } from '../../../../services/route-template.service';
import {
  WeekDay,
  WeekDayFilterOption,
  WeekDayLabels,
} from '../../../../../../models/enums/week-day.enum';
import { RouteTemplateStopResponse } from '../../../../models/route-template/dtos/response/route-template-stop.response';
import { RouteTemplateLiteResponse } from '../../../../models/route-template/dtos/response/route-template-lite.response';

@Injectable()
export class SearchRouteTemplateService {
  private readonly routeTemplateService = inject(RouteTemplateService);
  private readonly selectedRouteTemplateSignal = signal<RouteTemplateLiteResponse | null>(null);
  private readonly selectedStopSignal = signal<RouteTemplateStopResponse | null>(null);

  private readonly routeTemplatesResource = rxResource({
    stream: () =>
      this.routeTemplateService.findAllRouteTemplatesLite().pipe(
        tap((response) => {
          const firstRouteTemplate = response.data[0];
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

  public readonly filteredRouteTemplates = computed(() => {
    const routeTemplates = this.routeTemplatesResource.value()?.data ?? [];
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

  public onTemplateRouteSelected(routeTemplate: RouteTemplateLiteResponse): void {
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

  public refreshRouteTemplateStops(): void {
    this.routeTemplateStopsResource.reload();
  }

  public deleteSelectedRouteTemplate(): void {
    const selectedRouteTemplate = this.selectedRouteTemplateSignal();
    if (!selectedRouteTemplate) {
      return;
    }

    this.routeTemplateService.removeRouteTemplate(selectedRouteTemplate.id).subscribe({
      next: () => {
        // After deletion, clear the selected route template and refresh the list
        this.selectedRouteTemplateSignal.set(null);
        this.routeTemplatesResource.reload();
      },
      error: (error) => {
        console.error('Error deleting route template:', error);
        // Optionally, you can show a user-friendly error message here
      },
    });
  }
}
