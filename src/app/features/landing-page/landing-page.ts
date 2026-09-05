import { isPlatformBrowser } from '@angular/common';
import { RouterLink } from '@angular/router';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnDestroy,
  PLATFORM_ID,
  afterNextRender,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import {
  Camera,
  Caravan,
  ClipboardCheck,
  Compass,
  Flag,
  FileCheck,
  FileText,
  LayoutGrid,
  LogIn,
  LucideAngularModule,
  Map,
  MapPin,
  Mountain,
  Navigation,
  Route,
  ShieldCheck,
  Store,
  Users,
  Waves,
  Zap,
} from 'lucide-angular';
import type { LucideIconData } from 'lucide-angular';

import {
  ARTERIALS,
  CAMERA_ORIGIN,
  CANCHA_GRID,
  CITY_GRID,
  HILLS,
  LAKES,
  MARKETS,
  OSM_ATTRIBUTION,
  RIDGE_FRONT,
  RIDGE_LINE,
  RIDGE_MASS,
  RIVER_PATH,
  ROUTE_PATH,
  SECONDARIES,
  STOPS,
  TOWNS,
  TRACE_PATH,
  VIEW_H,
  VIEW_W,
  formatCoord,
  unproject,
} from './data/cochabamba-geodata';

const VIEW_CX = VIEW_W / 2;
const VIEW_CY = VIEW_H / 2;

/**
 * Where the thread comes to rest: a horizontal rule under the closing
 * statement, sized and placed inside the `cierre` framing.
 */
const THREAD_REST = `M930 1062L1730 1062`;

interface Framing {
  /** Map point pushed to the centre of the viewport. */
  readonly x: number;
  readonly y: number;
  readonly scale: number;
  /** Opacity of the scrim that keeps copy legible over the cartography. */
  readonly dim: number;
}

/**
 * Two framing tables rather than one scaled by a factor: handheld is a
 * different art direction, not a shrunken desktop. The mobile stage is a band
 * across the top of the screen, so its camera stays wider throughout.
 */
const DESKTOP_FRAMINGS = {
  /** Locked opening centre: lat -17.3895, lng -66.1568. */
  origen: { x: CAMERA_ORIGIN.x, y: CAMERA_ORIGIN.y, scale: 1.3, dim: 0.32 },
  valle: { x: 1210, y: 660, scale: 0.98, dim: 0.3 },
  red: { x: 1385, y: 890, scale: 2.15, dim: 0.42 },
  jornada: { x: 1420, y: 950, scale: 3.5, dim: 0.5 },
  cierre: { x: 1330, y: 880, scale: 1.5, dim: 0.62 },
} as const satisfies Record<string, Framing>;

const MOBILE_FRAMINGS = {
  origen: { x: CAMERA_ORIGIN.x, y: CAMERA_ORIGIN.y, scale: 0.72, dim: 0.28 },
  valle: { x: 1240, y: 700, scale: 0.5, dim: 0.26 },
  red: { x: 1390, y: 900, scale: 1.15, dim: 0.34 },
  jornada: { x: 1425, y: 955, scale: 1.9, dim: 0.4 },
  cierre: { x: 1340, y: 900, scale: 0.85, dim: 0.5 },
} as const satisfies Record<string, Framing>;

type ActName = 'valle' | 'red' | 'jornada' | 'cierre';

interface ActFact {
  readonly label: string;
  readonly icon: LucideIconData;
}

interface ActCopy {
  readonly id: ActName;
  readonly index: string;
  readonly kicker: string;
  readonly title: string;
  readonly body: string;
  readonly facts: readonly ActFact[];
}

