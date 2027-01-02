import { pack } from '../../src/desktop/service/wire.ts';

// Stands in for the service in a program of its own: sends back what it gets, as text and as bytes.
process.on('message', ({ visit, text = '' }: { visit: number; text?: string }) => {
  process.send!(pack({ type: 'data', visit, data: text }));
  process.send!(pack({ type: 'data', visit, data: new Uint8Array([0, 1, 2, 255]).subarray(1) }));
});
process.on('disconnect', () => process.exit());
