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
    // Reemplaza este cuerpo por la implementación
    // de frequencyLabel que ya utilizabas.
    return '';
  }

  protected lastVisitLabel(lastVisitAt: Waypoint['lastVisitAt']): string {
    // Reemplaza este cuerpo por la implementación
    // de lastVisitLabel que ya utilizabas.
    return '';
  }
}
