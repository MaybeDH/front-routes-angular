import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { OfflineDisabled } from '../../../../../../../core/offline/offline-disabled.directive';
import { FormsModule } from '@angular/forms';
import { DIALOG_DATA } from '../../../../../../../shared/dialog/dialog.tokens';
import { DialogRef } from '../../../../../../../shared/dialog/dialog-ref';
import { rxResource } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';
import { LucideAngularModule, Plus, UserCheck, XIcon } from 'lucide-angular';
import { AddCollaboratorsDialogData } from './interfaces/add-collaborators.interface';
import { RtButton } from '../../../../../../../shared/components/rt-button/rt-button';
import { RtInput } from '../../../../../../../shared/components/rt-input/rt-input';
import { RtBadge } from '../../../../../../../shared/components/rt-badge/rt-badge';
import { RtSkeleton } from '../../../../../../../shared/components/rt-skeleton/rt-skeleton';
import { UserService } from '../../../../../../tenant/service/user.service';
import { Collaborator } from '../../../../../../tenant/interfaces/collaborators.interface';
import { RouteExecutionService } from '../../../../../services/route-execution.service';

@Component({
  selector: 'add-collaborators-dialog',
  imports: [OfflineDisabled, LucideAngularModule, FormsModule, RtButton, RtInput, RtBadge, RtSkeleton],
  templateUrl: './add-collaborators-dialog.html',
  styleUrl: './add-collaborators-dialog.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AddCollaboratorsDialog {
  readonly data = inject<AddCollaboratorsDialogData>(DIALOG_DATA);
  readonly dialogRef = inject<DialogRef<boolean>>(DialogRef);

  private readonly userService = inject(UserService);
  private readonly routeExecutionService = inject(RouteExecutionService);

  readonly UserCheck = UserCheck;
  readonly Plus = Plus;
  readonly XIcon = XIcon;

  protected readonly selected = signal<Collaborator[]>([]);
  protected readonly searchQuery = signal('');
  protected readonly saving = signal(false);

  protected availableCollaborators = rxResource({
    stream: () => {
      return this.userService.getCollaborators();
    },
  });

  protected readonly filteredCollaborators = computed(() => {
    const all = this.availableCollaborators.value() ?? [];
    const selectedIds = new Set(this.selected().map((colaborator) => colaborator.id));
    const query = this.searchQuery().toLowerCase().trim();
    return all
      .filter((colaborator) => !selectedIds.has(colaborator.id))
      .filter(
        (colaborator) =>
          !query ||
          colaborator.fullName.toLowerCase().includes(query) ||
          colaborator.email.toLowerCase().includes(query) ||
          colaborator.phone.toLowerCase().includes(query),
      );
  });

  protected selectColaborator(collaborator: Collaborator) {
    this.selected.update((prev) => [...prev, collaborator]);
  }

  protected removeCollaborator(collaboratorId: string) {
    this.selected.update((prev) => prev.filter((colaborator) => colaborator.id !== collaboratorId));
  }

  protected save() {
    const collaborators = this.selected();
    if (collaborators.length === 0) {
      this.dialogRef.close(false);
      return;
    }

    this.saving.set(true);

    this.routeExecutionService
      .createCollaborators(
        this.data.routeExecutionId,
        collaborators.map((colaborator) => colaborator.userTenantId),
      )
      .subscribe({
        next: () => {
          this.dialogRef.close(true);
        },
        error: (err) => {
          this.saving.set(false);
          console.warn(err);
        },
      });
  }

  protected skipAssignment(): void {
    this.dialogRef.close(true);
  }
}
