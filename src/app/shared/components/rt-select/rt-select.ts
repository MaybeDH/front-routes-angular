import {
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  computed,
  contentChild,
  Directive,
  ElementRef,
  forwardRef,
  inject,
  Injector,
  input,
  afterNextRender,
  linkedSignal,
  model,
  OnInit,
  output,
  signal,
  TemplateRef,
  viewChild,
} from '@angular/core';
import { ControlValueAccessor, NgControl, NG_VALUE_ACCESSOR } from '@angular/forms';
import { NgTemplateOutlet } from '@angular/common';

import {
  RtSelectChangeEvent,
  RtSelectOptionContext,
  RtSelectOptionGroup,
  RtSelectSize,
} from './rt-select.types';
import { generateSelectId, matchesSearch, SELECT_KEYS } from './rt-select.utils';

// ============================================================
// DIRECTIVAS DE CONTENIDO
// ============================================================

@Directive({ selector: '[rtSelectOption]', standalone: true })
export class RtSelectOptionDirective<T> {
  readonly templateRef = inject(TemplateRef<RtSelectOptionContext<T>>);

  static ngTemplateContextGuard<T>(
    _dir: RtSelectOptionDirective<T>,
    ctx: unknown,
  ): ctx is RtSelectOptionContext<T> {
    return true;
  }
}

@Directive({ selector: '[rtSelectGroup]', standalone: true })
export class RtSelectGroupDirective<T> {
  readonly templateRef = inject(
    TemplateRef<{ $implicit: RtSelectOptionGroup<T>; index: number }>,
  );
}

@Directive({ selector: '[rtSelectEmpty]', standalone: true })
export class RtSelectEmptyDirective {
  readonly templateRef = inject(TemplateRef<void>);
}

// ============================================================
// COMPONENTE PRINCIPAL
// ============================================================

@Component({
  selector: 'rt-select',
  standalone: true,
  imports: [NgTemplateOutlet],
  templateUrl: './rt-select.html',
  styleUrl: './rt-select.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => RtSelect),
      multi: true,
    },
  ],
  host: {
    class: 'rt-select',
    '[class.rt-select--disabled]': 'isDisabled()',
    '[class.rt-select--readonly]': 'readonly()',
    '[class.rt-select--open]': 'isOpen()',
    '[class.rt-select--error]': 'hasError()',
    '[class.rt-select--loading]': 'loading()',
    '[class.rt-select--multiple]': 'multiple()',
    '[class.rt-select--has-value]': 'hasValue()',
    '[class.rt-select--sm]': 'size() === "sm"',
    '[class.rt-select--md]': 'size() === "md"',
    '[class.rt-select--lg]': 'size() === "lg"',
    '(document:click)': '_onClickOutside($event)',
    '(document:keydown.escape)': '_onDocumentEscape($event)',
  },
})
export class RtSelect<T = unknown> implements ControlValueAccessor, OnInit {
  private readonly _injector = inject(Injector);
  private readonly _elementRef = inject(ElementRef);
  private readonly _ngControl = signal<NgControl | null>(null);

  // ── Inputs de datos ─────────────────────────────────────────
  readonly options = input<T[]>([]);
  readonly groupedOptions = input<RtSelectOptionGroup<T>[]>();
  readonly value = model<T | T[] | null>(null);

  // ── Inputs de configuración de labels ───────────────────────
  readonly optionLabel = input<keyof T | ((option: T) => string)>();
  readonly optionValue = input<keyof T | ((option: T) => unknown)>();
  readonly label = input<string>('');
  readonly placeholder = input('Seleccionar...');
  readonly emptyMessage = input('No hay opciones disponibles');
  readonly selectedText = input<(count: number) => string>();

  // ── Inputs de comportamiento ─────────────────────────────────
  readonly multiple = input(false, { transform: booleanAttribute });
  readonly disabled = input(false, { transform: booleanAttribute });
  readonly readonly = input(false, { transform: booleanAttribute });
  readonly required = input(false, { transform: booleanAttribute });
  readonly clearable = input(true, { transform: booleanAttribute });
  readonly searchable = input(false, { transform: booleanAttribute });
  readonly closeOnSelect = input(true, { transform: booleanAttribute });
  readonly selectAllEnabled = input(false, { transform: booleanAttribute });
  readonly loading = input(false, { transform: booleanAttribute });

  // ── Inputs de UI ─────────────────────────────────────────────
  readonly size = input<RtSelectSize>('md');
  readonly maxSelections = input<number>(Infinity);
  readonly maxDisplayedChips = input(3);

