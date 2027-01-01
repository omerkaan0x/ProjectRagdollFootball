import type { KickTuning } from '../../../config/KickTuning';
import {
  ZERO,
  add,
  clamp,
  clampLength,
  distance,
  horizontal,
  rotate,
  rotationY,
  smoothstep,
  sub,
  type Vec3,
} from '../../../shared/math';
import type { Side } from '../../ragdoll/SkeletonDefinition';
import type { Leap, StrikeKind, StrikePhase, StrikeSwing } from './Strike';
import type { StrikePlan, StrikePlanner, StrikeWish } from './StrikePlanner';
import type { StrikeMoment, StrikeStance, StrikeTechnique } from './StrikeTechnique';

export interface StrikeInput extends Omit<StrikeWish, 'kind'> {
  /** The strike whose button is held, or `null`. */
  readonly wanted: StrikeKind | null;
  /** Whether the current strike has already met the ball. */
  readonly hasStruck: boolean;
  /** Whether the player has seen the strike meet the ball already, so that there is nothing left to wait for. */
  readonly isMet: boolean;
}

/** Seconds before the planned contact from which the ball may be met. */
const EARLY_CONTACT = 0.1;
/** Seconds without a plan after which a player stops waiting for the ball. */
const GIVE_UP_TIME = 0.12;
/** Seconds for which a strike that has missed the ball can still turn out to have met it. */
const SECOND_THOUGHT_TIME = 0.5;
/** Metres between the expected and the actual ball up to which the swing still follows it. */
const MAX_CORRECTION = 0.7;
/** m/s by which the way to the ball may differ from where the player runs. */
const MAX_DETOUR = 3;
/** Seconds in which the leg is drawn back. */
const DRAW_TIME = 0.2;
/** m/s at which the player starts to run through instead of drawing the leg back, and at which nothing is left. */
const WALKING_SPEED = 0.8;
const RUNNING_SPEED = 2.2;

/** Seconds before it is too late for an overhead kick. */
const LAST_CHANCE = 0.05;
/** Seconds by which a jump may start early. Half a tick keeps rounding from delaying it by a whole one. */
const JUMP_TOLERANCE = 1 / 120;

/** Not charged, but played at once and again and again while the button is held. */
const isInstant = (kind: StrikeKind): boolean => kind === 'juggle';

/** A strike that is under way. */
interface Strike {
  readonly technique: StrikeTechnique;
  readonly side: Side;
  contact: Vec3;
  /** Seconds until the ball is met. Negative afterwards. */
  contactIn: number;
  /** Seconds from the start of the swing to the contact. */
  windup: number;
  /** Seconds by which the foot is late, while it waits at the ball. */
  overdue: number;
  /** Whether there is a ball to meet, or the player just swings. */
  isTracking: boolean;
}

/**
 * Timing of a strike: charge while the button is held, choose how to strike when it is released, wait for the ball,
 * swing. It does not know about physics; `BallStriker` moves the ball.
 */
export class StrikeController {
  private currentPhase: StrikePhase = 'idle';
  private currentKind: StrikeKind = 'shot';
  private charge = 0;
  private strike: Strike | null = null;
  /** The technique for the case that no ball comes. */
  private fallback: StrikeTechnique;
  /** The best plan at the moment, which may still change until the swing starts. */
  private plan: StrikePlan | null = null;
  private withoutPlan = 0;
  /** Seconds since the last strike has missed the ball or was given up. */
  private sinceMiss = Infinity;
  /** Seconds since the phase began, and since the leg that is drawn back was chosen. */
  private elapsed = 0;
  private drawnFor = 0;
  /** The button of a strike that is over has not been released yet. */
  private isHeldOver = false;
  /** What the player has asked for while an instant strike was still under way. */
  private followUp: StrikeKind | null = null;
  private pendingLeap: Leap | null = null;
  private needsJump = false;

  constructor(
    private readonly tuning: KickTuning,
    private readonly planner: StrikePlanner,
  ) {
    this.fallback = planner.fallback(this.currentKind, 'grounded');
  }

