import {
  Component,
  ChangeDetectionStrategy,
  input,
  computed,
  output,
  forwardRef,
  signal,
} from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';

export type RtInputSize = 'sm' | 'md' | 'lg';

@Component({
  selector: 'rt-input',
  standalone: true,
  templateUrl: './rt-input.html',
  styleUrl: './rt-input.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => RtInput),
      multi: true,
    },
  ],
})
export class RtInput implements ControlValueAccessor {
  readonly type = input<string>('text');
  readonly placeholder = input<string>('');
  readonly disabled = input(false);
  readonly error = input(false);
  readonly errorMessage = input<string>('');
  readonly size = input<RtInputSize>('md');
  readonly label = input<string>('');
  readonly autocomplete = input<string | null>(null);
  readonly inputmode = input<string | null>(null);
  readonly maxlength = input<number | null>(null);

  private readonly instanceId = Math.random().toString(36).substring(2, 9);
  readonly inputId = computed(() => `rt-input-${this.instanceId}`);
  readonly errorId = computed(() => `rt-input-error-${this.instanceId}`);

  value = signal('');
  onChange: (value: string) => void = () => {};
  onTouched: () => void = () => {};

  protected readonly wrapperClasses = computed(() => 'rt-input-wrapper');

  protected readonly inputClasses = computed(() => {
    const classes = ['rt-input', `rt-input--${this.size()}`];
    if (this.error()) classes.push('rt-input--error');
    return classes.join(' ');
  });

  onInput(event: Event): void {
    const target = event.target as HTMLInputElement;
    this.value.set(target.value);
    this.onChange(this.value());
  }

  writeValue(value: string): void {
    this.value.set(value ?? '');
  }

  registerOnChange(fn: (value: string) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }
}
