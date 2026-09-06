import { vi } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { ConnectivityService } from './connectivity.service';

/** navigator.onLine es de solo lectura: hay que redefinirla para simularla. */
function setBrowserOnline(value: boolean): void {
  Object.defineProperty(navigator, 'onLine', { value, configurable: true });
}

function create(): ConnectivityService {
  TestBed.configureTestingModule({ providers: [ConnectivityService] });
  return TestBed.inject(ConnectivityService);
}

describe('ConnectivityService', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    setBrowserOnline(true);
  });

  afterEach(() => {
    vi.useRealTimers();
    setBrowserOnline(true);
  });

  it('arranca online cuando el navegador dice que hay red', () => {
    expect(create().isOnline()).toBe(true);
  });

  it('sin interfaz de red esta offline sin necesidad de trafico', () => {
    setBrowserOnline(false);

    expect(create().isOnline()).toBe(false);
  });

  // EL CASO QUE MOTIVA TODO: navigator.onLine miente. WiFi de galpon sin salida
  // a internet, datos moviles que no transmiten. El flag dice true y no hay
  // servidor del otro lado.
  it('con el flag en true, un fallo de transporte lo pone offline igual', () => {
    const service = create();
    expect(service.isOnline()).toBe(true);

    service.reportUnreachable();

    expect(navigator.onLine).toBe(true);
    expect(service.isOnline()).toBe(false);
  });

  it('una respuesta del servidor lo devuelve a online', () => {
    const service = create();
    service.reportUnreachable();
    expect(service.isOnline()).toBe(false);

    service.reportReachable();

    expect(service.isOnline()).toBe(true);
  });

  // Sin este vencimiento el usuario quedaria trabado para siempre: el caso que
  // arreglamos es justo el que NO emite evento 'online' al recuperarse, porque
  // la interfaz nunca se cayo.
  it('la certeza de estar sin servidor vence sola y vuelve a permitir intentar', () => {
    const service = create();
    service.reportUnreachable();
    expect(service.isOnline()).toBe(false);

    vi.advanceTimersByTime(29_000);
    expect(service.isOnline()).toBe(false);

    vi.advanceTimersByTime(2_000);
    expect(service.isOnline()).toBe(true);
  });

  it('un fallo nuevo reinicia la cuenta del vencimiento', () => {
    const service = create();
    service.reportUnreachable();

    vi.advanceTimersByTime(25_000);
    service.reportUnreachable();
    vi.advanceTimersByTime(10_000);

    expect(service.isOnline()).toBe(false);
  });

  it('reportReachable cancela el vencimiento pendiente', () => {
    const service = create();
    service.reportUnreachable();
    service.reportReachable();

    vi.advanceTimersByTime(60_000);

    expect(service.isOnline()).toBe(true);
  });

  it('el evento online descarta lo sabido y vuelve a asumir que se puede', () => {
    const service = create();
    service.reportUnreachable();
    expect(service.isOnline()).toBe(false);

    setBrowserOnline(true);
    window.dispatchEvent(new Event('online'));

    expect(service.isOnline()).toBe(true);
  });

  it('el evento offline lo pone offline aunque el trafico venia bien', () => {
    const service = create();
    service.reportReachable();

    setBrowserOnline(false);
    window.dispatchEvent(new Event('offline'));

    expect(service.isOnline()).toBe(false);
  });
});
