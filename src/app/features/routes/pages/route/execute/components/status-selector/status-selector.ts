import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  effect,
  ElementRef,
  inject,
  Injector,
  input,
  output,
  ViewChild,
} from '@angular/core';
import { CircleAlert, CircleCheckBig, DoorClosed, LucideAngularModule } from 'lucide-angular';
import { StatusSelectorState } from '../../../../../models/route-execution/enums/route-status.enum';
import { VisitStatus } from '../../../../../models/visit/visit.model';

@Component({
  selector: 'app-status-selector',
  imports: [LucideAngularModule],
  templateUrl: './status-selector.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StatusSelector {
  protected readonly circleAlertIcon = CircleAlert;
  protected readonly circleCheckIcon = CircleCheckBig;
  protected readonly doorClosedIcon = DoorClosed;

  private readonly injector = inject(Injector);

  readonly state = input.required<StatusSelectorState>();
  readonly isAutomatic = input.required<boolean>();
  readonly isArrived = input.required<boolean>();
  readonly departureReady = input.required<boolean>();
  readonly failureReasonDraft = input.required<string>();
  readonly isProcessing = input.required<boolean>();

  readonly show = output<void>();
  readonly confirm = output<VisitStatus>();
  readonly confirmOther = output<void>();
  readonly dismiss = output<void>();
  readonly failureReasonChange = output<string>();

  @ViewChild('failedOtherTextarea') failedOtherTextarea?: ElementRef<HTMLTextAreaElement>;

  constructor() {
    // Reubicado desde execute.ts: al aparecer el input de "otro motivo",
    // hacer scroll hasta él tras el render. La expansión del bottom-sheet
    // sigue en el componente padre (execute.ts), que es quien lo controla.
    effect(() => {
      if (this.state() !== 'failed_other_input') return;
      afterNextRender(
        () => {
          this.failedOtherTextarea?.nativeElement?.scrollIntoView({
            behavior: 'smooth',
            block: 'center',
          });
        },
        { injector: this.injector },
      );
    });
  }

  protected onFailureReasonInput(value: string): void {
    this.failureReasonChange.emit(value);
  }
}
