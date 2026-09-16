import {
  Component,
  Type,
  ViewContainerRef,
  afterNextRender,
  computed,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { LucideAngularModule, X } from 'lucide-angular';
import { IOverlayContainer } from '../../overlay-container';
import { OverlayRef } from '../../overlay-ref';
import { OverlayEngine } from '../../overlay-engine.service';
import { DIALOG_STACK_CONFIG, DialogSize, DialogStackConfig } from '../dialog-stack.config';

const SIZE_CLASSES: Record<DialogSize, string> = {
  sm: 'w-full max-w-sm',
  md: 'w-full max-w-md',
  lg: 'w-full max-w-lg',
  xl: 'w-full max-w-xl',
};

@Component({
  selector: 'rt-dialog-stack-container',
  standalone: true,
  imports: [LucideAngularModule],
  templateUrl: './dialog-stack-container.component.html',
  styleUrl: './dialog-stack-container.component.css',
  host: {
    class: 'fixed inset-0 pointer-events-none',
    '[style.z-index]': 'zIndex()',
  },
})
export class DialogStackContainerComponent implements IOverlayContainer {
  readonly contentType = input.required<Type<unknown>>();
  readonly stackIndex = input<number>(0);

  protected readonly XIcon = X;
  protected readonly overlayRef = inject(OverlayRef);
  protected readonly config = inject<DialogStackConfig>(DIALOG_STACK_CONFIG);
  private readonly engine = inject(OverlayEngine);
  private readonly outlet = viewChild.required('outlet', { read: ViewContainerRef });

  protected readonly visible = signal(false);
  protected readonly isBehind = computed(() => this.stackIndex() < this.engine.stackSize() - 1);
  protected readonly isTopOverlay = computed(
    () => this.stackIndex() === this.engine.stackSize() - 1,
  );
  protected readonly zIndex = computed(() => 500 + this.stackIndex() * 10);
  protected readonly sizeClass = computed(() => SIZE_CLASSES[this.config.size ?? 'md']);

  constructor() {
    afterNextRender(() => {
      this.outlet().createComponent(this.contentType());
      requestAnimationFrame(() => this.visible.set(true));
    });
  }

  startClose(cleanupFn: () => void): void {
    this.visible.set(false);
    setTimeout(cleanupFn, 250);
  }

  protected onBackdropClick(): void {
    if (!this.config.disableClose) {
      this.overlayRef.close();
    }
  }
}
