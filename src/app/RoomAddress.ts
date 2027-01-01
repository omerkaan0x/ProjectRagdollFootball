import { parseRoomCode } from '../room/roomCode';

const ROOM = 'oda';
/** Only on the computer that hosts the match: the address under which everybody else reaches it. */
const PUBLIC_PAGE = 'davet';
const LOCAL_NAMES: readonly string[] = ['localhost', '127.0.0.1'];

/**
 * The room in the address of the page. So the address is an invitation, and the player finds the room again after
 * reloading the page.
 */
export class RoomAddress {
  constructor(private readonly page: Pick<Window, 'location' | 'history'>) {}

  get room(): string | null {
    return parseRoomCode(this.query.get(ROOM) ?? '');
  }

  set room(code: string | null) {
    const query = this.query;
    if (code) query.set(ROOM, code);
    else query.delete(ROOM);
    this.page.history.replaceState(null, '', textOf(query));
  }

  /** The link that brings others into the same room. */
  get invitation(): string {
    const query = new URLSearchParams({ online: '', [ROOM]: this.room ?? '' });
    return new URL(textOf(query), this.publicPage).href;
  }

  /** Friends cannot open an address that only works on this computer. */
  private get publicPage(): string {
    const { hostname, href } = this.page.location;
    const known = this.query.get(PUBLIC_PAGE);
    return known && LOCAL_NAMES.includes(hostname) && URL.canParse(known) ? known : href;
  }

  private get query(): URLSearchParams {
    return new URLSearchParams(this.page.location.search);
  }
}

/** Without the "=" behind names that have no value. */
const textOf = (query: URLSearchParams): string => `?${query}`.replace(/=(?=&|$)/g, '');
