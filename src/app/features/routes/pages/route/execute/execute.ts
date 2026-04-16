import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { rxResource } from '@angular/core/rxjs-interop';
import { FormField, form, required } from '@angular/forms/signals';
import { map, tap } from 'rxjs';

import { RtDatepicker } from '../../../../../shared/components/rt-datepicker';
import { RtSelect } from '../../../../../shared/components/rt-select';
import { RouteTemplateService } from '../../../services/route-template.service';
import { RtTextarea } from '../../../../../shared/components/rt-textarea/rt-textarea';
import { RouteExecutionService } from '../../../services/route-execution.service';

@Component({
  selector: 'app-execute',
  imports: [RtSelect, RtDatepicker, FormField, RtTextarea],
  templateUrl: './execute.html',
  styles: `
    :host {
      display: block;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class Execute {
  //#region Inputs
  readonly routeExecutionId = input.required<string>();
  readonly minDate = signal<Date>(new Date(new Date().setDate(new Date().getDate() - 1)));
  //#endregion Inputs

  //#region Servicios
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly routeTemplateService = inject(RouteTemplateService);
  private readonly routeExecutionService = inject(RouteExecutionService);
  //#endregion Servicios

  protected model = signal({
    templateId: { id: '', name: '' },
    scheduledDate: '',
    notes: '',
  });

  protected routeTemplateForm = form(this.model, (path) => {
    required(path.templateId, { message: 'ruta base es requerido' });
    required(path.scheduledDate, { message: 'Fecha programada es requerida' });
    required(path.notes, { message: 'Notas son requeridas' });
  });

  public readonly routeTemplatesResource = rxResource({
    stream: () =>
      this.routeTemplateService.findAllRouteTemplatesLite().pipe(
        map((res) => res.data),
        tap((data) => {
          if (data.length > 0 && !this.model().templateId.id) {
            this.model.update((m) => ({ ...m, templateId: data[0] }));
          }
        }),
      ),
  });

  public onSubmit(event: SubmitEvent): void {
    event?.preventDefault();

    // if(this.routeTemplateForm.invalid()) {
    //   this.routeTemplateForm.markAllAsTouched();
    //   return;
    // }

    if (this.routeExecutionId() === 'new') {
      this.save();
    } else {
      this.update();
    }
  }

  //#region Private methods
  private save(): void {
    this.routeExecutionService
      .createRouteExecution(
        this.model().templateId.id,
        this.model().scheduledDate,
        this.model().notes,
      )
      .pipe(map((res) => res.data))
      .subscribe({
        next: (res) => {
          this.router.navigate([res.routeExecutionId, 'execute'], {
            relativeTo: this.route.parent,
          });
        },
        error: (err) => console.error('Error al crear la ejecución de la ruta:', err),
      });
  }

  private update(): void {}
  //#endregion Private methods
}
