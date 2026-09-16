import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { BarChart3, FileText, Filter, LucideAngularModule, RefreshCw } from 'lucide-angular';
import { RtAlert } from '../../../../shared/components/rt-alert/rt-alert';
import { RtButton } from '../../../../shared/components/rt-button/rt-button';
import { RtCard } from '../../../../shared/components/rt-card/rt-card';
import { AnalyticsStore } from '../../services/analytics.store';
import { RtSelect } from '../../../../shared/components/rt-select';
import { RtDatepicker } from '../../../../shared/components/rt-datepicker';

@Component({
  selector: 'app-analytics-shell',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    RouterLinkActive,
    RouterOutlet,
    LucideAngularModule,
    RtAlert,
    RtButton,
    RtCard,
    RtSelect,
    RtDatepicker,
  ],
  providers: [AnalyticsStore],
  host: { class: 'flex flex-col flex-1 min-h-0 overflow-y-auto' },
  templateUrl: './analytics-shell.html',
})
export default class AnalyticsShell {
  private readonly router = inject(Router);

  protected readonly BarChart3 = BarChart3;
  protected readonly FileText = FileText;
  protected readonly Filter = Filter;
  protected readonly RefreshCw = RefreshCw;
  constructor(protected readonly store: AnalyticsStore) {}

  /**
   * Analytics is for exploring on screen; the document lives under /reports.
   * The active filters travel along so the preview opens on the same period.
   */
  protected openReport(): void {
    void this.router.navigate(['/reports', 'analytics'], {
      queryParams: this.store.filters(),
    });
  }
}
