import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RtCard } from '../../../../shared/components/rt-card/rt-card';
import { ActivityCalendar } from '../../components/activity-calendar/activity-calendar';
import { ActivityCalendarDay } from '../../models/response/analytics-report';
import { ReportsAnalyticsStore } from '../../services/reports-analytics.store';

@Component({ selector: 'app-reports-activity', standalone: true, changeDetection: ChangeDetectionStrategy.OnPush, imports: [RtCard, ActivityCalendar], templateUrl: './reports-activity.html' })
export default class ReportsActivity {
  protected readonly store = inject(ReportsAnalyticsStore);
  private readonly selectedDate = signal<string | null>(null);
  protected readonly selectedDay = computed(() => {
    const date = this.selectedDate();
    return date ? this.store.calendarResource.value()?.days.find(day => day.date === date) ?? null : null;
  });
  protected readonly activeDays = computed(() => this.store.calendarResource.value()?.days.filter(day => day.count > 0).length ?? 0);
  protected readonly busiestDay = computed(() => this.store.calendarResource.value()?.days.reduce<ActivityCalendarDay | null>((busiest, day) => !busiest || day.count > busiest.count ? day : busiest, null) ?? null);
  protected selectDay(day: ActivityCalendarDay): void { this.selectedDate.set(day.date); }
  protected formatDate(date: string): string { return new Intl.DateTimeFormat('es-BO', { dateStyle: 'long', timeZone: 'America/La_Paz' }).format(new Date(`${date}T12:00:00Z`)); }
}