const ACTS: readonly ActCopy[] = [
  {
    id: 'valle',
    index: '01',
    kicker: 'El valle',
    title: 'Toda operación ocurre en un territorio.',
    body: 'El valle de Cochabamba, entre la cordillera del Tunari y el Río Rocha. Antes de planificar una ruta hay que saber dónde sucede.',
    facts: [
      { label: 'Tunari · 5.035 m', icon: Mountain },
      { label: 'Río Rocha · cauce continuo', icon: Waves },
      { label: 'Cartografía OpenStreetMap', icon: Map },
    ],
  },
  {
    id: 'red',
    index: '02',
    kicker: 'La red',
    title: 'Cada punto de venta tiene coordenadas.',
    body: 'TrueRoutes mantiene un directorio georreferenciado: cada punto existe en el mapa con su ubicación y su zona, no como una fila suelta en una planilla.',
    facts: [
      { label: '83 mercados públicos en el mapa', icon: Store },
      { label: 'Directorio georreferenciado', icon: MapPin },
      { label: 'Zonas operativas', icon: LayoutGrid },
    ],
  },
  {
    id: 'jornada',
    index: '03',
    kicker: 'La jornada',
    title: 'La ruta se planifica. La visita se registra.',
    body: 'La planificación asistida ordena las paradas del día. En campo, cada visita queda registrada con su ubicación y su evidencia.',
    facts: [
      { label: '9 paradas en el recorrido', icon: Flag },
      { label: 'Planificación asistida', icon: Route },
      { label: 'Ejecución en campo', icon: ClipboardCheck },
    ],
  },
  {
    id: 'cierre',
    index: '04',
    kicker: 'Trazabilidad',
    title: 'El mismo trazo, de principio a fin.',
    body: 'Del territorio a la ruta, y de la ruta al registro geoespacial de lo que realmente pasó.',
    facts: [
      { label: 'Trazabilidad geoespacial', icon: Navigation },
      { label: 'Del plan a la evidencia', icon: FileCheck },
    ],
  },
];

@Component({
  selector: 'app-landing-page',
  standalone: true,
  imports: [LucideAngularModule, RouterLink],
  templateUrl: './landing-page.html',
  styleUrl: './landing-page.css',
  host: {
    class: 'lp',
    '[class.is-motion]': 'motionEnabled()',
    '[class.is-ready]': 'ready()',
  },
})
export default class LandingPage implements OnDestroy {
  private readonly host = inject(ElementRef<HTMLElement>);
  private readonly platformId = inject(PLATFORM_ID);

  private readonly storyRef = viewChild.required<ElementRef<HTMLElement>>('story');
  private readonly stageRef = viewChild.required<ElementRef<HTMLElement>>('stage');
  private readonly camRef = viewChild.required<ElementRef<SVGGElement>>('cam');
  private readonly camPanRef = viewChild.required<ElementRef<SVGGElement>>('camPan');
  private readonly heroRef = viewChild.required<ElementRef<HTMLElement>>('hero');
  private readonly threadRef = viewChild.required<ElementRef<SVGPathElement>>('thread');
  private readonly threadHotRef = viewChild.required<ElementRef<SVGPathElement>>('threadHot');
  private readonly routeGuideRef = viewChild.required<ElementRef<SVGPathElement>>('routeGuide');
  private readonly markerRef = viewChild.required<ElementRef<SVGGElement>>('marker');
  private readonly hudCoordRef = viewChild.required<ElementRef<HTMLElement>>('hudCoord');
  private readonly hudActRef = viewChild.required<ElementRef<HTMLElement>>('hudAct');
  private readonly heroTitleRef = viewChild.required<ElementRef<HTMLElement>>('heroTitle');
  private readonly flipCardRef = viewChild.required<ElementRef<HTMLElement>>('flipCard');
  private readonly flipSlotRef = viewChild.required<ElementRef<HTMLElement>>('flipSlot');

  private teardown?: () => void;
  private motionQuery?: MediaQueryList;
  private onMotionPreferenceChange?: (event: MediaQueryListEvent) => void;
  private lastActLabel = '';

  readonly motionEnabled = signal(false);

  /**
   * True once GSAP has loaded, fonts have settled and every animated element
   * has been armed. Until then the stylesheet holds the pre-animation state and
   * the boot overlay covers the stage, so the page is never seen assembled.
   */
  readonly ready = signal(false);

