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
import { PANEL_CONFIG, PanelConfig, PanelWidth } from '../panel.config';

const WIDTH_CLASSES: Record<PanelWidth, string> = {
  sm: 'w-80',
  md: 'w-[28rem]',
  lg: 'w-[36rem]',
  xl: 'w-[48rem]',
  full: 'w-screen',
};

@Component({
  selector: 'rt-panel-container',
  standalone: true,
  imports: [LucideAngularModule],
  templateUrl: './panel-container.component.html',
  styleUrl: './panel-container.component.css',
  host: {
    class: 'fixed inset-0 pointer-events-none',
    '[style.z-index]': 'zIndex()',
  },
})
export class PanelContainerComponent implements IOverlayContainer {
  readonly contentType = input.required<Type<unknown>>();
  readonly stackIndex = input<number>(0);

  protected readonly XIcon = X;
  protected readonly overlayRef = inject(OverlayRef);
  protected readonly config = inject<PanelConfig>(PANEL_CONFIG);
  private readonly engine = inject(OverlayEngine);
  private readonly outlet = viewChild.required('outlet', { read: ViewContainerRef });

  protected readonly visible = signal(false);
  protected readonly isBehind = computed(() => this.stackIndex() < this.engine.stackSize() - 1);
  protected readonly isTopOverlay = computed(
    () => this.stackIndex() === this.engine.stackSize() - 1,
  );
  protected readonly zIndex = computed(() => 500 + this.stackIndex() * 10);
  protected readonly widthClass = computed(() => WIDTH_CLASSES[this.config.width ?? 'md']);

  constructor() {
    afterNextRender(() => {
      this.outlet().createComponent(this.contentType());
      requestAnimationFrame(() => this.visible.set(true));
    });
  }

  startClose(cleanupFn: () => void): void {
    this.visible.set(false);
    setTimeout(cleanupFn, 350);
  }

  protected onBackdropClick(): void {
    if (!this.config.disableClose) {
      this.overlayRef.close();
    }
  }
}
