import type { DeliveryQuote, ZoneId } from "./types";

export const FREE_DELIVERY_FROM = 5000;
/** Orders placed before this hour (Dhaka time) are handed to the courier the same day. */
export const CUTOFF_HOUR = 14;

interface ZoneRule {
  label: string;
  fee: number;
  /** Working days after dispatch, inclusive range. Fridays are not working days. */
  minDays: number;
  maxDays: number;
}

export const ZONES: Record<ZoneId, ZoneRule> = {
  dhaka: { label: "Inside Dhaka city", fee: 60, minDays: 1, maxDays: 2 },
  "dhaka-near": { label: "Greater Dhaka", fee: 100, minDays: 2, maxDays: 3 },
  outside: { label: "Outside Dhaka", fee: 130, minDays: 3, maxDays: 5 },
};

export const DHAKA_CITY = "Dhaka city";

const GREATER_DHAKA = [
  "Dhaka (Savar, Keraniganj, Dohar, Nawabganj)",
  "Gazipur", "Narayanganj", "Munshiganj", "Narsingdi", "Manikganj",
];

const OTHER_DISTRICTS = [
  "Bagerhat", "Bandarban", "Barguna", "Barishal", "Bhola", "Bogura", "Brahmanbaria", "Chandpur", "Chattogram",
  "Chuadanga", "Cumilla", "Cox's Bazar", "Dinajpur", "Faridpur", "Feni", "Gaibandha", "Gopalganj", "Habiganj",
  "Jamalpur", "Jashore", "Jhalokati", "Jhenaidah", "Joypurhat", "Khagrachhari", "Khulna", "Kishoreganj",
  "Kurigram", "Kushtia", "Lakshmipur", "Lalmonirhat", "Madaripur", "Magura", "Meherpur", "Moulvibazar",
  "Mymensingh", "Naogaon", "Narail", "Natore", "Chapainawabganj", "Netrokona", "Nilphamari", "Noakhali",
  "Pabna", "Panchagarh", "Patuakhali", "Pirojpur", "Rajbari", "Rajshahi", "Rangamati", "Rangpur", "Satkhira",
  "Shariatpur", "Sherpur", "Sirajganj", "Sunamganj", "Sylhet", "Tangail", "Thakurgaon",
];

export const DISTRICTS: string[] = [DHAKA_CITY, ...GREATER_DHAKA, ...OTHER_DISTRICTS];

export function zoneFor(district: string): ZoneId | null {
  if (district === DHAKA_CITY) return "dhaka";
  if (GREATER_DHAKA.includes(district)) return "dhaka-near";
  if (OTHER_DISTRICTS.includes(district)) return "outside";
  return null;
}

const DAY = 86_400_000;
const isoDay = (d: Date) => d.toISOString().slice(0, 10);

/** Dhaka is UTC+6 with no daylight saving; shift so UTC getters read Dhaka wall-clock. */
function dhakaClock(now: Date): Date {
  return new Date(now.getTime() + 6 * 3_600_000);
}

const isFriday = (d: Date) => d.getUTCDay() === 5;

function addWorkingDays(from: Date, n: number): Date {
  let d = new Date(from);
  let left = n;
  while (left > 0) {
    d = new Date(d.getTime() + DAY);
    if (!isFriday(d)) left--;
  }
  return d;
}

/** The day the courier collects the parcel: today before the cutoff, otherwise the next working day. */
export function dispatchDay(now: Date): string {
  const local = dhakaClock(now);
  let day = new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate()));
  const afterCutoff = local.getUTCHours() >= CUTOFF_HOUR;
  if (afterCutoff || isFriday(day)) {
    do day = new Date(day.getTime() + DAY); while (isFriday(day));
  }
  return isoDay(day);
}

export function quoteDelivery(district: string, subtotal: number, now: Date = new Date()): DeliveryQuote | null {
  const zone = zoneFor(district);
  if (!zone) return null;
  const rule = ZONES[zone];
  const dispatch = new Date(dispatchDay(now) + "T00:00:00Z");
  const freeApplied = subtotal >= FREE_DELIVERY_FROM;
  return {
    zone,
    zoneLabel: rule.label,
    fee: freeApplied ? 0 : rule.fee,
    freeApplied,
    from: isoDay(addWorkingDays(dispatch, rule.minDays)),
    to: isoDay(addWorkingDays(dispatch, rule.maxDays)),
  };
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "Mon 3 Nov", built by hand from the ISO day so it never shifts with the viewer's timezone or browser locale. */
export function formatDay(iso: string): string {
  const d = new Date(iso + "T00:00:00Z");
  return `${WEEKDAYS[d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
}

export function formatRange(q: Pick<DeliveryQuote, "from" | "to">): string {
  return q.from === q.to ? formatDay(q.from) : `${formatDay(q.from)} to ${formatDay(q.to)}`;
}

export const formatTaka = (n: number) => "৳" + n.toLocaleString("en-US");
