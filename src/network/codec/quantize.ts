import { clamp, quat, vec3, wrapAngle, type Quat, type Vec3 } from '../../shared/math';
import type { ByteReader } from './ByteReader';
import type { ByteWriter } from './ByteWriter';

/** Millimetres in 16 bits reach 32 metres from the centre, well beyond the boards. */
const POSITION_STEPS = 1000;
const INT16_LIMIT = 32767;
const SHARE_STEPS = 255;
const ANGLE_STEPS = 65536 / (Math.PI * 2);
/** No component but the largest one of a unit quaternion can exceed this. */
const MAX_COMPONENT = Math.SQRT1_2;
const COMPONENT_STEPS = 1023;

/** 6 bytes, exact to half a millimetre. */
export const writePosition = (writer: ByteWriter, { x, y, z }: Vec3): void => {
  for (const value of [x, y, z]) {
    writer.int16(clamp(Math.round(value * POSITION_STEPS), -INT16_LIMIT, INT16_LIMIT));
  }
};

export const readPosition = (reader: ByteReader): Vec3 =>
  vec3(reader.int16() / POSITION_STEPS, reader.int16() / POSITION_STEPS, reader.int16() / POSITION_STEPS);

/** Hundredths of m/s or rad/s, up to 327. */
const VELOCITY_STEPS = 100;

/** 6 bytes, for speeds and spins. */
export const writeVelocity = (writer: ByteWriter, { x, y, z }: Vec3): void => {
  for (const value of [x, y, z]) writer.int16(clamp(Math.round(value * VELOCITY_STEPS), -INT16_LIMIT, INT16_LIMIT));
};

export const readVelocity = (reader: ByteReader): Vec3 =>
  vec3(reader.int16() / VELOCITY_STEPS, reader.int16() / VELOCITY_STEPS, reader.int16() / VELOCITY_STEPS);

/** 4 bytes: the three smallest components. The largest one follows from the length of 1. */
export const writeRotation = (writer: ByteWriter, { x, y, z, w }: Quat): void => {
  const components = [x, y, z, w];
  let largest = 0;
  components.forEach((value, index) => {
    if (Math.abs(value) > Math.abs(components[largest]!)) largest = index;
  });
  // Both signs describe the same rotation, so the largest component can always be positive.
  const sign = components[largest]! < 0 ? -1 : 1;
  let packed = largest;
  components.forEach((value, index) => {
    if (index === largest) return;
    const share = clamp((value * sign) / MAX_COMPONENT / 2 + 0.5, 0, 1);
    packed = packed * (COMPONENT_STEPS + 1) + Math.round(share * COMPONENT_STEPS);
  });
  writer.uint32(packed);
};

export const readRotation = (reader: ByteReader): Quat => {
  const packed = reader.uint32();
  const largest = packed >>> 30;
  const small = [20, 10, 0].map(
    (shift) => (((packed >>> shift) & COMPONENT_STEPS) / COMPONENT_STEPS - 0.5) * 2 * MAX_COMPONENT,
  );
  const rest = Math.sqrt(Math.max(0, 1 - small.reduce((sum, value) => sum + value * value, 0)));
  small.splice(largest, 0, rest);
  return quat(small[0]!, small[1]!, small[2]!, small[3]!);
};

/** 1 byte for a value from 0 to 1. */
export const writeShare = (writer: ByteWriter, value: number): void =>
  writer.uint8(Math.round(clamp(value, 0, 1) * SHARE_STEPS));

export const readShare = (reader: ByteReader): number => reader.uint8() / SHARE_STEPS;

const CYCLE_STEPS = 65536;

/** 2 bytes for the part of a cycle that has passed: 1 is the same as 0. */
export const writeCycle = (writer: ByteWriter, value: number): void =>
  writer.uint16(Math.round(value * CYCLE_STEPS) % CYCLE_STEPS);

export const readCycle = (reader: ByteReader): number => reader.uint16() / CYCLE_STEPS;

/** 2 bytes. */
export const writeAngle = (writer: ByteWriter, angle: number): void =>
  writer.uint16(Math.round((wrapAngle(angle) + Math.PI) * ANGLE_STEPS) % 65536);

export const readAngle = (reader: ByteReader): number => reader.uint16() / ANGLE_STEPS - Math.PI;
