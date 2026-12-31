/** `home` attacks the +Z goal, `away` the -Z goal. */
export const TEAMS = ['home', 'away'] as const;
export type Team = (typeof TEAMS)[number];

export type Score = Readonly<Record<Team, number>>;
