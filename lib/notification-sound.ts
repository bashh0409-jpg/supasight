const VOLUME = 0.08;

export type NotificationKind = "info" | "error";

// Rising notes for normal notifications, lower falling notes for errors.
const NOTES: Record<NotificationKind, { frequency: number; delay: number }[]> = {
  info: [
    { frequency: 880, delay: 0 },
    { frequency: 1318.5, delay: 0.09 },
  ],
  error: [
    { frequency: 440, delay: 0 },
    { frequency: 311.1, delay: 0.14 },
  ],
};

let context: AudioContext | null = null;

// Browsers block sound until the user clicks or presses a key, so call this from
// one of those events first.
export async function unlockNotificationSound() {
  try {
    context ??= new AudioContext();
    if (context.state !== "running") await context.resume();
  } catch (error) {
    console.error("Could not enable the notification sound:", error);
  }
}

export function playNotificationSound(kind: NotificationKind) {
  if (context?.state !== "running") return;

  for (const { frequency, delay } of NOTES[kind]) {
    const start = context.currentTime + delay;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(VOLUME, start + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.35);
    oscillator.connect(gain).connect(context.destination);
    oscillator.start(start);
    oscillator.stop(start + 0.35);
  }
}
