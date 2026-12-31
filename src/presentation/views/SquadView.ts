import { Group, type Object3D } from 'three';
import type { CharacterSnapshot, SimulationSnapshot } from '../../simulation/SimulationSnapshot';
import type { SnapshotView } from '../SnapshotView';

/** Shows one player. */
export interface PlayerView extends Object3D, SnapshotView {
  dispose(): void;
}

/** Keeps one view for every player in the match, also when players join or leave. */
export class SquadView extends Group implements SnapshotView {
  private readonly views = new Map<string, PlayerView>();

  constructor(private readonly createView: (character: CharacterSnapshot) => PlayerView) {
    super();
  }

  update(snapshot: SimulationSnapshot): void {
    if (!this.visible) return;
    this.removeMissing(snapshot);
    for (const character of snapshot.characters) this.viewOf(character).update(snapshot);
  }

  private viewOf(character: CharacterSnapshot): PlayerView {
    const existing = this.views.get(character.id);
    if (existing) return existing;
    const view = this.createView(character);
    this.views.set(character.id, view);
    this.add(view);
    return view;
  }

  private removeMissing({ characters }: SimulationSnapshot): void {
    for (const [id, view] of this.views) {
      if (characters.some((character) => character.id === id)) continue;
      this.views.delete(id);
      this.remove(view);
      view.dispose();
    }
  }
}
