import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { vi } from 'vitest';
import LandingPage from './landing-page';

describe('LandingPage calls to action and pricing', () => {
  let fixture: ComponentFixture<LandingPage>;
  let page: HTMLElement;

  beforeEach(async () => {
    // Keep real template rendering without starting the GSAP choreography in jsdom.
    vi.stubGlobal('matchMedia', vi.fn((query: string) => ({
      matches: query === '(prefers-reduced-motion: reduce)',
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })));
    await TestBed.configureTestingModule({
      imports: [LandingPage],
      providers: [provideRouter([])],
    }).compileComponents();
    fixture = TestBed.createComponent(LandingPage);
    fixture.detectChanges();
    await fixture.whenStable();
    page = fixture.nativeElement;
  });

  afterEach(() => {
    fixture?.destroy();
    vi.unstubAllGlobals();
  });

  function linkWithText(text: string): HTMLAnchorElement {
    const link = Array.from(page.querySelectorAll('a')).find(
      (anchor) => anchor.textContent?.trim() === text,
    );
    expect(link, `Expected a link labelled "${text}"`).toBeDefined();
    return link!;
  }

  it('sends the free account CTA directly to registration', () => {
    expect(linkWithText('Crear cuenta gratis').getAttribute('href')).toBe('/auth/register');
  });

  it('preserves the existing login and Pro destinations', () => {
    const loginLinks = Array.from(page.querySelectorAll('a')).filter(
      (anchor) => anchor.textContent?.trim() === 'Entrar a la plataforma',
    );
    expect(loginLinks.length).toBeGreaterThan(0);
    for (const link of loginLinks) {
      expect(link.getAttribute('href')).toBe('/auth');
    }
    expect(linkWithText('Empezar con Pro').getAttribute('href')).toBe('/auth');
  });

  it('labels the hero pricing link accurately and retains its section target', () => {
    const link = linkWithText('Ver planes');
    expect(link.closest('.lp-hero__actions')).not.toBeNull();
    expect(link.getAttribute('href')).toBe('#empezar');
    expect(page.querySelectorAll('#empezar')).toHaveLength(1);
    expect(page.querySelector('#empezar')?.contains(linkWithText('Crear cuenta gratis'))).toBe(true);
  });

  it('explains pricing with customer-facing organization and point-of-sale language', () => {
    const pricing = page.querySelector('#empezar')!;
    const text = pricing.textContent!.replace(/\s+/g, ' ').trim();

    expect(text).toContain('una organización, un precio');
    expect(text).toContain('Hasta 3 usuarios por organización');
    expect(text).toContain('Hasta 30 puntos de venta');
    expect(text).toContain('por organización, al mes');
    expect(text).toContain('Puntos de venta ilimitados');
    expect(text).not.toMatch(/\b(?:tenant|waypoints?)\b/i);
  });

  it('preserves plan prices, billing periods and usage limits', () => {
    const cards = Array.from(page.querySelectorAll('.lp-pricing__card'));
    expect(cards).toHaveLength(2);
    expect(cards.map((card) => card.querySelector('.lp-pricing__price-amount')?.textContent))
      .toEqual(['$0', '$8']);
    expect(cards.map((card) => card.querySelector('.lp-pricing__price-period')?.textContent))
      .toEqual(['para siempre', 'por organización, al mes']);
    const features = cards.map((card) =>
      Array.from(card.querySelectorAll('.lp-pricing__features li')).map((item) =>
        item.textContent!.replace(/\s+/g, ' ').trim(),
      ),
    );
    expect(features).toEqual([
      [
        'Hasta 3 usuarios por organización',
        'Hasta 30 puntos de venta',
        'Hasta 5 planificaciones de ruta por mes',
        'Hasta 60 visitas registradas por mes',
        'Evidencia con 30 días de historial',
      ],
      [
        'Usuarios ilimitados',
        'Puntos de venta ilimitados',
        'Planificación y ejecución sin límite mensual',
        'Evidencia sin límite de tiempo',
        'Reportes avanzados y exportación',
      ],
    ]);
  });
});
