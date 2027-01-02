import { spawn, type ChildProcess } from 'node:child_process';
import type { OpenService } from './ServiceClient';
import { unpack, type OnWire } from './wire';

export interface ServiceFiles {
  /** Node itself. */
  readonly node: string;
  readonly program: string;
  /** With which the game was started. */
  readonly args: readonly string[];
}

/**
 * Runs the service as a program of its own. It needs Node instead of Electron: only Node can call Steam's library without
 * an add-on, and Windows refuses add-ons that nobody has signed on many computers.
 */
export const spawnService =
  ({ node, program, args }: ServiceFiles): OpenService =>
  (onMessage, onEnd) => {
    const end = (reason: unknown): void => {
      console.error('The service has ended:', reason);
      onEnd();
    };
    let child: ChildProcess;
    try {
      child = spawn(node, ['--disable-warning=ExperimentalWarning', program, ...args], {
        stdio: ['ignore', 'inherit', 'inherit', 'ipc'],
        windowsHide: true,
        env: withoutNodeOptions(process.env),
      });
    } catch (error) {
      // Not before the caller has its answer.
      setImmediate(end, error);
      return { send: () => undefined, release: () => undefined };
    }
    child.on('message', (message) => onMessage(unpack(message as OnWire)));
    child.on('error', end);
    child.on('exit', (code) => end(`exit code ${code}`));
    return {
      send: (message) => {
        if (child.connected) child.send(message);
      },
      release: () => {
        if (child.connected) child.disconnect();
      },
    };
  };

/** They are meant for the player's own programs, and could keep the service from starting. */
const withoutNodeOptions = ({ NODE_OPTIONS: _options, ...env }: NodeJS.ProcessEnv): NodeJS.ProcessEnv => env;
