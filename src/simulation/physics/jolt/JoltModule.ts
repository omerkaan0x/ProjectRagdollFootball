import initJolt from 'jolt-physics';

export type JoltModule = typeof initJolt;

let module: Promise<JoltModule> | null = null;

/** The WASM module is stateless apart from its heap, so every world shares one instance. */
export const loadJolt = (): Promise<JoltModule> => (module ??= initJolt() as Promise<JoltModule>);
