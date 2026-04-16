import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { SearchRouteTabEnum } from '../../enums/search-route-tab.enum';
import { SearchRouteTabService } from '../../services/search-route-tab.service';

@Component({
  selector: 'search-route-tab',
  imports: [],
  templateUrl: './search-route-tab.html',
  styles: `
    :host {
      display: block;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SearchRouteTab {
  public readonly searchRouteTabService = inject(SearchRouteTabService);
  public readonly SearchRouteTabEnum = SearchRouteTabEnum;

  public isExecutionSelected(): boolean {
    return this.searchRouteTabService.searchRouteTab() === SearchRouteTabEnum.Execution;
  }

  public onTabToggle(checked: boolean): void {
    this.searchRouteTabService.searchRouteTab.set(
      checked ? SearchRouteTabEnum.Execution : SearchRouteTabEnum.Template,
    );
  }
}
