export interface DribbleTuning {
  /** When off, the feet ignore the ball and only bump into it. */
  enabled: boolean;
  /** Distance in front of the player, in metres, at which a foot meets the ball. */
  lead: number;
  /** Steps from one touch to the next. Odd numbers alternate the feet. */
  walkSteps: number;
  sprintSteps: number;
  /** How far the ball may miss its next meeting point, in metres, before a foot corrects it early. */
  tolerance: number;
  /** m/s by which the player may leave the requested course to stay with the ball. */
  followSpeed: number;
  /** The same while the ball has to be fetched before the player can go on. */
  fetchSpeed: number;
  /** Longest time in seconds that a turn or stop waits for a foot to control the ball first. */
  turnPatience: number;
  /** Seconds a foot takes to get to the ball when it is in a hurry. */
  reachTime: number;
  /** A foot that lands sooner than this does not start any more. */
  minReachTime: number;
  recoverTime: number;
  /** Largest gap between boot and ball, in metres, that counts as touching. */
  contactGap: number;
  /** Largest speed change in m/s that one touch can give the ball. Faster balls bounce off. */
  maxSpeedChange: number;
  /** Seconds between two touches, and without touches after a shot. */
  touchPause: number;
  shotPause: number;
}

export const createDribbleTuning = (): DribbleTuning => ({
  enabled: true,
  lead: 0.7,
  walkSteps: 3,
  sprintSteps: 3,
  tolerance: 0.3,
  followSpeed: 2,
  fetchSpeed: 4,
  turnPatience: 0.8,
  reachTime: 0.13,
  minReachTime: 0.06,
  recoverTime: 0.16,
  contactGap: 0.03,
  maxSpeedChange: 11,
  touchPause: 0.1,
  shotPause: 0.5,
});
