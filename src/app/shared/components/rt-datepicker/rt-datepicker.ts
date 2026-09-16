import {
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  ElementRef,
  forwardRef,
  inject,
  Injector,
  input,
  model,
  OnInit,
  output,
  signal,
  untracked,
  viewChild,
  viewChildren,
} from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR, NgControl } from '@angular/forms';
import {
  LucideAngularModule,
  Calendar,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  X,
} from 'lucide-angular';

import type {
  RtCalendarDay,
  RtCalendarView,
  RtDateChangeEvent,
  RtDatepickerSize,
  RtDatepickerValue,
  RtDateRange,
  RtMonthChangeEvent,
} from './rt-datepicker.types';
import {
  addRtDays,
  formatRtDate,
  generateRtId,
  getRtLocaleConfig,
  isSameRtDay,
  normalizeToDate,
  toRtISOString,
} from './rt-datepicker.utils';

@Component({
  selector: 'rt-datepicker',
  standalone: true,
  imports: [LucideAngularModule],
  templateUrl: './rt-datepicker.html',
  styleUrl: './rt-datepicker.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => RtDatepicker),
      multi: true,
    },
  ],
  host: {
    class: 'rt-datepicker-host',
    '[class.is-open]': 'isOpen()',
    '[class.is-disabled]': 'isDisabled()',
    '[class.is-error]': 'showError()',
    '[class.has-value]': 'hasValue()',
  },
})
export class RtDatepicker implements ControlValueAccessor, OnInit {
  private readonly elementRef = inject(ElementRef);
  private readonly injector = inject(Injector);
  private readonly _ngControl = signal<NgControl | null>(null);

  // ============================================================
  // ICONOS LUCIDE
  // ============================================================

  protected readonly CalendarIcon = Calendar;
  protected readonly ChevronLeftIcon = ChevronLeft;
  protected readonly ChevronRightIcon = ChevronRight;
  protected readonly ChevronDownIcon = ChevronDown;
  protected readonly XIcon = X;

  // ============================================================
  // MODELO / VALOR
  // ============================================================

  /** Valor bidireccional del datepicker. Soporta ngModel y señales. */
  value = model<RtDatepickerValue>(null);

  // ============================================================
  // INPUTS DE PRESENTACIÓN
  // ============================================================

  label = input<string>('');
  placeholder = input('Seleccionar fecha');
  hint = input<string>('');
  size = input<RtDatepickerSize>('md');
  displayFormat = input('dd/MM/yyyy');
  locale = input('es-CO');

  // ============================================================
  // INPUTS DE COMPORTAMIENTO
  // ============================================================

  disabled = input(false, { transform: booleanAttribute });
  readonly = input(false, { transform: booleanAttribute });
  required = input(false, { transform: booleanAttribute });
  clearable = input(true, { transform: booleanAttribute });
  showTodayButton = input(true, { transform: booleanAttribute });
  closeOnSelect = input(true, { transform: booleanAttribute });
  rangeMode = input(false, { transform: booleanAttribute });
  firstDayOfWeek = input<0 | 1>(0);

  // ============================================================
  // INPUTS DE RESTRICCIONES DE FECHA
  // ============================================================

  valueFormat = input<'iso' | 'date' | 'timestamp'>('iso');
  minDate = input<Date | string>();
  maxDate = input<Date | string>();
  disabledDates = input<(Date | string)[]>([]);
  disabledDaysOfWeek = input<number[]>([]);
  dateFilter = input<(date: Date) => boolean>();

  // ============================================================
  // INPUTS DE ACCESIBILIDAD
  // ============================================================

  ariaLabel = input<string>();
  ariaLabelledBy = input<string>();

  // ============================================================
  // OUTPUTS
  // ============================================================

  dateChange = output<RtDateChangeEvent>();
  opened = output<void>();
  closed = output<void>();
  cleared = output<void>();
  monthChange = output<RtMonthChangeEvent>();

  // ============================================================
  // VIEW CHILDREN
  // ============================================================

  protected readonly inputElement = viewChild<ElementRef<HTMLInputElement>>('inputElement');
  protected readonly calendarElement = viewChild<ElementRef<HTMLDivElement>>('calendarElement');
  protected readonly dayButtonElements = viewChildren<ElementRef<HTMLButtonElement>>('dayButton');

  // ============================================================
  // ESTADO INTERNO
  // ============================================================

