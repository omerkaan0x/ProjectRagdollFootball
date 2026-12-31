import './notice.css';

/** A short message above the match, for example while the connection is lost. */
export class Notice {
  private readonly element = document.createElement('div');

  constructor(container: HTMLElement) {
    this.element.className = 'notice';
    this.element.setAttribute('role', 'status');
    container.append(this.element);
  }

  /** An empty text hides the notice. */
  show(text: string): void {
    if (this.element.textContent !== text) this.element.textContent = text;
  }
}
