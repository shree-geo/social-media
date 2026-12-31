import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { createSaleClock, partOf, STEP_MS } from "./sale-clock";

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

const onScreen = () => {
  const clock = createSaleClock();
  clock.see(true);
  return clock;
};
const part = (clock: ReturnType<typeof createSaleClock>) => partOf(clock.get().turn);

it("goes to the next part after ten seconds, and from payment back to chat", () => {
  const clock = onScreen();
  vi.advanceTimersByTime(STEP_MS - 1);
  expect(part(clock)).toBe(0);
  vi.advanceTimersByTime(1);
  expect(part(clock)).toBe(1);
  vi.advanceTimersByTime(3 * STEP_MS);
  expect(part(clock)).toBe(0);
  expect(clock.get().turn).toBe(4); // keeps counting, so the ring does not spin back
});

it("does not turn before it is on screen, and starts the ten seconds again when it comes back", () => {
  const clock = createSaleClock();
  vi.advanceTimersByTime(3 * STEP_MS);
  expect(part(clock)).toBe(0);
  clock.see(true);
  vi.advanceTimersByTime(STEP_MS - 1);
  clock.see(false);
  vi.advanceTimersByTime(3 * STEP_MS);
  expect(part(clock)).toBe(0);
  clock.see(true);
  vi.advanceTimersByTime(STEP_MS - 1);
  expect(part(clock)).toBe(0);
  vi.advanceTimersByTime(1);
  expect(part(clock)).toBe(1);
});

it("stops when a person presses a name, previous or next", () => {
  const clock = onScreen();
  clock.move(-1);
  expect(part(clock)).toBe(3);
  vi.advanceTimersByTime(5 * STEP_MS);
  expect(part(clock)).toBe(3);
  expect(clock.get().playing).toBe(false);
});

it("pauses, and plays again with a full ten seconds", () => {
  const clock = onScreen();
  vi.advanceTimersByTime(STEP_MS / 2);
  clock.toggle();
  vi.advanceTimersByTime(5 * STEP_MS);
  expect(part(clock)).toBe(0);
  clock.toggle();
  vi.advanceTimersByTime(STEP_MS - 1);
  expect(part(clock)).toBe(0);
  vi.advanceTimersByTime(1);
  expect(part(clock)).toBe(1);
});

it("does not turn by itself for a person who wants less motion, but the buttons work", () => {
  const clock = onScreen();
  clock.calm(true);
  vi.advanceTimersByTime(5 * STEP_MS);
  expect(part(clock)).toBe(0);
  clock.move(1);
  expect(part(clock)).toBe(1);
});

it("tells its listeners about each change, and leaves no timer after stop", () => {
  const clock = onScreen();
  const run = vi.fn();
  const leave = clock.subscribe(run);
  vi.advanceTimersByTime(STEP_MS);
  expect(run).toHaveBeenCalledTimes(1);
  leave();
  clock.stop();
  expect(vi.getTimerCount()).toBe(0);
});
