import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'app-search-route',
  imports: [],
  templateUrl: './search-route.html',
  styles: `
    :host {
      display: block;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class SearchRoute {}
