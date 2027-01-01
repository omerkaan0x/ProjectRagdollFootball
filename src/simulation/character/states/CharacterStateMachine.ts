import type { PlayerCommand } from '../../PlayerCommand';
import type { CharacterState, CharacterStateName, StateContext } from './CharacterState';

export class CharacterStateMachine {
  private active: CharacterState;

  constructor(
    private readonly states: Readonly<Record<CharacterStateName, CharacterState>>,
    initial: CharacterStateName,
  ) {
    this.active = states[initial];
  }

  get current(): CharacterState {
    return this.active;
  }

  update(context: StateContext, command: PlayerCommand, dt: number): void {
    const next = this.active.update(context, command, dt);
    if (next === this.active.name) return;
    const previous = this.active;
    previous.exit?.();
    this.active = this.states[next];
    this.active.enter(context, previous.name, command);
  }
}
