import { DestroyRef, Directive, ElementRef, computed, inject } from '@angular/core';
import { ConnectivityService } from './connectivity.service';
import { ToastService } from '../services/toast.service';

/**
 * Bloquea una accion de ESCRITURA mientras no haya conexion.
 *
 * Bloquea con explicacion en vez de esconder: un boton que desaparece deja al
 * usuario buscando algo que ya no esta, mientras que uno que responde "esto
 * necesita conexion" le dice que puede volver a intentar mas tarde.
 *
 * NO usar en el flujo de ejecucion de ruta (llegada, salida, cambio de estado):
 * esos son hechos que se encolan y tienen que funcionar sin señal. Es
 * exactamente lo que el subsistema offline existe para permitir.
 *
 * ── Por que el listener es manual y no un host binding ──
 *
 * Con `host: { '(click)': ... }` el bloqueo NO funcionaba cuando el `(click)`
 * del componente estaba declarado en el MISMO elemento que la directiva:
 * Angular registra el host listener DESPUES del listener del template, y
 * `stopImmediatePropagation` solo frena lo que vino despues. El handler corria
 * igual y el bloqueo era decorativo.
 *
 * Registrar a mano en el constructor lo invierte: Ivy instancia las directivas
 * antes de emitir los listeners del template, asi que este queda primero y
 * `stopImmediatePropagation` si alcanza al del componente.
 *
 * Ojo con la razon: sobre el elemento objetivo los listeners corren en ORDEN DE
 * REGISTRO, la fase no los reordena. Medido — con `capture: false` los tests
 * pasan igual. La captura no es la que salva ese caso.
 *
 * Aun asi va en captura, por los descendientes: si el click cae en un hijo (el
 * patron rt-button, donde el <button> real esta adentro), un listener de
 * burbujeo correria DESPUES del handler propio del hijo, con la escritura ya
 * disparada. En captura llega antes.
 *
 * Hay un test por cada caso. No volver al host binding.
 */
@Directive({
  selector: '[offlineDisabled]',
  host: {
    '[attr.aria-disabled]': 'blocked() || null',
    '[class.is-offline-blocked]': 'blocked()',
  },
})
export class OfflineDisabled {
  private readonly connectivity = inject(ConnectivityService);
  private readonly toast = inject(ToastService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly destroyRef = inject(DestroyRef);

  readonly blocked = computed(() => !this.connectivity.isOnline());

  constructor() {
    const onClick = (event: Event) => this.handle(event);
    this.host.nativeElement.addEventListener('click', onClick, { capture: true });
    this.destroyRef.onDestroy(() =>
      this.host.nativeElement.removeEventListener('click', onClick, { capture: true }),
    );
  }

  private handle(event: Event): void {
    if (!this.blocked()) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    this.toast.info(
      'Necesita conexión',
      'Esta acción no se puede guardar sin conexión. Volvé a intentarlo cuando tengas señal.',
    );
  }
}
