import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  output,
} from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { FileText, LucideAngularModule, X } from 'lucide-angular';
import { RtButton } from '../../../../shared/components/rt-button/rt-button';
import { RtSelect } from '../../../../shared/components/rt-select';
import { UserService } from '../../../tenant/service/user.service';
import { FormsModule } from '@angular/forms';
import { RtDatepicker } from '../../../../shared/components/rt-datepicker';

//#region TYPES
export interface SelectOption {
  value: string;
  label: string;
}

export interface ActivityFilter {
  specificDate: string | null; // fecha exacta (yyyy-MM-dd)
  dateRange: SelectOption | null;
  collaborator: SelectOption | null;
  visitStatus: SelectOption | null;
}
//#endregion TYPES

//#region SHARED CONSTANTS
export const DATE_RANGE_OPTIONS: SelectOption[] = [
  { value: 'last7', label: 'Últimos 7 días' },
  { value: 'last30', label: 'Últimos 30 días' },
  { value: 'last90', label: 'Últimos 90 días' },
  { value: 'custom', label: 'Personalizado' },
];

/** Única fuente de verdad para el filtro por defecto (lo comparten padre e hijo). */
export function createDefaultActivityFilter(): ActivityFilter {
  return {
    specificDate: null,
    dateRange: DATE_RANGE_OPTIONS[0], // "Últimos 7 días" por defecto
    collaborator: null,
    visitStatus: null,
  };
}
//#endregion SHARED CONSTANTS

@Component({
  selector: 'app-filter',
  imports: [LucideAngularModule, RtButton, RtSelect, FormsModule, RtDatepicker],
  templateUrl: './filter.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Filter {
  private readonly userService = inject(UserService);

  //#region ICONS
  protected readonly FileText = FileText;
  protected readonly X = X;
  //#endregion ICONS

  readonly initialFilter = input<ActivityFilter | null>(null);

  //#region OUTPUTS
  readonly filterChanged = output<ActivityFilter>();
  readonly generateReport = output<ActivityFilter>();
  //#endregion OUTPUTS

  //#region OPTIONS
  protected readonly dateRangeOptions = DATE_RANGE_OPTIONS;

  private readonly collaboratorsResource = rxResource({
    stream: () => this.userService.getCollaborators(),
  });

  protected readonly collaboratorOptions = computed<SelectOption[]>(() => {
    const collaborators = this.collaboratorsResource.value() ?? [];
    return [
      { value: 'all', label: 'Todos los colaboradores' },
      ...collaborators.map((c) => ({
        value: c.userTenantId, // ← lo que el back de visitas espera
        label: c.fullName,
      })),
    ];
  });

  protected readonly visitStatusOptions: SelectOption[] = [
    { value: 'all', label: 'Todos los estados' },
    { value: 'completed', label: 'Completada' },
    { value: 'failed_closed', label: 'No completa: cerrada' },
    { value: 'failed_other', label: 'Fallida por otro motivo' },
    { value: 'skipped', label: 'Omitida' },
  ];
  //#endregion OPTIONS

  //#region STATE
  protected filter: ActivityFilter = createDefaultActivityFilter();
  //#endregion STATE

  constructor() {
    // Rehidrata el estado interno cuando el padre pasa un filtro activo
    effect(() => {
      const incoming = this.initialFilter();
      if (incoming) {
        this.filter = { ...incoming };
      }
    });
  }

  //#region HANDLERS
  protected clearFilters(): void {
  this.filter = {
    specificDate: null,
    dateRange: null,        // ← ahora sí, sin rango
    collaborator: null,
    visitStatus: null,
  };
  this.onFilterChange();
}

  protected onFilterChange(): void {
    this.filterChanged.emit({ ...this.filter });
  }

  protected onGenerateReport(): void {
    this.generateReport.emit({ ...this.filter });
  }

  protected onSpecificDateChange(): void {
    if (this.filter.specificDate) {
      this.filter.dateRange = null;
    }
    this.onFilterChange();
  }

  /** Cuando el usuario elige un rango, se limpia la fecha específica (excluyentes). */
  protected onDateRangeChange(): void {
    if (this.filter.dateRange?.value) {
      this.filter.specificDate = null;
    }
    this.onFilterChange();
  }
  //#endregion HANDLERS
}