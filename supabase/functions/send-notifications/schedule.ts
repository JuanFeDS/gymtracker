export const UTC_OFFSET_HOURS = -5;
export const DIMENSIONS = ["animo", "energia", "estres", "apetito", "dolor_muscular", "motivacion"];

const PER_DAY = 3;
const START_MINUTE = 8 * 60;
const END_MINUTE = 21 * 60;
const GAP_MINUTES = 3 * 60;
const GRACE_MINUTES = 30;

export const localParts = (instant: Date) => {
  const local = new Date(instant.getTime() + UTC_OFFSET_HOURS * 3600 * 1000);
  return { day: local.toISOString().slice(0, 10), minute: local.getUTCHours() * 60 + local.getUTCMinutes() };
};

export const instantAt = (day: string, minute: number) =>
  new Date(Date.parse(`${day}T00:00:00Z`) + (minute - UTC_OFFSET_HOURS * 60) * 60000);

// mañana, mediodía, tarde y noche
export const dayPart = (minute: number) => [12 * 60, 15 * 60, 18 * 60, Infinity].findIndex((end) => minute < end);

function seededRandom(seed: string) {
  let state = 2166136261;
  for (const char of seed) state = Math.imul(state ^ char.charCodeAt(0), 16777619);
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let value = Math.imul(state ^ (state >>> 15), 1 | state);
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

// El plan del día sale de una semilla: cada ejecución del cron calcula las mismas horas sin guardarlas.
export function dailyPlan(userId: string, day: string) {
  const random = seededRandom(`${userId}|${day}`);
  const slack = END_MINUTE - START_MINUTE - (PER_DAY - 1) * GAP_MINUTES;
  const offsets = Array.from({ length: PER_DAY }, () => Math.floor(random() * slack)).sort((a, b) => a - b);
  return offsets.map((offset, index) => START_MINUTE + index * GAP_MINUTES + offset);
}

export const dueSlot = (plan: number[], minute: number) => plan.find((slot) => minute >= slot && minute < slot + GRACE_MINUTES);

export function pickDimension(history: { dimension: string; minute: number }[], exclude: Set<string>, minute: number, random = Math.random) {
  const candidates = DIMENSIONS.filter((dimension) => !exclude.has(dimension));
  const scored = candidates.map((dimension) => {
    const own = history.filter((item) => item.dimension === dimension);
    return { dimension, inPart: own.filter((item) => dayPart(item.minute) === dayPart(minute)).length, total: own.length, tie: random() };
  });
  scored.sort((a, b) => a.inPart - b.inPart || a.total - b.total || a.tie - b.tie);
  return scored[0]?.dimension;
}
