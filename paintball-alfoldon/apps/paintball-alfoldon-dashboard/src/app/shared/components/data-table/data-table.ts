import { Component, input } from '@angular/core';

export interface Column {
  label: string;
  /** Jobbra igazított szám oszlop. */
  num?: boolean;
}

/**
 * Kártya egy táblázattal: a fejléc a {@code columns}-ból jön, a sorokat (`<tr>`) az oldal adja át.
 * Ha a {@code rows} 0, maga írja ki a betöltés / üres szöveget.
 */
@Component({
  selector: 'app-data-table',
  templateUrl: './data-table.html',
})
export class DataTable {
  readonly label = input.required<string>();
  readonly columns = input.required<Column[]>();
  readonly rows = input.required<number>();
  readonly loading = input(false);
  readonly emptyText = input('Nincs megjeleníthető adat.');
  readonly minWidth = input(560);
}
