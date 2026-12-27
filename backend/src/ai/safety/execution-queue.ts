export class SequentialExecutionQueue {
  private tail: Promise<void> = Promise.resolve();

  private pending = 0;

  async run<T>(operation: () => Promise<T>): Promise<T> {
    this.pending++;

    const execution = this.tail.then(() => operation());

    this.tail = execution.then(
      () => undefined,
      () => undefined,
    );

    try {
      return await execution;
    } finally {
      this.pending--;
    }
  }

  get pendingCount(): number {
    return this.pending;
  }
}
