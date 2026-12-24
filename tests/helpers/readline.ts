export interface ReadlineState {
  lines: string[];
  closed: boolean;
}

export const readlineState: ReadlineState = {
  lines: [],
  closed: false,
};

export function resetReadline(...lines: string[]): void {
  readlineState.lines = [...lines];
  readlineState.closed = false;
}

export function createFakeReadline() {
  const iterator = {
    async next(): Promise<IteratorResult<string>> {
      const line = readlineState.lines.shift();

      if (line === undefined) {
        return { value: undefined, done: true };
      }

      return { value: line, done: false };
    },
  };

  return {
    [Symbol.asyncIterator]() {
      return iterator;
    },
    close(): void {
      readlineState.closed = true;
    },
  };
}

export function nodeReadlineMock(): object {
  return {
    createInterface: () => createFakeReadline(),
  };
}
