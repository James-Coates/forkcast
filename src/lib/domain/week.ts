const MALTA = "Europe/Malta";

export function currentWeekStart(now = new Date(), timeZone = MALTA): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    weekday: "short",
  }).formatToParts(now);
  const year = Number(parts.find((part) => part.type === "year")?.value);
  const month = Number(parts.find((part) => part.type === "month")?.value);
  const day = Number(parts.find((part) => part.type === "day")?.value);
  const weekday = parts.find((part) => part.type === "weekday")?.value ?? "Mon";
  const index: Record<string, number> = { Mon: 0, Tue: 1, Wed: 2, Thu: 3, Fri: 4, Sat: 5, Sun: 6 };
  const utc = new Date(Date.UTC(year, month - 1, day));
  utc.setUTCDate(utc.getUTCDate() - (index[weekday] ?? 0));
  return utc.toISOString().slice(0, 10);
}

export function formatWeek(startsOn: string): string {
  const date = new Date(`${startsOn}T12:00:00Z`);
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }).format(date);
}

export function greeting(now = new Date(), timeZone = MALTA): string {
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", { timeZone, hour: "numeric", hourCycle: "h23" }).format(now),
  );
  if (hour < 11) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export function defaultStapleSeeds() {
  return [
    { name: "Milk", section: "Dairy & eggs" as const, quantity: 2, unit: "L", mode: "always" as const },
    { name: "Bread", section: "Bakery" as const, quantity: 1, unit: "loaf", mode: "always" as const },
    { name: "Eggs", section: "Dairy & eggs" as const, quantity: 12, unit: null, mode: "always" as const },
    { name: "Fruit for the kids", section: "Produce" as const, quantity: 1, unit: "bag", mode: "always" as const },
    { name: "Butter", section: "Dairy & eggs" as const, quantity: 250, unit: "g", mode: "ask" as const },
  ];
}
