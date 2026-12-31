import { Group, type Object3D } from 'three';
import type { CharacterSnapshot, SimulationSnapshot } from '../../simulation/SimulationSnapshot';
import type { SnapshotView } from '../SnapshotView';

/** Shows one player. */
export interface PlayerView extends Object3D, SnapshotView {
  dispose(): void;
}

/** Who changes the team between two matches needs another kit, so that is a new view. */
const keyOf = ({ id, team }: CharacterSnapshot): string => `${team}/${id}`;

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
    const key = keyOf(character);
    const existing = this.views.get(key);
    if (existing) return existing;
    const view = this.createView(character);
    this.views.set(key, view);
    this.add(view);
    return view;
  }

  private removeMissing({ characters }: SimulationSnapshot): void {
    const present = new Set(characters.map(keyOf));
    for (const [key, view] of this.views) {
      if (present.has(key)) continue;
      this.views.delete(key);
      this.remove(view);
      view.dispose();
    }
  }
}
