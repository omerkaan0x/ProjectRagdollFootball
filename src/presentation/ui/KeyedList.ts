import { createElement } from './createElement';

export interface ListRow<Item> {
  readonly element: HTMLElement;
  update(item: Item): void;
}

/** A list whose rows stay the same elements while it changes, so that no click is lost. */
export class KeyedList<Item> {
  readonly element: HTMLElement;
  private readonly rows = new Map<string, ListRow<Item>>();

  constructor(
    className: string,
    private readonly keyOf: (item: Item) => string,
    private readonly createRow: (item: Item) => ListRow<Item>,
  ) {
    this.element = createElement('ul', className);
  }

  /** New items come last. */
  update(items: readonly Item[]): void {
    const keys = new Set(items.map(this.keyOf));
    for (const [key, { element }] of this.rows) {
      if (keys.has(key)) continue;
      element.remove();
      this.rows.delete(key);
    }
    for (const item of items) this.rowOf(item).update(item);
  }

  private rowOf(item: Item): ListRow<Item> {
    const key = this.keyOf(item);
    const known = this.rows.get(key);
    if (known) return known;
    const row = this.createRow(item);
    this.rows.set(key, row);
    this.element.append(row.element);
    return row;
  }
}
