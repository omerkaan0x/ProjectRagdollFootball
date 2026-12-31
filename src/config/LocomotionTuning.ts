export interface LocomotionTuning {
  walkSpeed: number;
  sprintSpeed: number;
  /** Radians per second. */
  turnRate: number;
  /** m/s² used to ramp the requested velocity. */
  acceleration: number;
  /** Pelvis height below the T-pose height, so that the knees stay slightly bent. */
  crouch: number;
  /** Steps per second when barely moving, and how much each m/s adds. */
  baseCadence: number;
  cadencePerSpeed: number;
  /** Share of a stride during which a foot is on the ground. */
  walkDuty: number;
  sprintDuty: number;
  footLift: number;
  footLiftPerSpeed: number;
  leanPerSpeed: number;
  leanPerAcceleration: number;
  /** Seconds without ground contact before the pelvis support is switched off. */
  coyoteTime: number;
}

export const createLocomotionTuning = (): LocomotionTuning => ({
  walkSpeed: 2.8,
  sprintSpeed: 6.2,
  turnRate: 9,
  acceleration: 14,
  crouch: 0.045,
  baseCadence: 1.35,
  cadencePerSpeed: 0.28,
  walkDuty: 0.6,
  sprintDuty: 0.3,
  footLift: 0.07,
  footLiftPerSpeed: 0.03,
  leanPerSpeed: 0.028,
  leanPerAcceleration: 0.012,
  coyoteTime: 0.25,
});
