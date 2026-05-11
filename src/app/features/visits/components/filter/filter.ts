import { ChangeDetectionStrategy, Component, output } from '@angular/core';
import { FileText, LucideAngularModule } from 'lucide-angular';
import { RtButton } from '../../../../shared/components/rt-button/rt-button';
import { RtSelect } from '../../../../shared/components/rt-select';

//#region TYPES
export interface SelectOption {
  value: string;
  label: string;
}

export interface ActivityFilter {
  dateRange:    SelectOption | null;
  collaborator: SelectOption | null;
  branch:       SelectOption | null;
  visitStatus:  SelectOption | null;
}
//#endregion TYPES

@Component({
  selector: 'app-filter',
  imports: [LucideAngularModule, RtButton, RtSelect],
  templateUrl: './filter.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Filter {

  //#region ICONS
  protected readonly FileText = FileText;
  //#endregion ICONS

  //#region OUTPUTS
  readonly filterChanged  = output<ActivityFilter>();
  readonly generateReport = output<ActivityFilter>();
  //#endregion OUTPUTS

  //#region OPTIONS
  protected readonly dateRangeOptions: SelectOption[] = [
    { value: 'last7',  label: 'Últimos 7 días'  },
    { value: 'last30', label: 'Últimos 30 días' },
    { value: 'last90', label: 'Últimos 90 días' },
    { value: 'custom', label: 'Personalizado'   },
  ];

  // TODO: reemplazar con datos reales del backend cuando esté disponible
  protected readonly collaboratorOptions: SelectOption[] = [
    { value: 'all',          label: 'Todos los colaboradores' },
    { value: 'juan_perez',   label: 'Juan Pérez'              },
    { value: 'maria_garcia', label: 'María García'            },
    { value: 'carlos_lopez', label: 'Carlos López'            },
  ];

  // TODO: reemplazar con datos reales del backend cuando esté disponible
  protected readonly branchOptions: SelectOption[] = [
    { value: 'all',    label: 'Todas las sucursales' },
    { value: 'norte',  label: 'Sucursal Norte'       },
    { value: 'centro', label: 'Centro Histórico'     },
    { value: 'sur',    label: 'Plaza Sur'            },
    { value: 'oeste',  label: 'Residencial Oeste'    },
  ];

  protected readonly visitStatusOptions: SelectOption[] = [
    { value: 'all',           label: 'Todos los estados' },
    { value: 'completed',     label: 'Exitosa'           },
    { value: 'failed_closed', label: 'Fallida'           },
    { value: 'failed_other',  label: 'Omitida'           },
    { value: 'skipped',       label: 'Omitida (salto)'   },
  ];
  //#endregion OPTIONS

  //#region STATE
  protected filter: ActivityFilter = {
    dateRange:    this.dateRangeOptions[0],
    collaborator: null,
    branch:       null,
    visitStatus:  null,
  };
  //#endregion STATE

  //#region HANDLERS
  protected onFilterChange(): void {
    this.filterChanged.emit({ ...this.filter });
  }

  protected onGenerateReport(): void {
    this.generateReport.emit({ ...this.filter });
  }
  //#endregion HANDLERS
}