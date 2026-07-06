import { Pipe, PipeTransform } from '@angular/core';

const FREQUENCY_LABELS: Record<string, string> = {
  daily: 'Diaria',
  weekly: 'Semanal',
  biweekly: 'Quincenal',
  monthly: 'Mensual',
  quarterly: 'Trimestral',
  yearly: 'Anual',
};

@Pipe({ name: 'visitFrequency' })
export class VisitFrequencyPipe implements PipeTransform {
  transform(value: string | null | undefined): string {
    if (!value) return 'Sin definir';
    return FREQUENCY_LABELS[value] ?? value;
  }
}