  protected readonly isOpen = signal(false);
  protected readonly currentView = signal<RtCalendarView>('days');
  protected readonly viewDate = signal(new Date());
  protected readonly hoverDate = signal<Date | null>(null);
  protected readonly focusedDate = signal<Date | null>(null);
  protected readonly liveRegionText = signal('');

  private readonly isWritingValue = signal(false);
  private readonly disabledByCVA = signal(false);

  // ============================================================
  // IDs PARA ACCESIBILIDAD
  // ============================================================

  private readonly componentId = generateRtId();
  protected readonly inputId = `${this.componentId}-input`;
  protected readonly labelId = `${this.componentId}-label`;
  protected readonly calendarId = `${this.componentId}-cal`;
  protected readonly gridId = `${this.componentId}-grid`;
  protected readonly liveRegionId = `${this.componentId}-live`;
  protected readonly errorId = `${this.componentId}-error`;
  protected readonly hintId = `${this.componentId}-hint`;

  // ============================================================
  // RANGO DE AÑOS PARA EL SELECT
  // ============================================================

  private readonly baseYear = new Date().getFullYear();
  protected readonly yearsRange: readonly number[] = Object.freeze(
    Array.from({ length: 121 }, (_, i) => this.baseYear - 60 + i),
  );

  // ============================================================
  // CVA CALLBACKS
  // ============================================================

  private onChange: (value: RtDatepickerValue) => void = () => {};
  protected onTouched: () => void = () => {};

  // ============================================================
  // CONSTRUCTOR — EFFECTS
  // ============================================================

  ngOnInit(): void {
    // Deferred injection to break the circular dependency:
    // RtDatepicker provides NG_VALUE_ACCESSOR → FormField (as NgControl) injects NG_VALUE_ACCESSOR → cycle.
    // Resolving NgControl here (after construction) avoids the cycle.
    const ctrl = this.injector.get(NgControl, null, { optional: true, self: true });
    this._ngControl.set(ctrl);
  }

  constructor() {
    // Sincronizar viewDate cuando el value cambia externamente
    effect(
      () => {
        const v = this.value();
        if (untracked(() => this.isWritingValue())) return;

        if (v !== null) {
          const date =
            this.rangeMode() && this.isDateRange(v)
              ? normalizeToDate(v.start)
              : normalizeToDate(v as Date | string | number);

          if (date) {
            const current = untracked(() => this.viewDate());
            if (
              date.getMonth() !== current.getMonth() ||
              date.getFullYear() !== current.getFullYear()
            ) {
              this.viewDate.set(new Date(date.getFullYear(), date.getMonth(), 1));
            }
          }
        }
      },
    );

    // Click-outside para cerrar el calendario
    effect((onCleanup) => {
      if (this.isOpen()) {
        const handler = (e: MouseEvent) => {
          if (!this.elementRef.nativeElement.contains(e.target as Node)) {
            this.close();
          }
        };

        const id = setTimeout(() => document.addEventListener('mousedown', handler), 0);
        onCleanup(() => {
          clearTimeout(id);
          document.removeEventListener('mousedown', handler);
        });
      }
    });
  }

  // ============================================================
  // COMPUTED — SELECCIÓN
  // ============================================================

  protected readonly selectedDate = computed((): Date | null => {
    const v = this.value();
    if (v === null || this.rangeMode()) return null;
    return normalizeToDate(v as Date | string | number);
  });

  protected readonly rangeStart = computed((): Date | null => {
    const v = this.value();
    if (!this.rangeMode() || v === null || !this.isDateRange(v)) return null;
    return normalizeToDate(v.start);
  });

  protected readonly rangeEnd = computed((): Date | null => {
    const v = this.value();
    if (!this.rangeMode() || v === null || !this.isDateRange(v)) return null;
    return normalizeToDate(v.end);
  });

  // ============================================================
  // COMPUTED — LOCALE Y CABECERA
  // ============================================================

  protected readonly localeConfig = computed(() => getRtLocaleConfig(this.locale()));

  protected readonly dayNamesShort = computed(() => {
    const days = [...this.localeConfig().dayNamesMin];
    if (this.firstDayOfWeek() === 1) {
      days.push(days.shift()!);
    }
    return days;
  });

  protected readonly currentMonth = computed(() => this.viewDate().getMonth());
  protected readonly currentYear = computed(() => this.viewDate().getFullYear());
  protected readonly monthName = computed(() => this.localeConfig().monthNames[this.currentMonth()]);