  // ── Inputs de accesibilidad ──────────────────────────────────
  readonly ariaLabel = input<string>();
  readonly ariaLabelledBy = input<string>();

  // ── Outputs ──────────────────────────────────────────────────
  readonly selectionChange = output<RtSelectChangeEvent<T>>();
  readonly opened = output<void>();
  readonly closed = output<void>();
  readonly cleared = output<void>();

  // ── Plantillas de contenido proyectado ───────────────────────
  readonly optionTemplate = contentChild(RtSelectOptionDirective);
  readonly groupTemplate = contentChild(RtSelectGroupDirective);
  readonly emptyTemplate = contentChild(RtSelectEmptyDirective);

  // ── Referencias del DOM ───────────────────────────────────────
  readonly triggerEl = viewChild<ElementRef<HTMLButtonElement>>('triggerEl');
  readonly listboxEl = viewChild<ElementRef<HTMLUListElement>>('listboxEl');
  readonly searchInputEl = viewChild<ElementRef<HTMLInputElement>>('searchInputEl');

  // ── Estado interno ────────────────────────────────────────────
  protected readonly isOpen = signal(false);
  protected readonly activeIndex = signal(-1);
  protected readonly searchQuery = signal('');
  private readonly _disabledByCva = signal(false);

  // IDs para ARIA
  protected readonly componentId = generateSelectId();
  protected readonly listboxId = `${this.componentId}-listbox`;
  protected readonly labelId = `${this.componentId}-label`;
  protected readonly liveRegionId = `${this.componentId}-live`;
  protected readonly inputId = `${this.componentId}-trigger`;
  protected readonly errorId = `${this.componentId}-error`;

  // ── Señales derivadas ─────────────────────────────────────────

  protected readonly filteredOptions = computed(() => {
    const query = this.searchQuery().trim();
    const opts = this.options();
    if (!this.searchable() || !query) return opts;
    return opts.filter((opt) => matchesSearch(this.getOptionLabel(opt), query));
  });

  protected readonly filteredGroupedOptions = computed(() => {
    const groups = this.groupedOptions();
    if (!groups) return null;
    const query = this.searchQuery().trim();
    if (!this.searchable() || !query) return groups;
    return groups
      .map((g) => ({
        ...g,
        options: g.options.filter((opt) => matchesSearch(this.getOptionLabel(opt), query)),
      }))
      .filter((g) => g.options.length > 0);
  });

  protected readonly flatOptions = computed(() => {
    const groups = this.filteredGroupedOptions();
    return groups ? groups.flatMap((g) => g.options) : this.filteredOptions();
  });

  protected readonly selectedOption = computed<T | null>(() => {
    const val = this.value();
    if (this.multiple() || val === null || Array.isArray(val)) return null;
    return val;
  });

  protected readonly selectedOptions = computed<T[]>(() => {
    const val = this.value();
    if (!this.multiple() || val === null) return [];
    return Array.isArray(val) ? val : [val];
  });

  protected readonly displayText = computed(() => {
    if (this.multiple()) {
      const selected = this.selectedOptions();
      if (!selected.length) return '';
      const customText = this.selectedText();
      return customText
        ? customText(selected.length)
        : `${selected.length} seleccionado${selected.length > 1 ? 's' : ''}`;
    }
    const sel = this.selectedOption();
    return sel ? this.getOptionLabel(sel) : '';
  });

  protected readonly visibleChips = computed(() =>
    this.selectedOptions().slice(0, this.maxDisplayedChips()),
  );

  protected readonly hiddenChipsCount = computed(() =>
    Math.max(0, this.selectedOptions().length - this.maxDisplayedChips()),
  );

  protected readonly hasValue = computed(() =>
    this.multiple() ? this.selectedOptions().length > 0 : this.selectedOption() !== null,
  );

  protected readonly showClearButton = computed(
    () => this.clearable() && this.hasValue() && !this.isDisabled() && !this.readonly(),
  );

  protected readonly canSelectMore = computed(
    () => !this.multiple() || this.selectedOptions().length < this.maxSelections(),
  );

  protected readonly isDisabled = computed(() => this.disabled() || this._disabledByCva());

  protected readonly allSelected = computed(() => {
    if (!this.multiple()) return false;
    const available = this.flatOptions().filter((o) => !this.isOptionDisabled(o));
    const selected = this.selectedOptions();
    return (
      available.length > 0 &&
      available.every((o) => selected.some((s) => this._compareOptions(s, o)))
    );
  });

  protected readonly hasError = computed(() => {
    const ctrl = this._ngControl()?.control;
    return !!(ctrl?.invalid && (ctrl.touched || ctrl.dirty));
  });

