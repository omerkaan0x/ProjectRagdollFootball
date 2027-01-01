import { createElement } from '../createElement';

export interface Choice<Value> {
  readonly value: Value;
  readonly text: string;
  readonly isPossible: boolean;
}

/** One question with a few answers side by side, of which exactly one is chosen. */
export class ChoiceGroup<Value> {
  readonly element: HTMLElement;

  constructor(
    question: string,
    choices: readonly Choice<Value>[],
    private chosen: Value,
  ) {
    const options = choices.map(({ value, text, isPossible }) => {
      const input = createElement('input', 'choice-input');
      Object.assign(input, { type: 'radio', name: question, checked: value === chosen, disabled: !isPossible });
      input.addEventListener('change', () => (this.chosen = value));
      return createElement('label', 'choice', input, createElement('span', 'choice-text', text));
    });
    const group = createElement('div', 'choice-group', ...options);
    group.setAttribute('role', 'radiogroup');
    group.setAttribute('aria-label', question);
    this.element = createElement('div', 'settings-field', createElement('span', 'settings-label', question), group);
  }

  get value(): Value {
    return this.chosen;
  }
}
