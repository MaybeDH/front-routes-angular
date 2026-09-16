import {
  Component,
  ChangeDetectionStrategy,
  input,
  computed,
  output,
  forwardRef,
  signal,
  ElementRef,
  viewChild,
  effect,
} from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';

export type RtTextareaSize = 'sm' | 'md' | 'lg';
export type RtTextareaResize = 'none' | 'vertical' | 'horizontal' | 'both';

@Component({
  selector: 'rt-textarea',
  standalone: true,
  templateUrl: './rt-textarea.html',
  styleUrl: './rt-textarea.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => RtTextarea),
      multi: true,
    },
  ],
})
export class RtTextarea implements ControlValueAccessor {
  readonly placeholder = input<string>('');
  readonly disabled = input(false);
  readonly readonly = input(false);
  readonly error = input(false);
  readonly errorMessage = input<string>('');
  readonly hint = input<string>('');
  readonly size = input<RtTextareaSize>('md');
  readonly label = input<string>('');
  readonly rows = input<number>(4);
  readonly maxLength = input<number | undefined>();
  readonly showCount = input(false);
  readonly autoResize = input(false);
  readonly resize = input<RtTextareaResize>('vertical');

  /** Emits when the user presses Enter (without Shift) — useful for submit-on-enter patterns */
  readonly enterPress = output<string>();

  private readonly textareaRef = viewChild<ElementRef<HTMLTextAreaElement>>('textareaEl');

  private readonly instanceId = Math.random().toString(36).substring(2, 9);
  readonly textareaId = computed(() => `rt-textarea-${this.instanceId}`);
  readonly errorId = computed(() => `rt-textarea-error-${this.instanceId}`);
  readonly hintId = computed(() => `rt-textarea-hint-${this.instanceId}`);

  value = signal('');
  onChange: (value: string) => void = () => {};
  onTouched: () => void = () => {};

  /** Character count, only tracked when maxLength or showCount is active */
  protected readonly charCount = computed(() => this.value().length);

  protected readonly isOverLimit = computed(() => {
    const max = this.maxLength();
    return max !== undefined && this.charCount() > max;
  });

  protected readonly wrapperClasses = computed(() => 'rt-textarea-wrapper');

  protected readonly textareaClasses = computed(() => {
    const classes = ['rt-textarea', `rt-textarea--${this.size()}`, `rt-textarea--resize-${this.resize()}`];
    if (this.error() || this.isOverLimit()) classes.push('rt-textarea--error');
    if (this.autoResize()) classes.push('rt-textarea--auto-resize');
    return classes.join(' ');
  });

  protected readonly describedBy = computed(() => {
    const ids: string[] = [];
    if ((this.error() || this.isOverLimit()) && this.errorMessage()) ids.push(this.errorId());
    if (this.hint()) ids.push(this.hintId());
    return ids.length ? ids.join(' ') : null;
  });

  constructor() {
    // Auto-resize: adjust height whenever value changes
    effect(() => {
      if (!this.autoResize()) return;
      const el = this.textareaRef()?.nativeElement;
      if (!el) return;
      // Read value to track it as a dependency
      this.value();
      el.style.height = 'auto';
      el.style.height = `${el.scrollHeight}px`;
    });
  }

  onInput(event: Event): void {
    const target = event.target as HTMLTextAreaElement;
    this.value.set(target.value);
    this.onChange(this.value());
  }

  onKeydown(event: KeyboardEvent): void {
    if (event.key === 'Enter' && !event.shiftKey) {
      this.enterPress.emit(this.value());
    }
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

  setDisabledState(isDisabled: boolean): void {
    // disabled is an input signal — handled via template binding
    // This hook is intentionally left minimal; Angular sets [disabled] via the template.
    void isDisabled;
  }
}