  protected readonly errorMessage = computed(() => {
    const errors = this._ngControl()?.control?.errors;
    if (!errors) return '';
    if (errors['required']) return 'Este campo es requerido';
    if (errors['minSelections']) return `Seleccione al menos ${errors['minSelections'].min}`;
    if (errors['maxSelections']) return `Máximo ${errors['maxSelections'].max} selecciones`;
    return 'Valor inválido';
  });

  protected readonly activeDescendantId = computed(() => {
    const idx = this.activeIndex();
    return idx >= 0 ? this._getOptionId(idx) : null;
  });

  // ── linkedSignal: sincroniza activeIndex cuando se cierra ─────
  // Cuando isOpen cambia a false, reseteamos el índice activo
  protected readonly _syncedActiveIndex = linkedSignal({
    source: this.isOpen,
    computation: (open, prev) => (open ? (prev?.value ?? -1) : -1),
  });

  ngOnInit(): void {
    const ctrl = this._injector.get(NgControl, null, { optional: true, self: true });
    this._ngControl.set(ctrl);
  }

  constructor() {}

  // ── ControlValueAccessor ──────────────────────────────────────

  private _onChange: (value: T | T[] | null) => void = () => {};
  private _onTouched: () => void = () => {};

  writeValue(value: T | T[] | null): void {
    this.value.set(value ?? null);
  }

  registerOnChange(fn: (value: T | T[] | null) => void): void {
    this._onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this._onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this._disabledByCva.set(isDisabled);
  }

  // ── Métodos públicos ──────────────────────────────────────────

  getOptionLabel(option: T): string {
    const label = this.optionLabel();
    if (typeof label === 'function') return label(option);
    if (label && typeof label === 'string') {
      return String((option as Record<string, unknown>)[label] ?? '');
    }
    const obj = option as Record<string, unknown>;
    if (obj && typeof obj === 'object') {
      if ('name' in obj) return String(obj['name']);
      if ('label' in obj) return String(obj['label']);
      if ('title' in obj) return String(obj['title']);
    }
    return String(option);
  }

  getOptionValue(option: T): unknown {
    const key = this.optionValue();
    if (typeof key === 'function') return key(option);
    if (key && typeof key === 'string') return (option as Record<string, unknown>)[key];
    return option;
  }

  isOptionSelected(option: T): boolean {
    if (this.multiple()) {
      return this.selectedOptions().some((o) => this._compareOptions(o, option));
    }
    const sel = this.selectedOption();
    return sel !== null && this._compareOptions(sel, option);
  }

  isOptionDisabled(option: T): boolean {
    const obj = option as Record<string, unknown>;
    return obj && typeof obj === 'object' && obj['disabled'] === true;
  }

  open(): void {
    if (this.isDisabled() || this.readonly() || this.loading()) return;
    this.isOpen.set(true);
    this.opened.emit();
    if (this.searchable()) {
      afterNextRender(() => this.searchInputEl()?.nativeElement.focus(), {
        injector: this._injector,
      });
    }
  }

  close(): void {
    if (!this.isOpen()) return;
    this.isOpen.set(false);
    this.activeIndex.set(-1);
    this.searchQuery.set('');
    this.closed.emit();
  }

  toggle(): void {
    this.isOpen() ? this.close() : this.open();
  }

  clear(event?: MouseEvent): void {
    event?.preventDefault();
    event?.stopPropagation();
    this.value.set(null);
    this._onChange(null);
    this._onTouched();
    this.cleared.emit();
  }

  // ── Métodos protegidos (usados en la plantilla) ───────────────

  protected selectOption(option: T, event?: MouseEvent): void {
    event?.preventDefault();
    event?.stopPropagation();
    if (this.isOptionDisabled(option)) return;
    this.multiple() ? this._toggleMultiSelection(option) : this._selectSingle(option);
  }

  protected removeChip(option: T, event: MouseEvent): void {
    event.preventDefault();
    event.stopPropagation();
    if (!this.multiple()) return;
    const next = this.selectedOptions().filter((o) => !this._compareOptions(o, option));
    const val = next.length > 0 ? next : null;
    this.value.set(val);
    this._onChange(val);
    this._onTouched();
    this.selectionChange.emit({ value: next, source: 'user' });
  }

  protected onOptionPointerEnter(index: number): void {
    this.activeIndex.set(index);
  }

