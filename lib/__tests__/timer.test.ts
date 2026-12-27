import { describe, it, expect } from "vitest";

import { getRemainingSeconds } from "@/lib/timer";

describe("Live Quiz Timer", () => {
  const startTime = new Date("2026-12-24T10:00:00Z");

  it("returns full duration before starting", () => {
    expect(
      getRemainingSeconds({
        durationSeconds: 60,
        startedAt: null,
        isActive: false,
      }),
    ).toBe(60);
  });

  it("calculates remaining time correctly", () => {
    expect(
      getRemainingSeconds(
        {
          durationSeconds: 60,
          startedAt: startTime,
          isActive: true,
        },
        startTime.getTime() + 20000,
      ),
    ).toBe(40);
  });

  it("accounts for paused duration", () => {
    expect(
      getRemainingSeconds(
        {
          durationSeconds: 60,
          startedAt: startTime,
          totalPausedSeconds: 10,
          isActive: true,
        },
        startTime.getTime() + 30000,
      ),
    ).toBe(40);
  });

  it("does not return negative time", () => {
    expect(
      getRemainingSeconds(
        {
          durationSeconds: 60,
          startedAt: startTime,
          isActive: true,
        },
        startTime.getTime() + 90000,
      ),
    ).toBe(0);
  });
});
