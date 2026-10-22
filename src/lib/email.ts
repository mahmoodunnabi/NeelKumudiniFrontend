import type { Order } from "./types";
import { formatRange, formatTaka } from "./delivery";

export interface Mail {
  id: string;
  to: string;
  subject: string;
  text: string;
  html: string;
  sentAt: string;
}

export type MailDraft = Omit<Mail, "id" | "sentAt">;

const OUTBOX_KEY = "nk.outbox.v1";
const OUTBOX_MAX = 50;

/**
 * There is no mail server behind this storefront, so "sending" puts the message in a mailbox
 * the page can show (#/mailbox). Replace `sendMail` with a call to your backend or email
 * provider; the templates below stay as they are.
 */
export function sendMail(draft: MailDraft, now: Date = new Date()): Mail {
  const mail: Mail = { ...draft, id: crypto.randomUUID(), sentAt: now.toISOString() };
  try { localStorage.setItem(OUTBOX_KEY, JSON.stringify([mail, ...readOutbox()].slice(0, OUTBOX_MAX))); } catch { /* mailbox unavailable */ }
  return mail;
}

export function readOutbox(): Mail[] {
  try { return JSON.parse(localStorage.getItem(OUTBOX_KEY) ?? "[]") as Mail[]; } catch { return []; }
}

export function clearOutbox() {
  try { localStorage.removeItem(OUTBOX_KEY); } catch { /* nothing to clear */ }
}

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

/** Only http(s) links go into an email button. */
const safeUrl = (u: string) => (/^https?:\/\//i.test(u) ? esc(u) : "#");

function wrap(title: string, body: string): string {
  return `<!doctype html><html><body style="margin:0;background:#f6f3ee;font-family:Arial,sans-serif;color:#1c2340">
<div style="max-width:560px;margin:0 auto;padding:24px">
<p style="font:22px Georgia,serif;margin:0 0 16px">Neel Kumudini</p>
<div style="background:#fff;border:1px solid #d9d4ca;border-radius:10px;padding:20px">
<h1 style="font:400 22px Georgia,serif;margin:0 0 12px">${esc(title)}</h1>
${body}
</div></div></body></html>`;
}

export function orderConfirmationMail(o: Order): MailDraft | null {
  const to = o.customer.email.trim();
  if (!to) return null;
  const first = o.customer.name.split(" ")[0];
  const when = formatRange(o.delivery);
  const fee = o.delivery.fee ? formatTaka(o.delivery.fee) : "Free";
  const lineText = o.lines.map((l) => `- ${l.name}, size ${l.size} x ${l.qty}: ${formatTaka(l.unitPrice * l.qty)}`).join("\n");
  const text = [
    `Hi ${first},`,
    "",
    `Thank you for your order ${o.id}.`,
    "",
    lineText,
    "",
    `Items: ${formatTaka(o.subtotal)}`,
    `Delivery (${o.delivery.zoneLabel}): ${fee}`,
    `Pay the courier: ${formatTaka(o.total)} in cash`,
    "",
    `Arrives: ${when}`,
    `To: ${o.customer.address}, ${o.customer.district}`,
    `The courier will phone ${o.customer.phone} before delivery. Please keep the cash ready.`,
    "",
    "Neel Kumudini",
  ].join("\n");
  const rows = o.lines.map((l) =>
    `<tr><td style="padding:4px 0">${esc(l.name)}, size ${esc(l.size)} × ${l.qty}</td><td style="text-align:right">${formatTaka(l.unitPrice * l.qty)}</td></tr>`).join("");
  const html = wrap(`Thank you, ${first}`, `
<p>Your order <strong>${esc(o.id)}</strong> is placed.</p>
<table style="width:100%;border-collapse:collapse">${rows}
<tr><td style="padding-top:8px;border-top:1px solid #d9d4ca">Items</td><td style="text-align:right;padding-top:8px;border-top:1px solid #d9d4ca">${formatTaka(o.subtotal)}</td></tr>
<tr><td>Delivery (${esc(o.delivery.zoneLabel)})</td><td style="text-align:right">${fee}</td></tr>
<tr><td><strong>Pay the courier</strong></td><td style="text-align:right"><strong>${formatTaka(o.total)}</strong></td></tr></table>
<p><strong>Arrives:</strong> ${esc(when)}<br><strong>To:</strong> ${esc(o.customer.address)}, ${esc(o.customer.district)}</p>
<p>The courier will phone ${esc(o.customer.phone)} before delivery. Please keep the cash ready.</p>`);
  return { to, subject: `Your Neel Kumudini order ${o.id}`, text, html };
}

export function passwordResetMail(to: string, link: string, minutes: number): MailDraft {
  const text = [
    "Someone asked to reset the password for this Neel Kumudini account.",
    "",
    `Set a new password: ${link}`,
    "",
    `The link works once and expires in ${minutes} minutes.`,
    "If you did not ask for this, ignore this email. Your password has not changed.",
  ].join("\n");
  const html = wrap("Reset your password", `
<p>Someone asked to reset the password for this Neel Kumudini account.</p>
<p><a href="${safeUrl(link)}" style="display:inline-block;background:#28357a;color:#fff;padding:10px 16px;border-radius:8px;text-decoration:none">Set a new password</a></p>
<p>The link works once and expires in ${minutes} minutes.</p>
<p>If you did not ask for this, ignore this email. Your password has not changed.</p>`);
  return { to, subject: "Reset your Neel Kumudini password", text, html };
}

export function passwordChangedMail(to: string): MailDraft {
  const text = [
    "The password for your Neel Kumudini account was just changed, and you were signed out everywhere.",
    "",
    "If this was not you, reset your password again straight away.",
  ].join("\n");
  const html = wrap("Your password was changed", `
<p>The password for your Neel Kumudini account was just changed, and you were signed out everywhere.</p>
<p>If this was not you, reset your password again straight away.</p>`);
  return { to, subject: "Your Neel Kumudini password was changed", text, html };
}
