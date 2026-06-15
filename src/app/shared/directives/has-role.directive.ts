import {
  Directive,
  TemplateRef,
  ViewContainerRef,
  effect,
  inject,
  input,
} from '@angular/core';
import { AuthStore } from '../../store/auth.store';
import { TenantRole } from '../../models/user.model';

/**
 * Directiva estructural reutilizable para mostrar contenido segun el rol del
 * usuario en el tenant activo. Reacciona a cambios de rol (cambio de tenant).
 *
 * Uso: <div *appHasRole="'admin'">...</div>
 *      <div *appHasRole="['admin', 'collaborator']">...</div>
 */
@Directive({
  selector: '[appHasRole]',
  standalone: true,
})
export class HasRoleDirective {
  private readonly authStore = inject(AuthStore);
  private readonly templateRef = inject(TemplateRef<unknown>);
  private readonly viewContainer = inject(ViewContainerRef);

  readonly appHasRole = input.required<TenantRole | TenantRole[]>();

  private visible = false;

  constructor() {
    effect(() => {
      const allowed = this.authStore.hasRole(this.appHasRole());
      if (allowed && !this.visible) {
        this.viewContainer.createEmbeddedView(this.templateRef);
        this.visible = true;
      } else if (!allowed && this.visible) {
        this.viewContainer.clear();
        this.visible = false;
      }
    });
  }
}
