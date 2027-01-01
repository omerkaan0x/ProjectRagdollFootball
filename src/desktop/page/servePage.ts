import { net, protocol } from 'electron';
import { pathToFileURL } from 'node:url';
import { PAGE_SCHEME } from './address';
import { pageFile } from './pageFile';

/** Has to be called before Electron is ready. Gives the page the same rights as one from a web server. */
export const allowPageScheme = (): void =>
  protocol.registerSchemesAsPrivileged([
    { scheme: PAGE_SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true } },
  ]);

/** Answers the requests of the page with the files in `root`. */
export const servePage = (root: string): void =>
  protocol.handle(PAGE_SCHEME, async ({ url }) => {
    const file = pageFile(root, url);
    if (!file) return notFound();
    return net.fetch(pathToFileURL(file).href).catch(notFound);
  });

const notFound = (): Response => new Response(null, { status: 404 });
