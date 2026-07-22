import { Component, computed, input } from '@angular/core';
import { VisitFrequencyItem } from '../../models/response/visit-frecuency-item';
import { RtCard } from "../../../../shared/components/rt-card/rt-card";
const DAY_LABELS: Record<string, string> = {
  monday: 'Lun', tuesday: 'Mar', wednesday: 'Mié', thursday: 'Jue',
  friday: 'Vie', saturday: 'Sáb', sunday: 'Dom',
};
@Component({
  selector: 'app-visit-frecuency-table',
  imports: [RtCard],
  templateUrl: './visit-frecuency-table.html',
})
export class VisitFrecuencyTable {
  /** Frecuencia por punto de venta, ya obtenida por ReportsService.getVisitFrequency(). */
  readonly items = input.required<VisitFrequencyItem[]>();

  /** Ordena de mayor a menor frecuencia semanal. */
  readonly sortedItems = computed(() =>
    [...this.items()].sort((a, b) => b.scheduledVisitsPerWeek - a.scheduledVisitsPerWeek),
  );

  /** Junta los días de todas las plantillas del punto en etiquetas legibles. */
  daysLabel(item: VisitFrequencyItem): string {
    const days = item.templates.flatMap((t) => t.scheduledDays);
    const unique = [...new Set(days)];
    return unique.map((d) => DAY_LABELS[d] ?? d).join(', ');
  }

  templatesLabel(item: VisitFrequencyItem): string {
    return item.templates.map((t) => t.templateName).join(', ');
  }

}
