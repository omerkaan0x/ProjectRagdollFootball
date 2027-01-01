import koffi from 'koffi';

/** Windows wakes sleeping programs only 64 times per second, unless they ask for more. */
const WINDOWS_DEFAULT = 1000 / 64;

/** Does what the function of the same name does for the match server. Electron does not have the `node:ffi` it needs. */
export const shortenWakeInterval = (): number => {
  try {
    const timeBeginPeriod = koffi.load('winmm.dll').func('uint32_t timeBeginPeriod(uint32_t milliseconds)');
    // 0 means that it worked. Windows takes the request back by itself when the program ends.
    return timeBeginPeriod(1) === 0 ? 1 : WINDOWS_DEFAULT;
  } catch {
    return WINDOWS_DEFAULT;
  }
};
