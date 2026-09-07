import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

import {
  EllipsisVertical,
  History,
  LucideAngularModule,
  MapPin,
  MapPinned,
  Phone,
  Repeat,
  SquarePen,
  Trash2,
} from 'lucide-angular';

import { Waypoint } from '../../../../../models/waypoint/waypoint.model';

const FREQUENCY_LABEL: Record<string, string> = {
  daily: 'Diaria',
  weekly: 'Semanal',
  biweekly: 'Quincenal',
  monthly: 'Mensual',
};

@Component({
  selector: 'app-waypoint-geography-popup',
  imports: [LucideAngularModule],
  templateUrl: './waypoint-geography-popup.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WaypointGeographyPopup {
  readonly waypoint = input.required<Waypoint>();

  readonly edit = output<void>();
  readonly remove = output<void>();
  readonly history = output<void>();
  readonly locate = output<void>();

  protected readonly EllipsisVertical = EllipsisVertical;
  protected readonly SquarePen = SquarePen;
  protected readonly Trash2 = Trash2;
  protected readonly MapPin = MapPin;
  protected readonly Phone = Phone;
  protected readonly Repeat = Repeat;
  protected readonly MapPinned = MapPinned;
  protected readonly History = History;
  showOptions = false;

  protected frequencyLabel(frequency: Waypoint['visitFrequency']): string {
    if (!frequency) return '';
    return FREQUENCY_LABEL[frequency] ?? frequency;
  }

  protected lastVisitLabel(lastVisitAt: Waypoint['lastVisitAt']): string {
    if (!lastVisitAt) return 'Sin visitas aún';

    const date = new Date(lastVisitAt);
    const days = Math.floor((Date.now() - date.getTime()) / 86_400_000);

    if (days <= 0) return 'Hoy';
    if (days === 1) return 'Ayer';
    if (days < 7) return `Hace ${days} días`;
    if (days < 30) return `Hace ${Math.floor(days / 7)} sem`;

    return date.toLocaleDateString('es-BO', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
  }
}
