import { Component, input } from '@angular/core';

@Component({
  selector: 'app-nav-icon',
  templateUrl: './nav-icon.html',
  host: { style: 'display: inline-flex' },
})
export class NavIcon {
  readonly name = input.required<string>();
}
