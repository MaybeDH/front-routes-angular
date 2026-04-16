import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ClipboardList,
  LucideAngularModule,
  MapPin,
  Pencil,
  Plus,
} from 'lucide-angular';
import { ActivatedRoute, Router } from '@angular/router';
import { SearchRouteTemplateService } from '../../services/search-route-template.service';
import { SearchRouteTab } from '../../components/search-route-tab/search-route-tab';
import { RtBadge } from '../../../../../../../shared/components/rt-badge/rt-badge';
import { RtButton } from '../../../../../../../shared/components/rt-button/rt-button';
import { RtCard } from '../../../../../../../shared/components/rt-card/rt-card';
import { RtPaginator } from '../../../../../../../shared/components/rt-paginator/rt-paginator';
import { RtSelect } from '../../../../../../../shared/components/rt-select';
import { RtSkeleton } from '../../../../../../../shared/components/rt-skeleton/rt-skeleton';
import { DialogService } from '../../../../../../../shared/dialog/dialog.service';
import { AddStopsDialog } from '../../components/add-stops-dialog/add-stops-dialog';
import { AddStopsDialogData } from '../../components/add-stops-dialog/interfaces/add-stops-dialog-data.interface';

@Component({
  selector: 'search-route-template',
  imports: [
    RtButton,
    LucideAngularModule,
    RtSelect,
    RtPaginator,
    RtCard,
    RtSkeleton,
    RtBadge,
    SearchRouteTab,
  ],
  templateUrl: './search-route-template.html',
  styles: `
    :host {
      display: block;
    }
  `,
  providers: [SearchRouteTemplateService],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SearchRouteTemplate {
  //#region SERVICES
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  readonly #dialogService = inject(DialogService);
  protected readonly searchRouteService = inject(SearchRouteTemplateService);
  //#endregion SERVICES

  //#region ICONS
  protected readonly Plus = Plus;
  protected readonly ChevronLeft = ChevronLeft;
  protected readonly ChevronRight = ChevronRight;
  protected readonly ChevronDown = ChevronDown;
  protected readonly ChevronUp = ChevronUp;
  protected readonly Pencil = Pencil;
  protected readonly ClipboardList = ClipboardList;
  protected readonly MapPin = MapPin;
  //#endregion ICONS

  //#region ViewChild
  private readonly tabsContainer = viewChild<ElementRef<HTMLDivElement>>('tabsContainer');
  //#endregion ViewChild

  //#region SCROLL TAB
  protected canScrollLeft = signal(false);
  protected canScrollRight = signal(false);
  protected scrollTabs(direction: 'left' | 'right'): void {
    const el = this.tabsContainer()?.nativeElement;
    if (!el) return;
    el.scrollBy({ left: direction === 'left' ? -200 : 200, behavior: 'smooth' });
  }

  protected updateScrollState(): void {
    const el = this.tabsContainer()?.nativeElement;
    if (!el) return;
    this.canScrollLeft.set(el.scrollLeft > 0);
    this.canScrollRight.set(el.scrollLeft + el.clientWidth < el.scrollWidth - 1);
  }
  //#endregion SCROLL TAB

  protected toggleCard(): void {
    this.searchRouteService.toggleCardCollapsed();
  }

  protected navigateToRoute(id: string = '0'): void {
    this.router.navigate(['..', id], { relativeTo: this.route });
  }

  protected assignRoute(id: string): void {
    if (!id) {
      return;
    }

    this.router.navigate(['..', id, 'assign'], { relativeTo: this.route });
  }

  protected navigateToRouteDetail(id: string): void {
    if (!id) {
      return;
    }

    this.router.navigate(['..', id], { relativeTo: this.route });
  }

  protected openAddStopDialog(routeTemplateId: string): void {
    if (!routeTemplateId) {
      return;
    }

    const ref = this.#dialogService.open<AddStopsDialogData, boolean>(AddStopsDialog, {
      data: { routeId: routeTemplateId },
    });

    ref.onClose((hasChanges) => {
      if (hasChanges) {
        // TODO: reload route-template stops when backend endpoint is finalized.
      }
    });
  }
}