  // ============================================================
  // COMPUTED — RESTRICCIONES
  // ============================================================

  protected readonly normalizedMinDate = computed(() => normalizeToDate(this.minDate()));
  protected readonly normalizedMaxDate = computed(() => normalizeToDate(this.maxDate()));
  protected readonly normalizedDisabledDates = computed(() =>
    this.disabledDates()
      .map((d) => normalizeToDate(d))
      .filter((d): d is Date => d !== null),
  );

  // ============================================================
  // COMPUTED — ESTRUCTURA DEL CALENDARIO
  // ============================================================

  protected readonly calendarStructure = computed((): RtCalendarDay[] => {
    const viewDate = this.viewDate();
    const year = viewDate.getFullYear();
    const month = viewDate.getMonth();
    const firstDay = this.firstDayOfWeek();

    const firstOfMonth = new Date(year, month, 1);
    const lastOfMonth = new Date(year, month + 1, 0);

    let startDay = firstOfMonth.getDay() - firstDay;
    if (startDay < 0) startDay += 7;

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todayTime = today.getTime();

    const minDate = this.normalizedMinDate();
    const maxDate = this.normalizedMaxDate();
    const disabledDays = this.disabledDaysOfWeek();
    const disabledDates = this.normalizedDisabledDates();
    const dateFilter = this.dateFilter();

    const isDisabled = (date: Date): boolean => {
      if (minDate && date < minDate) return true;
      if (maxDate && date > maxDate) return true;
      if (disabledDays.includes(date.getDay())) return true;
      if (disabledDates.some((d) => isSameRtDay(date, d))) return true;
      if (dateFilter && !dateFilter(date)) return true;
      return false;
    };

    const createDay = (date: Date, isOtherMonth: boolean): RtCalendarDay => ({
      date,
      day: date.getDate(),
      month: date.getMonth(),
      year: date.getFullYear(),
      timestamp: date.getTime(),
      isToday: date.getTime() === todayTime,
      isDisabled: isDisabled(date),
      isOtherMonth,
      isWeekend: date.getDay() === 0 || date.getDay() === 6,
    });

    const days: RtCalendarDay[] = [];

    // Días del mes anterior
    const prevMonthLastDay = new Date(year, month, 0);
    for (let i = startDay - 1; i >= 0; i--) {
      days.push(createDay(new Date(year, month - 1, prevMonthLastDay.getDate() - i), true));
    }

    // Días del mes actual
    for (let d = 1; d <= lastOfMonth.getDate(); d++) {
      days.push(createDay(new Date(year, month, d), false));
    }

    // Días del mes siguiente (completar última fila)
    const remaining = (7 - (days.length % 7)) % 7;
    for (let i = 1; i <= remaining; i++) {
      days.push(createDay(new Date(year, month + 1, i), true));
    }

    return days;
  });

  // ============================================================
  // COMPUTED — TIMESTAMPS DE SELECCIÓN Y RANGO
  // ============================================================

  protected readonly selectedTimestamps = computed((): Set<number> => {
    const set = new Set<number>();
    if (this.rangeMode()) {
      const s = this.rangeStart();
      const e = this.rangeEnd();
      if (s) set.add(s.getTime());
      if (e) set.add(e.getTime());
    } else {
      const d = this.selectedDate();
      if (d) set.add(d.getTime());
    }
    return set;
  });

  protected readonly rangeStartTimestamp = computed((): number | null =>
    this.rangeMode() ? (this.rangeStart()?.getTime() ?? null) : null,
  );

  protected readonly rangeEndTimestamp = computed((): number | null =>
    this.rangeMode() ? (this.rangeEnd()?.getTime() ?? null) : null,
  );

  /** True cuando start === end (rango de un solo día) — evita border-radius partido. */
  protected readonly rangeIsSingleDay = computed((): boolean => {
    const s = this.rangeStartTimestamp();
    const e = this.rangeEndTimestamp();
    return s !== null && e !== null && s === e;
  });

  protected readonly inRangeTimestamps = computed((): Set<number> => {
    if (!this.rangeMode()) return new Set();

    const start = this.rangeStart();
    const end = this.rangeEnd() ?? this.hoverDate();
    if (!start || !end) return new Set();

    const set = new Set<number>();
    const lo = Math.min(start.getTime(), end.getTime());
    const hi = Math.max(start.getTime(), end.getTime());

    for (const day of this.calendarStructure()) {
      if (day.timestamp > lo && day.timestamp < hi) {
        set.add(day.timestamp);
      }
    }

    return set;
  });

