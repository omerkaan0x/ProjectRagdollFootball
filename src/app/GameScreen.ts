import type { GameConfig } from '../config/GameConfig';
import type { EmoteChoice } from '../input/EmotePicker';
import type { LookDelta } from '../input/KeyboardMouseInput';
import { CameraRig } from '../presentation/CameraRig';
import { loadModel } from '../presentation/loadModel';
import type { SnapshotView } from '../presentation/SnapshotView';
import { Stage } from '../presentation/Stage';
import { EmoteWheel } from '../presentation/ui/emotes/EmoteWheel';
import { Hud, type ControlHint } from '../presentation/ui/Hud';
import { clockText } from '../presentation/ui/room/roomTexts';
import { BallView } from '../presentation/views/BallView';
import { CharacterView } from '../presentation/views/CharacterView';
import { ColliderView } from '../presentation/views/ColliderView';
import { GrassSprayView } from '../presentation/views/GrassSprayView';
import { joinParts, type Paint } from '../presentation/views/joinParts';
import { NameTagView } from '../presentation/views/NameTagView';
import { PitchView } from '../presentation/views/PitchView';
import { SquadView } from '../presentation/views/SquadView';
import { ZERO } from '../shared/math';
import { footballerSkeleton } from '../simulation/ragdoll/footballerSkeleton';
import type { SimulationSnapshot } from '../simulation/SimulationSnapshot';
import { TEAMS, type Team } from '../simulation/Team';

/** The model already wears the home kit. */
const KITS: Readonly<Record<Team, Paint>> = {
  home: {},
  away: { KitPrimary: 0xf2c230, KitAccent: 0x1d1d1d },
};

export interface NamedPlayer {
  readonly id: string;
  readonly name: string;
}

/** Everything the player sees, no matter whether the match runs here or on a server. */
export class GameScreen {
  private readonly camera: CameraRig;
  private playerId: string | null = null;
  private isFacingPlayerWay = false;
  private kickOffs = 0;

  private constructor(
    private readonly stage: Stage,
    private readonly hud: Hud,
    private readonly emoteWheel: EmoteWheel,
    private readonly views: readonly SnapshotView[],
    private readonly colliders: SquadView,
    private readonly names: Map<string, string>,
  ) {
    this.camera = new CameraRig(stage.camera);
    this.camera.follow(ZERO, 0);
  }

  static async create(
    container: HTMLElement,
    config: GameConfig,
    extraControls: readonly ControlHint[] = [],
  ): Promise<GameScreen> {
    const footballer = await loadModel('models/characters/footballer/footballer.glb');
    const models = { home: joinParts(footballer, KITS.home), away: joinParts(footballer, KITS.away) };
    const createPlayer = (id: string, team: Team) => new CharacterView(id, models[team], footballerSkeleton);
    const stage = new Stage(container);
    const squad = new SquadView(({ id, team }) => createPlayer(id, team));
    const colliders = new SquadView(({ id }) => new ColliderView(id, footballerSkeleton));
    colliders.visible = false;
    const names = new Map<string, string>();
    const nameTags = new SquadView(({ id }) => new NameTagView(id, (playerId) => names.get(playerId)));
    const ball = new BallView(config.ball.radius);
    const spray = new GrassSprayView();
    stage.scene.add(new PitchView(config.pitch), squad, colliders, ball, spray, nameTags);
    const hud = new Hud(container, extraControls);
    const views = [squad, colliders, ball, spray, nameTags, hud];
    const screen = new GameScreen(stage, hud, new EmoteWheel(container), views, colliders, names);
    // They never play, but whoever appears later looks like them.
    await stage.warmUp(TEAMS.flatMap((team) => [createPlayer(team, team), new NameTagView(team, () => team)]));
    return screen;
  }

  get canvas(): HTMLCanvasElement {
    return this.stage.canvas;
  }

  /** Where the camera looks, which is also where the player aims. */
  get aimYaw(): number {
    return this.camera.yaw;
  }

  /** The player this screen belongs to, or `null` to only look on. */
  follow(playerId: string | null): void {
    this.playerId = playerId;
    this.hud.follow(playerId);
    this.isFacingPlayerWay = false;
  }

  /** Shows these names over the heads. Who never had one stays without. */
  setNames(players: readonly NamedPlayer[]): void {
    this.names.clear();
    players.forEach(({ id, name }) => this.names.set(id, name));
  }

  /** Shows how to get the mouse back to the game while it does not turn the camera. */
  askForMouse(isMissing: boolean): void {
    this.hud.askForMouse(isMissing);
  }

  /** Shows the menu of emotes, or hides it when there is no choice to make. */
  showEmotes(choice: EmoteChoice | null): void {
    if (choice) this.emoteWheel.show(choice.selected);
    else this.emoteWheel.hide();
  }

  /** Seconds until the match is over, or `null` if it has no time limit. */
  showTime(timeLeft: number | null): void {
    this.hud.showTime(timeLeft === null ? '' : clockText(timeLeft));
  }

  toggleControls(): void {
    this.hud.toggleControls();
  }

  toggleColliders(): void {
    this.colliders.visible = !this.colliders.visible;
  }

  render(snapshot: SimulationSnapshot | null, look: LookDelta, frameTime: number): void {
    this.camera.turn(look.yaw, look.pitch);
    if (snapshot) {
      this.views.forEach((view) => view.update(snapshot));
      this.moveCamera(snapshot, frameTime);
    }
    this.stage.render();
  }

  /** At a kick-off the camera goes with the player at once instead of flying across the pitch. */
  private moveCamera({ characters, kickOffs }: SimulationSnapshot, frameTime: number): void {
    if (kickOffs !== this.kickOffs) this.isFacingPlayerWay = false;
    this.kickOffs = kickOffs;
    const player = characters.find(({ id }) => id === this.playerId);
    if (!player) return;
    if (!this.isFacingPlayerWay) this.camera.lookAlong(player.heading);
    this.isFacingPlayerWay = true;
    this.camera.follow(player.parts[0]!.position, frameTime);
  }
}
