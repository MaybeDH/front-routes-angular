import { JsonPipe } from '@angular/common';
import { OfflineDisabled } from '../../../../../core/offline/offline-disabled.directive';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  input,
  signal,
} from '@angular/core';
import { form, minLength, required, FormField } from '@angular/forms/signals';
import { rxResource, takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, forkJoin, map, of, switchMap, tap } from 'rxjs';
import { ActivatedRoute, Router } from '@angular/router';
import { ArrowLeft, LucideAngularModule, Plus, Save, Sparkle, X } from 'lucide-angular';
import { RtButton } from '../../../../../shared/components/rt-button/rt-button';
import { RtInput } from '../../../../../shared/components/rt-input/rt-input';
import { RouteTemplateService } from '../../../services/route-template.service';
import {
  WeekDay,
  WeekDayFilterOption,
  WeekDayLabels,
} from '../../../../../models/enums/week-day.enum';
import { DialogService } from '../../../../../shared/dialog/dialog.service';
import { AddWaypointsToRouteTemplateDialog } from './components/add-waypoints-to-route-template-dialog/add-waypoints-to-route-template-dialog';
import { AddWaypointsToRouteTemplateDialogData } from './components/add-waypoints-to-route-template-dialog/interfaces/add-stops-dialog-data.interface';
import { RtBadge } from '../../../../../shared/components/rt-badge/rt-badge';

@Component({
  selector: 'route-page',
  imports: [OfflineDisabled, FormField, RtButton, RtInput, LucideAngularModule, RtBadge],
  templateUrl: './route.html',
  styles: `
    :host {
      display: block;
    }
  `,
  host: {
    class: 'flex flex-col flex-1 min-h-0 overflow-y-auto px-rt-md sm:px-rt-lg lg:px-rt-xl pt-rt-md',
  },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class Route {
  readonly routeId = input.required<string>();

  //#region Injections
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly routeTemplateService = inject(RouteTemplateService);
  private readonly destroyRef = inject(DestroyRef);
  readonly #dialogService = inject(DialogService);
  //#endregion Injections

  //#region Icons
  protected readonly Plus = Plus;
  protected readonly Sparkle = Sparkle;
  protected readonly X = X;
  protected readonly ArrowLeft = ArrowLeft;
  protected readonly Save = Save;

  //#endregion Icons

  protected model = signal({
    name: '',
    scheduledDays: [] as WeekDay[],
    notes: '',
    isActive: true,
    waypointIds: [] as string[],
    waypointChips: [] as { id: string; name: string; address: string }[], // ← nuevo
  });

  protected routeForm = form(this.model, (path) => {
    required(path.name, {
      message: 'El nombre de la ruta es requerido',
    });
    minLength(path.name, 3);
    required(path.scheduledDays, {
      message: 'Días programados es requerido',
    });
  });

  protected routeData = rxResource({
    params: () => ({ id: this.routeId() }),
    stream: ({ params }) => {
      if (!params.id || params.id === '0') {
        return of(null);
      }

      return this.routeTemplateService.findRouteTemplateById(params.id).pipe(
        map((result) => result.data),
        tap((route) => {
          this.model.set({
            ...this.model(),
            name: route.name,
            scheduledDays: route.scheduledDays,
            notes: route.notes ?? '',
            waypointIds: route.stops.map((stop) => stop.waypointId),
            waypointChips: route.stops.map((s) => ({
              // ← nuevo
              id: s.waypointId,
              name: s.waypoint.name,
              address: s.waypoint.address,
            })),
          });
        }),
        catchError(() => {
          this.goBack();
          return of(null);
        }),
      );
    },
  });

  public readonly weekDayFilterOptions: WeekDayFilterOption[] = Object.values(WeekDay).map(
    (value) => ({
      value,
      label: WeekDayLabels[value],
    }),
  );

  protected isDaySelected(day: WeekDay): boolean {
    return this.model().scheduledDays.includes(day);
  }

  protected toggleDay(day: WeekDay): void {
    const current = this.model().scheduledDays;
    const updated = current.includes(day) ? current.filter((d) => d !== day) : [...current, day];
    this.model.update((m) => ({ ...m, scheduledDays: updated }));
  }

  public goBack() {
    this.router.navigate(['/route/search-route-template'], { relativeTo: this.route });
  }

  public onSubmit(event: SubmitEvent): void {
    event.preventDefault();

    if (!this.routeForm().valid()) return;

    const routeId = this.routeId();

    if (!routeId || routeId === '0') {
      this.save();
    } else {
      this.update(routeId);
    }
  }

  protected openAddWaypointsDialog(): void {
    const routeTemplateId = this.routeId() === '0' ? undefined : this.routeId();

    const ref = this.#dialogService.open<AddWaypointsToRouteTemplateDialogData, string[]>(
      AddWaypointsToRouteTemplateDialog,
      {
        data: {
          routeId: routeTemplateId,
          preselected: this.model().waypointChips, // ← nuevo
        },
      },
    );

    ref.onClose((selectedIds) => {
      if (selectedIds != null) {
        this.model.update((m) => ({
          ...m,
          waypointIds: selectedIds,
          // waypointChips se actualizará cuando el backend confirme — o podemos reconstruirlo
        }));
      }
    });
  }

  removeWaypoint(id: string): void {
    this.model.update((m) => ({
      ...m,
      waypointIds: m.waypointIds.filter((wId) => wId !== id),
    }));
  }

  //#region Private Methods
  private buildCreateDto() {
    const data = this.model();
    return {
      name: data.name,
      scheduledDays: data.scheduledDays,
      notes: data.notes || '',
      isActive: data.isActive,
      waypointIds: data.waypointIds,
    };
  }

  private buildUpdateDto() {
    const data = this.model();
    return {
      name: data.name,
      scheduledDays: data.scheduledDays,
      notes: data.notes || '',
      isActive: data.isActive,
      // sin waypointIds — va por separado en PUT /stops
    };
  }
  private save() {
    this.routeTemplateService
      .createRouteTemplate(this.buildCreateDto())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          console.log('Ruta guardada:', response);
          this.goBack();
        },
        error: (error) => {
          console.error('Error al guardar la ruta:', error);
        },
      });
  }

  private update(id: string) {
    if (!id) return;

    this.routeTemplateService
      .updateRouteTemplate(id, this.buildUpdateDto())
      .pipe(
        switchMap(() =>
          this.routeTemplateService.replaceStopsRouteTemplate(id, {
            waypointIds: this.model().waypointIds,
          }),
        ),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: () => this.goBack(),
        error: (err) => console.error('Error al actualizar:', err),
      });
  }
  //#endregion Private Methods
}
