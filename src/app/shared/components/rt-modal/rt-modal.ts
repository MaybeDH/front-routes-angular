import {
  Component,
  ChangeDetectionStrategy,
  input,
  output,
  computed,
  effect,
  ElementRef,
  inject,
  AfterViewInit,
  OnDestroy,
} from '@angular/core';
import { DOCUMENT } from '@angular/common';

export type RtModalSize = 'sm' | 'md' | 'lg' | 'xl';

@Component({
  selector: 'rt-modal',
  standalone: true,
  template: `
    @if (open()) {
      <div
        class="rt-modal-overlay"
        (click)="onOverlayClick($event)"
        (keydown)="onKeydown($event)"
        role="dialog"
        [attr.aria-modal]="true"
        [attr.aria-labelledby]="titleId()"
      >
        <div [class]="modalClasses()" tabindex="-1" #modalPanel>
          <!-- Header -->
          <div class="rt-modal__header">
            <h2 [id]="titleId()" class="rt-modal__title">
              <ng-content select="[modal-title]" />
            </h2>
            @if (dismissible()) {
              <button
                class="rt-modal__close"
                (click)="close.emit()"
                aria-label="Cerrar modal"
                type="button"
              >
                <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                  <path d="M15 5L5 15M5 5l10 10" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
                </svg>
              </button>
            }
          </div>

          <!-- Body -->
          <div class="rt-modal__body">
            <ng-content />
          </div>

          <!-- Footer (opcional) -->
          @if (hasFooter()) {
            <div class="rt-modal__footer">
              <ng-content select="[modal-footer]" />
            </div>
          }
        </div>
      </div>
    }
  `,
  styleUrl: './rt-modal.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RtModal implements AfterViewInit, OnDestroy {
  private readonly doc = inject(DOCUMENT);
  private readonly elRef = inject(ElementRef);

  readonly open = input.required<boolean>();
  readonly size = input<RtModalSize>('md');
  readonly hasFooter = input(false);
  readonly dismissible = input(true);
  readonly close = output<void>();

  readonly titleId = computed(() => `rt-modal-title-${this.instanceId}`);
  private readonly instanceId = Math.random().toString(36).substring(2, 9);

  private previouslyFocused: HTMLElement | null = null;

  protected readonly modalClasses = computed(() => {
    return `rt-modal rt-modal--${this.size()}`;
  });

  constructor() {
    effect(() => {
      if (this.open()) {
        this.doc.body.style.overflow = 'hidden';
        this.previouslyFocused = this.doc.activeElement as HTMLElement;
        requestAnimationFrame(() => this.focusFirstElement());
      } else {
        this.doc.body.style.overflow = '';
        this.previouslyFocused?.focus();
      }
    });
  }

  ngAfterViewInit(): void {
    if (this.open()) {
      this.focusFirstElement();
    }
  }

  ngOnDestroy(): void {
    this.doc.body.style.overflow = '';
  }

  protected onOverlayClick(event: MouseEvent): void {
    if (this.dismissible() && event.target === event.currentTarget) {
      this.close.emit();
    }
  }

  protected onKeydown(event: KeyboardEvent): void {
    if (event.key === 'Escape' && this.dismissible()) {
      this.close.emit();
      return;
    }

    if (event.key === 'Tab') {
      this.trapFocus(event);
    }
  }

  private trapFocus(event: KeyboardEvent): void {
    const focusable = (this.elRef.nativeElement as HTMLElement).querySelectorAll(
      'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'
    ) as NodeListOf<HTMLElement>;
    if (!focusable.length) return;

    const first = focusable[0];
    const last = focusable[focusable.length - 1];

    if (event.shiftKey && this.doc.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && this.doc.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  private focusFirstElement(): void {
    const firstFocusable = (this.elRef.nativeElement as HTMLElement).querySelector(
      'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
    ) as HTMLElement | null;
    firstFocusable?.focus();
  }
}
