import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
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
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  public readonly searchRouteTabService = inject(SearchRouteTabService);
  public readonly SearchRouteTabEnum = SearchRouteTabEnum;

  public isExecutionSelected(): boolean {
    return this.searchRouteTabService.searchRouteTab() === SearchRouteTabEnum.Execution;
  }

  public onTabToggle(checked: boolean): void {
    // El estado del tab se deriva de query params en el servicio.
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: checked ? { source: 'route-execution' } : { source: null },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }
}
