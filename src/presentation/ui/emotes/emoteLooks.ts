import type { EmoteName } from '../../../simulation/character/emotes/Emote';

interface EmoteLook {
  readonly label: string;
  /** Lines of a stick figure on a field of 48 by 48, as an SVG path. */
  readonly figure: string;
  /** Middle of its head. */
  readonly head: readonly [x: number, y: number];
}

export const EMOTE_LOOKS: Readonly<Record<EmoteName, EmoteLook>> = {
  worm: { label: 'Solucan', figure: 'M33 36 Q20 40 14 27 L17 10 M33 36 L27 42 L39 42', head: [39, 33] },
  backflip: { label: 'Backflip', figure: 'M21 32 Q14 22 22 17 L31 22 L27 12 M19 27 L28 25 M36 34 A17 17 0 0 0 38 14 M34 17 L38 13 L42 17', head: [25, 37] },
  ropePull: { label: 'Halat dansı', figure: 'M17 16 L27 30 L22 43 M27 30 L29 43 M18 18 L13 27 L26 28', head: [14, 9] },
  shadowBoxing: { label: 'Gölge boksu', figure: 'M20 15 L20 29 L29 35 L29 44 M20 29 L14 36 L9 44 M20 17 L43 15 M20 17 L15 24 L24 20', head: [21, 9] },
};
