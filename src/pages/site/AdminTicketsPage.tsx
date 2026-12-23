import { useCallback, useEffect, useState } from "react";
import { SITE_STYLES } from "@/pages/site-shared";
import { LoginForm, buttonStyle, labelStyle, secondaryButtonStyle, wrapStyle } from "@/pages/site/AdminRecipesPage";
import { money } from "@/pages/site/TicketPages";
import { uploadImage } from "@/pages/site/AdminKit";

/* /admin/tickets — Dyllan's own events: create and edit them, see who's coming
   (with allergies), print the guest list, and issue credit codes. Refunds and
   discount codes are done in Stripe; this page picks the refunds up. */

type AddOn = { key: string; name: string; price_cents: number };
type Logo = { src: string; name: string };
type AdminEvent = {
  id: number;
  slug: string;
  name: string;
  date: string;
  time_label: string;
  location: string;
  about: string;
  price_cents: number | null;
  capacity: number | null;
  max_per_order: number;
  add_ons: AddOn[];
  status: "draft" | "early_list" | "on_sale" | "closed";
  preview_key?: string;
  test: boolean;
  kind: "dinner" | "workshop";
  partner: string | null;
  ticket_links: { label: string; url: string }[];
  logos: Logo[];
  photos: string[];
  sold: number;
  held: number;
  revenue: number;
  tax: number;
};
type AdminOrder = {
  id: number;
  event_id: number;
  status: string;
  seats: number;
  add_ons: { name: string; qty: number }[];
  amount_total: number | null;
  amount_discount: number | null;
  amount_tax: number;
  amount_refunded: number;
  promo_code: string | null;
  buyer_name: string | null;
  buyer_email: string | null;
  buyer_phone: string | null;
  guests: { name: string; diet: string }[];
  guests_at: string | null;
  livemode: boolean;
  created_at: string;
  paymentUrl: string | null;
};
type AdminGift = {
  id: number;
  kind: "gift" | "credit";
  amount_cents: number;
  code: string;
  recipient_name: string | null;
  from_name: string | null;
  buyer_name: string | null;
  order_id: number | null;
  note: string | null;
  redeemed: number;
  livemode: boolean;
  created_at: string;
};
type Draft = {
  id?: number;
  name: string;
  date: string;
  time: string;
  location: string;
  about: string;
  price: string;
  capacity: string;
  maxPerOrder: string;
  status: "draft" | "early_list" | "on_sale" | "closed";
  test: boolean;
  addOns: { name: string; price: string }[];
  kind: "dinner" | "workshop";
  sellsHere: boolean;
  partner: string;
  ticketLinks: { label: string; url: string }[];
  logos: Logo[];
  photos: string[];
};

const EMPTY: Draft = {
  name: "",
  date: "",
  time: "",
  location: "",
  about: "",
  price: "",
  capacity: "",
  maxPerOrder: "8",
  status: "draft",
  test: false,
  addOns: [],
  kind: "dinner",
  sellsHere: true,
  partner: "",
  ticketLinks: [{ label: "Tickets", url: "" }],
  logos: [],
  photos: [],
};

const STATUS_LABEL = { draft: "Draft (hidden)", early_list: "Early list (public, no prices)", on_sale: "On sale", closed: "Closed" };
type Interest = { id: number; event_id: number; name: string | null; email: string; created_at: string };
const field: React.CSSProperties = { width: "100%", padding: "8px 10px", border: "1px solid var(--line)", fontFamily: "Georgia, serif", fontSize: 15, marginBottom: 14, background: "#fff" };
const cell: React.CSSProperties = { padding: "8px 10px", borderBottom: "1px solid var(--line)", textAlign: "left", verticalAlign: "top", fontSize: 14 };
const badge = (bg: string): React.CSSProperties => ({ display: "inline-block", fontFamily: "'Courier New', monospace", fontSize: 11, padding: "2px 7px", background: bg, color: "#fff", marginLeft: 8, verticalAlign: "middle" });

const shortDate = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric" });

