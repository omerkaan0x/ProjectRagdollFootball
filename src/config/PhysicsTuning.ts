export interface PhysicsTuning {
  /** Simulation ticks per second. Server and clients must use the same value. */
  tickRate: number;
  /** Physics sub-steps per tick. */
  collisionSteps: number;
  velocityIterations: number;
  positionIterations: number;
  gravity: number;
}

export const createPhysicsTuning = (): PhysicsTuning => ({
  tickRate: 60,
  collisionSteps: 2,
  velocityIterations: 12,
  positionIterations: 3,
  gravity: 9.81,
});
