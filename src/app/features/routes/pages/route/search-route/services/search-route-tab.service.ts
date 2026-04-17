import { inject, Injectable, linkedSignal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { SearchRouteTabEnum } from '../enums/search-route-tab.enum';
import { ActivatedRoute } from '@angular/router';

@Injectable()
export class SearchRouteTabService {
  private readonly route = inject(ActivatedRoute);
  private readonly queryParamMap = toSignal(this.route.queryParamMap, {
    initialValue: this.route.snapshot.queryParamMap,
  });

  public readonly searchRouteActiveTab = linkedSignal(() => {
    const source = this.queryParamMap().get('source');

    return source === 'route-execution'
      ? SearchRouteTabEnum.Execution
      : SearchRouteTabEnum.Template;
  });

  public readonly searchRouteTab = linkedSignal({
    source: this.searchRouteActiveTab,
    computation: (tab) => tab,
  });
}
