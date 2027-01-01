import { addModeLink } from '../presentation/ui/addModeLink';
import { DESKTOP_SCHEME } from '../shared/desktopPage';
import { startOnline } from './startOnline';
import { startPractice } from './startPractice';

const isOnline = new URLSearchParams(location.search).has('online');
/** The exe cannot reach a match server yet, so it only has the practice mode. */
const isDesktop = location.protocol === `${DESKTOP_SCHEME}:`;
const container = document.querySelector<HTMLElement>('#app')!;

const start = async (): Promise<void> => {
  if (!isDesktop) addModeLink(container, isOnline ? { text: 'Tek başına dene', href: './' } : { text: 'Online oyna', href: '?online' });
  await (isOnline ? startOnline(container) : startPractice(container));
};

start().catch((error: unknown) => {
  console.error(error);
  container.textContent = 'Oyun başlatılamadı. Ayrıntılar tarayıcı konsolunda.';
});
