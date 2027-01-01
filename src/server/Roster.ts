import type { RoomMember } from '../room/RoomState';
import type { Team } from '../simulation/Team';

/** Who is in the room, which team they have picked and whether they are ready. */
export class Roster {
  private readonly entries = new Map<string, RoomMember>();

  /** Whoever has been here for the longest time comes first. */
  get members(): readonly RoomMember[] {
    return [...this.entries.values()];
  }

  enter(id: string, name: string): void {
    if (this.entries.has(id)) return;
    this.entries.set(id, { id, name: this.distinct(name), team: null, isReady: false, ping: null });
  }

  has(id: string): boolean {
    return this.entries.has(id);
  }

  leave(id: string): void {
    this.entries.delete(id);
  }

  /** A full team takes nobody else. After a change the player has to confirm again. */
  chooseTeam(id: string, team: Team, playersPerTeam: number): void {
    const others = this.members.filter((member) => member.team === team && member.id !== id);
    if (others.length < playersPerTeam) this.change(id, { team, isReady: false });
  }

  /** Only players with a team can be ready. */
  setReady(id: string, isReady: boolean): void {
    if (this.entries.get(id)?.team) this.change(id, { isReady });
  }

  setPing(id: string, ping: number): void {
    this.change(id, { ping });
  }

  /** Before the next match everybody is asked again. The teams stay. */
  clearReady(): void {
    for (const id of this.entries.keys()) this.change(id, { isReady: false });
  }

  private change(id: string, changes: Partial<RoomMember>): void {
    const member = this.entries.get(id);
    if (member) this.entries.set(id, { ...member, ...changes });
  }

  /** Two players called "Ali" become "Ali" and "Ali (2)". */
  private distinct(name: string): string {
    const taken = new Set(this.members.map((member) => member.name));
    let candidate = name;
    for (let number = 2; taken.has(candidate); number++) candidate = `${name} (${number})`;
    return candidate;
  }
}
