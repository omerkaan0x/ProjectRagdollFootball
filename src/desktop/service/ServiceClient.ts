import type { Answers, Question, ServiceNews, ToService, ToWindow } from './protocol';

/** A running service. */
export interface ServiceProcess {
  send(message: ToService): void;
  /** Lets it say goodbye and end by itself. */
  release(): void;
}

/** Starts a service. `onEnd`: it has ended, or could not be started at all. */
export type OpenService = (onMessage: (message: ToWindow) => void, onEnd: () => void) => ServiceProcess;

/** The page on the online screen. */
export interface Visitor {
  readonly onData: (data: string | Uint8Array) => void;
  readonly onHangUp: () => void;
}

export interface Visit {
  send(text: string): void;
  leave(): void;
}

/** What is known without the service. */
const NO_ANSWERS: Answers = { ownName: '', friends: [], invite: false };

/**
 * The service as the program with the window sees it. If it cannot run, or ends too early, the player can still practise,
 * and it is started again as soon as somebody needs it.
 */
export class ServiceClient {
  private service: ServiceProcess | null = null;
  private readonly visitors = new Map<number, Visitor>();
  private readonly calls = new Map<number, { readonly question: Question; readonly resolve: (answer: never) => void }>();
  /** Visits and calls have numbers that are never used again. */
  private count = 0;

  constructor(
    private readonly open: OpenService,
    private readonly onNews: (news: ServiceNews) => void,
  ) {}

  start(): void {
    this.running();
  }

  enter(visitor: Visitor): Visit {
    const visit = ++this.count;
    this.visitors.set(visit, visitor);
    this.running()?.send({ type: 'enter', visit });
    const say = (message: ToService): void => {
      if (this.visitors.has(visit)) this.service?.send(message);
    };
    return {
      send: (text) => say({ type: 'message', visit, text }),
      leave: () => {
        say({ type: 'leave', visit });
        this.visitors.delete(visit);
      },
    };
  }

  ask<Name extends Question>(question: Name, friend = ''): Promise<Answers[Name]> {
    return new Promise((resolve) => {
      const call = ++this.count;
      this.calls.set(call, { question, resolve });
      this.running()?.send({ type: 'ask', call, question, friend });
    });
  }

  close(): void {
    this.service?.release();
  }

  private running(): ServiceProcess | null {
    if (this.service) return this.service;
    let hasEnded = false;
    const service = this.open(
      (message) => this.receive(message),
      () => {
        if (hasEnded) return;
        hasEnded = true;
        this.forget();
      },
    );
    return (this.service = service);
  }

  private receive(message: ToWindow): void {
    switch (message.type) {
      case 'data':
        return this.visitors.get(message.visit)?.onData(message.data);
      case 'hangUp':
        return this.hangUp(message.visit);
      case 'answer':
        return this.answer(message.call, message.answer);
      default:
        return this.onNews(message);
    }
  }

  private hangUp(visit: number): void {
    const visitor = this.visitors.get(visit);
    this.visitors.delete(visit);
    visitor?.onHangUp();
  }

  private answer(call: number, answer: Answers[Question]): void {
    this.calls.get(call)?.resolve(answer as never);
    this.calls.delete(call);
  }

  /** The service is gone. */
  private forget(): void {
    this.service = null;
    for (const visit of [...this.visitors.keys()]) this.hangUp(visit);
    for (const [call, { question }] of [...this.calls]) this.answer(call, NO_ANSWERS[question]);
  }
}
