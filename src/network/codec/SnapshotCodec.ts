import type { CharacterStateName } from '../../simulation/character/states/CharacterState';
import { assembleBody } from '../../simulation/ragdoll/assembleBody';
import type { SkeletonDefinition } from '../../simulation/ragdoll/SkeletonDefinition';
import type { CharacterSnapshot, SimulationSnapshot } from '../../simulation/SimulationSnapshot';
import { TEAMS, type Team } from '../../simulation/Team';
import { ByteReader } from './ByteReader';
import { ByteWriter } from './ByteWriter';
import {
  readAngle,
  readCycle,
  readPosition,
  readRotation,
  readShare,
  readVelocity,
  writeAngle,
  writeCycle,
  writePosition,
  writeRotation,
  writeShare,
  writeVelocity,
} from './quantize';

/** Raise this with every change of the format. */
const FORMAT_VERSION = 8;

const STATE_CODES: Readonly<Record<CharacterStateName, number>> = {
  balanced: 0,
  jumping: 1,
  sliding: 2,
  fallen: 3,
  gettingUp: 4,
  acrobatic: 5,
  emoting: 6,
};
const STATE_NAMES = Object.keys(STATE_CODES) as CharacterStateName[];
const NOBODY = 255;

/**
 * Turns the state of the match into a few hundred bytes. Of every player it sends the position of the pelvis
 * and the rotation of each part; the skeleton tells where the parts are.
 */
export class SnapshotCodec {
  constructor(private readonly skeleton: SkeletonDefinition) {}

  encode({ tick, characters, ball, owner, score, celebrating, kickOffs }: SimulationSnapshot): Uint8Array<ArrayBuffer> {
    const writer = new ByteWriter();
    writer.uint8(FORMAT_VERSION);
    writer.uint32(tick);
    writer.uint8(score.home);
    writer.uint8(score.away);
    writer.uint8(celebrating ? TEAMS.indexOf(celebrating) : NOBODY);
    // Only a change matters, so it may start again at 0.
    writer.uint8(kickOffs % 256);
    writePosition(writer, ball.position);
    writeRotation(writer, ball.rotation);
    writeVelocity(writer, ball.velocity);
    writeVelocity(writer, ball.spin);
    writer.uint8(characters.length);
    characters.forEach((character) => this.writeCharacter(writer, character));
    const ownerIndex = characters.findIndex(({ id }) => id === owner);
    writer.uint8(ownerIndex < 0 ? NOBODY : ownerIndex);
    return writer.finish();
  }

  decode(bytes: Uint8Array): SimulationSnapshot {
    const reader = new ByteReader(bytes);
    const version = reader.uint8();
    if (version !== FORMAT_VERSION) throw new Error(`Server speaks format ${version}, this client ${FORMAT_VERSION}`);
    const snapshot = {
      tick: reader.uint32(),
      score: { home: reader.uint8(), away: reader.uint8() },
      celebrating: teamOf(reader.uint8()),
      kickOffs: reader.uint8(),
      ball: {
        position: readPosition(reader),
        rotation: readRotation(reader),
        velocity: readVelocity(reader),
        spin: readVelocity(reader),
      },
      characters: Array.from({ length: reader.uint8() }, () => this.readCharacter(reader)),
    };
    return { ...snapshot, owner: snapshot.characters[reader.uint8()]?.id ?? null };
  }

  private writeCharacter(writer: ByteWriter, character: CharacterSnapshot): void {
    writer.text(character.id);
    writer.uint8(TEAMS.indexOf(character.team));
    writer.uint8(STATE_CODES[character.state]);
    writeShare(writer, character.balance);
    writeShare(writer, character.shotPower);
    writeAngle(writer, character.heading);
    writeCycle(writer, character.stride);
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
      stride: readCycle(reader),
      parts: assembleBody(this.skeleton, readPosition(reader), () => readRotation(reader)),
    };
  }
}

const teamOf = (index: number): Team | null => TEAMS[index] ?? null;
