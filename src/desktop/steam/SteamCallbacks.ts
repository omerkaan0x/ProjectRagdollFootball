import { readMemory, type SteamLibrary } from './steamLibrary';

/** The size of `CallbackMsg_t`, and where its values are. */
const MESSAGE = { size: 24, callback: 4, data: 8, dataSize: 16 } as const;
/** `SteamAPICallCompleted_t`: the answer to a question is there. */
const CALL_COMPLETED = { callback: 703, call: 0 } as const;

interface Question {
  readonly callback: number;
  readonly size: number;
  readonly resolve: (answer: Buffer | null) => void;
}

/** What Steam has to say: news at any time, and answers to questions. */
export class SteamCallbacks {
  private readonly listeners = new Map<number, ((data: Buffer) => void)[]>();
  private readonly questions = new Map<bigint, Question>();
  private readonly message = Buffer.alloc(MESSAGE.size);
  private readonly pipe: number;

  constructor(private readonly library: SteamLibrary) {
    this.pipe = library.pipe();
    library.useManualDispatch();
  }

  on(callback: number, listener: (data: Buffer) => void): void {
    this.listeners.set(callback, [...(this.listeners.get(callback) ?? []), listener]);
  }

  /** `callback` and `size` belong to the kind of answer. It is `null` if Steam could not find one. */
  answer(call: bigint | number, callback: number, size: number): Promise<Buffer | null> {
    return new Promise((resolve) => this.questions.set(BigInt(call), { callback, size, resolve }));
  }

  /** Has to be called again and again. */
  run(): void {
    const { library, pipe, message } = this;
    library.runFrame(pipe);
    while (library.nextCallback(pipe, message)) {
      const callback = message.readInt32LE(MESSAGE.callback);
      const data = readMemory(message.readBigUInt64LE(MESSAGE.data), message.readInt32LE(MESSAGE.dataSize));
      if (callback === CALL_COMPLETED.callback) this.complete(data.readBigUInt64LE(CALL_COMPLETED.call));
      // Before anybody hears about it, because they may ask Steam something else.
      library.freeCallback(pipe);
      this.listeners.get(callback)?.forEach((listener) => listener(data));
    }
  }

  private complete(call: bigint): void {
    const question = this.questions.get(call);
    if (!question) return;
    this.questions.delete(call);
    const answer = Buffer.alloc(question.size);
    const failed = Buffer.alloc(1);
    const isThere = this.library.callResult(this.pipe, call, answer, question.size, question.callback, failed);
    question.resolve(isThere && !failed[0] ? answer : null);
  }
}
