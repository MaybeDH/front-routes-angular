import {
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { OfflineDisabled } from '../../../../../../../core/offline/offline-disabled.directive';
import { NgClass } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import {
  ArchiveX,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ClipboardList,
  LucideAngularModule,
  MapPin,
  Pencil,
  Plus,
  Sparkle,
} from 'lucide-angular';
import { SearchRouteTemplateService } from '../../services/search-route-template.service';
import { RtBadge } from '../../../../../../../shared/components/rt-badge/rt-badge';
import { RtButton } from '../../../../../../../shared/components/rt-button/rt-button';
import { RtCard } from '../../../../../../../shared/components/rt-card/rt-card';
import { RtSelect } from '../../../../../../../shared/components/rt-select';
import { RtSkeleton } from '../../../../../../../shared/components/rt-skeleton/rt-skeleton';
import { DialogService } from '../../../../../../../shared/dialog/dialog.service';
import { AddStopsDialog } from '../../components/add-stops-dialog/add-stops-dialog';
import { AddStopsDialogData } from '../../components/add-stops-dialog/interfaces/add-stops-dialog-data.interface';
import { RtInput } from '../../../../../../../shared/components/rt-input/rt-input';
import { DialogStackService } from '../../../../../../../shared/overlay';
import { RouteMap } from '../../../../../components/route-map/route-map';
import { RouteStop } from '../../../../../../../models/route/route.model';
import { VisitFrequencyPipe } from "./visit-frecuency";


@Component({
  selector: 'search-route-template',
  imports: [OfflineDisabled, 
    FormsModule,
    NgClass,
    LucideAngularModule,
    RtButton,
    RtInput,
    RtSelect,
    RtCard,
    RtSkeleton,
    RtBadge,
    RouteMap,
    VisitFrequencyPipe
],
  templateUrl: './search-route-template.html',
  host: {
    class: 'flex flex-col flex-1 min-h-0 overflow-y-auto px-rt-md sm:px-rt-lg lg:px-rt-xl pt-rt-md',
  },
  providers: [SearchRouteTemplateService],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class SearchRouteTemplate {
  //#region SERVICES
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  readonly #dialogService = inject(DialogService);
  private readonly dialogStackService = inject(DialogStackService);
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
  protected readonly ArchiveX = ArchiveX;
  protected readonly Sparkle = Sparkle;
  //#endregion ICONS

  //#region ViewChild
  private readonly tabsContainer = viewChild<ElementRef<HTMLDivElement>>('tabsContainer');
  //#endregion ViewChild

  // RouteMap usa: location.coordinates, name, address, zone, visitFrequency, notes, stopOrder
  protected readonly mapStops = computed<RouteStop[]>(() =>
    this.searchRouteService.templateStops().map((stop) => ({
      id: stop.id,
      routeId: stop.templateId,
      waypointId: stop.waypointId,
      stopOrder: stop.stopOrder,
      status: 'pending' as const,
      notes: stop.notes,
      waypoint: {
        id: stop.waypointId,
        name: stop.waypoint.name,
        address: stop.waypoint.address,
        zone: stop.waypoint.zone,
        visitFrequency: stop.waypoint.visitFrequency as any,
        notes: stop.waypoint.notes,
        location: stop.waypoint.location,
      } as unknown as RouteStop['waypoint'],
    })),
  );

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
  protected navigatetoRouteOptimization(id: string): void {
    if (!id) {
      return;
    }
    this.router.navigate(['..', id, 'optimize'], { relativeTo: this.route });
  }

  protected openAddStopDialog(routeTemplateId: string): void {
    if (!routeTemplateId) {
      return;
    }

    this.dialogStackService
      .open<AddStopsDialogData, boolean>(AddStopsDialog, {
        title: 'Agregar paradas',
        data: { routeId: routeTemplateId },
      })
      .onClose((hasChanges) => {
        if (hasChanges) {
          this.searchRouteService.refreshRouteTemplateStops();
        }
      });
  }

  deleteRouteTemplate() {
    this.#dialogService
      .confirm({
        title: '¿Eliminar plantilla de ruta?',
        message:
          '¿Estás seguro de que deseas eliminar esta plantilla de ruta? Esta acción no se puede deshacer.',
      })
      .onClose((confirmed) => {
        if (confirmed) {
          this.searchRouteService.deleteSelectedRouteTemplate();
        }
      });
  }
}
