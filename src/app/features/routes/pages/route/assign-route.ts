import { Component, computed, DestroyRef, inject, input, signal } from '@angular/core';
import { RtButton } from '../../../../shared/components/rt-button/rt-button';
import { RtCard } from '../../../../shared/components/rt-card/rt-card';
import { RtInput } from '../../../../shared/components/rt-input/rt-input';
import { RtAlert } from '../../../../shared/components/rt-alert/rt-alert';
import { ActivatedRoute, Router } from '@angular/router';
import { RtBadge } from '../../../../shared/components/rt-badge/rt-badge';
import { RtSkeleton } from '../../../../shared/components/rt-skeleton/rt-skeleton';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { rxResource, takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouteService } from '../../services/route.service';
import { catchError, map, of, take, tap } from 'rxjs';
import { UserService } from '../../../tenant/service/user.service';
import { AssignmentService } from '../../services/assignment.service';
import { form, required, FormField } from '@angular/forms/signals';
import { CreateAssignmentDto } from '../../../../models/assignment/assignment.model';
import { Asterisk, ChevronDown, ChevronUp, LucideAngularModule, MoveLeft, MoveRight } from 'lucide-angular';

@Component({
  selector: 'app-assign-route',
  imports: [
    RtButton,
    RtCard,
    RtInput,
    RtAlert,
    RtBadge,
    RtSkeleton,
    CommonModule,
    FormsModule,
    FormField,
    LucideAngularModule
],
  styles: `
    :host {
      display: block;
    }
  `,
  host: { class: 'flex flex-col flex-1 min-h-0 overflow-y-auto' },
  templateUrl: './assign-route.html',
})
export default class AssignRoute {

  
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  private readonly routeService = inject(RouteService);
  private readonly userService = inject(UserService);
  private readonly assignmentService = inject(AssignmentService);
  readonly routeId = input.required<string>();
  
  readonly routeTouched  = signal(false);
  readonly driverTouched = signal(false);
  
  readonly currentStep = signal<1 | 2>(1);

  protected readonly ChevronDown = ChevronDown;
  protected readonly MoveLeft = MoveLeft;
  protected readonly MoveRight = MoveRight;
  protected readonly Asterisk = Asterisk;
  
  protected model = signal({
    routeId: '',
    driverId: '',
    executionDate: '',
    stopIds: [] as string[],
    notes: '',
  });

  protected assignmentForm = form(this.model, (path) => {
    required(path.routeId,       { message: 'ruta base es requerido' });
    required(path.driverId,      { message: 'usuario asignado es requerido' });
    required(path.executionDate, { message: 'Fecha programada es requerida' });
  });
  
  protected routeData = rxResource({
    params: () => ({ id: this.routeId() }),
    stream: ({ params }) => {
      if (!params.id || params.id === '0') {
        return of(null);
      }
      
      return this.routeService.getById(params.id).pipe(
        map((result) => result.data),
        tap((route) => {
          // ✅ FIX: sincronizar selectedRouteId, selectedDriverId y model.routeId
          this.selectedRouteId.set(params.id);
          this.selectedDriverId.set(route.assignedUserId ?? '');
          this.model.set({
            ...this.model(),
            routeId: params.id,
            executionDate: route.scheduledDate,
            driverId: route.assignedUserId ?? '',
          });
        }),
        catchError(() => {
          this.goBack();
          return of(null);
        }),
      );
    },
  });
  
  protected availableRoutes = signal<any[]>([]);
  protected availableRoutesResource = rxResource({
    stream: () =>
      this.routeService.getAll().pipe(
        tap((res) => {
          if (res.data?.length) {
            this.availableRoutes.set(res.data);
          }
        }),
      ),
  });
  
  readonly availableDrivers = signal<any[]>([]);
  protected availableDriversResource = rxResource({
    stream: () =>
      this.userService.getDrivers().pipe(
        tap((res) => {
          if (res.data?.length) {
            this.availableDrivers.set(res.data);
          }
        }),
      ),
    });
    
