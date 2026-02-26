import {
  Component,
  ChangeDetectionStrategy,
  input,
  computed,
  output,
  forwardRef,
} from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';

export type RtInputSize = 'sm' | 'md' | 'lg';

@Component({
  selector: 'rt-input',
  standalone: true,
  template: `
    <div [class]="wrapperClasses()">
      @if (label()) {
        <label [for]="inputId()" class="rt-input__label">{{ label() }}</label>
      }
      <input
        [id]="inputId()"
        [type]="type()"
        [placeholder]="placeholder()"
        [disabled]="disabled()"
        [class]="inputClasses()"
        [attr.aria-invalid]="error() || null"
        [attr.aria-describedby]="error() && errorMessage() ? errorId() : null"
        [value]="value"
        (input)="onInput($event)"
        (blur)="onTouched()"
      />
      @if (error() && errorMessage()) {
        <span [id]="errorId()" class="rt-input__error" role="alert">
          {{ errorMessage() }}
        </span>
      }
    </div>
  `,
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

  private readonly instanceId = Math.random().toString(36).substring(2, 9);
  readonly inputId = computed(() => `rt-input-${this.instanceId}`);
  readonly errorId = computed(() => `rt-input-error-${this.instanceId}`);

  value = '';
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
    this.value = target.value;
    this.onChange(this.value);
  }

  writeValue(value: string): void {
    this.value = value ?? '';
  }

  registerOnChange(fn: (value: string) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }
}