  get phase(): StrikePhase {
    return this.currentPhase;
  }

  get kind(): StrikeKind {
    return this.currentKind;
  }

  get power(): number {
    return this.charge;
  }

  /** Whether the player is busy preparing or carrying out a strike and therefore looks where they aim. */
  get isAiming(): boolean {
    if (this.currentPhase === 'waiting' && isInstant(this.currentKind)) return this.plan !== null;
    return this.currentPhase === 'charging' || this.currentPhase === 'waiting' || this.currentPhase === 'swinging';
  }

  /** The ball is still in the air and about to be struck: nobody should trap it on the way. */
  get isAwaitingFlight(): boolean {
    return this.currentPhase === 'waiting' && this.plan !== null && this.plan.technique.name !== 'ground';
  }

  /** The strike that launches the ball when the body gets close enough, or `null`. */
  get striking(): { readonly technique: StrikeTechnique; readonly side: Side } | null {
    const { strike } = this;
    if (!strike || (this.currentPhase !== 'swinging' && this.currentPhase !== 'recovering')) return null;
    const isInTime = strike.contactIn <= EARLY_CONTACT + 1e-6 && -strike.contactIn <= strike.technique.timing.lateContact;
    return isInTime ? strike : null;
  }

  /** The leg of the strike that is under way, or `null`. */
  get swingingSide(): Side | null {
    return this.strike?.side ?? null;
  }

  /** Whether the player should jump now, to be in the air in time. */
  get wantsJump(): boolean {
    return this.needsJump;
  }

  /** Set at the start of a move for which the whole body leaves the ground, until `takeLeap` is called. */
  get isLeaping(): boolean {
    return this.pendingLeap !== null;
  }

  takeLeap(): Leap {
    const leap = this.pendingLeap ?? { velocity: ZERO, spin: ZERO };
    this.pendingLeap = null;
    return leap;
  }

  /** The direction to face, or `null` when the strike does not care. */
  facing(aimYaw: number): number | null {
    return this.isAiming ? this.technique.facing(aimYaw) : null;
  }

  /**
   * Where to run to get to the ball in time, as close to what the player wants as possible. Somebody who juggles goes
   * all the way to the ball and chooses the direction with the next touch.
   */
  course(wanted: Vec3): Vec3 | null {
    const isOnTheWay = this.currentPhase !== 'swinging' || this.strike!.contactIn > 0;
    if (!this.isAiming || !isOnTheWay || !this.plan?.course) return null;
    const maxDetour = isInstant(this.currentKind) ? Infinity : MAX_DETOUR;
    return add(wanted, clampLength(horizontal(sub(this.plan.course, wanted)), maxDetour));
  }

  cancel(): void {
    this.finish();
    this.charge = 0;
    this.sinceMiss = Infinity;
  }

  update(input: StrikeInput, dt: number): StrikeSwing | null {
    this.elapsed += dt;
    this.drawnFor += dt;
    this.sinceMiss += dt;
    this.needsJump = false;
    if (input.isMet && this.hasMissed(input)) return this.beginSwing(input, null, EARLY_CONTACT);
    switch (this.currentPhase) {
      case 'idle':
        this.isHeldOver &&= input.wanted !== null;
        if (input.wanted && !this.isHeldOver) this.begin(input.wanted);
        return null;
      case 'charging':
        this.charge = Math.min(1, this.charge + dt / this.tuning.chargeTime);
        this.choose(input);
        this.isHeldOver = input.wanted === this.currentKind;
        return this.isHeldOver && !this.isLastChance(input) ? this.drawBack(input) : this.release(input);
      case 'waiting':
        return this.wait(input, dt);
      case 'swinging':
        return this.beginFollowUp(input) ? null : this.swing(input, dt);
      case 'recovering':
        return this.beginFollowUp(input) ? null : this.recover(input, dt);
    }
  }

  private get technique(): StrikeTechnique {
    return this.strike?.technique ?? this.plan?.technique ?? this.fallback;
  }

