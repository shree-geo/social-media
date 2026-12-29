/** How long each part of the sale stays, in milliseconds. */
export const STEP_MS = 10_000;

export type SaleState = {
  /** Parts turned since the start. It keeps counting, so the ring always turns the same way; `turn % 4` is the part. */
  turn: number;
  /** False after the person pressed something, or asked their device for less motion. */
  playing: boolean;
  /** At least a fifth of the section is on screen. */
  seen: boolean;
};

/** The part from 0 to 3 for any count, also below zero after pressing "previous" at the start. */
export const partOf = (turn: number) => ((turn % 4) + 4) % 4;

/** Turns the sale by itself. It has no React in it, so the rules can be tested alone. */
export function createSaleClock() {
  let state: SaleState = { turn: 0, playing: true, seen: false };
  let timer: ReturnType<typeof setTimeout> | undefined;
  const listeners = new Set<() => void>();

  /** Every change starts the ten seconds again. */
  function set(change: Partial<SaleState>) {
    state = { ...state, ...change };
    clearTimeout(timer);
    if (state.playing && state.seen) timer = setTimeout(() => set({ turn: state.turn + 1 }), STEP_MS);
    listeners.forEach((run) => run());
  }

  return {
    get: () => state,
    subscribe(run: () => void) {
      listeners.add(run);
      return () => void listeners.delete(run);
    },
    /** A press on a name, previous or next: go there and stop turning. */
    move: (by: number) => set({ turn: state.turn + by, playing: false }),
    toggle: () => set({ playing: !state.playing }),
    see: (seen: boolean) => {
      if (seen !== state.seen) set({ seen });
    },
    /** The device setting "less motion". */
    calm: (less: boolean) => set({ playing: !less }),
    stop: () => clearTimeout(timer),
  };
}
