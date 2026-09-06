import { firstValueFrom, of, throwError } from 'rxjs';
import { CachePort, withCacheFallback } from './cache-fallback';

/** Puerto falso: el operador es RxJS puro, no necesita DI ni IndexedDB. */
function fakePort<T>(overrides: Partial<CachePort<T>> = {}): CachePort<T> {
  return {
    save: () => Promise.resolve(),
    load: () => Promise.resolve(undefined),
    ...overrides,
  };
}

const NETWORK_ERROR = new Error('offline');

describe('withCacheFallback', () => {
  it('emite la respuesta fresca y la escribe al cache', async () => {
    const saved: string[] = [];
    const seen: boolean[] = [];
    const port = fakePort<string>({
      save: (value) => {
        saved.push(value);
        return Promise.resolve();
      },
    });

    const result = await firstValueFrom(
      of('fresco').pipe(withCacheFallback(port, (used) => seen.push(used))),
    );

    expect(result).toBe('fresco');
    expect(saved).toEqual(['fresco']);
    expect(seen).toEqual([false]);
  });

  it('ante fallo de red emite lo cacheado y no vuelve a escribirlo', async () => {
    let saveCalls = 0;
    const seen: boolean[] = [];
    const port = fakePort<string>({
      save: () => {
        saveCalls++;
        return Promise.resolve();
      },
      load: () => Promise.resolve('guardado'),
    });

    const result = await firstValueFrom(
      throwError(() => NETWORK_ERROR).pipe(
        withCacheFallback(port, (used) => seen.push(used)),
      ),
    );

    expect(result).toBe('guardado');
    expect(seen).toEqual([true]);
    expect(saveCalls).toBe(0);
  });

  it('sin nada cacheado re-lanza el error ORIGINAL de red', async () => {
    const port = fakePort<string>({ load: () => Promise.resolve(undefined) });

    await expect(
      firstValueFrom(throwError(() => NETWORK_ERROR).pipe(withCacheFallback(port))),
    ).rejects.toBe(NETWORK_ERROR);
  });

  // El caso critico del contrato: `undefined` es "no hay nada", pero `null`
  // puede ser un valor legitimo ("hoy no hay ruta asignada"). Colapsar los dos
  // haria que una respuesta valida se reporte como error de conexion.
  it('distingue null cacheado (valor) de undefined (miss)', async () => {
    const seen: boolean[] = [];
    const port = fakePort<string | null>({ load: () => Promise.resolve(null) });

    const result = await firstValueFrom(
      throwError(() => NETWORK_ERROR).pipe(
        withCacheFallback(port, (used) => seen.push(used)),
      ),
    );

    expect(result).toBeNull();
    expect(seen).toEqual([true]);
  });

  it('si el propio cache falla al leer, re-lanza el error de red', async () => {
    const port = fakePort<string>({
      load: () => Promise.reject(new Error('IndexedDB inaccesible')),
    });

    await expect(
      firstValueFrom(throwError(() => NETWORK_ERROR).pipe(withCacheFallback(port))),
    ).rejects.toBe(NETWORK_ERROR);
  });

  it('un fallo al escribir no rompe la lectura fresca', async () => {
    const port = fakePort<string>({
      save: () => Promise.reject(new Error('cuota excedida')),
    });

    const result = await firstValueFrom(of('fresco').pipe(withCacheFallback(port)));

    expect(result).toBe('fresco');
  });

  it('funciona sin callback de aviso', async () => {
    const port = fakePort<string>({ load: () => Promise.resolve('guardado') });

    await expect(
      firstValueFrom(of('fresco').pipe(withCacheFallback(port))),
    ).resolves.toBe('fresco');
    await expect(
      firstValueFrom(throwError(() => NETWORK_ERROR).pipe(withCacheFallback(port))),
    ).resolves.toBe('guardado');
  });
});
