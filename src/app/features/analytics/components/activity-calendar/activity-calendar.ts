import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { ActivityCalendarDay } from '../../models/response/analytics-report';
import { RtTooltipDirective } from '../../../../shared/components/rt-tooltip/rt-tooltip.directive';

@Component({ selector: 'app-activity-calendar', standalone: true, changeDetection: ChangeDetectionStrategy.OnPush, imports: [RtTooltipDirective], templateUrl: './activity-calendar.html' })
export class ActivityCalendar {
  readonly days = input.required<ActivityCalendarDay[]>();
  readonly daySelected = output<ActivityCalendarDay>();
  readonly activeDays = computed(() => this.days().filter(day => day.count > 0).length);
  readonly busiestDay = computed(() => this.days().reduce<ActivityCalendarDay | null>((busiest, day) => !busiest || day.count > busiest.count ? day : busiest, null));

  barHeight(day: ActivityCalendarDay): number { return day.count === 0 ? 2 : Math.max(6, Math.round(day.count / Math.max(1, this.busiestDay()?.count ?? 1) * 144)); }
  formatDate(date: string): string { return new Intl.DateTimeFormat('es-BO', { day: 'numeric', month: 'short', timeZone: 'America/La_Paz' }).format(new Date(`${date}T12:00:00Z`)); }
  dayDescription(day: ActivityCalendarDay): string { return `${this.formatDate(day.date)}: se registraron ${day.count} acciones.`; }
  selectDay(day: ActivityCalendarDay): void { this.daySelected.emit(day); }
}
