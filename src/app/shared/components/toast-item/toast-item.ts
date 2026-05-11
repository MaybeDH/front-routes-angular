import { NgClass } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { LucideAngularModule, CircleCheck, CircleX, TriangleAlert, Info, X, ClosedCaption, LucideIconData } from 'lucide-angular';

import { Toast, ToastType } from '../../../core/models/toasts';
interface ToastTypeConfig {
  container: string;
  iconBg: string;
  iconClass: string;
  icon: LucideIconData;
}

const TOAST_CONFIG: Record<ToastType, ToastTypeConfig> = {
  success: {
    container: 'border-green-500',
    iconBg:    'bg-green-100',
    iconClass: 'text-green-600',
    icon:      CircleCheck,
  },
  error: {
    container: 'border-red-500',
    iconBg:    'bg-red-100',
    iconClass: 'text-red-600',
    icon:      CircleX,
  },
  warning: {
    container: 'border-yellow-500',
    iconBg:    'bg-yellow-100',
    iconClass: 'text-yellow-600',
    icon:      TriangleAlert,
  },
  info: {
    container: 'border-blue-500',
    iconBg:    'bg-blue-100',
    iconClass: 'text-blue-600',
    icon:      Info,
  },
};
const CloseIcon = X;
@Component({
  selector: 'rt-toast-item',
  imports: [NgClass, LucideAngularModule],
  templateUrl: './toast-item.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ToastItem {
  // #region Inputs / Outputs

  readonly toast = input.required<Toast>();
  readonly dismissed = output<string>();

  // #endregion

  // #region State

  readonly expanded = signal(false);
  readonly closeIcon = CloseIcon;

  // #endregion

  // #region Computed

  readonly config = computed(() => TOAST_CONFIG[this.toast().type]);

  readonly isExpandable = computed(() => !!this.toast().description);

  readonly showDescription = computed(() =>
    this.isExpandable() && this.expanded()
  );

  // #endregion

  // #region Actions

  toggle(): void {
    if (this.isExpandable()) {
      this.expanded.update(v => !v);
    }
  }

  dismiss(): void {
    this.dismissed.emit(this.toast().id);
  }

  // #endregion
}
