import { add, rotate, sub, type Quat, type Transform, type Vec3 } from '../../shared/math';
import type { CharacterStateName } from '../../simulation/character/states/CharacterState';
import { PART_NAMES, type PartName, type SkeletonDefinition } from '../../simulation/ragdoll/SkeletonDefinition';
import type { CharacterSnapshot, SimulationSnapshot } from '../../simulation/SimulationSnapshot';
import { TEAMS, type Team } from '../../simulation/Team';
import { ByteReader } from './ByteReader';
import { ByteWriter } from './ByteWriter';
import {
  readAngle,
  readPosition,
  readRotation,
  readShare,
  readVelocity,
  writeAngle,
  writePosition,
  writeRotation,
  writeShare,
  writeVelocity,
} from './quantize';

/** Raise this with every change of the format. */
const FORMAT_VERSION = 4;

const STATE_CODES: Readonly<Record<CharacterStateName, number>> = {
  balanced: 0,
  jumping: 1,
  sliding: 2,
  fallen: 3,
  gettingUp: 4,
  acrobatic: 5,
};
const STATE_NAMES = Object.keys(STATE_CODES) as CharacterStateName[];
const NOBODY = 255;

/**
 * Turns the state of the match into a few hundred bytes. Of every player it sends the position of the pelvis
 * and the rotation of each part; the skeleton tells where the parts are.
 */
export class SnapshotCodec {
  constructor(private readonly skeleton: SkeletonDefinition) {}

  encode({ tick, characters, ball, score, celebrating }: SimulationSnapshot): Uint8Array<ArrayBuffer> {
    const writer = new ByteWriter();
    writer.uint8(FORMAT_VERSION);
    writer.uint32(tick);
    writer.uint8(score.home);
    writer.uint8(score.away);
    writer.uint8(celebrating ? TEAMS.indexOf(celebrating) : NOBODY);
    writePosition(writer, ball.position);
    writeRotation(writer, ball.rotation);
    writeVelocity(writer, ball.velocity);
    writeVelocity(writer, ball.spin);
    writer.uint8(characters.length);
    characters.forEach((character) => this.writeCharacter(writer, character));
    return writer.finish();
  }

  decode(bytes: Uint8Array): SimulationSnapshot {
    const reader = new ByteReader(bytes);
    const version = reader.uint8();
    if (version !== FORMAT_VERSION) throw new Error(`Server speaks format ${version}, this client ${FORMAT_VERSION}`);
    return {
      tick: reader.uint32(),
      score: { home: reader.uint8(), away: reader.uint8() },
      celebrating: teamOf(reader.uint8()),
      ball: {
        position: readPosition(reader),
        rotation: readRotation(reader),
        velocity: readVelocity(reader),
        spin: readVelocity(reader),
      },
      characters: Array.from({ length: reader.uint8() }, () => this.readCharacter(reader)),
    };
  }

  private writeCharacter(writer: ByteWriter, character: CharacterSnapshot): void {
    writer.text(character.id);
    writer.uint8(TEAMS.indexOf(character.team));
    writer.uint8(STATE_CODES[character.state]);
    writeShare(writer, character.balance);
    writeShare(writer, character.shotPower);
    writeAngle(writer, character.heading);
    writePosition(writer, character.parts[0]!.position);
    character.parts.forEach(({ rotation }) => writeRotation(writer, rotation));
  }

  private readCharacter(reader: ByteReader): CharacterSnapshot {
    return {
      id: reader.text(),
      team: teamOf(reader.uint8())!,
      state: STATE_NAMES[reader.uint8()]!,
      balance: readShare(reader),
      shotPower: readShare(reader),
      heading: readAngle(reader),
      parts: this.assemble(
        readPosition(reader),
        PART_NAMES.map(() => readRotation(reader)),
      ),
    };
  }

  /** Hangs every part on its parent, starting at the pelvis. Parents come first in `PART_NAMES`. */
  private assemble(pelvis: Vec3, rotations: readonly Quat[]): readonly Transform[] {
    const placed = new Map<PartName, Transform>();
    PART_NAMES.forEach((name, index) => {
      const { origin, joint } = this.skeleton.parts[name];
      const parent = joint && placed.get(joint.parent);
      const position = parent
        ? add(parent.position, rotate(parent.rotation, sub(origin, this.skeleton.parts[joint.parent].origin)))
        : pelvis;
      placed.set(name, { position, rotation: rotations[index]! });
    });
    return [...placed.values()];
  }
}

const teamOf = (index: number): Team | null => TEAMS[index] ?? null;
