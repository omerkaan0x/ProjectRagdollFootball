import './modeLink.css';

export interface ModeLink {
  readonly text: string;
  readonly href: string;
}

/** The way from one game mode to the other. */
export const addModeLink = (container: HTMLElement, { text, href }: ModeLink): void => {
  const link = document.createElement('a');
  link.className = 'mode-link';
  link.textContent = text;
  link.href = href;
  container.append(link);
};
