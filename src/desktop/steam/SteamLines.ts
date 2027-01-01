import { Listeners } from '../../shared/Listeners';
import type { PeerId, PeerLineEvents, PeerLines } from '../platform/Platform';
import type { SteamCallbacks } from './SteamCallbacks';
import { readMemory, type SteamInterface, type SteamLibrary } from './steamLibrary';

/** `SteamNetworkingIdentity`: type 16 is a player with an id of 8 bytes. */
const IDENTITY = { size: 136, type: 0, steamId: 16, length: 4, id: 8 } as const;
/** `SteamNetworkingMessage_t`, up to the last value that is needed. */
const MESSAGE = { size: 152, data: 0, dataSize: 8, sender: 16 } as const;
/** `SteamNetworkingMessagesSessionRequest_t` and `SteamNetworkingMessagesSessionFailed_t` both begin with the other player. */
const SESSION_REQUEST = 1251;
const SESSION_FAILED = 1252;

/** Nothing waits for a second message to go with it, and a line that has broken is opened again. */
const AT_ONCE = 1;
const RESTART = 32;
const RELIABLE = 8;
/** What cannot be sent now is out of date later on. */
const NOW_OR_NEVER = 4;
const CHANNEL = 0;
const POINTER_BYTES = 8;
/** At once. The rest follows immediately. */
const MOST_MESSAGES = 64;

/**
 * Messages between players. Steam finds the shortest way from one home to the other, and sends them through its own
 * network where there is none or the players do not want to show their address.
 */
export class SteamLines implements PeerLines {
  private readonly messages: SteamInterface;
  private readonly identities = new Map<PeerId, Buffer>();
  private readonly events = new Listeners<PeerLineEvents>();
  private readonly list = Buffer.alloc(MOST_MESSAGES * POINTER_BYTES);

  constructor(
    private readonly library: SteamLibrary,
    callbacks: SteamCallbacks,
  ) {
    this.messages = library.messages();
    // Takes a few seconds, so it is done before anybody wants to play.
    library.useRelays(library.networking());
    callbacks.on(SESSION_REQUEST, (data) => this.events.tell(({ onKnock }) => onKnock(peerAt(data, 0))));
    callbacks.on(SESSION_FAILED, (data) => this.events.tell(({ onBreak }) => onBreak(peerAt(data, 0))));
  }

  /** Whether anybody is waiting for messages. */
  get isInUse(): boolean {
    return !this.events.isEmpty;
  }

  send(peer: PeerId, bytes: Uint8Array, isReliable: boolean): void {
    const flags = AT_ONCE | RESTART | (isReliable ? RELIABLE : NOW_OR_NEVER);
    this.library.sendMessage(this.messages, this.identityOf(peer), bytes, bytes.length, flags, CHANNEL);
  }

  accept(peer: PeerId): void {
    this.library.acceptSession(this.messages, this.identityOf(peer));
  }

  listen(events: PeerLineEvents): () => void {
    return this.events.add(events);
  }

  /** Has to be called again and again. */
  run(): void {
    let count: number;
    do {
      count = this.library.receiveMessages(this.messages, CHANNEL, this.list, MOST_MESSAGES);
      for (let i = 0; i < count; i++) this.receive(this.list.readBigUInt64LE(i * POINTER_BYTES));
    } while (count === MOST_MESSAGES);
  }

  private receive(at: bigint): void {
    const message = readMemory(at, MESSAGE.size);
    const bytes = readMemory(message.readBigUInt64LE(MESSAGE.data), message.readInt32LE(MESSAGE.dataSize));
    this.library.releaseMessage(at);
    const peer = peerAt(message, MESSAGE.sender);
    this.events.tell(({ onMessage }) => onMessage(peer, bytes));
  }

  private identityOf(peer: PeerId): Buffer {
    const known = this.identities.get(peer);
    if (known) return known;
    const identity = Buffer.alloc(IDENTITY.size);
    identity.writeInt32LE(IDENTITY.steamId, IDENTITY.type);
    identity.writeInt32LE(8, IDENTITY.length);
    identity.writeBigUInt64LE(BigInt(peer), IDENTITY.id);
    this.identities.set(peer, identity);
    return identity;
  }
}

const peerAt = (data: Buffer, start: number): PeerId => String(data.readBigUInt64LE(start + IDENTITY.id));
