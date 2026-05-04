import { Component } from '@angular/core';
import { PerformanceMetrics } from "../../components/performance-metrics/performance-metrics";

@Component({
  selector: 'app-reports',
  imports: [PerformanceMetrics],
  host: { class: 'flex flex-col flex-1 min-h-0 overflow-y-auto' },
  templateUrl: './reports.html',
})
export default class Reports { }
