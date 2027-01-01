/** How the exe finds the rooms of friends and talks to the computer that hosts one. All times in seconds. */
export interface PeerTuning {
  /** Between two looks at what the friends are playing. */
  readonly searchInterval: number;
  /** Between two attempts to be heard by the host. */
  readonly helloInterval: number;
  /** After which a host who does not answer counts as unreachable. Finding a way between two homes can take a while. */
  readonly connectLimit: number;
  /** Between two signs of life, which both sides send even when there is nothing to say. */
  readonly aliveInterval: number;
  /** Without any sign of life after which the other side is given up. */
  readonly silenceLimit: number;
}

export const createPeerTuning = (): PeerTuning => ({
  searchInterval: 3,
  helloInterval: 1,
  connectLimit: 20,
  aliveInterval: 2,
  silenceLimit: 10,
});
