import { HttpContextToken } from '@angular/common/http';

export const SKIP_GLOBAL_ERROR = new HttpContextToken<boolean>(() => false);
/**
 * Excluye una peticion del cacheInterceptor generico.
 *
 * Se usa en los endpoints que ya tienen un cache a medida con reglas propias
 * (caducidad por fecha, cartel por pantalla): dejar que ademas los tome el
 * interceptor guardaria lo mismo dos veces y mostraria dos avisos.
 */
export const SKIP_OFFLINE_CACHE = new HttpContextToken<boolean>(() => false);
