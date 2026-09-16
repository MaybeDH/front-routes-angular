import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { rxResource } from '@angular/core/rxjs-interop';
import { disabled, FormField, form, required } from '@angular/forms/signals';
import { map, of, tap } from 'rxjs';
import { RtDatepicker } from '../../../../../shared/components/rt-datepicker';
import { RtSelect } from '../../../../../shared/components/rt-select';
import { RouteTemplateService } from '../../../services/route-template.service';
import { RtTextarea } from '../../../../../shared/components/rt-textarea/rt-textarea';
import { RouteExecutionService } from '../../../services/route-execution.service';
import { DialogService } from '../../../../../shared/dialog/dialog.service';
import { ToastService } from '../../../../../core/services/toast.service';
import { AddCollaboratorsDialogData } from './components/add-collaborators-dialog/interfaces/add-collaborators.interface';
import { AddCollaboratorsDialog } from './components/add-collaborators-dialog/add-collaborators-dialog';
import { RtButton } from '../../../../../shared/components/rt-button/rt-button';
import { ArrowLeft, LoaderCircle, LucideAngularModule } from 'lucide-angular';

@Component({
  selector: 'app-execute',
  imports: [RtSelect, RtDatepicker, FormField, RtTextarea, RtButton, LucideAngularModule],
  templateUrl: './execute.html',
  styles: `
    :host {
      display: block;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class Execute {

  protected readonly ArrowLeft = ArrowLeft;
  //#region Inputs
  readonly routeExecutionId = input.required<string>();
  readonly minDate = signal<Date>(new Date(new Date().setDate(new Date().getDate() - 1)));
  readonly isSubmitting = signal(false);
  readonly isInitialLoading = computed(
    () => this.routeExecutionResource.isLoading() || this.routeTemplatesResource.isLoading(),
  );
  readonly isLoading = computed(
    () => this.isSubmitting() || this.isInitialLoading(),
  );
  readonly isEditing = computed(() => this.routeExecutionId() !== 'new');
  readonly submitLabel = computed(() => {
    if (!this.isSubmitting()) return this.isEditing() ? 'Guardar cambios' : 'Crear ejecución';
    return this.isEditing() ? 'Guardando cambios…' : 'Creando ejecución…';
  });
  readonly LoaderCircle = LoaderCircle;
  //#endregion Inputs

  //#region Servicios
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly routeTemplateService = inject(RouteTemplateService);
  private readonly routeExecutionService = inject(RouteExecutionService);
  private readonly dialogService = inject(DialogService);
  private readonly toastService = inject(ToastService);
  //#endregion Servicios

  protected model = signal({
    template: { id: '', name: '' },
    scheduledDate: '',
    notes: '',
  });

  //#region Field Validators
  protected isSelectTemplateAvailable = computed(() => {
    const template = this.routeExecutionResource.value()?.template;
    return !!template && template.isActive;
  });

  protected isScheduledDateAvailable = computed(() => {
    const template = this.routeExecutionResource.value()?.template;
    return !!template || this.routeExecutionResource.isLoading();
  });

  protected isNotesAvailable = computed(() => {
    return this.routeExecutionResource.isLoading();
  });
  //#endregion Field Validators

  protected routeExecutionForm = form(this.model, (path) => {
    required(path.template, { message: 'ruta base es requerido' });
    required(path.scheduledDate, { message: 'Fecha programada es requerida' });
    required(path.notes, { message: 'Notas son requeridas' });

    disabled(path.template, () => this.isSelectTemplateAvailable());
    disabled(path.scheduledDate, () => this.isScheduledDateAvailable());
    disabled(path.notes, () => this.isNotesAvailable());
  });

  public readonly routeExecutionResource = rxResource({
    params: () => ({ id: this.routeExecutionId() }),
    stream: () => {
      if (this.routeExecutionId() === 'new') {
        return of(null);
      } else {
        return this.routeExecutionService.findRouteExecutionById(this.routeExecutionId()).pipe(
          map((res) => res.data),
          tap((data) => {
            if (data) {
              this.model.update((m) => ({
                ...m,
                template: data.template,
                scheduledDate: data.scheduledDate.toString(),
                notes: data.notes,
              }));
            }
          }),
        );
      }
    },
  });

  public readonly routeTemplatesResource = rxResource({
    stream: () =>
      this.routeTemplateService.findAllRouteTemplatesLite().pipe(
        map((res) => res.data),
        tap((data) => {
          if (data.length > 0 && !this.model().template.id) {
            this.model.update((m) => ({ ...m, template: data[0] }));
          }
        }),
      ),
  });

  public onSubmit(event: SubmitEvent): void {
    event?.preventDefault();

    if (!this.routeExecutionForm().valid) {
      this.routeExecutionForm().markAsTouched();
      return;
    }

    this.isSubmitting.set(true);

    if (this.routeExecutionId() === 'new') {
      this.save();
    } else {
      this.update();
    }
  }

  protected openDialog(routeExecutionId: string): void {
    if (!routeExecutionId) {
      return;
    }

    const ref = this.dialogService.open<AddCollaboratorsDialogData, boolean>(
      AddCollaboratorsDialog,
      {
        data: { routeExecutionId },
      },
    );

    ref.onClose((hasChanges) => {
      if (hasChanges) {
        this.router.navigate(['search-route-execution'], {
          relativeTo: this.route.parent,
          queryParams: { source: 'route-execution' },
        });
      }
    });
  }

  //#region Private methods
  private save(): void {
    this.routeExecutionService
      .createRouteExecution(
        this.model().template.id,
        this.model().scheduledDate,
        this.model().notes,
      )
      .pipe(map((res) => res.data))
      .subscribe({
        next: (res) => {
          this.toastService.success('Ejecución creada', 'Ahora podés asignar colaboradores.');
          this.openDialog(res.routeExecutionId);
          this.isSubmitting.set(false);
        },
        error: (err) => {
          console.error('Error al crear la ejecución de la ruta:', err);
          this.isSubmitting.set(false);
        },
      });
  }

  private update(): void {
    this.routeExecutionService
      .updateRouteExecutionNotes(this.routeExecutionId(), this.model().notes)
      .pipe(map((res) => res.data))
      .subscribe({
        next: (res) => {
          this.toastService.success('Cambios guardados');
          this.router.navigate(['search-route-execution'], {
            relativeTo: this.route.parent,
            queryParams: { source: 'route-execution' },
          });
          this.isSubmitting.set(false);
        },
        error: (err) => {
          console.error('Error al crear la ejecución de la ruta:', err);
          this.isSubmitting.set(false);
        },
      });
  }
  //#endregion Private methods
  
  public goBack() {
    this.router.navigate(['/route/search-route-execution'], { relativeTo: this.route });
  }
}
