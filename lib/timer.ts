export interface TimerInput {
  durationSeconds: number;
  startedAt?: Date | null;
  pausedAt?: Date | null;
  totalPausedSeconds?: number;
  isActive: boolean;
}

export function getRemainingSeconds(
  timer: TimerInput,
  currentTime = Date.now(),
): number {
  if (!timer.startedAt) {
    return timer.durationSeconds;
  }

  const startedAt = new Date(timer.startedAt).getTime();

  const referenceTime = timer.pausedAt
    ? new Date(timer.pausedAt).getTime()
    : currentTime;

  const elapsedSeconds = Math.floor((referenceTime - startedAt) / 1000);

  const remainingSeconds =
    timer.durationSeconds - elapsedSeconds + (timer.totalPausedSeconds || 0);

  return Math.max(0, remainingSeconds);
}
