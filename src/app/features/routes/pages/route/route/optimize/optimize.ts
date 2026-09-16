import { Component, input } from '@angular/core';
import { RouteOptimize } from '../../search-route/components/RouteOptimize/route-optimize';

@Component({
  selector: 'app-optimize',
  imports: [RouteOptimize],
  templateUrl: './optimize.html',
  host: { class: 'flex flex-col flex-1 min-h-0 overflow-y-auto' },
})
export default class Optimize {
  readonly routeId = input.required<string>();

}
