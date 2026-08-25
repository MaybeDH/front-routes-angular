import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { BarChart3, FileText, Filter, LucideAngularModule, RefreshCw } from 'lucide-angular';
import { RtAlert } from '../../../../shared/components/rt-alert/rt-alert';
import { RtButton } from '../../../../shared/components/rt-button/rt-button';
import { RtCard } from '../../../../shared/components/rt-card/rt-card';
import { ReportsAnalyticsStore } from '../../services/reports-analytics.store';
import { RtSelect } from '../../../../shared/components/rt-select';

@Component({
  selector: 'app-reports-shell',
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
  ],
  providers: [ReportsAnalyticsStore],
  host: { class: 'flex flex-col flex-1 min-h-0 overflow-y-auto' },
  templateUrl: './reports-shell.html',
})
export default class ReportsShell {
  protected readonly BarChart3 = BarChart3;
  protected readonly FileText = FileText;
  protected readonly Filter = Filter;
  protected readonly RefreshCw = RefreshCw;
  constructor(protected readonly store: ReportsAnalyticsStore) {}
}
