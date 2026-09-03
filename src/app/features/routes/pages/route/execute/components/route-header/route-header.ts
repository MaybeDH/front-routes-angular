import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ArrowLeft, LucideAngularModule, RefreshCcw, Triangle } from 'lucide-angular';
import { RtButton } from '../../../../../../../shared/components/rt-button/rt-button';


@Component({
  selector: 'app-route-header',
  imports: [RouterLink,LucideAngularModule, RtButton],
  templateUrl: './route-header.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RouteHeader {
  // Íconos (mismos glyphs que el original, con nombres honestos)
  protected readonly arrowLeftIcon = ArrowLeft;
  protected readonly warningTriangleIcon = Triangle; // antes "TriangleAlert" apuntando a Triangle
  protected readonly syncIcon = RefreshCcw; // antes "RefreshCw" apuntando a RefreshCcw

  readonly templateName = input<string | null | undefined>();
  readonly completedCount = input.required<number>();
  readonly totalStops = input.required<number>();
  readonly loadedFromCache = input.required<boolean>();
  readonly isOnline = input.required<boolean>();
  readonly queuePendingCount = input.required<number>();
  readonly queueSyncing = input.required<boolean>();
  readonly queueFailedCount = input.required<number>();
  readonly progressPercent = input.required<number>();

  readonly reload = output<void>();
  readonly retrySync = output<void>();
}
