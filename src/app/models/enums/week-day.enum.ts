export enum WeekDay {
  SUNDAY = 'sunday',
  MONDAY = 'monday',
  TUESDAY = 'tuesday',
  WEDNESDAY = 'wednesday',
  THURSDAY = 'thursday',
  FRIDAY = 'friday',
  SATURDAY = 'saturday',
}

export const WeekDayLabels: Record<WeekDay, string> = {
  [WeekDay.SUNDAY]: 'Domingo',
  [WeekDay.MONDAY]: 'Lunes',
  [WeekDay.TUESDAY]: 'Martes',
  [WeekDay.WEDNESDAY]: 'Miércoles',
  [WeekDay.THURSDAY]: 'Jueves',
  [WeekDay.FRIDAY]: 'Viernes',
  [WeekDay.SATURDAY]: 'Sábado',
};

export interface WeekDayFilterOption {
  value: WeekDay;
  label: string;
}