  protected readonly LogIn = LogIn;
  protected readonly Compass = Compass;
  protected readonly Caravan = Caravan;
  protected readonly MapPin = MapPin;
  protected readonly Route = Route;
  protected readonly ShieldCheck = ShieldCheck;
  protected readonly ClipboardCheck = ClipboardCheck;
  protected readonly Users = Users;
  protected readonly Camera = Camera;
  protected readonly FileText = FileText;
  protected readonly Zap = Zap;

  readonly acts = ACTS;
  readonly stops = STOPS;
  readonly markets = MARKETS;
  readonly arterials = ARTERIALS;
  readonly secondaries = SECONDARIES;
  readonly canchaGrid = CANCHA_GRID;
  readonly cityGrid = CITY_GRID;
  readonly lakes = LAKES;
  readonly hills = HILLS;
  readonly towns = TOWNS;

  readonly ridgeMass = RIDGE_MASS;
  readonly ridgeFront = RIDGE_FRONT;
  readonly ridgeLine = RIDGE_LINE;
  readonly riverPath = RIVER_PATH;
  readonly routePath = ROUTE_PATH;
  readonly tracePath = TRACE_PATH;

  readonly viewWidth = VIEW_W;
  readonly viewHeight = VIEW_H;
  readonly attribution = OSM_ATTRIBUTION;
  readonly currentYear = new Date().getFullYear();

  /** The stop the Flip transition promotes into an operational card. */
  readonly focusStop = STOPS[4];
  readonly originCoord = formatCoord(-17.3895, -66.1568);

  constructor() {
    if (isPlatformBrowser(this.platformId) && !this.prefersReducedMotion()) {
      // Armed synchronously so the story never paints its finished state first.
      this.motionEnabled.set(true);
    }
    afterNextRender(() => {
      this.watchMotionPreference();
      void this.initMotion();
    });
  }

  ngOnDestroy(): void {
    this.teardown?.();
    if (this.motionQuery && this.onMotionPreferenceChange) {
      this.motionQuery.removeEventListener('change', this.onMotionPreferenceChange);
    }
  }

