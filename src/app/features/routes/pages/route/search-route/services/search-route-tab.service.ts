import { Injectable, signal } from '@angular/core';
import { SearchRouteTabEnum } from '../enums/search-route-tab.enum';

@Injectable()
export class SearchRouteTabService {
  public searchRouteTab = signal<SearchRouteTabEnum>(SearchRouteTabEnum.Template);
}