  protected onTriggerKeydown(event: KeyboardEvent): void {
    switch (event.key) {
      case SELECT_KEYS.ENTER:
      case SELECT_KEYS.SPACE:
        event.preventDefault();
        !this.isOpen() ? this.open() : this._selectActiveOption();
        break;
      case SELECT_KEYS.ARROW_DOWN:
        event.preventDefault();
        if (!this.isOpen()) this.open();
        this._navigate(1);
        break;
      case SELECT_KEYS.ARROW_UP:
        event.preventDefault();
        this._navigate(-1);
        break;
      case SELECT_KEYS.ESCAPE:
        event.preventDefault();
        this.close();
        break;
      case SELECT_KEYS.TAB:
        this.close();
        break;
      case SELECT_KEYS.HOME:
        if (this.isOpen()) {
          event.preventDefault();
          this.activeIndex.set(0);
          this._scrollToActive();
        }
        break;
      case SELECT_KEYS.END:
        if (this.isOpen()) {
          event.preventDefault();
          this.activeIndex.set(this.flatOptions().length - 1);
          this._scrollToActive();
        }
        break;
    }
  }

  protected onSearchInput(event: Event): void {
    this.searchQuery.set((event.target as HTMLInputElement).value);
    this.activeIndex.set(-1);
  }

  protected onSearchKeydown(event: KeyboardEvent): void {
    switch (event.key) {
      case SELECT_KEYS.ARROW_DOWN:
        event.preventDefault();
        this._navigate(1);
        break;
      case SELECT_KEYS.ARROW_UP:
        event.preventDefault();
        this._navigate(-1);
        break;
      case SELECT_KEYS.ENTER:
        event.preventDefault();
        this._selectActiveOption();
        break;
      case SELECT_KEYS.ESCAPE:
        event.preventDefault();
        this.close();
        this.triggerEl()?.nativeElement.focus();
        break;
    }
  }

  protected toggleSelectAll(): void {
    if (!this.multiple()) return;
    const available = this.flatOptions().filter((o) => !this.isOptionDisabled(o));
    if (this.allSelected()) {
      this.value.set(null);
      this._onChange(null);
      this._onTouched();
      this.selectionChange.emit({ value: [], source: 'user' });
    } else {
      const toSelect = available.slice(0, this.maxSelections());
      this.value.set(toSelect);
      this._onChange(toSelect);
      this._onTouched();
      this.selectionChange.emit({ value: toSelect, source: 'user' });
    }
  }

  protected _onClickOutside(event: MouseEvent): void {
    if (!this._elementRef.nativeElement.contains(event.target as Node)) {
      this.close();
    }
  }

  protected _onDocumentEscape(event: Event): void {
    if (this.isOpen()) {
      event.stopPropagation();
      this.close();
      this.triggerEl()?.nativeElement.focus();
    }
  }

  protected _getOptionId(index: number): string {
    return `${this.componentId}-opt-${index}`;
  }

  // ── Métodos privados ──────────────────────────────────────────

  private _compareOptions(a: T, b: T): boolean {
    return this.optionValue() ? this.getOptionValue(a) === this.getOptionValue(b) : a === b;
  }

  private _selectSingle(option: T): void {
    this.value.set(option);
    this._onChange(option);
    this._onTouched();
    this.selectionChange.emit({ value: option, source: 'user' });
    if (this.closeOnSelect()) this.close();
  }

  private _toggleMultiSelection(option: T): void {
    const current = this.selectedOptions();
    const isSelected = current.some((o) => this._compareOptions(o, option));
    let next: T[];
    if (isSelected) {
      next = current.filter((o) => !this._compareOptions(o, option));
    } else if (this.canSelectMore()) {
      next = [...current, option];
    } else {
      return;
    }
    const val = next.length > 0 ? next : null;
    this.value.set(val);
    this._onChange(val);
    this._onTouched();
    this.selectionChange.emit({ value: next, source: 'user' });
  }

  private _navigate(dir: 1 | -1): void {
    const opts = this.flatOptions();
    if (!opts.length) return;
    const len = opts.length;
    let next = this.activeIndex() + dir;
    if (next < 0) next = len - 1;
    if (next >= len) next = 0;

    let attempts = 0;
    while (this.isOptionDisabled(opts[next]) && attempts < len) {
      next += dir;
      if (next < 0) next = len - 1;
      if (next >= len) next = 0;
      attempts++;
    }
    this.activeIndex.set(next);
    this._scrollToActive();
  }

  private _selectActiveOption(): void {
    const idx = this.activeIndex();
    const opts = this.flatOptions();
    if (idx >= 0 && idx < opts.length) this.selectOption(opts[idx]);
  }

  private _scrollToActive(): void {
    const idx = this.activeIndex();
    if (idx < 0) return;
    document.getElementById(this._getOptionId(idx))?.scrollIntoView({ block: 'nearest' });
  }
}
