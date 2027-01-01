import { net, protocol } from 'electron';
import { pathToFileURL } from 'node:url';
import { DESKTOP_SCHEME } from '../shared/desktopPage';
import { pageFile } from './pageFile';

/** Has to be called before Electron is ready. Gives the page the same rights as one from a web server. */
export const allowPageScheme = (): void =>
  protocol.registerSchemesAsPrivileged([
    { scheme: DESKTOP_SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true } },
  ]);

/** Answers the requests of the page with the files in `root`. */
export const servePage = (root: string): void =>
  protocol.handle(DESKTOP_SCHEME, async ({ url }) => {
    const file = pageFile(root, url);
    if (!file) return notFound();
    return net.fetch(pathToFileURL(file).href).catch(notFound);
  });

const notFound = (): Response => new Response(null, { status: 404 });
