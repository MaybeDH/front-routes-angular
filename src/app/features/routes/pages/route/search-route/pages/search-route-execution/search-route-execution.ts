import { ChangeDetectionStrategy, Component, HostListener, computed, inject } from '@angular/core';
import {
  Check,
  ChevronDown,
  EllipsisVertical,
  Eye,
  LucideAngularModule,
  Pause,
  Pencil,
  Plus,
} from 'lucide-angular';
import { AuthStore } from '../../../../../../../store/auth.store';
import { SearchRouteExecutionService } from '../../services/search-route-execution.service';
import { DatePipe } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { RtBadge, RtBadgeVariant } from '../../../../../../../shared/components/rt-badge/rt-badge';
import { RtButton } from '../../../../../../../shared/components/rt-button/rt-button';
import { RtPaginator } from '../../../../../../../shared/components/rt-paginator/rt-paginator';
import { RtSkeleton } from '../../../../../../../shared/components/rt-skeleton/rt-skeleton';
import {
  RouteStatusLabels,
  RouteStatus,
} from '../../../../../models/route-execution/enums/route-status.enum';
import { RtInput } from '../../../../../../../shared/components/rt-input/rt-input';
import { Collaborator } from '../../../../../models/route-execution/dtos/response/find-all-route-executions';
import { AddCollaboratorsDialogData } from '../../../execute/components/add-collaborators-dialog/interfaces/add-collaborators.interface';
import { AddCollaboratorsDialog } from '../../../execute/components/add-collaborators-dialog/add-collaborators-dialog';
import { DialogService } from '../../../../../../../shared/dialog/dialog.service';
import { PageChangeEvent } from '../../../../../../../shared/components/rt-paginator/interfaces/page-change-event.interface';
import { AddNoteDialog } from './components/add-note-dialog/add-note-dialog';
import { DialogVariant } from '../../../../../../../shared/dialog/dialog.models';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ToastService } from '../../../../../../../core/services/toast.service';
import { RtDatepicker } from '../../../../../../../shared/components/rt-datepicker';

@Component({
  selector: 'search-route-execution',
  imports: [DatePipe, RtButton, RtBadge, LucideAngularModule, RtPaginator, RtInput, RtSkeleton, RtDatepicker],
  templateUrl: './search-route-execution.html',
  host: {
    class: 'flex flex-col flex-1 min-h-0 overflow-y-auto mt-6',
  },
  providers: [SearchRouteExecutionService],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class SearchRouteExecution {
  //#region SERVICES
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  public readonly searchRouteExecutionService = inject(SearchRouteExecutionService);
  private readonly dialogService = inject(DialogService);
  private readonly authStore = inject(AuthStore);
  private readonly toast = inject(ToastService);

  //#endregion SERVICES

  //#region ICONS
  protected readonly Plus = Plus;
  protected readonly ChevronDown = ChevronDown;
  protected readonly EllipsisVertical = EllipsisVertical;
  protected readonly Pencil = Pencil;
  protected readonly Pause = Pause;
  protected readonly Eye = Eye;
  protected readonly Check = Check;
  //#endregion ICONS

  RouteStatus = RouteStatus;

  /** Solo superadmin o admin de tenant pueden observar en vivo. */
  protected readonly canWatch = computed(
    () => this.authStore.isSuperAdmin() || this.authStore.user()?.tenantRole === 'admin',
  );
  protected onSearchChange(value: string): void {
    console.log('search:', value); // ¿aparece algo al escribir?
    this.searchRouteExecutionService.searchTerm.set(value);
  }

  protected onStatusChange(value: string): void {
    this.searchRouteExecutionService.statusFilter.set(value as RouteStatus | '');
    this.searchRouteExecutionService.currentPage.set(1); // volver a pág 1
  }

  protected onDateChange(value: string): void {
    this.searchRouteExecutionService.scheduledDate.set(value);
    this.searchRouteExecutionService.currentPage.set(1);
  }
  protected onFilter(): void {
    this.searchRouteExecutionService.currentPage.set(1);
    this.searchRouteExecutionService.routeExecutionResource.reload();
  }
  public readonly RouteStatusLabels = RouteStatusLabels;

  public statusVariant(status: RouteStatus): RtBadgeVariant {
    const map: Record<RouteStatus, RtBadgeVariant> = {
      in_progress: 'success',
      planned: 'warning',
      completed: 'info',
      cancelled: 'danger',
    };
    return map[status] ?? 'neutral';
  }

  public routeControlNavigate(routeExecutionId: string) {
    this.router.navigate(['..', routeExecutionId, 'execute'], { relativeTo: this.route });
  }

  public navigateToWatch(routeExecutionId: string) {
    this.router.navigate(['..', routeExecutionId, 'watch'], { relativeTo: this.route });
  }

  public navigateToRoute() {
    this.router.navigate(['..', 'execute', 'new'], { relativeTo: this.route });
  }

  protected closeActionMenu(menu: HTMLDetailsElement): void {
    menu.open = false;
  }

  @HostListener('document:click', ['$event.target'])
  protected closeActionMenusOnOutsideClick(target: EventTarget | null): void {
    if (target instanceof Element && target.closest('[data-route-actions]')) {
      return;
    }

    document
      .querySelectorAll<HTMLDetailsElement>('[data-route-actions][open]')
      .forEach((menu) => (menu.open = false));
  }

  @HostListener('document:keydown.escape')
  protected closeActionMenusOnEscape(): void {
    document
      .querySelectorAll<HTMLDetailsElement>('[data-route-actions][open]')
      .forEach((menu) => (menu.open = false));
  }

  protected onPageChange(event: PageChangeEvent): void {
    this.searchRouteExecutionService.currentPage.set(event.currentPage);
    this.searchRouteExecutionService.pageSize.set(event.pageSize);
  }

  assignedCollaborators(collaborators: Collaborator[]): string {
    if (collaborators.length) {
      return collaborators.map((collaborator) => collaborator.fullName).join(', ');
    }
    return '';
  }

  protected openDialog(routeExecutionId: string): void {
    if (!routeExecutionId) {
      return;
    }

    const ref = this.dialogService.open<AddCollaboratorsDialogData, boolean>(
      AddCollaboratorsDialog,
      {
        data: { routeExecutionId },
      },
    );

    ref.onClose((hasChanges) => {
      if (hasChanges) {
        this.searchRouteExecutionService.routeExecutionResource.reload();
      }
    });
  }

  public addNote(routeExecutionId: string) {
    if (!routeExecutionId.trim()) {
      return;
    }

    const ref = this.dialogService.open<{ routeExecutionId: string }, { ok: boolean }>(
      AddNoteDialog,
      {
        data: { routeExecutionId },
      },
    );

    // ref.onClose((hasChanges) => {
    //   if (hasChanges) {
    //     this.searchRouteExecutionService.routeExecutionResource.reload();
    //   }
    // });
  }

  cancelRoute(routeExecutionId: string) {
    if (!routeExecutionId.trim()) {
      return;
    }
    this.dialogService
      .confirm({
        title: 'Confirmar cancelación de ruta',
        message: '¿Estás seguro de que quieres cancelar esta ruta?',
        variant: DialogVariant.Danger,
        confirmText: 'Cancelar ruta',
      })
      .onClose((confirmed) => {
        if (!!confirmed) {
          this.searchRouteExecutionService.cancelRoute(routeExecutionId);
          this.toast.success('Ruta cancelada correctamente');
        }
      });
  }
}
