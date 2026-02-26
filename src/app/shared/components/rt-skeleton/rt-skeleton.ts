import {
  Component,
  ChangeDetectionStrategy,
  input,
  computed,
} from '@angular/core';

export type RtSkeletonVariant = 'text' | 'circle' | 'rect';

@Component({
  selector: 'rt-skeleton',
  standalone: true,
  template: `
    <div aria-busy="true" aria-label="Cargando" role="status">
      @for (line of linesArray(); track $index) {
        <div
          [class]="skeletonClasses()"
          [style.width]="variant() === 'circle' ? height() : width()"
          [style.height]="height()"
          [style.border-radius]="variant() === 'circle' ? '50%' : ''"
        ></div>
      }
    </div>
  `,
  styleUrl: './rt-skeleton.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RtSkeleton {
  readonly variant = input<RtSkeletonVariant>('text');
  readonly width = input<string>('100%');
  readonly height = input<string>('1rem');
  readonly lines = input(1);

  protected readonly linesArray = computed(() => Array.from({ length: this.lines() }));

  protected readonly skeletonClasses = computed(() => {
    return `rt-skeleton rt-skeleton--${this.variant()}`;
  });
}
