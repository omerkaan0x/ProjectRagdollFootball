import { join, sep } from 'node:path';

/** The file behind an address of the page, or `null` when the address leads out of `root`. */
export const pageFile = (root: string, address: string): string | null => {
  const path = decodedPath(address);
  if (path === null) return null;
  const file = join(root, path.endsWith('/') ? `${path}index.html` : path);
  return file.startsWith(root + sep) ? file : null;
};

const decodedPath = (address: string): string | null => {
  try {
    return decodeURIComponent(new URL(address).pathname);
  } catch {
    return null;
  }
};
