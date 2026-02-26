import {
  Directive,
  input,
  ElementRef,
  inject,
  OnDestroy,
  Renderer2,
} from '@angular/core';
import { DOCUMENT } from '@angular/common';

export type RtTooltipPosition = 'top' | 'bottom' | 'left' | 'right';

@Directive({
  selector: '[rtTooltip]',
  standalone: true,
  host: {
    '(mouseenter)': 'show()',
    '(mouseleave)': 'hide()',
    '(focus)': 'show()',
    '(blur)': 'hide()',
    '(keydown.escape)': 'hide()',
  },
})
export class RtTooltipDirective implements OnDestroy {
  private readonly elRef = inject(ElementRef);
  private readonly renderer = inject(Renderer2);
  private readonly doc = inject(DOCUMENT);

  /** Texto del tooltip */
  readonly rtTooltip = input.required<string>();

  /** Posición del tooltip */
  readonly rtTooltipPosition = input<RtTooltipPosition>('top');

  private tooltipEl: HTMLElement | null = null;
  private readonly tooltipId = `rt-tooltip-${Math.random().toString(36).substring(2, 9)}`;

  show(): void {
    if (this.tooltipEl || !this.rtTooltip()) return;

    this.tooltipEl = this.renderer.createElement('div');
    this.renderer.setAttribute(this.tooltipEl, 'id', this.tooltipId);
    this.renderer.setAttribute(this.tooltipEl, 'role', 'tooltip');
    this.renderer.addClass(this.tooltipEl, 'rt-tooltip');
    this.renderer.addClass(this.tooltipEl, `rt-tooltip--${this.rtTooltipPosition()}`);
    this.tooltipEl!.textContent = this.rtTooltip();

    this.renderer.setAttribute(this.elRef.nativeElement, 'aria-describedby', this.tooltipId);
    this.renderer.appendChild(this.doc.body, this.tooltipEl);

    this.positionTooltip();
  }

  hide(): void {
    if (!this.tooltipEl) return;

    this.renderer.removeAttribute(this.elRef.nativeElement, 'aria-describedby');
    this.renderer.removeChild(this.doc.body, this.tooltipEl);
    this.tooltipEl = null;
  }

  ngOnDestroy(): void {
    this.hide();
  }

  private positionTooltip(): void {
    if (!this.tooltipEl) return;

    const hostRect = this.elRef.nativeElement.getBoundingClientRect();
    const gap = 8;

    // Forzar layout para obtener dimensiones
    this.tooltipEl.style.visibility = 'hidden';
    this.tooltipEl.style.display = 'block';
    const tipRect = this.tooltipEl.getBoundingClientRect();
    this.tooltipEl.style.visibility = '';

    let top = 0;
    let left = 0;

    switch (this.rtTooltipPosition()) {
      case 'top':
        top = hostRect.top - tipRect.height - gap + window.scrollY;
        left = hostRect.left + (hostRect.width - tipRect.width) / 2 + window.scrollX;
        break;
      case 'bottom':
        top = hostRect.bottom + gap + window.scrollY;
        left = hostRect.left + (hostRect.width - tipRect.width) / 2 + window.scrollX;
        break;
      case 'left':
        top = hostRect.top + (hostRect.height - tipRect.height) / 2 + window.scrollY;
        left = hostRect.left - tipRect.width - gap + window.scrollX;
        break;
      case 'right':
        top = hostRect.top + (hostRect.height - tipRect.height) / 2 + window.scrollY;
        left = hostRect.right + gap + window.scrollX;
        break;
    }

    this.tooltipEl.style.top = `${top}px`;
    this.tooltipEl.style.left = `${left}px`;
  }
}
