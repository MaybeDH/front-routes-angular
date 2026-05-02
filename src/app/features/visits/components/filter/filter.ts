import { Component, EventEmitter, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Calendar, ChevronDown, FileText, List, LucideAngularModule, Store, User } from 'lucide-angular';
import { RtButton } from "../../../../shared/components/rt-button/rt-button";

export interface ActivityFilter {
  dateRange: string;
  collaborator: string;
  branch: string;
  visitStatus: string;
}

@Component({
  selector: 'app-filter',
  imports: [LucideAngularModule, FormsModule, RtButton, CommonModule],
  templateUrl: './filter.html',
})
export class Filter {

  protected readonly Calendar = Calendar;
    protected readonly ChevronDown = ChevronDown;
    protected readonly User = User;
    protected readonly Store = Store;
    protected readonly List = List;
    protected readonly FileText = FileText;
  @Output() filterChanged = new EventEmitter<ActivityFilter>();
  @Output() generateReport = new EventEmitter<ActivityFilter>();

  dateRangeOptions = [
    { value: 'last7', label: 'Últimos 7 días' },
    { value: 'last30', label: 'Últimos 30 días' },
    { value: 'last90', label: 'Últimos 90 días' },
    { value: 'custom', label: 'Personalizado' },
  ];

  collaboratorOptions = [
    { value: 'all', label: 'Todos los colaboradores' },
    { value: 'juan_perez', label: 'Juan Pérez' },
    { value: 'maria_garcia', label: 'María García' },
    { value: 'carlos_lopez', label: 'Carlos López' },
  ];

  branchOptions = [
    { value: 'all', label: 'Todas las sucursales' },
    { value: 'norte', label: 'Sucursal Norte' },
    { value: 'centro', label: 'Centro Histórico' },
    { value: 'sur', label: 'Plaza Sur' },
    { value: 'oeste', label: 'Residencial Oeste' },
  ];

  visitStatusOptions = [
    { value: 'all', label: 'Todos los estados' },
    { value: 'exitosa', label: 'Exitosa' },
    { value: 'fallida', label: 'Fallida' },
    { value: 'omitida', label: 'Omitida' },
  ];

  filter: ActivityFilter = {
    dateRange: 'last7',
    collaborator: 'all',
    branch: 'all',
    visitStatus: 'all',
  };

  onFilterChange(): void {
    this.filterChanged.emit({ ...this.filter });
  }

  onGenerateReport(): void {
    this.generateReport.emit({ ...this.filter });
  }
}
