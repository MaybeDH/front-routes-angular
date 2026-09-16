import { Observable, catchError, from, of, switchMap, tap, throwError } from 'rxjs';

/**
 * Puerto de persistencia de un valor cacheado.
 *
 * `load` devuelve `undefined` para "no hay nada utilizable", lo que incluye
 * tanto la ausencia de registro como una entrada demasiado vieja para
 * responder por el presente. Esa distincion importa: `undefined` es un fallo
 * de cache, mientras que `null` puede ser un valor legitimo ("hoy no hay
 * ruta"), y el operador los trata distinto.
 */
export interface CachePort<T> {
  save(value: T): Promise<unknown>;
  load(): Promise<T | undefined>;
}

/**
 * Lectura de red con respaldo local.
 *
 * Cada respuesta exitosa se escribe al cache; si la red falla y hay algo
 * guardado, se emite eso en lugar del error. La consecuencia buscada es que el
 * consumidor reciba un VALOR y no un error: la pantalla de error queda
 * reservada para el caso real de "sin conexion y sin nada guardado", y no hay
 * que tocar el manejo de errores existente de cada pantalla.
 *
 * `onCacheUse` avisa de que lo emitido salio del cache, para poder mostrar el
 * cartel de datos desactualizados. Se llama con `false` en cada respuesta
 * fresca, asi el aviso desaparece solo al recuperar la conexion.
 *
 * Un fallo del propio cache (IndexedDB inaccesible) se trata como fallo de
 * lectura y propaga el error ORIGINAL de red, que es el que describe el
 * problema que el usuario puede entender y accionar.
 */
export function withCacheFallback<T>(
  port: CachePort<T>,
  onCacheUse?: (usedCache: boolean) => void,
) {
  return (source: Observable<T>): Observable<T> =>
    source.pipe(
      tap((value) => {
        onCacheUse?.(false);
        // Fire-and-forget deliberado: guardar es un efecto secundario y no debe
        // demorar ni romper la lectura. El catch vacio es necesario, no
        // decorativo: sin el, un fallo de escritura queda como promesa
        // rechazada sin manejar.
        void port.save(value).catch(() => undefined);
      }),
      catchError((networkError: unknown) =>
        from(port.load()).pipe(
          catchError(() => of(undefined)),
          switchMap((cached) => {
            if (cached === undefined) return throwError(() => networkError);
            onCacheUse?.(true);
            return of(cached as T);
          }),
        ),
      ),
    );
}
