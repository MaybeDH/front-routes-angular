import {
  ApplicationRef,
  EmbeddedViewRef,
  EnvironmentInjector,
  Injectable,
  Provider,
  Type,
  computed,
  createComponent,
  createEnvironmentInjector,
  inject,
  inputBinding,
  signal,
} from '@angular/core';
import { OVERLAY_DATA } from './overlay.tokens';
import { OverlayRef } from './overlay-ref';
import { IOverlayContainer } from './overlay-container';

export interface OverlayOpenOptions<TData = unknown> {
  data?: TData;
  extraProviders?: Provider[];
}

@Injectable({ providedIn: 'root' })
export class OverlayEngine {
  readonly #appRef = inject(ApplicationRef);
  readonly #envInjector = inject(EnvironmentInjector);
  readonly #stack = signal<OverlayRef<unknown>[]>([]);

  readonly stackSize = computed(() => this.#stack().length);
  readonly hasOpenOverlays = computed(() => this.#stack().length > 0);

  open<TData = unknown, TResult = unknown>(
    containerType: Type<IOverlayContainer>,
    contentType: Type<unknown>,
    options?: OverlayOpenOptions<TData>,
  ): OverlayRef<TResult> {
    const overlayRef = new OverlayRef<TResult>();
    const stackIndex = this.#stack().length;

    const injector = createEnvironmentInjector(
      [
        { provide: OVERLAY_DATA, useValue: options?.data ?? null },
        { provide: OverlayRef, useValue: overlayRef },
        ...(options?.extraProviders ?? []),
      ],
      this.#envInjector,
      'OverlayScope',
    );

    const containerRef = createComponent<IOverlayContainer>(containerType, {
      environmentInjector: injector,
      bindings: [
        inputBinding('contentType', signal(contentType)),
        inputBinding('stackIndex', signal(stackIndex)),
      ],
    });

    this.#appRef.attachView(containerRef.hostView);
    const hostNode = (containerRef.hostView as EmbeddedViewRef<unknown>).rootNodes[0] as HTMLElement;
    document.body.appendChild(hostNode);

    const cleanup = () => {
      this.#appRef.detachView(containerRef.hostView);
      containerRef.destroy();
      hostNode.remove();
      injector.destroy();
      this.#stack.update(s => s.filter(r => r !== (overlayRef as unknown as OverlayRef<unknown>)));
    };

    overlayRef._setDestroyFn(() => containerRef.instance.startClose(cleanup));
    this.#stack.update(s => [...s, overlayRef as unknown as OverlayRef<unknown>]);

    return overlayRef;
  }

  closeTop(): void {
    this.#stack().at(-1)?.close();
  }

  closeAll(): void {
    [...this.#stack()].reverse().forEach(r => r.close());
  }
}