function toDraft(e: AdminEvent): Draft {
  return {
    id: e.id,
    name: e.name,
    date: e.date,
    time: e.time_label,
    location: e.location,
    about: e.about,
    price: e.price_cents != null ? String(e.price_cents / 100) : "",
    capacity: e.capacity != null ? String(e.capacity) : "",
    maxPerOrder: String(e.max_per_order),
    status: e.status,
    test: e.test,
    addOns: e.add_ons.map((a) => ({ name: a.name, price: String(a.price_cents / 100) })),
    kind: e.kind,
    sellsHere: !e.partner,
    partner: e.partner ?? "",
    ticketLinks: e.ticket_links.length ? e.ticket_links.map((l) => ({ ...l })) : [{ label: "Tickets", url: "" }],
    logos: e.logos.map((l) => ({ ...l })),
    photos: [...e.photos],
  };
}

function EventForm({ initial, onDone }: { initial: Draft; onDone: () => void }) {
  const [d, setD] = useState<Draft>(initial);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const set = (k: keyof Draft) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setD({ ...d, [k]: e.target.value });

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const res = await fetch("/api/admin/tickets", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "saveEvent", event: { ...d, partner: d.sellsHere ? "" : d.partner } }),
    });
    setBusy(false);
    if (!res.ok) return setError((await res.json()).error || "Couldn't save.");
    onDone();
  }

  return (
    <form onSubmit={save} style={{ border: "1px solid var(--line)", background: "#fff", padding: 24, margin: "20px 0 36px" }}>
      <h2 style={{ fontSize: 22, marginTop: 0 }}>{d.id ? "Edit event" : "New event"}</h2>
      {error ? <p style={{ color: "var(--rust-deep)" }}>{error}</p> : null}
      <label style={labelStyle}>Who sells the tickets?</label>
      <div style={{ display: "flex", gap: 18, flexWrap: "wrap", fontSize: 15, marginBottom: 16 }}>
        <label>
          <input type="radio" checked={d.sellsHere} onChange={() => setD({ ...d, sellsHere: true })} /> I do — tickets on this site
        </label>
        <label>
          <input type="radio" checked={!d.sellsHere} onChange={() => setD({ ...d, sellsHere: false })} /> A partner (farm, venue) — link to their tickets
        </label>
      </div>
      <label style={labelStyle}>Name</label>
      <input style={field} value={d.name} onChange={set("name")} required placeholder="Fall Harvest Dinner" />
      {!d.sellsHere ? (
        <>
          <label style={labelStyle}>Partner</label>
          <input style={field} value={d.partner} onChange={set("partner")} required placeholder="Finley Farms" />
          <label style={labelStyle}>Their ticket link{d.ticketLinks.length > 1 ? "s (e.g. one per menu)" : ""}</label>
          {d.ticketLinks.map((l, i) => (
            <div key={`link-${i}`} style={{ display: "flex", gap: 10 }}>
              {d.ticketLinks.length > 1 ? (
                <input
                  style={{ ...field, flex: 1 }}
                  placeholder="Vegetarian"
                  value={l.label}
                  onChange={(e) => setD({ ...d, ticketLinks: d.ticketLinks.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)) })}
                />
              ) : null}
              <input
                style={{ ...field, flex: 3 }}
                placeholder="https://…"
                value={l.url}
                onChange={(e) => setD({ ...d, ticketLinks: d.ticketLinks.map((x, j) => (j === i ? { ...x, url: e.target.value } : x)) })}
              />
              {d.ticketLinks.length > 1 ? (
                <button type="button" style={{ ...secondaryButtonStyle, marginBottom: 14 }} onClick={() => setD({ ...d, ticketLinks: d.ticketLinks.filter((_, j) => j !== i) })}>
                  Remove
                </button>
              ) : null}
            </div>
          ))}
          <button
            type="button"
            style={{ ...secondaryButtonStyle, marginBottom: 18 }}
            onClick={() =>
              setD({ ...d, ticketLinks: [...d.ticketLinks.map((l) => ({ ...l, label: l.label === "Tickets" ? "" : l.label })), { label: "", url: "" }] })
            }
          >
            + Another ticket link
          </button>
        </>
      ) : null}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(160px,1fr))", gap: "0 16px" }}>
        <div>
          <label style={labelStyle}>Type</label>
          <select style={field} value={d.kind} onChange={set("kind")}>
            <option value="dinner">Dinner</option>
            <option value="workshop">Workshop / class</option>
          </select>
        </div>
        <div>
          <label style={labelStyle}>Date</label>
          <input style={field} type="date" value={d.date} onChange={set("date")} required />
        </div>
        <div>
          <label style={labelStyle}>Time</label>
          <input style={field} value={d.time} onChange={set("time")} placeholder="6–9pm" />
        </div>
        <div>
          <label style={labelStyle}>Location</label>
          <input style={field} value={d.location} onChange={set("location")} placeholder="Seymour, MO" />
        </div>
        <div>
          <label style={labelStyle}>{d.sellsHere ? "Price per guest ($)" : "Price to show ($, optional)"}</label>
          <input style={field} inputMode="decimal" value={d.price} onChange={set("price")} required={d.sellsHere} />
        </div>
        {d.sellsHere ? (
          <>
            <div>
              <label style={labelStyle}>Seats</label>
              <input style={field} inputMode="numeric" value={d.capacity} onChange={set("capacity")} required />
            </div>
            <div>
              <label style={labelStyle}>Max per order</label>
              <input style={field} inputMode="numeric" value={d.maxPerOrder} onChange={set("maxPerOrder")} />
            </div>
          </>
        ) : null}
      </div>
      <label style={labelStyle}>Logos (optional — the venue or farm hosting it, a wine partner…)</label>
      {d.logos.map((l, i) => (
        <div key={`logo-${i}`} style={{ display: "flex", gap: 10, alignItems: "center" }}>
          <img src={l.src} alt="" style={{ width: 56, height: 56, borderRadius: "50%", objectFit: "cover", border: "1px solid var(--line)", marginBottom: 14, flex: "none" }} />
          <input
            style={{ ...field, flex: 1 }}
            placeholder="Whose logo? e.g. Pennington Wines"
            value={l.name}
            onChange={(e) => setD({ ...d, logos: d.logos.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)) })}
          />
          <button type="button" style={{ ...secondaryButtonStyle, marginBottom: 14 }} onClick={() => setD({ ...d, logos: d.logos.filter((_, j) => j !== i) })}>
            Remove
          </button>
        </div>
      ))}
      {d.logos.length < 4 ? (
        <div style={{ display: "flex", gap: 14, alignItems: "center", marginBottom: 16, flexWrap: "wrap" }}>
          <input
            type="file"
            accept="image/*"
            disabled={uploading}
            onChange={async (e) => {
              const input = e.target;
              const file = input.files?.[0];
              if (!file) return;
              setUploading(true);
              setError("");
              try {
                const url = await uploadImage(file, "hosts");
                setD((cur) => ({ ...cur, logos: [...cur.logos, { src: url, name: "" }] }));
              } catch (err) {
                setError(err instanceof Error ? err.message : "Upload failed.");
              } finally {
                setUploading(false);
                input.value = "";
              }
            }}
          />
          {uploading ? <span style={{ fontSize: 14 }}>Uploading…</span> : null}
        </div>
      ) : null}
      <label style={labelStyle}>Photos (optional — the first is the main photo and the picture when the link is shared)</label>
      {d.photos.map((src, i) => (
        <div key={src} style={{ display: "flex", gap: 10, alignItems: "center", marginBottom: 10, flexWrap: "wrap" }}>
          <img src={src} alt="" style={{ width: 96, height: 72, objectFit: "cover", border: "1px solid var(--line)", flex: "none" }} />
          {i === 0 ? (
            <span style={{ fontSize: 14 }}>Main photo</span>
          ) : (
            <button type="button" style={secondaryButtonStyle} onClick={() => setD({ ...d, photos: [src, ...d.photos.filter((x) => x !== src)] })}>
              Make main
            </button>
          )}
          <button type="button" style={secondaryButtonStyle} onClick={() => setD({ ...d, photos: d.photos.filter((x) => x !== src) })}>
            Remove
          </button>
        </div>
      ))}
      <div style={{ display: "flex", gap: 14, alignItems: "center", marginBottom: 16, flexWrap: "wrap" }}>
        {d.photos.length >= 12 ? null : (
          <input
            type="file"
            accept="image/*"
            disabled={uploading}
            onChange={async (e) => {
              const input = e.target;
              const file = input.files?.[0];
              if (!file) return;
              setUploading(true);
              setError("");
              try {
                const url = await uploadImage(file, "events");
                setD((cur) => ({ ...cur, photos: [...cur.photos, url] }));
              } catch (err) {
                setError(err instanceof Error ? err.message : "Upload failed.");
              } finally {
                setUploading(false);
                input.value = "";
              }
            }}
          />
        )}
      </div>
      <label style={labelStyle}>About (the first paragraph also shows in the list of dates)</label>
      <textarea style={{ ...field, minHeight: 140 }} value={d.about} onChange={set("about")} />
      {d.sellsHere ? <label style={labelStyle}>Add-ons (optional — e.g. a wine pairing)</label> : null}
      {!d.sellsHere ? null : d.addOns.map((a, i) => (
        <div key={`addon-${i}`} style={{ display: "flex", gap: 10 }}>
          <input
            style={{ ...field, flex: 3 }}
            placeholder="Wine pairing"
            value={a.name}
            onChange={(e) => setD({ ...d, addOns: d.addOns.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)) })}
          />
          <input
            style={{ ...field, flex: 1 }}
            placeholder="$"
            inputMode="decimal"
            value={a.price}
            onChange={(e) => setD({ ...d, addOns: d.addOns.map((x, j) => (j === i ? { ...x, price: e.target.value } : x)) })}
          />
          <button type="button" style={{ ...secondaryButtonStyle, marginBottom: 14 }} onClick={() => setD({ ...d, addOns: d.addOns.filter((_, j) => j !== i) })}>
            Remove
          </button>
        </div>
      ))}
      {d.sellsHere ? (
        <button type="button" style={{ ...secondaryButtonStyle, marginBottom: 18 }} onClick={() => setD({ ...d, addOns: [...d.addOns, { name: "", price: "" }] })}>
          + Add-on
        </button>
      ) : null}
      <div style={{ display: "flex", flexWrap: "wrap", gap: 20, alignItems: "center", marginBottom: 18 }}>
        <label>
          <span style={labelStyle}>Status</span>
          <select style={{ ...field, marginBottom: 0 }} value={d.status} onChange={set("status")}>
            {Object.entries(STATUS_LABEL).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </label>
        <label style={{ fontSize: 14 }}>
          <input type="checkbox" checked={d.test} onChange={(e) => setD({ ...d, test: e.target.checked })} /> Test event — hidden from the
          public lists, reachable by its link
        </label>
      </div>
      <button type="submit" style={buttonStyle} disabled={busy}>
        {busy ? "Saving…" : "Save event"}
      </button>{" "}
      <button type="button" style={secondaryButtonStyle} onClick={onDone}>
        Cancel
      </button>
    </form>
  );
}

