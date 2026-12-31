/** The part of `node:ffi` that is needed here. Older versions of Node do not have it. */
interface NativeCalls {
  dlopen(
    library: string,
    functions: { readonly timeBeginPeriod: { readonly arguments: readonly string[]; readonly return: string } },
  ): { readonly functions: { timeBeginPeriod(milliseconds: number): number } };
}

/** Windows wakes sleeping programs only 64 times per second, unless they ask for more. */
const WINDOWS_DEFAULT = 1000 / 64;

/** Milliseconds between the moments at which the system wakes this program from a `setTimeout`, made as short as possible. */
export const shortenWakeInterval = (): number =>
  process.platform !== 'win32' || askWindowsForMilliseconds() ? 1 : WINDOWS_DEFAULT;

const askWindowsForMilliseconds = (): boolean => {
  try {
    const native = process.getBuiltinModule('node:ffi' as 'node:os') as unknown as NativeCalls | undefined;
    const library = native?.dlopen('winmm.dll', { timeBeginPeriod: { arguments: ['uint32'], return: 'uint32' } });
    // 0 means that it worked. Windows takes the request back by itself when the program ends.
    return library?.functions.timeBeginPeriod(1) === 0;
  } catch {
    return false;
  }
};
