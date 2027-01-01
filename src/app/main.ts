import { createNetworkTuning } from '../config/NetworkTuning';
import { addModeLink } from '../presentation/ui/addModeLink';
import '../shared/DesktopBridge';
import { createDesktopPlatform } from './platform/desktopPlatform';
import { createWebPlatform } from './platform/webPlatform';
import { startOnline } from './startOnline';
import { startPractice } from './startPractice';

const isOnline = new URLSearchParams(location.search).has('online');
const container = document.querySelector<HTMLElement>('#app')!;

const platform = window.desktop ? createDesktopPlatform(window.desktop) : createWebPlatform(createNetworkTuning().path);

const start = async (): Promise<void> => {
  addModeLink(container, isOnline ? { text: 'Tek başına dene', href: './' } : { text: 'Online oyna', href: '?online' });
  await (isOnline ? startOnline(container, platform) : startPractice(container));
};

start().catch((error: unknown) => {
  console.error(error);
  container.textContent = 'Oyun başlatılamadı. Ayrıntılar tarayıcı konsolunda.';
});