// People who joined an early list event's signup. They were promised they'd hear first, so Dyllan emails them before tickets go on sale.
function EarlyList({ people }: { people: Interest[] }) {
  const [copied, setCopied] = useState(false);
  return (
    <section style={{ margin: "0 0 28px" }}>
      <h3 style={{ fontSize: 20, marginBottom: 4 }}>Early list · {people.length} {people.length === 1 ? "person" : "people"}</h3>
      <p style={{ color: "var(--ink-soft)", fontSize: 14, marginTop: 0 }}>
        They asked to hear first when tickets open. Email them (Bcc, so they don't see each other's addresses) before you set this event to On sale.
      </p>
      {people.length ? (
        <>
          <button
            type="button"
            className="no-print"
            style={{ ...secondaryButtonStyle, marginBottom: 12 }}
            onClick={() => {
              navigator.clipboard?.writeText(people.map((p) => p.email).join(", ")).then(() => setCopied(true));
            }}
          >
            {copied ? "Copied" : "Copy all emails"}
          </button>
          <table style={{ width: "100%", borderCollapse: "collapse", background: "#fff" }}>
            <tbody>
              {people.map((p) => (
                <tr key={p.id}>
                  <td style={{ ...cell, width: "35%" }}>{p.name || "—"}</td>
                  <td style={cell}>{p.email}</td>
                  <td style={{ ...cell, color: "var(--ink-soft)", whiteSpace: "nowrap" }}>{new Date(p.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric" })}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      ) : (
        <p>Nobody yet.</p>
      )}
    </section>
  );
}

function GuestList({ event, orders, onCredit }: { event: AdminEvent; orders: AdminOrder[]; onCredit: (o: AdminOrder) => void }) {
  const paid = orders.filter((o) => o.status === "paid" || o.status === "processing");
  const refunded = orders.filter((o) => o.status === "refunded");
  const addOnTotals: Record<string, number> = {};
  for (const o of paid) for (const a of o.add_ons) addOnTotals[a.name] = (addOnTotals[a.name] ?? 0) + a.qty;
  const missing = paid.filter((o) => !o.guests_at).length;
  return (
    <section style={{ margin: "8px 0 40px" }}>
      <h2 style={{ fontSize: 24, marginBottom: 4 }}>
        {event.name} — guest list
      </h2>
      <p style={{ color: "var(--ink-soft)", marginTop: 0 }}>
        {shortDate(event.date)} · {event.sold} of {event.capacity} seats sold
        {Object.entries(addOnTotals).map(([k, n]) => ` · ${k} × ${n}`)}
        {missing ? ` · ${missing} order${missing === 1 ? " still needs" : "s still need"} guest details` : ""}
      </p>
      <button type="button" className="no-print" style={{ ...secondaryButtonStyle, marginBottom: 16 }} onClick={() => window.print()}>
        Print guest list
      </button>
      {paid.length === 0 ? <p>No tickets sold yet.</p> : null}
      {paid.map((o) => (
        <article key={o.id} style={{ border: "1px solid var(--line)", background: "#fff", padding: "16px 18px", marginBottom: 14, breakInside: "avoid" }}>
          <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: 8 }}>
            <strong>
              {o.buyer_name || "—"} · {o.seats} seat{o.seats === 1 ? "" : "s"}
              {o.status === "processing" ? <span style={badge("#8a6d1d")}>payment processing</span> : null}
              {!o.livemode ? <span style={badge("#7a7a7a")}>test</span> : null}
            </strong>
            <span style={{ fontSize: 14 }}>
              {money(o.amount_total ?? 0)} paid
              {o.amount_tax ? ` (incl. ${money(o.amount_tax)} tax)` : ""}
              {o.amount_discount ? ` (−${money(o.amount_discount)}${o.promo_code ? ` ${o.promo_code}` : ""})` : ""}
              {o.amount_refunded ? ` · ${money(o.amount_refunded)} refunded` : ""}
            </span>
          </div>
          <div style={{ fontSize: 14, color: "var(--ink-soft)", margin: "4px 0 10px" }}>
            {[o.buyer_email, o.buyer_phone].filter(Boolean).join(" · ")}
            {o.add_ons.length ? ` · ${o.add_ons.map((a) => `${a.name} × ${a.qty}`).join(", ")}` : ""}
          </div>
          {o.guests_at ? (
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <tbody>
                {o.guests.map((g, i) => (
                  <tr key={`${o.id}-${i}`}>
                    <td style={{ ...cell, width: "40%" }}>{g.name}</td>
                    <td style={{ ...cell, color: g.diet ? "var(--rust-deep)" : "var(--ink-soft)" }}>{g.diet || "No dietary notes"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p style={{ fontSize: 14, color: "var(--rust-deep)", margin: 0 }}>Guest names and allergies not added yet.</p>
          )}
          <div className="no-print" style={{ marginTop: 10, display: "flex", gap: 10, flexWrap: "wrap" }}>
            {o.paymentUrl ? (
              <a href={o.paymentUrl} target="_blank" rel="noopener" style={{ ...secondaryButtonStyle, textDecoration: "none" }}>
                Refund in Stripe
              </a>
            ) : null}
            <button type="button" style={secondaryButtonStyle} onClick={() => onCredit(o)}>
              Issue credit code
            </button>
          </div>
        </article>
      ))}
      {refunded.length ? (
        <p style={{ fontSize: 14, color: "var(--ink-soft)" }}>
          Refunded: {refunded.map((o) => `${o.buyer_name} (${o.seats})`).join(", ")}
        </p>
      ) : null}
    </section>
  );
}

export function AdminTicketsPage() {
  const [authed, setAuthed] = useState<boolean | null>(null);
  const [data, setData] = useState<{ mode: string; events: AdminEvent[]; orders: AdminOrder[]; gifts: AdminGift[]; interest?: Interest[] } | null>(null);
  const [editing, setEditing] = useState<Draft | null>(null);
  const [viewing, setViewing] = useState<number | null>(null);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    document.title = "Dinners & tickets — Wild Foods admin";
    fetch("/api/admin/session")
      .then((r) => r.json())
      .then((d) => setAuthed(Boolean(d.authed)))
      .catch(() => setAuthed(false));
  }, []);

  const load = useCallback(async () => {
    setError("");
    const res = await fetch("/api/admin/tickets");
    if (res.status === 401) return setAuthed(false);
    if (!res.ok) return setError("Couldn't load tickets. Refresh to try again.");
    setData(await res.json());
  }, []);

  useEffect(() => {
    if (authed) load();
  }, [authed, load]);

  async function credit(o: AdminOrder) {
    const amount = window.prompt(`Credit code for ${o.buyer_name} — amount in dollars:`, String((o.amount_total ?? 0) / 100));
    if (!amount) return;
    const res = await fetch("/api/admin/tickets", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "credit", orderId: o.id, amount }),
    });
    const d = await res.json();
    if (!res.ok) return setError(d.error || "Couldn't issue the credit.");
    setNotice(`Credit code for ${o.buyer_name}: ${d.code} — send it to them; it works once at any ticket checkout.`);
    load();
  }

  const wrap = (children: React.ReactNode) => (
    <>
      <style dangerouslySetInnerHTML={{ __html: `${SITE_STYLES} @media print{.no-print{display:none !important;}}` }} />
      {children}
    </>
  );

  if (authed === null) return wrap(<div style={wrapStyle}>Loading…</div>);
  if (!authed) return wrap(<LoginForm title="Tickets" onLoggedIn={() => setAuthed(true)} />);

  const viewed = data?.events.find((e) => e.id === viewing);

  return wrap(
    <div style={{ ...wrapStyle, maxWidth: 1000 }}>
      <div className="no-print" style={{ display: "flex", flexWrap: "wrap", gap: 12, justifyContent: "space-between", alignItems: "baseline" }}>
        <h1 style={{ fontSize: 28, margin: 0 }}>
          <a href="/admin" style={{ ...labelStyle, display: "block", textDecoration: "none", marginBottom: 10 }}>
            ← All admin
          </a>
          Dinners &amp; tickets
          {data?.mode === "test" ? <span style={badge("#8a6d1d")}>Stripe test mode</span> : null}
        </h1>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center" }}>
          <a href="/admin/how#dinners" style={{ ...labelStyle, display: "inline", marginBottom: 0, color: "var(--rust-deep)", textDecoration: "none" }}>
            ▶ How-to video
          </a>
          <button type="button" style={secondaryButtonStyle} onClick={load}>
            Refresh
          </button>
          <button type="button" style={buttonStyle} onClick={() => setEditing({ ...EMPTY })}>
            New event
          </button>
        </div>
      </div>
      {notice ? <p style={{ background: "#fff", border: "1px solid var(--line)", padding: "10px 14px" }}>{notice}</p> : null}
      {error ? <p style={{ color: "var(--rust-deep)" }}>{error}</p> : null}
      {editing ? (
        <EventForm
          initial={editing}
          onDone={() => {
            setEditing(null);
            load();
          }}
        />
      ) : null}
      {viewed && data && (viewed.status === "early_list" || data.interest?.some((p) => p.event_id === viewed.id)) ? (
        <EarlyList people={(data.interest ?? []).filter((p) => p.event_id === viewed.id)} />
      ) : null}
      {viewed && data ? (
        <GuestList event={viewed} orders={data.orders.filter((o) => o.event_id === viewed.id)} onCredit={credit} />
      ) : null}

      <div className="no-print">
        <h2 style={{ fontSize: 22, marginTop: 28 }}>Your events</h2>
        <p style={{ color: "var(--ink-soft)", fontSize: 14, marginTop: -8 }}>
          Your own events sell tickets here; partner dinners link to the partner's tickets. Past dates drop off the site on their own. Discount
          codes and refunds are made in Stripe.
        </p>
        {!data ? (
          <p>Loading…</p>
        ) : data.events.length === 0 ? (
          <p>No events yet.</p>
        ) : (
          <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", background: "#fff", minWidth: 560 }}>
            <thead>
              <tr>
                {["Date", "Event", "Status", "Sold", "Revenue", ""].map((h) => (
                  <th key={h} style={{ ...cell, ...labelStyle, display: "table-cell" }}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.events.map((e) => (
                <tr key={e.id}>
                  <td style={cell}>{shortDate(e.date)}</td>
                  <td style={cell}>
                    <a href={`/tickets/${e.slug}`} target="_blank" rel="noopener">
                      {e.name}
                    </a>
                    {e.test ? <span style={badge("#7a7a7a")}>test</span> : null}
                  </td>
                  <td style={cell}>
                    {STATUS_LABEL[e.status]}
                    {e.status === "draft" && e.preview_key ? (
                      <a
                        href={`/tickets/${e.slug}?preview=${e.preview_key}`}
                        target="_blank"
                        rel="noopener"
                        style={{ display: "block", fontSize: 13 }}
                        title="A private link that shows this draft as it will look. Send it to anyone who should see it before it goes on sale."
                      >
                        Preview link
                      </a>
                    ) : null}
                  </td>
                  <td style={cell}>
                    {e.partner ? `Sold by ${e.partner}` : `${e.sold} / ${e.capacity}`}
                    {e.status === "early_list" || data.interest?.some((p) => p.event_id === e.id) ? (
                      <span style={{ display: "block", fontSize: 13, color: "var(--ink-soft)" }}>
                        {(data.interest ?? []).filter((p) => p.event_id === e.id).length} on early list
                      </span>
                    ) : null}
                    {e.held ? <span style={{ color: "var(--ink-soft)" }}> (+{e.held} in checkout)</span> : null}
                  </td>
                  <td style={cell}>
                    {e.partner ? "—" : money(e.revenue)}
                    {e.tax ? <span style={{ display: "block", fontSize: 13, color: "var(--ink-soft)" }}>incl. {money(e.tax)} sales tax</span> : null}
                  </td>
                  <td style={{ ...cell, whiteSpace: "nowrap" }}>
                    {e.partner ? null : (
                      <>
                        <button type="button" style={secondaryButtonStyle} onClick={() => setViewing(e.id)}>
                          Guest list
                        </button>{" "}
                      </>
                    )}
                    <button type="button" style={secondaryButtonStyle} onClick={() => setEditing(toDraft(e))}>
                      Edit
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        )}

        <h2 style={{ fontSize: 22, marginTop: 40 }}>Gift certificates &amp; credits</h2>
        {!data || data.gifts.length === 0 ? (
          <p style={{ color: "var(--ink-soft)" }}>None issued yet.</p>
        ) : (
          <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", background: "#fff", minWidth: 560 }}>
            <thead>
              <tr>
                {["Issued", "Kind", "Amount", "Code", "For", "Used"].map((h) => (
                  <th key={h} style={{ ...cell, ...labelStyle, display: "table-cell" }}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.gifts.map((g) => (
                <tr key={g.id}>
                  <td style={cell}>{new Date(g.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric" })}</td>
                  <td style={cell}>
                    {g.kind === "gift" ? "Gift certificate" : "Credit"}
                    {!g.livemode ? <span style={badge("#7a7a7a")}>test</span> : null}
                  </td>
                  <td style={cell}>{money(g.amount_cents)}</td>
                  <td style={{ ...cell, fontFamily: "'Courier New', monospace" }}>{g.code}</td>
                  <td style={cell}>
                    {g.kind === "gift"
                      ? [g.recipient_name && `to ${g.recipient_name}`, (g.from_name || g.buyer_name) && `from ${g.from_name || g.buyer_name}`].filter(Boolean).join(", ")
                      : g.recipient_name}
                    {g.note ? ` — ${g.note}` : ""}
                  </td>
                  <td style={cell}>{g.redeemed ? "Used" : "Not yet"}</td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        )}
      </div>
    </div>,
  );
}