    readonly selectedRouteId  = signal<string>('');
    readonly selectedDriverId = signal<string>('');
    readonly executionDate    = signal<string>(this.#todayIso());
    readonly driverAvailability = signal<any>('available');
    
    readonly selectedRouteName = computed(
      () => this.availableRoutes().find((r) => r.id === this.selectedRouteId())?.name ?? '',
    );
    
    readonly selectedDriverName = computed(
      () => this.availableDrivers().find((d) => d.id === this.selectedDriverId())?.fullName ?? '',
    );
    
    readonly isStep1Valid = computed(
      () =>
        !!this.selectedRouteId() &&
      !!this.selectedDriverId() &&
      !!this.executionDate() &&
      this.driverAvailability() === 'available',
    );
    
    readonly routeStops = signal<any[]>([]);
    readonly isSaving   = signal(false);
    
    readonly isStep2Valid = computed(() => this.routeStops().some((s) => s.included));
    
    onRouteChange(event: Event): void {
      const id = (event.target as HTMLSelectElement).value;
      this.selectedRouteId.set(id);
      this.model.update((m) => ({ ...m, routeId: id }));
    }
    
    onDriverChange(event: Event): void {
      const id = (event.target as HTMLSelectElement).value;
      this.selectedDriverId.set(id);
      this.model.update((m) => ({ ...m, driverId: id }));
      this.#checkDriverAvailability(id, this.executionDate());
    }
    
    onDateChange(value: string): void {
      this.executionDate.set(value);
      this.model.update((m) => ({ ...m, executionDate: value }));
      if (this.selectedDriverId()) {
        this.#checkDriverAvailability(this.selectedDriverId(), value);
      }
    }
    
    onNextStep(): void {
      if (!this.isStep1Valid()) return;
      this.#loadRouteStops(this.selectedRouteId());
      this.currentStep.set(2);
    }
    
    onToggleStop(stopId: string): void {
      this.routeStops.update((stops) =>
      stops.map((s) => (s.id === stopId ? { ...s, included: !s.included } : s)),
    );
    this.model.update((m) => ({
      ...m,
      stopIds: this.routeStops().filter((s) => s.included).map((s) => s.id),
    }));
  }
  
  onPrevStep(): void {
    this.currentStep.set(1);
  }
  
  onSubmit(event: SubmitEvent): void {
    event?.preventDefault();
    if (!this.isStep1Valid() || !this.isStep2Valid()) return;
    this.save();
  }
  
  private save() {
    this.isSaving.set(true);
    
    this.assignmentService
    .create(this.buildDto())
    .pipe(takeUntilDestroyed(this.destroyRef))
    .subscribe({
      next: (response) => {
        this.isSaving.set(false);
        console.log('Assignment guardada:', response);
        this.goBack();
      },
      error: (error) => {
          this.isSaving.set(false);
          console.error('Error al guardar la ruta:', error);
        },
      });
    }
    
    private buildDto(): CreateAssignmentDto {
      const data = this.model();
      return {
        routeId:       data.routeId,
        executionDate: data.executionDate,
        driverId:      data.driverId,
        stopIds:       data.stopIds,
        ...(data.notes && { notes: data.notes }),
      };
    }
    
    #checkDriverAvailability(driverId: string, date: string): void {
      if (!driverId || !date) return;
      
      this.driverAvailability.set('checking');
      this.assignmentService
      .driverAvailability({ driverId, date })
      .pipe(take(1))
      .subscribe({
        next:  (res) => this.driverAvailability.set(res.data.available ? 'available' : 'unavailable'),
        error: ()    => this.driverAvailability.set('idle'),
      });
  }
  
  #loadRouteStops(routeId: string): void {
    this.routeService
    .getStops(routeId)
    .pipe(takeUntilDestroyed(this.destroyRef))
    .subscribe((res) => {
      const stops = res.data.map((stop) => ({
        id:       stop.id,
        name:     stop.waypoint.name,
        address:  stop.waypoint.address,
        included: true,
        status:   stop.status,
      }));
      
      this.routeStops.set(stops);
      this.model.update((m) => ({
        ...m,
        stopIds: stops.map((s) => s.id),
      }));
    });
  }
  
  onNotesChange(value: string): void {
    this.model.update((m) => ({ ...m, notes: value }));
  }
  
  goBack() {
    this.router.navigate(['/route/search-route']);
  }
  #todayIso(): string {
    return new Date().toISOString().split('T')[0];
  }
}