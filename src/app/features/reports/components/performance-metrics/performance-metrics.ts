import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RtCard } from '../../../../shared/components/rt-card/rt-card';
import { PerformanceTrend } from '../performance-trend/performance-trend';
import { AnalyticsMetric } from '../../models/response/analytics-report';
import { ReportsAnalyticsStore } from '../../services/reports-analytics.store';

interface MetricView { key: string; title: string; description: string; formula: string; metric: AnalyticsMetric; unavailable?: boolean; }

@Component({ selector: 'app-performance-metrics', standalone: true, changeDetection: ChangeDetectionStrategy.OnPush, imports: [RtCard, PerformanceTrend], templateUrl: './performance-metrics.html' })
export class PerformanceMetrics {
  readonly store = inject(ReportsAnalyticsStore);
  readonly metrics = computed<MetricView[]>(() => {
    const metrics = this.store.data()?.metrics;
    if (!metrics) return [];
    const singleWaypoint = !!this.store.waypointId();
    return [
      { key: 'operationalCompliance', title: 'Cumplimiento operativo', description: 'Cuántas paradas planificadas se completaron.', formula: 'paradas completadas ÷ paradas planificadas accionables', metric: metrics.operationalCompliance },
      { key: 'successRate', title: 'Tasa de éxito', description: 'Cuántas visitas intentadas terminaron correctamente.', formula: 'visitas completadas ÷ visitas intentadas', metric: metrics.successRate },
      { key: 'punctuality', title: 'Puntualidad', description: 'Cuántas visitas llegaron dentro de su horario de atención.', formula: 'visitas dentro de ventana ÷ visitas con ventana', metric: metrics.punctuality },
      { key: 'durationDeviationPercent', title: 'Desvío de duración', description: 'Compara el tiempo real de la ruta con el previsto.', formula: '(duración real − estimada) ÷ duración estimada', metric: metrics.durationDeviationPercent, unavailable: singleWaypoint },
      { key: 'productivity', title: 'Productividad de jornada', description: 'Paradas completadas por cada hora de ruta.', formula: 'paradas completadas ÷ (fin de ruta − inicio de ruta)', metric: metrics.productivity, unavailable: singleWaypoint },
      { key: 'gpsCompliance', title: 'Cumplimiento GPS', description: 'Ubicaciones registradas dentro del radio permitido.', formula: 'visitas dentro del radio ÷ visitas con GPS', metric: metrics.gpsCompliance },
      { key: 'undetectedStops', title: 'Paradas no detectadas', description: 'Paradas sin confirmación GPS. No afecta el cumplimiento.', formula: 'conteo de paradas no detectadas', metric: metrics.undetectedStops },
    ];
  });
}
