import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RtButton } from '../../../../shared/components/rt-button/rt-button';
import { RtCard } from '../../../../shared/components/rt-card/rt-card';
import { RtModal } from '../../../../shared/components/rt-modal/rt-modal';
import { RtInput } from '../../../../shared/components/rt-input/rt-input';
import { RtBadge } from '../../../../shared/components/rt-badge/rt-badge';
import { RtAlert } from '../../../../shared/components/rt-alert/rt-alert';
import { RtTabs, type RtTab } from '../../../../shared/components/rt-tabs/rt-tabs';
import { RtAvatar } from '../../../../shared/components/rt-avatar/rt-avatar';
import { RtSkeleton } from '../../../../shared/components/rt-skeleton/rt-skeleton';
import { RtProgress } from '../../../../shared/components/rt-progress/rt-progress';
import { RtTooltipDirective } from '../../../../shared/components/rt-tooltip/rt-tooltip.directive';
import { RtTextarea } from '../../../../shared/components/rt-textarea/rt-textarea';
import { ThemeService } from '../../../../core/services/theme.service';

@Component({
  selector: 'app-showcase',
  standalone: true,
  imports: [
    RtButton,
    RtCard,
    RtModal,
    RtInput,
    RtBadge,
    RtAlert,
    RtTabs,
    RtAvatar,
    RtSkeleton,
    RtProgress,
    RtTooltipDirective,
    RtTextarea,
  ],
  templateUrl: './showcase.html',
  styleUrl: './showcase.css',
  host: { class: 'flex flex-col flex-1 min-h-0 overflow-y-auto' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class Showcase {
  readonly theme = inject(ThemeService);

  /* --- Botones --- */
  readonly isLoading = signal(false);

  simulateLoading() {
    this.isLoading.set(true);
    setTimeout(() => this.isLoading.set(false), 2000);
  }

  /* --- Modal --- */
  readonly showModal = signal(false);

  /* --- Tabs --- */
  readonly tabs: RtTab[] = [
    { id: 'overview', label: 'Vista general' },
    { id: 'details', label: 'Detalles' },
    { id: 'settings', label: 'Configuraci\u00f3n' },
  ];
  readonly activeTab = signal('overview');

  /* --- Progress --- */
  readonly progressValue = signal(65);
}
