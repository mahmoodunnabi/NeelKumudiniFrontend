import { useState } from "react";
import { clearOutbox, readOutbox } from "../lib/email";

/** Stand-in for a real inbox. Remove this page when emails go through a real provider. */
export function Mailbox() {
  const [mails, setMails] = useState(readOutbox);
  const [open, setOpen] = useState<string | null>(null);
  return (
    <section aria-labelledby="mb-h">
      <h1 id="mb-h">Mailbox</h1>
      <p className="hint">This storefront has no mail server yet, so the emails it would send appear here.</p>
      {mails.length > 0 && <button className="btn" type="button" onClick={() => { clearOutbox(); setMails([]); }}>Clear</button>}
      {mails.length === 0 && <p>No emails yet.</p>}
      <ul className="lines">
        {mails.map((m) => (
          <li key={m.id} className="mail">
            <button className="btn link" type="button" aria-expanded={open === m.id} onClick={() => setOpen(open === m.id ? null : m.id)}>
              {m.subject}
            </button>
            <span className="hint"> to {m.to} · {new Date(m.sentAt).toLocaleString("en-GB")}</span>
            {open === m.id && <pre className="mailtext">{m.text}</pre>}
          </li>
        ))}
      </ul>
    </section>
  );
}
