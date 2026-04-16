import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { SearchRouteTemplate } from './pages/search-route-template/search-route-template';
import { SearchRouteExecution } from './pages/search-route-execution/search-route-execution';
import { SearchRouteTabEnum } from './enums/search-route-tab.enum';
import { SearchRouteTabService } from './services/search-route-tab.service';

@Component({
  selector: 'search-route',
  imports: [SearchRouteTemplate, SearchRouteExecution],
  templateUrl: './search-route.html',
  host: {
    class: 'flex flex-col flex-1 min-h-0 overflow-y-auto px-rt-md sm:px-rt-lg lg:px-rt-xl pt-rt-md',
  },
  providers: [SearchRouteTabService],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class SearchRoute {
  public readonly searchRouteTabService = inject(SearchRouteTabService);
  public readonly SearchRouteTabEnum = SearchRouteTabEnum;
}
