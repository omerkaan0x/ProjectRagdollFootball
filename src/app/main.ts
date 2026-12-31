import { addModeLink } from '../presentation/ui/addModeLink';
import { startOnline } from './startOnline';
import { startPractice } from './startPractice';

const isOnline = new URLSearchParams(location.search).has('online');
const container = document.querySelector<HTMLElement>('#app')!;

const start = async (): Promise<void> => {
  addModeLink(container, isOnline ? { text: 'Tek başına dene', href: './' } : { text: 'Online oyna', href: '?online' });
  await (isOnline ? startOnline(container) : startPractice(container));
};

start().catch((error: unknown) => {
  console.error(error);
  container.textContent = 'Oyun başlatılamadı. Ayrıntılar tarayıcı konsolunda.';
});