  // ============================================================
  // COMPUTED — DISPLAY Y ESTADO
  // ============================================================

  protected readonly displayValue = computed(() => {
    const fmt = this.displayFormat();

    if (this.rangeMode()) {
      const s = this.rangeStart();
      const e = this.rangeEnd();
      if (!s && !e) return '';
      const sStr = s ? formatRtDate(s, fmt) : '...';
      const eStr = e ? formatRtDate(e, fmt) : '...';
      return `${sStr} — ${eStr}`;
    }

    const date = this.selectedDate();
    return date ? formatRtDate(date, fmt) : '';
  });

  protected readonly hasValue = computed(() => {
    const v = this.value();
    if (v === null) return false;
    if (this.rangeMode() && this.isDateRange(v)) {
      return v.start !== null || v.end !== null;
    }
    return true;
  });

  protected readonly showClearButton = computed(
    () => this.clearable() && this.hasValue() && !this.isDisabled() && !this.readonly(),
  );

  protected readonly isDisabled = computed(() => this.disabled() || this.disabledByCVA());

  protected readonly showError = computed(() => {
    const ctrl = this._ngControl()?.control;
    return !!(ctrl?.invalid && (ctrl.touched || ctrl.dirty));
  });

  protected readonly errorMessage = computed(() => {
    const errors = this._ngControl()?.control?.errors;
    if (!errors) return '';
    if (errors['required']) return 'Este campo es requerido';
    if (errors['minDate']) return `Fecha mínima: ${errors['minDate'].min}`;
    if (errors['maxDate']) return `Fecha máxima: ${errors['maxDate'].max}`;
    if (errors['invalidDate']) return 'Fecha inválida';
    return 'Valor inválido';
  });

  protected readonly triggerClasses = computed(() => {
    const classes = ['rt-datepicker__trigger', `rt-datepicker__trigger--${this.size()}`];
    if (this.isOpen()) classes.push('is-open');
    if (this.isDisabled()) classes.push('is-disabled');
    if (this.showError()) classes.push('is-error');
    return classes.join(' ');
  });

  protected readonly describedByIds = computed(() => {
    const ids: string[] = [];
    if (this.hint()) ids.push(this.hintId);
    if (this.showError()) ids.push(this.errorId);
    return ids.join(' ') || null;
  });

  // ============================================================
  // CVA — ControlValueAccessor
  // ============================================================

  writeValue(value: RtDatepickerValue): void {
    this.isWritingValue.set(true);

    const normalized = this.normalizeValue(value);
    this.value.set(normalized);

    if (normalized !== null) {
      const date =
        this.rangeMode() && this.isDateRange(normalized)
          ? normalizeToDate(normalized.start)
          : normalizeToDate(normalized as Date | string | number);

      if (date) {
        this.viewDate.set(new Date(date.getFullYear(), date.getMonth(), 1));
      }
    }

    queueMicrotask(() => this.isWritingValue.set(false));
  }

  registerOnChange(fn: (value: RtDatepickerValue) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.disabledByCVA.set(isDisabled);
  }

  // ============================================================
  // APERTURA / CIERRE
  // ============================================================

  protected toggle(): void {
    this.isOpen() ? this.close() : this.open();
  }

  protected open(): void {
    if (this.isDisabled() || this.readonly()) return;
    this.currentView.set('days');
    this.isOpen.set(true);
    this.focusedDate.set(this.selectedDate() ?? new Date());
    this.opened.emit();
  }

  protected close(): void {
    this.isOpen.set(false);
    this.hoverDate.set(null);
    this.focusedDate.set(null);
    this.closed.emit();
  }

  // ============================================================
  // NAVEGACIÓN DE MESES / AÑOS
  // ============================================================

  protected previousMonth(): void {
    const d = this.viewDate();
    const next = new Date(d.getFullYear(), d.getMonth() - 1, 1);
    this.viewDate.set(next);
    this.monthChange.emit({ year: next.getFullYear(), month: next.getMonth() });
  }

  protected nextMonth(): void {
    const d = this.viewDate();
    const next = new Date(d.getFullYear(), d.getMonth() + 1, 1);
    this.viewDate.set(next);
    this.monthChange.emit({ year: next.getFullYear(), month: next.getMonth() });
  }

  protected previousYear(): void {
    const d = this.viewDate();
    this.viewDate.set(new Date(d.getFullYear() - 1, d.getMonth(), 1));
  }

