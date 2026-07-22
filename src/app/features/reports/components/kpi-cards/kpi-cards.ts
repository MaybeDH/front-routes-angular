import { Component, computed, input } from '@angular/core';
import { KpiData } from '../../models/response/kpi-data';
import { RtCard } from "../../../../shared/components/rt-card/rt-card";

@Component({
  selector: 'app-kpi-cards',
  imports: [RtCard],
  templateUrl: './kpi-cards.html',
})
export class KpiCards {
  /** KPIs ya obtenidos por ReportsService.getKpis(). */
  readonly kpi = input.required<KpiData>();
 
  // ---- Nivel ruta (ejecuciones) ----
  readonly routesTotal = computed(() => {
    const r = this.kpi().routes;
    return r.completed + r.cancelled;
  });
 
  /** Cumplimiento de ruta: % de ejecuciones que terminaron completadas. */
  readonly routeCompliance = computed(() => {
    const total = this.routesTotal();
    if (total === 0) return 0;
    return Math.round((this.kpi().routes.completed / total) * 100);
  });
 
  // ---- Nivel visita (paradas) ----
  /** Visitas realmente intentadas: completadas + fallidas (excluye omitidas). */
  readonly visitsAttempted = computed(() => {
    const v = this.kpi().visits;
    return v.completed + v.failed_closed + v.failed_other;
  });
 
  /** Efectividad de visita: completadas sobre intentadas (no sobre el total planificado). */
  readonly visitEffectiveness = computed(() => {
    const attempted = this.visitsAttempted();
    if (attempted === 0) return 0;
    return Math.round((this.kpi().visits.completed / attempted) * 100);
  });
}
