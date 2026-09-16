import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule, Building2, TriangleAlert } from 'lucide-angular';
import { OverlayRef } from '../../../../shared/overlay';
import { RtButton } from '../../../../shared/components/rt-button/rt-button';
import { JoinService } from '../../../auth/pages/join/services/join.service';
import { JoinByCodeResult } from '../../../../models/user.model';

type Step = 'code' | 'confirm';

@Component({
  selector: 'app-join-tenant-dialog',
  imports: [FormsModule, LucideAngularModule, RtButton],
  templateUrl: './join-tenant-dialog.html',
  styles: `:host { display: block; }`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class JoinTenantDialog {
  readonly overlayRef = inject<OverlayRef<JoinByCodeResult>>(OverlayRef);
  private readonly joinService = inject(JoinService);

  protected readonly Building2 = Building2;
  protected readonly TriangleAlert = TriangleAlert;

  protected readonly step = signal<Step>('code');
  protected readonly code = signal('');
  protected readonly tenantName = signal('');
  protected readonly error = signal<string | null>(null);
  protected readonly isLoading = signal(false);

  /** Paso 1: valida el código y pasa a la confirmación. */
  protected validate(): void {
    const code = this.code().toUpperCase().trim();
    this.error.set(null);

    if (!code) {
      this.error.set('Ingresa un código de invitación.');
      return;
    }

    this.isLoading.set(true);
    this.joinService.validateCode(code).subscribe({
      next: (tenant) => {
        this.isLoading.set(false);
        this.tenantName.set(tenant.tenantName);
        this.step.set('confirm');
      },
      error: (err) => {
        this.isLoading.set(false);
        this.error.set(err?.error?.message || 'Código inválido o empresa inactiva.');
      },
    });
  }

  /** Paso 2: confirma la unión. */
  protected join(): void {
    this.error.set(null);
    this.isLoading.set(true);

    this.joinService.joinAuthenticated(this.code().toUpperCase().trim()).subscribe({
      next: (result) => {
        this.isLoading.set(false);
        this.overlayRef.close(result);
      },
      error: (err) => {
        this.isLoading.set(false);
        this.error.set(err?.error?.message || 'No se pudo completar la unión. Intenta de nuevo.');
      },
    });
  }

  protected back(): void {
    this.error.set(null);
    this.step.set('code');
  }

  protected cancel(): void {
    this.overlayRef.close(undefined);
  }
}