  private get side(): Side {
    return this.strike?.side ?? this.plan?.side ?? 'right';
  }

  private enter(phase: StrikePhase): void {
    this.currentPhase = phase;
    this.elapsed = 0;
  }

  private finish(): void {
    this.enter('idle');
    this.strike = this.plan = this.pendingLeap = this.followUp = null;
    this.needsJump = false;
  }

  private miss(): void {
    this.finish();
    this.sinceMiss = 0;
  }

  /** The button has been released, but there was no ball to meet, or not where the foot went. */
  private hasMissed({ hasStruck }: StrikeInput): boolean {
    switch (this.currentPhase) {
      case 'idle':
        return this.sinceMiss < SECOND_THOUGHT_TIME;
      case 'charging':
        return false;
      case 'waiting':
        return this.plan === null;
      default:
        return !hasStruck && this.striking === null && this.strike!.contactIn < 0;
    }
  }

  private begin(kind: StrikeKind): void {
    this.cancel();
    this.currentKind = kind;
    this.drawnFor = this.withoutPlan = 0;
    this.enter(isInstant(kind) ? 'waiting' : 'charging');
  }

  /** A shot can follow a juggled ball as soon as that has been touched, even if the button is up again by then. */
  private beginFollowUp({ wanted, hasStruck }: StrikeInput): boolean {
    if (!isInstant(this.currentKind)) return false;
    if (wanted && !isInstant(wanted)) this.followUp = wanted;
    if (!this.followUp || (this.currentPhase === 'swinging' && !hasStruck)) return false;
    this.begin(this.followUp);
    return true;
  }

  /** Thinks again about how to strike. Until the button is released this only decides which leg is drawn back. */
  private choose(input: StrikeInput): void {
    const { side, currentKind: kind } = this;
    this.fallback = this.planner.fallback(kind, input.stance.footing);
    this.plan = this.planner.plan({ ...input, kind }, this.plan);
    if (this.side !== side) this.drawnFor = 0;
  }

  /** Whoever jumps for an overhead kick cannot wait any longer: the legs need their time to get up there. */
  private isLastChance({ stance }: StrikeInput): boolean {
    if (!this.plan?.technique.leap || stance.footing !== 'airborne') return false;
    return this.plan.moment.after <= this.plan.technique.timing.minWindup + LAST_CHANCE;
  }

  private release(input: StrikeInput): StrikeSwing | null {
    if (!this.plan) return this.beginSwing(input, null);
    this.withoutPlan = 0;
    this.enter('waiting');
    return this.approach(input, this.plan);
  }

  private wait(input: StrikeInput, dt: number): StrikeSwing | null {
    this.isHeldOver &&= input.wanted !== null;
    const isStillWanted = isInstant(this.currentKind) && input.wanted === this.currentKind;
    if (input.wanted && !this.isHeldOver && !isStillWanted) {
      this.begin(input.wanted);
      return null;
    }
    this.choose(input);
    if (this.plan) {
      this.withoutPlan = 0;
      return this.approach(input, this.plan);
    }
    this.withoutPlan += dt;
    if (this.withoutPlan > GIVE_UP_TIME) this.miss();
    return null;
  }

  /** Jumps or swings when it is time to. */
  private approach(input: StrikeInput, plan: StrikePlan): StrikeSwing | null {
    const { technique, moment } = plan;
    if (input.isMet && !technique.leap) return this.beginSwing(input, plan, Math.min(moment.after, EARLY_CONTACT));
    if (moment.after <= technique.timing.windup) return this.beginSwing(input, plan);
    this.needsJump = isTimeToJump(technique, moment, input.stance);
    return this.drawBack(input);
  }

  private beginSwing(input: StrikeInput, plan: StrikePlan | null, after = plan?.moment.after): StrikeSwing {
    const { technique } = plan ?? { technique: this.fallback };
    const side = plan?.side ?? (this.currentKind === 'header' ? 'right' : input.stance.rearFoot);
    const contactIn = after ?? technique.timing.windup;
    const contact = plan?.moment.ball ?? technique.sweetSpots(side)[0];
    this.strike = { technique, side, contact, contactIn, windup: contactIn, overdue: 0, isTracking: plan !== null };
    if (plan) this.pendingLeap = this.leapFor(plan, input.stance);
    this.enter('swinging');
    return this.pose(1);
  }