  protected nextYear(): void {
    const d = this.viewDate();
    this.viewDate.set(new Date(d.getFullYear() + 1, d.getMonth(), 1));
  }

  protected onYearChange(event: Event): void {
    const year = parseInt((event.target as HTMLSelectElement).value, 10);
    if (!isNaN(year)) {
      const d = this.viewDate();
      this.viewDate.set(new Date(year, d.getMonth(), 1));
      this.monthChange.emit({ year, month: d.getMonth() });
    }
  }

  // ============================================================
  // VISTA MESES
  // ============================================================

  protected toggleMonthsView(): void {
    this.currentView.update((v) => (v === 'months' ? 'days' : 'months'));
  }

  protected selectMonth(monthIndex: number): void {
    const d = this.viewDate();
    this.viewDate.set(new Date(d.getFullYear(), monthIndex, 1));
    this.currentView.set('days');
    this.monthChange.emit({ year: d.getFullYear(), month: monthIndex });
  }

  // ============================================================
  // HOVER
  // ============================================================

  protected onDayHover(date: Date): void {
    if (this.rangeMode() && this.rangeStart() && !this.rangeEnd()) {
      this.hoverDate.set(date);
    }
  }

  /** Limpia el hover al salir de la grilla de días. */
  protected onDaysGridMouseLeave(): void {
    this.hoverDate.set(null);
  }

  // ============================================================
  // SELECCIÓN DE FECHAS
  // ============================================================

  protected selectDate(date: Date, event?: MouseEvent): void {
    if (event) {
      event.preventDefault();
      event.stopPropagation();
    }

    if (this.isDateDisabledByRestrictions(date)) return;

    const newValue = this.rangeMode() ? this.handleRangeSelection(date) : this.formatValueForOutput(date);

    this.value.set(newValue);
    this.onChange(newValue);
    this.onTouched();
    this.updateLiveRegion(newValue);
    this.dateChange.emit({ value: newValue, source: 'user' });

    if (!this.rangeMode() && this.closeOnSelect()) {
      this.close();
    } else if (this.rangeMode()) {
      const range = newValue as RtDateRange;
      if (range.start !== null && range.end !== null && this.closeOnSelect()) {
        this.close();
      }
    }
  }

  private handleRangeSelection(date: Date): RtDateRange {
    const currentStart = this.rangeStart();
    const currentEnd = this.rangeEnd();

    if (currentStart === null) {
      return { start: this.formatValueForOutput(date), end: null };
    }

    if (currentEnd === null) {
      const formatted = this.formatValueForOutput(date);
      const formattedStart = this.formatValueForOutput(currentStart);
      return date < currentStart
        ? { start: formatted, end: formattedStart }
        : { start: formattedStart, end: formatted };
    }

    return { start: this.formatValueForOutput(date), end: null };
  }

  private formatValueForOutput(date: Date | null): Date | string | number | null {
    if (!date) return null;
    switch (this.valueFormat()) {
      case 'date': return new Date(date.getTime());
      case 'timestamp': return date.getTime();
      case 'iso':
      default: return toRtISOString(date);
    }
  }

  protected clear(event?: MouseEvent): void {
    if (event) {
      event.preventDefault();
      event.stopPropagation();
    }

    this.value.set(null);
    this.onChange(null);
    this.onTouched();
    this.cleared.emit();
  }

  protected selectToday(): void {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    if (!this.isDateDisabledByRestrictions(today)) {
      this.selectDate(today);
    }
  }

  // ============================================================
  // ACCESIBILIDAD — ARIA / LIVE REGION / KEYBOARD
  // ============================================================

  protected getDateAriaLabel(date: Date): string {
    const config = this.localeConfig();
    return `${config.dayNames[date.getDay()]}, ${date.getDate()} de ${config.monthNames[date.getMonth()]} de ${date.getFullYear()}`;
  }

