import { Component, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RtCard } from '../../../../shared/components/rt-card/rt-card';
import { RtButton } from '../../../../shared/components/rt-button/rt-button';
import {
  RtProgress,
  RtProgressVariant,
} from '../../../../shared/components/rt-progress/rt-progress';
import { RtBadge } from '../../../../shared/components/rt-badge/rt-badge';
import { FileText, LucideAngularModule } from 'lucide-angular';

export interface KpiCard {
  label: string;
  value: string;
  suffix: string;
  trend: number; // positivo = sube, negativo = baja
  trendLabel: string;
  icon: string; // material symbol
}

export interface ChartPoint {
  week: string;
  total: number;
  exitosas: number;
}

export interface Incidence {
  label: string;
  sublabel: string;
  percent: number;
  cases: number;
  color: string; // clase Tailwind text-* para el dot
  bg: string; // clase Tailwind bg-* para la barra
  progressVariant: RtProgressVariant;
}
@Component({
  selector: 'app-performance-metrics',
  imports: [CommonModule, RtCard, RtButton, RtProgress, RtBadge, LucideAngularModule],
  templateUrl: './performance-metrics.html',
})
export class PerformanceMetrics {
  protected readonly FileText = FileText;

  kpis = signal<KpiCard[]>([
    {
      label: 'Rutas Completadas',
      value: '1,245',
      suffix: 'este mes',
      trend: 12.5,
      trendLabel: '12.5%',
      icon: 'local_shipping',
    },
    {
      label: 'Tasa de Éxito',
      value: '98.2%',
      suffix: 'promedio global',
      trend: 0.8,
      trendLabel: '0.8%',
      icon: 'check_circle',
    },
    {
      label: 'Tiempo Promedio',
      value: '4h 15m',
      suffix: 'por ruta',
      trend: -15,
      trendLabel: '15m',
      icon: 'timer',
    },
  ]);

  chartData = signal<ChartPoint[]>([
    { week: 'Sem 1', total: 55, exitosas: 45 },
    { week: 'Sem 2', total: 80, exitosas: 70 },
    { week: 'Sem 3', total: 65, exitosas: 58 },
    { week: 'Sem 4', total: 95, exitosas: 88 },
    { week: 'Sem 4', total: 128, exitosas: 115 },
  ]);

  incidences = signal<Incidence[]>([
    {
      label: 'Tráfico / Retrasos',
      sublabel: 'Causa principal',
      percent: 40,
      cases: 51,
      color: 'text-sky-600',
      bg: 'bg-sky-600',
      progressVariant: 'primary',
    },
    {
      label: 'Fallo Mecánico',
      sublabel: 'Mantenimiento preventivo',
      percent: 30,
      cases: 38,
      color: 'text-amber-400',
      bg: 'bg-amber-400',
      progressVariant: 'warning',
    },
    {
      label: 'Ausencia Cliente',
      sublabel: 'Re-programaciones',
      percent: 15,
      cases: 19,
      color: 'text-rose-500',
      bg: 'bg-rose-500',
      progressVariant: 'danger',
    },
    {
      label: 'Otros',
      sublabel: 'Variados',
      percent: 15,
      cases: 20,
      color: 'text-neutral-400',
      bg: 'bg-neutral-300',
      progressVariant: 'accent',
    },
  ]);

  totalIncidences = signal(128);

  // Coordenadas SVG del gráfico (viewBox 0 0 400 160)
  getPolyline(data: ChartPoint[], key: 'total' | 'exitosas'): string {
    const max = Math.max(...data.map((d) => d.total));
    const w = 400,
      h = 160,
      pad = 20;
    return data
      .map((d, i) => {
        const x = pad + (i / (data.length - 1)) * (w - pad * 2);
        const y = h - pad - (d[key] / max) * (h - pad * 2);
        return `${x},${y}`;
      })
      .join(' ');
  }

  getDot(data: ChartPoint[], key: 'total' | 'exitosas'): { x: number; y: number } {
    const max = Math.max(...data.map((d) => d.total));
    const last = data[data.length - 1];
    const i = data.length - 1;
    const w = 400,
      h = 160,
      pad = 20;
    return {
      x: pad + (i / (data.length - 1)) * (w - pad * 2),
      y: h - pad - (last[key] / max) * (h - pad * 2),
    };
  }

  exportPDF() {
    /* lógica de exportación */
  }
  exportExcel() {
    /* lógica de exportación */
  }
}