  private leapFor({ technique, moment, side }: StrikePlan, stance: StrikeStance): Leap | null {
    const leap = technique.leap?.(moment, stance, side);
    if (!leap) return null;
    const toWorld = rotationY(moment.heading);
    return { velocity: rotate(toWorld, leap.velocity), spin: rotate(toWorld, leap.spin) };
  }

  private swing(input: StrikeInput, dt: number): StrikeSwing {
    const strike = this.strike!;
    strike.contactIn -= dt;
    if (input.isMet) strike.contactIn = Math.min(strike.contactIn, EARLY_CONTACT);
    if (this.isWaitingForContact(strike, input)) {
      strike.contactIn = 0;
      strike.overdue += dt;
      this.track(strike, input);
      return this.pose(1);
    }
    if (strike.contactIn > 0) this.track(strike, input);
    if (-strike.contactIn >= strike.technique.timing.followThrough - dt / 2) this.enter('recovering');
    return this.pose(1);
  }

  private isWaitingForContact({ technique, contactIn, overdue, isTracking }: Strike, { hasStruck }: StrikeInput): boolean {
    if (!technique.waitsForContact || hasStruck || !isTracking) return false;
    return contactIn <= 0 && overdue < technique.timing.lateContact;
  }

  /** Keeps the body aimed at the ball, unless something has sent it elsewhere. */
  private track(strike: Strike, { aimYaw, stance, forecast }: StrikeInput): void {
    const moment = forecast.moment(strike.contactIn, strike.technique.facing(aimYaw));
    if (!strike.isTracking) strike.isTracking = strike.technique.fit(moment, stance) !== null;
    else if (distance(moment.ball, strike.contact) > MAX_CORRECTION) strike.isTracking = false;
    if (!strike.isTracking) return;
    strike.contact = moment.ball;
    this.needsJump = isTimeToJump(strike.technique, moment, stance);
  }

  private recover({ hasStruck }: StrikeInput, dt: number): StrikeSwing | null {
    this.strike!.contactIn -= dt;
    const t = clamp(this.elapsed / this.strike!.technique.timing.recover, 0, 1);
    const swing = this.pose(1 - smoothstep(0.2, 1, t));
    if (t >= 1 && hasStruck) this.cancel();
    else if (t >= 1) this.miss();
    return swing;
  }

  /** The leg is only drawn back at low speed; a running player keeps running while charging. */
  private drawBack({ stance }: StrikeInput): StrikeSwing | null {
    if (!this.technique.drawsLegBack || stance.footing !== 'grounded') return null;
    return {
      name: this.technique.name,
      side: this.side,
      contact: this.plan?.moment.ball ?? this.technique.sweetSpots(this.side)[0],
      power: this.charge,
      progress: -1,
      weight: smoothstep(0, DRAW_TIME, this.drawnFor) * (1 - smoothstep(WALKING_SPEED, RUNNING_SPEED, stance.speed)),
      plantedFor: null,
    };
  }

  private pose(weight: number): StrikeSwing {
    const { technique, side, contact, contactIn, windup } = this.strike!;
    const { followThrough } = technique.timing;
    return {
      name: technique.name,
      side,
      contact,
      power: this.charge,
      progress: contactIn > 0 ? -contactIn / windup : Math.min(1, -contactIn / followThrough),
      weight,
      plantedFor: Math.min(windup - contactIn, windup + followThrough),
    };
  }
}

const isTimeToJump = (technique: StrikeTechnique, moment: StrikeMoment, stance: StrikeStance): boolean => {
  const lead = technique.jumpLead?.(moment, stance) ?? null;
  return lead !== null && moment.after - lead < JUMP_TOLERANCE;
};