  private prefersReducedMotion(): boolean {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  /**
   * The motion decision is made once at construction, so honour a mid-session
   * change to the OS setting: tear the choreography down and hand the page to
   * the static layout. Cheaper and less brittle than mirroring that layout in a
   * `prefers-reduced-motion` block that has to stay in sync with it.
   */
  private watchMotionPreference(): void {
    this.motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    this.onMotionPreferenceChange = (event) => {
      if (event.matches) {
        this.teardown?.();
        this.teardown = undefined;
      }
    };
    this.motionQuery.addEventListener('change', this.onMotionPreferenceChange);
  }

  /**
   * SplitText measures line boxes, so it has to run against the real webfont.
   * Splitting on the fallback produces the wrong line breaks and the headline
   * visibly reflows the moment Inter arrives. Capped so a stalled font request
   * can never hold the page on its loading state.
   */
  private async fontsSettled(): Promise<void> {
    if (!document.fonts) {
      return;
    }
    await Promise.race([
      document.fonts.ready,
      new Promise((resolve) => window.setTimeout(resolve, 1500)),
    ]).catch(() => undefined);
  }

  private async initMotion(): Promise<void> {
    if (!this.motionEnabled()) {
      return;
    }
    try {
      const [
        { gsap },
        { ScrollTrigger },
        { DrawSVGPlugin },
        { MorphSVGPlugin },
        { MotionPathPlugin },
        { Flip },
        { SplitText },
        { CustomEase },
        { Observer },
      ] = await Promise.all([
        import('gsap'),
        import('gsap/ScrollTrigger'),
        import('gsap/DrawSVGPlugin'),
        import('gsap/MorphSVGPlugin'),
        import('gsap/MotionPathPlugin'),
        import('gsap/Flip'),
        import('gsap/SplitText'),
        import('gsap/CustomEase'),
        import('gsap/Observer'),
        this.fontsSettled(),
      ]);

      gsap.registerPlugin(
        ScrollTrigger,
        DrawSVGPlugin,
        MorphSVGPlugin,
        MotionPathPlugin,
        Flip,
        SplitText,
        CustomEase,
        Observer,
      );

      this.build({ gsap, ScrollTrigger, Flip, SplitText, CustomEase, Observer });

      // Everything is armed and measured: only now is it safe to let the
      // stylesheet's pre-animation state go and uncover the stage.
      ScrollTrigger.refresh();
      this.ready.set(true);
    } catch {
      // Motion is an enhancement. Fall back to the fully rendered static page.
      // Dropping `is-motion` also releases the pre-animation state and hides
      // the boot overlay, so a failed import can never leave a stuck loader.
      this.motionEnabled.set(false);
      this.ready.set(true);
    }
  }

  /**
   * The camera is split across two groups: `cam` scales about the SVG origin,
   * `pan` translates inside it. The composed transform is `scale * (point +
   * pan)`, so centring a map point is just `viewportCentre / scale - point`.
   */
  /**
   * `svgOrigin` goes on every scale tween, not just the initial `set`. GSAP
   * does not carry it forward: a later `{ scale }` tween falls back to the
   * element's bounding-box centre, which silently re-frames the whole map.
   */
  private cameraScale(framing: Framing) {
    return { scale: framing.scale, svgOrigin: '0 0' };
  }

  private cameraPan(framing: Framing) {
    return {
      x: VIEW_CX / framing.scale - framing.x,
      y: VIEW_CY / framing.scale - framing.y,
    };
  }

  private build(api: {
    gsap: (typeof import('gsap'))['gsap'];
    ScrollTrigger: (typeof import('gsap/ScrollTrigger'))['ScrollTrigger'];
    Flip: (typeof import('gsap/Flip'))['Flip'];
    SplitText: (typeof import('gsap/SplitText'))['SplitText'];
    CustomEase: (typeof import('gsap/CustomEase'))['CustomEase'];
    Observer: (typeof import('gsap/Observer'))['Observer'];
  }): void {
    const { gsap, ScrollTrigger, Flip, SplitText, CustomEase, Observer } = api;
    const root = this.host.nativeElement as HTMLElement;

    // One cinematic curve for every camera move, so the piece has a single
    // motion accent instead of a different ease per scene.
    CustomEase.create('lpCam', '0.62, 0.01, 0.16, 1');
    CustomEase.create('lpReveal', '0.22, 0.9, 0.24, 1');

    const q = <T extends Element>(selector: string): T[] => gsap.utils.toArray<T>(selector, root);

    const camEl = this.camRef().nativeElement;
    const panEl = this.camPanRef().nativeElement;
    const storyEl = this.storyRef().nativeElement;
    const stageEl = this.stageRef().nativeElement;
    const heroEl = this.heroRef().nativeElement;
    // Both halves of the thread morph as one; only their opacity differs.
    const threadEls = [this.threadRef().nativeElement, this.threadHotRef().nativeElement];
    const threadHotEl = threadEls[1];
    const markerEl = this.markerRef().nativeElement;
    const routeGuideEl = this.routeGuideRef().nativeElement;

    const media = gsap.matchMedia();
    const splits: Array<{ revert: () => void }> = [];

    media.add({ desktop: '(min-width: 900px)', handheld: '(max-width: 899px)' }, (context) => {
      const isDesktop = Boolean(context.conditions?.['desktop']);
      const framings = isDesktop ? DESKTOP_FRAMINGS : MOBILE_FRAMINGS;

      this.armInitialState(gsap, q, camEl, panEl, threadEls, markerEl, framings.origen);

      const intro = this.buildIntro(gsap, q, SplitText, splits, isDesktop);
      const master = this.buildMasterTimeline(gsap, ScrollTrigger, {
        q,
        camEl,
        panEl,
        heroEl,
        threadEls,
        threadHotEl,
        markerEl,
        routeGuideEl,
        storyEl,
        stageEl,
        framings,
        isDesktop,
      });
      const flip = this.buildFlipPromotion(gsap, ScrollTrigger, Flip, storyEl, isDesktop);
      const parallax = isDesktop
        ? this.buildPointerParallax(gsap, Observer, q, stageEl)
        : undefined;

      return () => {
        intro.kill();
        master.scrollTrigger?.kill();
        master.kill();
        flip();
        parallax?.();
      };
    });

    this.teardown = () => {
      media.revert();
      for (const split of splits) {
        split.revert();
      }
      this.motionEnabled.set(false);
    };
  }

  /**
   * Pre-animation state. Everything GSAP will reveal starts here, set through
   * `gsap.set` so GSAP owns the units — a CSS percentage transform would come
   * back from `getComputedStyle` as pixels and silently break `yPercent` tweens.
   */
  private armInitialState(
    gsap: (typeof import('gsap'))['gsap'],
    q: <T extends Element>(selector: string) => T[],
    camEl: SVGGElement,
    panEl: SVGGElement,
    threadEls: SVGPathElement[],
    markerEl: SVGGElement,
    origen: Framing,
  ): void {
    gsap.set(camEl, this.cameraScale(origen));
    gsap.set(panEl, this.cameraPan(origen));
    gsap.set(threadEls, { drawSVG: 0, morphSVG: RIVER_PATH });
    // The amber half waits underneath until the river becomes the route.
    gsap.set(threadEls[1], { opacity: 0 });
    gsap.set(markerEl, { opacity: 0, scale: 0.4, transformOrigin: 'center center' });

    gsap.set(q('[data-ridge]'), { opacity: 0, y: 26 });
    gsap.set(q('[data-lake]'), { opacity: 0, scale: 0.7, transformOrigin: 'center center' });
    gsap.set(q('[data-hill]'), { opacity: 0 });
    gsap.set(q('[data-arterial]'), { drawSVG: 0 });
    gsap.set(q('[data-secondary]'), { opacity: 0 });
    // 900 residential paths: faded as one plane rather than drawn individually,
    // which would put 900 dash tweens on the intro for no legible gain.
    gsap.set(q('[data-city]'), { opacity: 0 });
    gsap.set(q('[data-cancha]'), { drawSVG: 0 });
    gsap.set(q('[data-market]'), { opacity: 0, scale: 0 });
    gsap.set(q('[data-town]'), { opacity: 0, y: 8 });
    gsap.set(q('[data-route-plan]'), { drawSVG: 0 });
    gsap.set(q('[data-trace]'), { drawSVG: 0 });
    gsap.set(q('[data-stop]'), { opacity: 0, scale: 0 });
    gsap.set(q('[data-act]'), { opacity: 0, y: 34, pointerEvents: 'none' });
    gsap.set(q('[data-hud]'), { opacity: 0, y: 12 });
    gsap.set(q('[data-hero-reveal]'), { opacity: 0, y: 22 });
    gsap.set(q('[data-scrim]'), { opacity: origen.dim });
  }

  /** The opening: the hero over the locked camera centre, before any scrolling. */
  private buildIntro(
    gsap: (typeof import('gsap'))['gsap'],
    q: <T extends Element>(selector: string) => T[],
    SplitText: (typeof import('gsap/SplitText'))['SplitText'],
    splits: Array<{ revert: () => void }>,
    isDesktop: boolean,
  ): gsap.core.Timeline {
    const titleEl = this.heroTitleRef().nativeElement;

    // Lines are split for the reveal only; the readable text stays in the DOM
    // and is restored on teardown.
    const split = new SplitText(titleEl, { type: 'lines', linesClass: 'lp-hero__line' });
    splits.push(split);
    const lines = split.lines as HTMLElement[];
    gsap.set(lines, { yPercent: 108, opacity: 0 });
    // The stylesheet hides the heading until this point so the unsplit text is
    // never seen; the lines carry the reveal from here on.
    gsap.set(titleEl, { opacity: 1 });

    // Starts as the boot overlay clears, so the two read as one movement.
    const tl = gsap.timeline({ defaults: { ease: 'lpReveal' }, delay: 0.3 });

    tl.to(q('[data-veil]'), { opacity: 0, duration: 1.3, ease: 'power2.inOut' }, 0)
      .to(q('[data-ridge]'), { opacity: 1, y: 0, duration: 1.5, stagger: 0.14 }, 0.1)
      .to(q('[data-secondary]'), { opacity: 1, duration: 1.2 }, 0.3)
      .to(q('[data-city]'), { opacity: 1, duration: 1.5 }, 0.4)
      .to(q('[data-arterial]'), { drawSVG: '100%', duration: 1.4, stagger: 0.004 }, 0.35)
      .to(q('[data-lake]'), { opacity: 1, scale: 1, duration: 0.8, stagger: 0.03 }, 0.6)
      .to(q('[data-hill]'), { opacity: 1, duration: 1 }, 0.6)
      .to(lines, { yPercent: 0, opacity: 1, duration: 1, stagger: 0.09, ease: 'power4.out' }, 0.55)
      .to(q('[data-hero-reveal]'), { opacity: 1, y: 0, duration: 0.7, stagger: 0.1 }, 1.05)
      .to(q('[data-hud]'), { opacity: 1, y: 0, duration: 0.6, stagger: 0.08 }, 1.3);

    if (!isDesktop) {
      tl.timeScale(1.3);
    }

    // Resizing across the breakpoint rebuilds this; don't replay the intro at
    // someone who has already scrolled into the story.
    if (window.scrollY > window.innerHeight * 0.4) {
      tl.progress(1);
    }
    return tl;
  }

  /**
   * The single scrubbed timeline that owns the camera, the morphing thread and
   * every act reveal. Native scroll is the only input: the stage is pinned for
   * the length of the story, and nothing touches wheel, touch or key handling.
   */
  private buildMasterTimeline(
    gsap: (typeof import('gsap'))['gsap'],
    ScrollTrigger: (typeof import('gsap/ScrollTrigger'))['ScrollTrigger'],
    ctx: {
      q: <T extends Element>(selector: string) => T[];
      camEl: SVGGElement;
      panEl: SVGGElement;
      heroEl: HTMLElement;
      threadEls: SVGPathElement[];
      threadHotEl: SVGPathElement;
      markerEl: SVGGElement;
      routeGuideEl: SVGPathElement;
      storyEl: HTMLElement;
      stageEl: HTMLElement;
      framings: Record<string, Framing>;
      isDesktop: boolean;
    },
  ): gsap.core.Timeline {
    const {
      q,
      camEl,
      panEl,
      heroEl,
      threadEls,
      threadHotEl,
      markerEl,
      routeGuideEl,
      storyEl,
      stageEl,
      framings,
      isDesktop,
    } = ctx;

    const scrim = q('[data-scrim]');
    const hudCoord = this.hudCoordRef().nativeElement;
    const hudAct = this.hudActRef().nativeElement;
    const actEl = (id: ActName) => q<HTMLElement>(`[data-act="${id}"]`);

    const tl = gsap.timeline({
      defaults: { ease: 'none' },
      scrollTrigger: {
        trigger: storyEl,
        start: 'top top',
        end: 'bottom bottom',
        pin: stageEl,
        pinSpacing: false,
        scrub: 1,
        invalidateOnRefresh: true,
        onUpdate: (self) => {
          this.host.nativeElement.style.setProperty('--lp-progress', String(self.progress));
        },
      },
    });

    const showAct = (id: ActName, at: number, until: number) => {
      tl.to(actEl(id), { opacity: 1, y: 0, duration: 4, ease: 'lpReveal' }, at)
        .add(() => this.setActLabel(hudAct, id), at)
        .to(actEl(id), { opacity: 0, y: -24, duration: 4, ease: 'power2.in' }, until);
    };

    /** Scale and pan move together; splitting them is a transform concern only. */
    const frameTo = (name: keyof typeof framings, at: number, duration: number) => {
      tl.to(camEl, { ...this.cameraScale(framings[name]), duration, ease: 'lpCam' }, at)
        .to(panEl, { ...this.cameraPan(framings[name]), duration, ease: 'lpCam' }, at)
        .to(scrim, { opacity: framings[name].dim, duration }, at);
    };

    // --- Act I: the valley pulls back from the locked centre ------------------
    // `autoAlpha` so the hero also goes `visibility: hidden` and its links leave
    // the tab order once the story has moved past them.
    tl.to(heroEl, { autoAlpha: 0, y: -50, duration: 6, ease: 'power2.in' }, 0);
    frameTo('valle', 0, 22);
    tl.to(threadEls, { drawSVG: '100%', duration: 18, ease: 'power1.inOut' }, 2).to(
      q('[data-town]'),
      { opacity: 1, y: 0, duration: 6, stagger: 0.6 },
      6,
    );
    // Act windows butt up against each other: one panel's fade-out overlaps the
    // next one's fade-in, so the story never leaves the reader on a blank stage.
    showAct('valle', 5, 23);

    // --- Act II: down into the network; the river becomes the route ----------
    frameTo('red', 27, 20);
    tl.to(q('[data-town]'), { opacity: 0, duration: 6 }, 27)
      .to(
        q('[data-market]'),
        {
          opacity: 1,
          scale: 1,
          duration: 8,
          stagger: { each: 0.05, from: 'center' },
          ease: 'back.out(2)',
        },
        30,
      )
      .to(threadEls, { morphSVG: ROUTE_PATH, duration: 16, ease: 'power2.inOut' }, 34)
      // The river hands over to the route, and the colour hands over with it.
      .to(threadHotEl, { opacity: 1, duration: 10, ease: 'power1.inOut' }, 38);
    showAct('red', 27, 51);

    // --- Act III: the round is planned, then executed -------------------------
    frameTo('jornada', 55, 18);
    tl.to(q('[data-cancha]'), { drawSVG: '100%', duration: 12, stagger: 0.012 }, 56)
      .to(q('[data-route-plan]'), { drawSVG: '100%', duration: 12, ease: 'power1.inOut' }, 58)
      .to(
        q('[data-stop]'),
        { opacity: 1, scale: 1, duration: 6, stagger: 0.5, ease: 'back.out(2.4)' },
        61,
      )
      .to(markerEl, { opacity: 1, scale: 1, duration: 3 }, 62)
      .to(
        markerEl,
        {
          duration: 20,
          ease: 'none',
          motionPath: {
            path: routeGuideEl,
            align: routeGuideEl,
            alignOrigin: [0.5, 0.5],
            autoRotate: false,
          },
          // The marker's own transform is the read-out: map space inverts
          // straight back to the coordinates a field report would carry.
          // Guarded on the marker being visible, because a scrubbed timeline
          // renders this tween at progress 0 too, which would overwrite the
          // opening coordinate before the marker ever exists.
          onUpdate: () => {
            if (Number(gsap.getProperty(markerEl, 'opacity')) < 0.05) {
              return;
            }
            const { lat, lon } = unproject(
              Number(gsap.getProperty(markerEl, 'x')),
              Number(gsap.getProperty(markerEl, 'y')),
            );
            hudCoord.textContent = formatCoord(lat, lon);
          },
        },
        62,
      )
      .to(q('[data-trace]'), { drawSVG: '100%', duration: 18, ease: 'power1.inOut' }, 64);
    showAct('jornada', 55, 80);

    // --- Close: the thread comes to rest as a rule under the statement -------
    frameTo('cierre', 84, 16);
    tl.to(markerEl, { opacity: 0, duration: 5 }, 84)
      .to(q('[data-market]'), { opacity: 0.35, duration: 10 }, 84)
      // The route's glow bed goes with the route; only the thread survives.
      .to(q('[data-route-plan]'), { opacity: 0, duration: 10 }, 84)
      .to(q<HTMLElement>('.lp-flip-slot'), { opacity: 0, duration: 8 }, 84)
      .to(threadEls, { morphSVG: THREAD_REST, duration: 14, ease: 'power2.inOut' }, 86);

    // The closing statement is the last thing on screen before the CTA, so it
    // holds to the end of the story rather than fading out inside it.
    tl.to(actEl('cierre'), { opacity: 1, y: 0, duration: 5, ease: 'lpReveal' }, 84).add(
      () => this.setActLabel(hudAct, 'cierre'),
      84,
    );

    if (!isDesktop) {
      // Handheld keeps the same story on a shorter runway.
      ScrollTrigger.refresh();
    }

    return tl;
  }

  /**
   * Flip promotes the focused stop from a dot on the map into the operational
   * card beside it, so the card is visibly the same object as the marker. It
   * runs on its own discrete trigger: a scrubbed Flip would re-measure layout
   * on every scroll tick.
   */
  private buildFlipPromotion(
    gsap: (typeof import('gsap'))['gsap'],
    ScrollTrigger: (typeof import('gsap/ScrollTrigger'))['ScrollTrigger'],
    Flip: (typeof import('gsap/Flip'))['Flip'],
    storyEl: HTMLElement,
    isDesktop: boolean,
  ): () => void {
    const card = this.flipCardRef().nativeElement;
    const slot = this.flipSlotRef().nativeElement;
    const seed = card.parentElement as HTMLElement;

    let promoted = false;

    const move = (target: HTMLElement, expanded: boolean) => {
      const state = Flip.getState(card);
      target.appendChild(card);
      card.classList.toggle('is-open', expanded);
      Flip.from(state, {
        duration: expanded ? 0.75 : 0.5,
        ease: expanded ? 'power3.out' : 'power2.in',
        absolute: true,
        scale: true,
      });
    };

    const trigger = ScrollTrigger.create({
      trigger: storyEl,
      start: 'top top-=' + Math.round(window.innerHeight * 3.2),
      end: 'top top-=' + Math.round(window.innerHeight * 4.6),
      onEnter: () => {
        if (promoted) return;
        promoted = true;
        move(slot, true);
      },
      onLeaveBack: () => {
        if (!promoted) return;
        promoted = false;
        move(seed, false);
      },
    });

    if (!isDesktop) {
      gsap.set(card, { transformOrigin: 'left top' });
    }

    return () => {
      trigger.kill();
      if (promoted) {
        seed.appendChild(card);
        card.classList.remove('is-open');
        promoted = false;
      }
    };
  }

  /**
   * Desktop-only pointer drift over the map. Observer is used here for
   * localised map feel, never to replace page scrolling: it listens to pointer
   * movement only and leaves wheel, touch and keyboard entirely alone.
   */
  private buildPointerParallax(
    gsap: (typeof import('gsap'))['gsap'],
    Observer: (typeof import('gsap/Observer'))['Observer'],
    q: <T extends Element>(selector: string) => T[],
    stageEl: HTMLElement,
  ): () => void {
    const planes = [
      { els: q('[data-ridge]'), depth: 26 },
      { els: q('[data-plane="valley"]'), depth: 12 },
      { els: q('[data-plane="ops"]'), depth: -8 },
    ].filter((plane) => plane.els.length > 0);

    const setters = planes.map((plane) => ({
      depth: plane.depth,
      x: gsap.quickTo(plane.els, 'xPercent', { duration: 0.9, ease: 'power3.out' }),
      y: gsap.quickTo(plane.els, 'yPercent', { duration: 0.9, ease: 'power3.out' }),
    }));

    const observer = Observer.create({
      target: stageEl,
      type: 'pointer',
      onMove: (self) => {
        const rect = stageEl.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        const nx = ((self.x ?? 0) - rect.left) / rect.width - 0.5;
        const ny = ((self.y ?? 0) - rect.top) / rect.height - 0.5;
        for (const setter of setters) {
          setter.x((nx * setter.depth) / 10);
          setter.y((ny * setter.depth) / 10);
        }
      },
    });

    return () => {
      observer.kill();
      for (const plane of planes) {
        gsap.set(plane.els, { xPercent: 0, yPercent: 0 });
      }
    };
  }

  private setActLabel(hudAct: HTMLElement, id: ActName): void {
    const act = ACTS.find((candidate) => candidate.id === id);
    if (!act || this.lastActLabel === id) {
      return;
    }
    this.lastActLabel = id;
    hudAct.textContent = `${act.index} · ${act.kicker}`;
  }
}
