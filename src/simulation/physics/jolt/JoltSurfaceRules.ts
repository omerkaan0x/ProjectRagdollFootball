import type Jolt from 'jolt-physics';
import type { JoltModule } from './JoltModule';

/**
 * Contact rules that Jolt does not have by default:
 * - Jolt lets the bouncier of two surfaces win, so a ball would bounce off a net. Here a surface with a
 *   restitution of exactly 0 absorbs every hit instead.
 * - A body can resist another one: they collide, but the other one cannot push it.
 */
export class JoltSurfaceRules {
  readonly listener: Jolt.ContactListenerJS;
  /** For each resisting body, the bodies that cannot push it. */
  private readonly resisted = new Map<number, Set<number>>();

  constructor(private readonly jolt: JoltModule) {
    const listener = new jolt.ContactListenerJS();
    const applyRules = (first: number, second: number, _manifold: number, settings: number): void =>
      this.apply(jolt.wrapPointer(first, jolt.Body), jolt.wrapPointer(second, jolt.Body), settings);
    // Jolt calls these with raw pointers, which its type definitions do not reflect.
    Object.assign(listener, {
      OnContactValidate: () => jolt.ValidateResult_AcceptAllContactsForThisBodyPair,
      OnContactAdded: applyRules,
      OnContactPersisted: applyRules,
      OnContactRemoved: () => undefined,
    });
    this.listener = listener;
  }

  setResistance(body: number, other: number, isResisting: boolean): void {
    const others = this.resisted.get(body) ?? new Set();
    if (isResisting) others.add(other);
    else others.delete(other);
    if (others.size > 0) this.resisted.set(body, others);
    else this.resisted.delete(body);
  }

  /** Drops every rule about a body that leaves the world. */
  forget(body: number): void {
    this.resisted.delete(body);
    for (const resisting of this.resisted.keys()) this.setResistance(resisting, body, false);
  }

  dispose(): void {
    this.jolt.destroy(this.listener);
  }

  private apply(first: Jolt.Body, second: Jolt.Body, pointer: number): void {
    const { jolt } = this;
    const settings = jolt.wrapPointer(pointer, jolt.ContactSettings);
    if (first.GetRestitution() === 0 || second.GetRestitution() === 0) settings.mCombinedRestitution = 0;
    if (this.resisted.size === 0) return;
    if (this.isResisting(first, second)) settings.mInvMassScale1 = settings.mInvInertiaScale1 = 0;
    if (this.isResisting(second, first)) settings.mInvMassScale2 = settings.mInvInertiaScale2 = 0;
  }

  private isResisting(body: Jolt.Body, other: Jolt.Body): boolean {
    const others = this.resisted.get(body.GetID().GetIndexAndSequenceNumber());
    return others?.has(other.GetID().GetIndexAndSequenceNumber()) ?? false;
  }
}
