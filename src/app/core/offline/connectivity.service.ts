import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';

/**
 * Cuanto dura la certeza de que no se llega al servidor.
 *
 * Un fallo de transporte prueba que en ESE momento no habia servidor del otro
 * lado. No prueba nada un minuto despues, y el caso que motiva todo esto —WiFi
 * conectado sin salida— no emite ningun evento del navegador cuando se
 * recupera. Sin este vencimiento el usuario quedaria bloqueado para siempre
 * esperando una señal que nunca llega.
 */
const UNREACHABLE_TTL_MS = 30_000;

/**
 * Fuente unica de verdad del estado online/offline. Reemplaza los 3 pares de
 * listeners `online`/`offline` que estaban duplicados en execution.store.ts,
 * colab-dashboard.ts y el viejo VisitQueueService.
 *
 * ── Por que no alcanza con navigator.onLine ──
 *
 * Ese flag dice "hay una interfaz de red activa", no "llego al servidor". Un
 * galpon con WiFi sin salida a internet, o datos moviles con una barra que no
 * transmite, reportan `true`. En campo el caso comun no es quedarse sin señal:
 * es tener señal que no sirve.
 *
 * Con solo el flag, la directiva [offlineDisabled] dejaba pasar la escritura,
 * fallaba en el aire, y el usuario recibia un error generico en lugar de la
 * explicacion. Por eso el estado combina dos cosas:
 *
 * - `browserOnline`: el flag. Es confiable en NEGATIVO — sin interfaz no hay
 *   nada que hacer — y por eso alcanza para descartar de entrada.
 * - `reachable`: si hay servidor del otro lado. Gana siempre el reporte mas
 *   reciente, venga de donde venga.
 *
 * ── Dos fuentes de evidencia, y por que hacen falta las dos ──
 *
 * 1. NotificationSocketService (PROACTIVA). El socket vive conectado al mismo
 *    servidor que la API; que este arriba prueba que hay servidor, y su caida
 *    se entera sin que el usuario toque nada.
 * 2. connectivityInterceptor (REACTIVA). Como termina cada request HTTP.
 *
 * La reactiva sola NO alcanza, y esto se midio en la app: sin la señal del
 * socket, la primera escritura despues de perder el servidor SIEMPRE se
 * escapaba. El boton se veia habilitado, el usuario lo tocaba, el request
 * moria, y recien ese fallo bloqueaba el boton — el toast rojo de error salia
 * antes que la explicacion. La deteccion llegaba un click tarde.
 *
 * La reactiva igual se queda: es la que revierte un reporte equivocado del
 * socket. Si el socket se cae por un motivo propio pero la API responde, la
 * primera respuesta exitosa vuelve a habilitar todo.
 *
 * La evidencia vence sola (UNREACHABLE_TTL_MS): pasado ese rato volvemos a
 * asumir que se puede y dejamos que el proximo intento lo demuestre. Preferimos
 * un reintento fallido antes que un usuario trabado sin forma de destrabarse.
 */
@Injectable({ providedIn: 'root' })
export class ConnectivityService {
  private readonly destroyRef = inject(DestroyRef);

  private readonly browserOnline = signal<boolean>(navigator.onLine);
  private readonly reachable = signal<boolean>(true);

  private decayTimer: ReturnType<typeof setTimeout> | null = null;

  readonly isOnline = computed(() => this.browserOnline() && this.reachable());

  constructor() {
    const onOnline = () => {
      this.browserOnline.set(true);
      // Volvio la interfaz: se descarta lo que sabiamos y que el trafico decida.
      this.reportReachable();
    };
    const onOffline = () => this.browserOnline.set(false);

    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    this.destroyRef.onDestroy(() => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      this.clearDecay();
    });
  }

  /** El servidor contesto (con lo que sea). Hay red de punta a punta. */
  reportReachable(): void {
    this.clearDecay();
    this.reachable.set(true);
  }

  /** No se pudo llegar al servidor. Vence solo, ver UNREACHABLE_TTL_MS. */
  reportUnreachable(): void {
    this.reachable.set(false);
    this.clearDecay();
    this.decayTimer = setTimeout(() => {
      this.decayTimer = null;
      this.reachable.set(true);
    }, UNREACHABLE_TTL_MS);
  }

  private clearDecay(): void {
    if (this.decayTimer === null) return;
    clearTimeout(this.decayTimer);
    this.decayTimer = null;
  }
}
