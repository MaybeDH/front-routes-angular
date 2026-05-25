import { Component, input } from '@angular/core';
import { RouteOptimize } from '../../search-route/components/RouteOptimize/route-optimize';

@Component({
  selector: 'app-optimize',
  imports: [RouteOptimize],
  templateUrl: './optimize.html',
})
export default class Optimize {
  readonly routeId = input.required<string>();

}
