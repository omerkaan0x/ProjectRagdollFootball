import type { EmoteName } from '../../emotes/Emote';
import type { EmoteAct } from '../../emotes/EmoteController';
import type { EmoteMotion } from '../emotes/EmoteMotion';
import type { MotionFrame } from '../MotionFrame';
import type { MotionContext, MotionLayer } from '../MotionLayer';

/** Hands the body over to the motion of the current emote. */
export class EmoteLayer implements MotionLayer {
  constructor(
    private readonly motions: Readonly<Record<EmoteName, EmoteMotion>>,
    private readonly emotes: { readonly act: EmoteAct | null },
  ) {}

  apply(frame: MotionFrame, context: MotionContext): void {
    const { act } = this.emotes;
    if (act) this.motions[act.name].apply(frame, act.time, context);
  }
}
