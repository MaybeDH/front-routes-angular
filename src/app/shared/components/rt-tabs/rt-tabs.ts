import {
  Component,
  ChangeDetectionStrategy,
  input,
  output,
  signal,
} from '@angular/core';

export interface RtTab {
  id: string;
  label: string;
}

@Component({
  selector: 'rt-tabs',
  standalone: true,
  template: `
    <div class="rt-tabs" role="tablist" aria-orientation="horizontal" (keydown)="onKeydown($event)">
      @for (tab of tabs(); track tab.id) {
        <button
          class="rt-tabs__tab"
          [class.rt-tabs__tab--active]="activeTab() === tab.id"
          role="tab"
          [attr.aria-selected]="activeTab() === tab.id"
          [attr.tabindex]="activeTab() === tab.id ? 0 : -1"
          [id]="'rt-tab-' + tab.id"
          (click)="selectTab(tab.id)"
          type="button"
        >
          {{ tab.label }}
        </button>
      }
    </div>
  `,
  styleUrl: './rt-tabs.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RtTabs {
  readonly tabs = input.required<RtTab[]>();
  readonly activeTab = input<string>('');
  readonly tabChange = output<string>();

  selectTab(tabId: string): void {
    this.tabChange.emit(tabId);
  }

  protected onKeydown(event: KeyboardEvent): void {
    const tabsList = this.tabs();
    const currentIndex = tabsList.findIndex(t => t.id === this.activeTab());
    let newIndex = currentIndex;

    if (event.key === 'ArrowRight') {
      newIndex = (currentIndex + 1) % tabsList.length;
      event.preventDefault();
    } else if (event.key === 'ArrowLeft') {
      newIndex = (currentIndex - 1 + tabsList.length) % tabsList.length;
      event.preventDefault();
    } else if (event.key === 'Home') {
      newIndex = 0;
      event.preventDefault();
    } else if (event.key === 'End') {
      newIndex = tabsList.length - 1;
      event.preventDefault();
    } else {
      return;
    }

    this.selectTab(tabsList[newIndex].id);
    const tabElement = document.getElementById(`rt-tab-${tabsList[newIndex].id}`);
    tabElement?.focus();
  }
}