  protected getCellId(date: Date): string {
    return `${this.componentId}-c-${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
  }

  private updateLiveRegion(value: RtDatepickerValue): void {
    const fmt = this.displayFormat();
    if (!value) {
      this.liveRegionText.set('Fecha borrada');
      return;
    }

    if (this.rangeMode() && this.isDateRange(value)) {
      const s = normalizeToDate(value.start);
      const e = normalizeToDate(value.end);
      const sStr = s ? formatRtDate(s, fmt) : '...';
      const eStr = e ? formatRtDate(e, fmt) : '...';
      this.liveRegionText.set(`Rango seleccionado: ${sStr} al ${eStr}`);
    } else {
      const date = normalizeToDate(value as Date | string | number);
      if (date) this.liveRegionText.set(`Fecha seleccionada: ${formatRtDate(date, fmt)}`);
    }
  }

  protected onInputKeydown(event: KeyboardEvent): void {
    switch (event.key) {
      case 'Enter':
      case ' ':
        event.preventDefault();
        this.toggle();
        break;
      case 'ArrowDown':
        event.preventDefault();
        if (!this.isOpen()) this.open();
        break;
      case 'Escape':
        event.preventDefault();
        this.close();
        break;
      case 'Tab':
        if (this.isOpen()) this.close();
        break;
    }
  }

  protected onCalendarKeydown(event: KeyboardEvent): void {
    if (this.currentView() === 'months') {
      if (event.key === 'Escape') {
        event.preventDefault();
        this.currentView.set('days');
      }
      return;
    }

    const focused = this.focusedDate() ?? this.selectedDate() ?? new Date();

    switch (event.key) {
      case 'ArrowLeft':
        event.preventDefault();
        this.focusDate(addRtDays(focused, -1));
        break;
      case 'ArrowRight':
        event.preventDefault();
        this.focusDate(addRtDays(focused, 1));
        break;
      case 'ArrowUp':
        event.preventDefault();
        this.focusDate(addRtDays(focused, -7));
        break;
      case 'ArrowDown':
        event.preventDefault();
        this.focusDate(addRtDays(focused, 7));
        break;
      case 'Home':
        event.preventDefault();
        this.focusDate(new Date(focused.getFullYear(), focused.getMonth(), 1));
        break;
      case 'End':
        event.preventDefault();
        this.focusDate(new Date(focused.getFullYear(), focused.getMonth() + 1, 0));
        break;
      case 'PageUp':
        event.preventDefault();
        if (event.shiftKey) {
          this.focusDate(new Date(focused.getFullYear() - 1, focused.getMonth(), focused.getDate()));
        } else {
          this.focusDate(new Date(focused.getFullYear(), focused.getMonth() - 1, focused.getDate()));
        }
        break;
      case 'PageDown':
        event.preventDefault();
        if (event.shiftKey) {
          this.focusDate(new Date(focused.getFullYear() + 1, focused.getMonth(), focused.getDate()));
        } else {
          this.focusDate(new Date(focused.getFullYear(), focused.getMonth() + 1, focused.getDate()));
        }
        break;
      case 'Enter':
      case ' ': {
        event.preventDefault();
        const fd = this.focusedDate();
        if (fd && !this.isDateDisabledByRestrictions(fd)) {
          this.selectDate(fd);
        }
        break;
      }
      case 'Escape':
        event.preventDefault();
        this.close();
        break;
    }
  }

  private focusDate(date: Date): void {
    const d = this.viewDate();
    if (date.getMonth() !== d.getMonth() || date.getFullYear() !== d.getFullYear()) {
      this.viewDate.set(new Date(date.getFullYear(), date.getMonth(), 1));
    }

    this.focusedDate.set(date);

    queueMicrotask(() => {
      const targetId = this.getCellId(date);
      for (const ref of this.dayButtonElements()) {
        if (ref.nativeElement.id === targetId) {
          ref.nativeElement.focus();
          break;
        }
      }
    });
  }

  // ============================================================
  // HELPERS PRIVADOS
  // ============================================================

  private isDateRange(value: unknown): value is RtDateRange {
    return typeof value === 'object' && value !== null && ('start' in value || 'end' in value);
  }

  private normalizeValue(value: RtDatepickerValue): RtDatepickerValue {
    if (value !== null && this.isDateRange(value) && value.start === null && value.end === null) {
      return null;
    }
    return value;
  }

  private isDateDisabledByRestrictions(date: Date): boolean {
    const min = this.normalizedMinDate();
    const max = this.normalizedMaxDate();
    const disabledDays = this.disabledDaysOfWeek();
    const disabledDates = this.normalizedDisabledDates();
    const filter = this.dateFilter();

    if (min && date < min) return true;
    if (max && date > max) return true;
    if (disabledDays.includes(date.getDay())) return true;
    if (disabledDates.some((d) => isSameRtDay(date, d))) return true;
    if (filter && !filter(date)) return true;
    return false;
  }
}
