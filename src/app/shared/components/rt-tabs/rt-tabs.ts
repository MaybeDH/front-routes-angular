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
  templateUrl: './rt-tabs.html',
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
