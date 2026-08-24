import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { Crosshair, DoorClosedLocked, LoaderCircle, LucideAngularModule, SkipBackIcon } from 'lucide-angular';
import { StatusSelector } from '../status-selector/status-selector';
import { ExecuteSessionStop } from '../../../../../models/route-execution/dtos/response/execute-session';
import { StatusSelectorState } from '../../../../../models/route-execution/enums/route-status.enum';
import { VisitStatus } from '../../../../../models/visit/visit.model';
import { PrimaryBtnAction } from '../../../../../models/route-execution/execute.types';

@Component({
  selector: 'app-active-stop-panel',
  imports: [LucideAngularModule, StatusSelector],
  templateUrl: './active-stop-panel.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ActiveStopPanel {
  protected readonly crosshairIcon = Crosshair;
  protected readonly skipIcon = SkipBackIcon;
  protected readonly doorClosedLocked = DoorClosedLocked;
  protected readonly loaderIcon = LoaderCircle;

  readonly action = input.required<PrimaryBtnAction>();
  readonly stop = input.required<ExecuteSessionStop>();
  readonly isWithinRadius = input.required<boolean>();
  readonly distanceLabel = input.required<string>();
  readonly validationRadiusMeters = input.required<number>();
  readonly isArrived = input.required<boolean>();
  readonly isAutomatic = input.required<boolean>();
  readonly showSelectorPanel = input.required<boolean>();
  readonly departureReady = input.required<boolean>();
  readonly statusSelectorState = input.required<StatusSelectorState>();
  readonly failureReasonDraft = input.required<string>();
  readonly isProcessing = input.required<boolean>();
  readonly operationLabel = input.required<string>();

  readonly showStatusSelector = output<void>();
  readonly confirmStatus = output<VisitStatus>();
  readonly confirmFailedOther = output<void>();
  readonly dismissSelector = output<void>();
  readonly failureReasonChange = output<string>();
  readonly skip = output<void>();
  readonly confirm = output<VisitStatus>();

}
