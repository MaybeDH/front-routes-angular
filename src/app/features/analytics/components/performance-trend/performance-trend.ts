import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { AnalyticsTrendDay, AnalyticsTrendMetric } from '../../models/response/analytics-report';

const METRICS: Record<AnalyticsTrendMetric, { label: string; description: string }> = {
  operationalCompliance: {
    label: 'Cumplimiento',
    description: 'Paradas planificadas que se completaron.',
  },
  successRate: { label: 'Éxito', description: 'Visitas intentadas que terminaron correctamente.' },
  punctuality: { label: 'Puntualidad', description: 'Visitas dentro del horario del punto.' },
};

@Component({
  selector: 'app-performance-trend',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './performance-trend.html',
})
export class PerformanceTrend {
  readonly days = input.required<AnalyticsTrendDay[]>();
  readonly metric = signal<AnalyticsTrendMetric>('operationalCompliance');
  readonly selectedDate = signal<string | null>(null);
  readonly hasAvailableData = computed(() => this.days().some((day) => this.value(day) !== null));
  readonly selectedDay = computed(
    () => this.days().find((day) => day.date === this.selectedDate()) ?? null,
  );
  readonly label = computed(() => METRICS[this.metric()].label);
  readonly description = computed(() => METRICS[this.metric()].description);

  selectMetric(metric: AnalyticsTrendMetric): void {
    this.metric.set(metric);
  }
  selectDay(day: AnalyticsTrendDay): void {
    this.selectedDate.set(day.date);
  }
  value(day: AnalyticsTrendDay): number | null {
    return day.metrics[this.metric()];
  }
  barHeight(day: AnalyticsTrendDay): number {
    const value = this.value(day);
    return value === null ? 0 : Math.max(6, Math.round(Math.min(100, value) * 1.52));
  }
  formatDate(date: string): string {
    return new Intl.DateTimeFormat('es-BO', {
      day: 'numeric',
      month: 'short',
      timeZone: 'America/La_Paz',
    }).format(new Date(`${date}T12:00:00Z`));
  }
}
