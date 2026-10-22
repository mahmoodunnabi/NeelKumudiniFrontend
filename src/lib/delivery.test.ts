import { dispatchDay, quoteDelivery, zoneFor, DISTRICTS, DHAKA_CITY, formatRange } from "./delivery";

// 2026-10-22 is a Thursday. Dhaka is UTC+6, so 04:00Z is 10:00 in Dhaka and 09:00Z is 15:00.
const thuMorning = new Date("2026-10-22T04:00:00Z");
const thuAfternoon = new Date("2026-10-22T09:00:00Z");

describe("delivery", () => {
  it("dispatches the same day before the 2 pm cutoff, next working day after, and never on a Friday", () => {
    expect(dispatchDay(thuMorning)).toBe("2026-10-22");
    expect(dispatchDay(thuAfternoon)).toBe("2026-10-24"); // Fri skipped, Sat
    expect(dispatchDay(new Date("2026-10-23T05:00:00Z"))).toBe("2026-10-24"); // Friday morning
  });

  it("reads the cutoff in Dhaka time, not the viewer's", () => {
    // 19:00Z Thursday is already 01:00 Friday in Dhaka.
    expect(dispatchDay(new Date("2026-10-22T19:00:00Z"))).toBe("2026-10-24");
  });

  it("gives each zone its own fee and date range, skipping Fridays", () => {
    const dhaka = quoteDelivery(DHAKA_CITY, 3000, thuMorning)!;
    expect([dhaka.fee, dhaka.from, dhaka.to]).toEqual([60, "2026-10-24", "2026-10-25"]);
    const near = quoteDelivery("Gazipur", 3000, thuMorning)!;
    expect([near.fee, near.from, near.to]).toEqual([100, "2026-10-25", "2026-10-26"]);
    const far = quoteDelivery("Sylhet", 3000, thuMorning)!;
    expect([far.fee, far.from, far.to]).toEqual([130, "2026-10-26", "2026-10-28"]);
  });

  it("makes delivery free from 5000 taka and not a taka before", () => {
    expect(quoteDelivery("Sylhet", 4999, thuMorning)!.fee).toBe(130);
    const q = quoteDelivery("Sylhet", 5000, thuMorning)!;
    expect([q.fee, q.freeApplied]).toEqual([0, true]);
  });

  it("returns null for an unknown area and covers every listed area", () => {
    expect(quoteDelivery("Atlantis", 100)).toBeNull();
    expect(quoteDelivery("", 100)).toBeNull();
    expect(DISTRICTS.every((d) => zoneFor(d) !== null)).toBe(true);
    expect(new Set(DISTRICTS).size).toBe(DISTRICTS.length);
  });

  it("formats a range without a timezone shift", () => {
    expect(formatRange({ from: "2026-10-24", to: "2026-10-25" })).toBe("Sat 24 Oct to Sun 25 Oct");
    expect(formatRange({ from: "2026-10-24", to: "2026-10-24" })).toBe("Sat 24 Oct");
  });
});
