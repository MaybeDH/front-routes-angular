import {
  Component,
  ChangeDetectionStrategy,
  HostListener,
  OnDestroy,
  computed,
  input,
  output,
  signal,
} from '@angular/core';

export type RtSheetSnap = 'peek' | 'mid' | 'full';

const SNAP_ORDER: RtSheetSnap[] = ['peek', 'mid', 'full'];
const DRAG_START_THRESHOLD_PX = 8;
const FLICK_VELOCITY_THRESHOLD = 0.5; // px/ms
const PEEK_HEIGHT_PX = 280;
const MID_HEIGHT_RATIO = 0.5;
const FULL_HEIGHT_RATIO = 0.92;
const DESKTOP_BREAKPOINT_PX = 1024;

const SNAP_LABELS: Record<RtSheetSnap, string> = {
  peek: 'contraído',
  mid: 'a media altura',
  full: 'expandido',
};

@Component({
  selector: 'rt-bottom-sheet',
  standalone: true,
  templateUrl: './rt-bottom-sheet.html',
  styleUrl: './rt-bottom-sheet.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RtBottomSheet implements OnDestroy {
  readonly initialSnap = input<RtSheetSnap>('peek');
  readonly snapChange = output<RtSheetSnap>();

  protected readonly isDesktop = signal(window.innerWidth >= DESKTOP_BREAKPOINT_PX);
  protected readonly snap = signal<RtSheetSnap>(this.initialSnap());
  protected readonly dragging = signal(false);
  protected readonly dragHeightPx = signal(0);
  private readonly viewportH = signal(this.currentViewportHeight());

  protected readonly peekPx = computed(() => PEEK_HEIGHT_PX);
  protected readonly midPx = computed(() => this.viewportH() * MID_HEIGHT_RATIO);
  protected readonly fullPx = computed(() => this.viewportH() * FULL_HEIGHT_RATIO);

  protected readonly currentHeightPx = computed(() =>
    this.dragging() ? this.dragHeightPx() : this.heightFor(this.snap()),
  );
  protected readonly snapLabel = computed(() => SNAP_LABELS[this.snap()]);

  private readonly onVisualViewportResize = (): void => {
    if (!this.dragging()) this.viewportH.set(this.currentViewportHeight());
  };

  private pointerId: number | null = null;
  private pointerInteracted = false;
  private startY = 0;
  private startHeightPx = 0;
  private startTime = 0;
  private moved = false;

  constructor() {
    window.visualViewport?.addEventListener('resize', this.onVisualViewportResize);
  }

  ngOnDestroy(): void {
    window.visualViewport?.removeEventListener('resize', this.onVisualViewportResize);
  }

  @HostListener('window:resize')
  protected onWindowResize(): void {
    this.isDesktop.set(window.innerWidth >= DESKTOP_BREAKPOINT_PX);
    if (!this.dragging()) this.viewportH.set(this.currentViewportHeight());
  }

  /** Fuerza la hoja a un punto de anclaje (uso programático, ej. mostrar el textarea de motivo fallido). */
  expand(target: RtSheetSnap): void {
    this.snap.set(target);
    this.snapChange.emit(target);
  }

  protected onHandlePointerDown(event: PointerEvent): void {
    if (this.isDesktop()) return;
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
    this.pointerId = event.pointerId;
    this.pointerInteracted = true;
    this.startY = event.clientY;
    this.startHeightPx = this.heightFor(this.snap());
    this.startTime = performance.now();
    this.moved = false;
  }

  protected onHandlePointerMove(event: PointerEvent): void {
    if (this.pointerId !== event.pointerId) return;
    const delta = this.startY - event.clientY;
    if (!this.moved && Math.abs(delta) < DRAG_START_THRESHOLD_PX) return;

    this.moved = true;
    if (!this.dragging()) this.dragging.set(true);
    event.preventDefault();
    this.dragHeightPx.set(this.clamp(this.startHeightPx + delta));
  }

  protected onHandlePointerUp(event: PointerEvent): void {
    if (this.pointerId !== event.pointerId) return;
    this.releasePointer(event);

    if (!this.moved) {
      this.cycleSnap();
      return;
    }

    const elapsed = Math.max(1, performance.now() - this.startTime);
    const velocity = (this.dragHeightPx() - this.startHeightPx) / elapsed;
    const target =
      Math.abs(velocity) > FLICK_VELOCITY_THRESHOLD
        ? this.adjacentSnap(this.snap(), velocity > 0 ? 'up' : 'down')
        : this.nearestSnap(this.dragHeightPx());

    this.dragging.set(false);
    this.snap.set(target);
    this.snapChange.emit(target);
  }

  protected onHandlePointerCancel(event: PointerEvent): void {
    if (this.pointerId !== event.pointerId) return;
    this.releasePointer(event);

    if (this.dragging()) {
      const target = this.nearestSnap(this.dragHeightPx());
      this.snap.set(target);
      this.snapChange.emit(target);
    }
    this.dragging.set(false);
    this.moved = false;
  }

  /** Activación por teclado (Enter/Space) — se ignora si el gesto de puntero ya resolvió el ciclo. */
  protected onHandleClick(): void {
    if (this.pointerInteracted) {
      this.pointerInteracted = false;
      return;
    }
    this.cycleSnap();
  }

  private releasePointer(event: PointerEvent): void {
    (event.currentTarget as HTMLElement).releasePointerCapture(event.pointerId);
    this.pointerId = null;
  }

  private cycleSnap(): void {
    const next = SNAP_ORDER[(SNAP_ORDER.indexOf(this.snap()) + 1) % SNAP_ORDER.length];
    this.snap.set(next);
    this.snapChange.emit(next);
  }

  private clamp(px: number): number {
    return Math.min(this.fullPx(), Math.max(this.peekPx(), px));
  }

  private heightFor(snap: RtSheetSnap): number {
    switch (snap) {
      case 'peek':
        return this.peekPx();
      case 'mid':
        return this.midPx();
      case 'full':
        return this.fullPx();
    }
  }

  private nearestSnap(px: number): RtSheetSnap {
    return SNAP_ORDER.reduce((closest, candidate) =>
      Math.abs(this.heightFor(candidate) - px) < Math.abs(this.heightFor(closest) - px)
        ? candidate
        : closest,
    );
  }

  private adjacentSnap(current: RtSheetSnap, dir: 'up' | 'down'): RtSheetSnap {
    const idx = SNAP_ORDER.indexOf(current);
    const nextIdx = dir === 'up' ? Math.min(idx + 1, SNAP_ORDER.length - 1) : Math.max(idx - 1, 0);
    return SNAP_ORDER[nextIdx];
  }

  private currentViewportHeight(): number {
    return window.visualViewport?.height ?? window.innerHeight;
  }
}
