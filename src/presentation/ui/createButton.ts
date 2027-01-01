import { createElement } from './createElement';

/** Never sends a form. */
export const createButton = (className: string, text: string, onClick: () => void): HTMLButtonElement => {
  const button = createElement('button', className, text);
  button.type = 'button';
  button.addEventListener('click', onClick);
  return button;
};
