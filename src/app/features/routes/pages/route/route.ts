import { JsonPipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  input,
  signal,
} from '@angular/core';
import { form, minLength, required, FormField } from '@angular/forms/signals';
import { RouteService } from '../../services/route.service';
import { CreateRouteDto } from '../../../../models/route/dtos/request/create-route.dto';
import { rxResource, takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, map, of, tap } from 'rxjs';
import { ActivatedRoute, Router } from '@angular/router';
import { RtButton } from '../../../../shared/components/rt-button/rt-button';
import { RtInput } from '../../../../shared/components/rt-input/rt-input';
import { LucideAngularModule, Plus, Sparkle, X } from 'lucide-angular';
import { UserService } from '../../../tenant/service/user.service';
import { User } from '../../../../models/user.model';

@Component({
  selector: 'route-page',
  imports: [FormField, RtButton, RtInput, LucideAngularModule, JsonPipe],
  templateUrl: './route.html',
  styles: `
    :host {
      display: block;
    }
  `,
  host: { class: 'flex flex-col flex-1 min-h-0 overflow-y-auto' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class Route {
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly routeService = inject(RouteService);
  private readonly userService = inject(UserService);
  private readonly destroyRef = inject(DestroyRef);

  readonly routeId = input.required<string>();

  protected readonly Plus = Plus;
  protected readonly Sparkle = Sparkle;
  protected readonly X = X;
  protected model = signal({
    name: '',
    scheduledDate: '',
    description: '',
    assignedUserId: '',
    assignedUserName: '',
    optimizeOrder: false,
    startLatitude: 0,
    startLongitude: 0,
    notes: '',
  });

  protected showUserSelector = signal(false);
  protected selectedUser = signal<User | null>(null);

  protected routeForm = form(this.model, (path) => {
    required(path.name, {
      message: 'Nombre es requerido',
    });
    minLength(path.name, 3);
    required(path.scheduledDate, {
      message: 'Fecha programada es requerida',
    });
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
          this.model.set({
            ...this.model(),
            name: route.name,
            scheduledDate: route.scheduledDate,
            description: route.description ?? '',
            assignedUserId: route.assignedUserId ?? '',
            optimizeOrder: route.optimizeOrder ?? false,
            startLatitude: route.startLatitude ?? 0,
            startLongitude: route.startLongitude ?? 0,
            notes: route.notes ?? '',
          });
        }),
        catchError(() => {
          this.goBack();
          return of(null);
        }),
      );
    },
  });

  protected usersData = rxResource({
    stream: () => this.userService.getAll().pipe(map((r) => r.data.users)),
  });


  protected selectUser(user: User): void {
    this.selectedUser.set(user);
    this.model.update((m) => ({ 
    ...m, 
    assignedUserId: user.id,    // ← el ID va al modelo (se envía al backend)
    assignedUserName: user.fullName  // ← necesitás agregar este campo al modelo
  }));this.showUserSelector.set(false);
  }

  protected clearUser(): void {
    this.selectedUser.set(null);
    this.model.update((m) => ({ ...m, assignedUserId: '' }));
  }

  goBack() {
    this.router.navigate(['/route/search-route'], { relativeTo: this.route });
  }
  protected toggleOptimizeOrder(checked: boolean): void {
    this.model.update((m) => ({ ...m, optimizeOrder: checked }));
  }

  onSubmit(event: SubmitEvent): void {
    event.preventDefault();

    if (!this.routeForm().valid()) return;

    const routeId = this.routeId();

    if (!routeId || routeId === '0') {
      this.save();
    } else {
      this.update(routeId);
    }
  }

  private buildDto(): CreateRouteDto {
    const data = this.model();

    return {
      name: data.name,
      scheduledDate: data.scheduledDate,
      ...(data.description && { description: data.description }),
      ...(data.assignedUserId && { assignedUserId: data.assignedUserId }),
      ...(data.optimizeOrder && { optimizeOrder: data.optimizeOrder }),
      ...(data.startLatitude && { startLatitud: data.startLatitude }),
      ...(data.startLongitude && { startLongitud: data.startLongitude }),
      ...(data.notes && { notes: data.notes }),
    };
  }

  private save() {
    this.routeService
      .save(this.buildDto())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) =>  {
          console.log('Ruta guardada:', response);
          this.goBack()
        },
        error: (error) => {
          console.error('Error al guardar la ruta:', error);
        },
      });
  }

  private update(id: string) {
    this.routeService
      .update(id, this.buildDto())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => this.goBack(),
        error: (err) => {
          console.error('Error al actualizar:', err);
          // mostrar toast/snackbar con el error
        },
      });
  }
}
