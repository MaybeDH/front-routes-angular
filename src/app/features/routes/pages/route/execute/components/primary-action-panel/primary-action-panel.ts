import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import {
  Crosshair,
  Flag,
  LoaderCircle,
  LogOut,
  LucideAngularModule,
  MapPin,
  Navigation,
  Play,
  SkipForward,
  Wifi,
  WifiOff,
} from 'lucide-angular';
import { PrimaryBtnAction } from '../../../../../models/route-execution/execute.types';

@Component({
  selector: 'app-primary-action-panel',
  imports: [LucideAngularModule],
  templateUrl: './primary-action-panel.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PrimaryActionPanel {
  protected readonly playIcon = Play;
  protected readonly flagIcon = Flag;
  protected readonly mapPinIcon = MapPin;
  protected readonly navigationIcon = Navigation;
  protected readonly logOutIcon = LogOut;
  protected readonly loaderIcon = LoaderCircle;
  protected readonly skipIcon = SkipForward;
  protected readonly crosshairIcon = Crosshair;
  protected readonly wifiIcon = Wifi;
  protected readonly wifiOffIcon = WifiOff;

  readonly action = input.required<PrimaryBtnAction>();
  readonly disabled = input.required<boolean>();
  readonly ariaLabel = input.required<string>();
  readonly btnClasses = input.required<string>();
  readonly isStarting = input.required<boolean>();
  readonly showPulse = input.required<boolean>();
  readonly countdownLabel = input.required<string>();
  readonly isAutomatic = input.required<boolean>();
  readonly isMoving = input.required<boolean>();
  readonly validationRadiusMeters = input.required<number>();

  // Línea de estado inferior
  readonly showBottomStatus = input.required<boolean>();
  readonly showCountdownStatus = input.required<boolean>();
  readonly hasGps = input.required<boolean>();
  readonly socketConnected = input.required<boolean>();
  readonly isProcessing = input.required<boolean>();
  readonly operationLabel = input.required<string>();

  readonly primaryAction = output<void>();
}
