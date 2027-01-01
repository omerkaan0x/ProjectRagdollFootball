/** How a player brings others into the room, whatever that looks like. */
export interface Invitation {
  /** What the player clicks on. */
  readonly element: HTMLElement;
  /** Takes away what has been opened with it. */
  close(): void;
}
