import { orderConfirmationMail, passwordChangedMail, passwordResetMail, readOutbox, sendMail } from "./email";
import { placeOrder } from "./checkout";
import type { CustomerForm } from "./types";

const form: CustomerForm = {
  name: "Nila Rahman", phone: "01712345678", email: "nila@example.com", district: "Dhaka city",
  address: "House 4, Road 7, Dhanmondi", note: "",
};
const thu = new Date("2026-10-22T04:00:00Z");
const lines = [{ productId: "kumudini-indigo", size: "M" as const, qty: 1 }];

describe("order confirmation", () => {
  it("is sent when the shopper gave an email, with the figures from the order", async () => {
    const r = await placeOrder(lines, form, thu);
    if (!r.ok) throw new Error("expected success");
    const [mail] = readOutbox();
    expect(mail.to).toBe("nila@example.com");
    expect(mail.subject).toBe(`Your Neel Kumudini order ${r.order.id}`);
    for (const part of [r.order.id, "Indigo Wrap Dress", "৳3,450", "৳60", "৳3,510", "Sat 24 Oct to Sun 25 Oct", "01712345678", "cash"]) {
      expect(mail.text).toContain(part);
    }
    expect(mail.html).toContain(r.order.id);
  });

  it("is not sent when there is no email, and the order still goes through", async () => {
    const r = await placeOrder(lines, { ...form, email: "" }, thu);
    expect(r.ok).toBe(true);
    expect(readOutbox()).toHaveLength(0);
  });

  it("is not sent when the order fails", async () => {
    const r = await placeOrder([{ productId: "kumudini-ink", size: "L", qty: 1 }], form, thu); // sold out
    expect(r.ok).toBe(false);
    expect(readOutbox()).toHaveLength(0);
  });

  it("escapes anything the shopper typed before it goes into the HTML", async () => {
    const r = await placeOrder(lines, { ...form, name: `<img src=x onerror=alert(1)> Nila`, address: `<script>alert(1)</script> House 4, Road 7`, district: "Dhaka city" }, thu);
    if (!r.ok) throw new Error("expected success");
    const mail = orderConfirmationMail(r.order)!;
    expect(mail.html).not.toContain("<script>");
    expect(mail.html).not.toContain("<img");
    expect(mail.html).toContain("&lt;script&gt;");
  });
});

describe("account emails", () => {
  it("reset mail has the link in both parts, and the link cannot be turned into a script URL", () => {
    const m = passwordResetMail("a@b.co", "https://shop.example/#/reset/abc", 30);
    expect(m.text).toContain("https://shop.example/#/reset/abc");
    expect(m.html).toContain('href="https://shop.example/#/reset/abc"');
    expect(m.text).toContain("30 minutes");
    expect(passwordResetMail("a@b.co", "javascript:alert(1)", 30).html).not.toContain("javascript:");
  });

  it("keeps only the newest 50 messages", () => {
    for (let i = 0; i < 55; i++) sendMail({ ...passwordChangedMail("a@b.co"), subject: "m" + i });
    const box = readOutbox();
    expect(box).toHaveLength(50);
    expect(box[0].subject).toBe("m54");
  });
});
