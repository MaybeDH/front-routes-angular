import { inject, Injectable } from '@angular/core';
import { OfflineDbService } from '../services/offline-db.service';
import { ROUTES_OFFLINE_STORES, OfflineStoreName } from './routes-offline-db.schema';

/**
 * Stores que pueden contener datos de UN usuario concreto y por lo tanto tienen
 * que irse cuando cambia quien esta usando el dispositivo.
 *
 * El cache se indexa por tenant, no por usuario. Eso alcanza para que un tenant
 * no lea lo de otro, pero NO separa a dos usuarios del mismo tenant: en un
 * equipo compartido de campo, el colaborador que entra despues encuentra la
 * clave ya escrita por el anterior. Estos tres son los que colisionan asi:
 *
 * - ROUTE_TODAY   (keyPath 'tenantId'): una sola ruta del dia por tenant, pero
 *                 cada colaborador tiene la suya. Se pisan entre si.
 * - NOTIFICATIONS (keyPath 'tenantId'): las notificaciones son personales.
 * - API_CACHE     (clave 'tenantId|url'): mezcla endpoints del tenant con
 *                 endpoints del usuario (perfil, ruta propia, notificaciones).
 *
 * Deliberadamente NO se purgan:
 * - WAYPOINTS: son datos del tenant, no de la persona, y ya se validan contra
 *   el tenant al leer. Borrarlos no aporta y saca del cache algo compartido.
 * - ROUTE_EXECUTIONS / STOPS / VISITS_LOG: el snapshot de ejecucion de
 *   RouteCacheService. Sus claves son ids de ejecucion, que no colisionan entre
 *   usuarios, y borrarlos dejaria sin ruta a un colaborador que este a mitad de
 *   camino sin señal. Sobrevivir al cambio de cuenta no significa ser legible
 *   por la cuenta siguiente: el snapshot guarda `ownerUserId` y
 *   RouteCacheService.getRouteSnapshot() no devuelve nada si el dueño no
 *   coincide. Asi se conserva el motivo por el que no se borra y se cierra
 *   igual la lectura cruzada. La cola de envios vive en la base `routes-app` y
 *   este servicio no la toca: sus items estan sellados con su dueño y esperan
 *   a que vuelva, en vez de vaciarse bajo otra identidad.
 */
const USER_SCOPED_STORES: readonly OfflineStoreName[] = [
  ROUTES_OFFLINE_STORES.ROUTE_TODAY,
  ROUTES_OFFLINE_STORES.NOTIFICATIONS,
  ROUTES_OFFLINE_STORES.API_CACHE,
];

/**
 * Borra el cache de lectura atado a la identidad activa.
 *
 * Se dispara en todo cambio de identidad: cerrar sesion, cerrar una de varias
 * cuentas, o cambiar de cuenta. No en el cambio de tenant, porque ahi la clave
 * ya separa los datos.
 */
@Injectable({ providedIn: 'root' })
export class OfflineCachePurgeService {
  private readonly db = inject(OfflineDbService);

  private inFlight: Promise<void> = Promise.resolve();

  /** Lanza la purga y devuelve su promesa. Nunca rechaza. */
  purgeUserScoped(): Promise<void> {
    this.inFlight = this.run();
    return this.inFlight;
  }

  /**
   * Espera a que termine la purga en curso.
   *
   * Existe por el cierre de sesion que recarga la pagina: `window.location`
   * corta las transacciones de IndexedDB en vuelo, y una purga a medias aborta
   * sin borrar nada. Quien vaya a recargar tiene que esperar esto primero, o el
   * cache sobrevive al logout y el arreglo no sirve de nada.
   */
  settled(): Promise<void> {
    return this.inFlight;
  }

  private async run(): Promise<void> {
    await Promise.all(
      USER_SCOPED_STORES.map((store) => this.db.clear(store).catch(() => undefined)),
    );
  }
}
