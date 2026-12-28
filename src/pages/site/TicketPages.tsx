import { useCallback, useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router";
import { V2Page, Html, renderHeader, renderFooter } from "@/pages/v2";
import { track, trackPurchase } from "@/lib/track";

/* Tickets for Dyllan's own events: /tickets/:slug → Stripe Checkout →
   /tickets/thanks, where buyers add each guest's name and dietary needs. */

type AddOn = { key: string; name: string; price_cents: number };
type TicketEvent = {
  slug: string;
  name: string;
  date: string;
  time: string;
  location: string;
  about: string;
  priceCents: number | null;
  taxPercent: number | null;
  maxPerOrder: number;
  addOns: AddOn[];
  status: "draft" | "early_list" | "on_sale" | "closed";
  seatsLeft: number | null;
  test: boolean;
  partner: string | null;
  ticketLinks: { label: string; url: string }[];
  logos: { src: string; name: string }[];
  photos: string[];
  kind: "dinner" | "workshop";
};
type Guest = { name: string; diet: string };
type Order = {
  status: "open" | "processing" | "paid" | "expired" | "refunded";
  seats: number;
  addOns: { name: string; qty: number; price_cents: number }[];
  subtotal: number | null;
  discount: number | null;
  tax: number;
  total: number | null;
  promoCode: string | null;
  buyerName: string | null;
  buyerEmail: string | null;
  guests: Guest[];
  guestsSaved: boolean;
  event: { slug: string; name: string; date: string; time: string; location: string } | null;
};

export const money = (cents: number) => `$${(cents / 100).toLocaleString("en-US", { minimumFractionDigits: cents % 100 ? 2 : 0 })}`;

// The event's photos: the main one large, the rest as thumbnails that swap in.
function Photos({ photos, name }: { photos: string[]; name: string }) {
  const [shown, setShown] = useState(0);
  const [tall, setTall] = useState(false);
  if (!photos.length) return null;
  return (
    <div className="tk-photos">
      {/* Tall photos show whole, on a sand background, instead of cropped to the frame. */}
      <img
        key={photos[shown] ?? photos[0]}
        className={tall ? "tk-photo tall" : "tk-photo"}
        src={photos[shown] ?? photos[0]}
        alt={name}
        onLoad={(ev) => setTall(ev.currentTarget.naturalHeight > ev.currentTarget.naturalWidth)}
      />
      {photos.length > 1 ? (
        <div className="tk-thumbs">
          {photos.map((src, i) => (
            <button key={src} type="button" className={i === shown ? "on" : ""} onClick={() => setShown(i)} aria-label={`Show photo ${i + 1} of ${photos.length}`}>
              <img src={src} alt="" />
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

// Events that open with their hosts (Dyllan, 12-28): a portrait of each host above the write-up,
// and the photo gallery down in the part about the venue. Keyed by the event's slug.
const HOSTED: Record<string, { hosts: { src: string; name: string; of: string }[]; venue: string }> = {
  "from-forest-to-table-2027-06-26": {
    hosts: [
      { src: "/images/events/forest-to-table/dyllan.jpg", name: "Chef Dyllan Dale", of: "Wild Foods by Dyllan" },
      { src: "/images/events/forest-to-table/melissa.jpg", name: "Melissa Ketelsen", of: "Chicory Chickadee" },
    ],
    venue: "The location",
  },
};

// The photos and the write-up. Without hosts: the gallery, then the text. With hosts: portraits,
// text, the venue paragraph, the gallery, then the rest (or the gallery last if the venue heading is gone).
function WriteUp({ event }: { event: TicketEvent }) {
  const photos = event.photos ?? [];
  const hosted = HOSTED[event.slug];
  if (!hosted) {
    return (
      <>
        <Photos photos={photos} name={event.name} />
        <p className="tk-about">{event.about}</p>
      </>
    );
  }
  const parts = event.about.split(/\n\s*\n/);
  const venue = parts.findIndex((p) => p.trim().startsWith(hosted.venue));
  const cut = venue < 0 ? parts.length : venue + 1;
  const after = parts.slice(cut).join("\n\n");
  const portraits = hosted.hosts.map((h) => h.src);
  return (
    <>
      <div className="tk-hosts">
        {hosted.hosts.map((h) => (
          <figure key={h.src}>
            <img src={h.src} alt={h.name} />
            <figcaption>
              <strong>{h.name}</strong>
              {h.of}
            </figcaption>
          </figure>
        ))}
      </div>
      <p className="tk-about">{parts.slice(0, cut).join("\n\n")}</p>
      <div className="tk-venue">
        <Photos photos={photos.filter((src) => !portraits.includes(src))} name={event.name} />
      </div>
      {after ? <p className="tk-about">{after}</p> : null}
    </>
  );
}

export const longDate = (date: string) =>
  new Date(`${date}T12:00:00`).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" });

export function TestBar({ mode }: { mode?: string }) {
  if (mode !== "test") return null;
  return (
    <div className="testbar">
      Test mode — nothing is charged. Pay with card 4242 4242 4242 4242, any future date, any CVC.
    </div>
  );
}

export function NoIndex() {
  useEffect(() => {
    const m = document.createElement("meta");
    m.name = "robots";
    m.content = "noindex, nofollow";
    document.head.appendChild(m);
    return () => m.remove();
  }, []);
  return null;
}

function Stepper({ value, min, max, onChange, label }: { value: number; min: number; max: number; onChange: (n: number) => void; label: string }) {
  return (
    <div className="stepper" role="group" aria-label={label}>
      <button type="button" onClick={() => onChange(Math.max(min, value - 1))} disabled={value <= min} aria-label={`Fewer ${label}`}>
        −
      </button>
      <span aria-live="polite">{value}</span>
      <button type="button" onClick={() => onChange(Math.min(max, value + 1))} disabled={value >= max} aria-label={`More ${label}`}>
        +
      </button>
    </div>
  );
}

const post = (body: unknown) =>
  fetch("/api/tickets", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

// An early list event: no prices yet, just a name and email so people hear first when tickets open.
function EarlyListCard({ slug }: { slug: string }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [website, setWebsite] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");

  async function join(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await post({ action: "interest", slug, name, email, website });
      const data = await res.json();
      if (!res.ok) return setError(data.error || "Couldn't add you. Please try again.");
      track("generate_lead", { event_category: "early_list", event_label: slug });
      setDone(true);
    } catch {
      setError("Couldn't add you. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="tk-card" id="buy" onSubmit={join}>
      <div className="label">Early list</div>
      <h3 style={{ fontSize: 30, margin: "10px 0 8px" }}>Tickets open soon</h3>
      {done ? (
        <p className="notice" role="status">
          You're on the early list. We'll email you when tickets open, before they go on sale to anyone else.
        </p>
      ) : (
        <>
          <p className="tk-note" style={{ marginTop: 0, marginBottom: 18 }}>
            Pricing is still being finalized. Join the early list and you'll hear before anyone else when tickets open. With room for just 25
            guests, we expect this weekend to fill quickly.
          </p>
          {error ? <p className="notice err">{error}</p> : null}
          <label className="field">
            <span>Name</span>
            <input value={name} maxLength={120} autoComplete="name" onChange={(e) => setName(e.target.value)} />
          </label>
          <label className="field">
            <span>Email</span>
            <input type="email" required value={email} maxLength={200} autoComplete="email" onChange={(e) => setEmail(e.target.value)} />
          </label>
          {/* Hidden from people; bots fill it in. */}
          <input
            type="text"
            name="website"
            value={website}
            onChange={(e) => setWebsite(e.target.value)}
            tabIndex={-1}
            autoComplete="off"
            aria-hidden="true"
            style={{ position: "absolute", left: -9999, width: 1, height: 1, opacity: 0 }}
          />
          <button type="submit" className="btn full" disabled={busy}>
            {busy ? "Adding you…" : "Join the early list"}
          </button>
          <p className="tk-note">Free to join, and no commitment. We'll only email you about this retreat.</p>
        </>
      )}
    </form>
  );
}

export function TicketPage() {
  const { slug = "" } = useParams();
  const [params] = useSearchParams();
  const released = params.get("release");
  // A draft opened with its private preview link (from the admin): shown as it will look, no checkout.
  const preview = params.get("preview");
  const [mode, setMode] = useState<string>();
  const [event, setEvent] = useState<TicketEvent | null>();
  const [seats, setSeats] = useState(0); // set on first load: 2 for dinners, 1 for classes
  const [adds, setAdds] = useState<Record<string, number>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const res = await fetch(`/api/tickets?action=event&slug=${encodeURIComponent(slug)}${preview ? `&preview=${encodeURIComponent(preview)}` : ""}`);
    if (!res.ok) return setEvent(null);
    const data = await res.json();
    setMode(data.mode);
    setEvent(data.event);
    setSeats((s) => Math.max(1, Math.min(s || (data.event.kind === "workshop" ? 1 : 2), data.event.seatsLeft ?? 1, data.event.maxPerOrder)));
  }, [slug, preview]);

  useEffect(() => {
    (async () => {
      if (released) await post({ action: "release", ref: released }).catch(() => {});
      load();
    })();
  }, [load, released]);

  const left = event?.seatsLeft ?? 0;
  const maxSeats = event ? Math.min(event.maxPerOrder, left) : 1;
  const addOnTotal = event ? event.addOns.reduce((n, a) => n + (adds[a.key] ?? 0) * a.price_cents, 0) : 0;
  // Stripe adds the sales tax per line, rounded to the cent; this matches it.
  const rate = event?.taxPercent ?? 0;
  const lineTax = (cents: number) => Math.round((cents * rate) / 100);
  const tax = event ? lineTax(seats * (event.priceCents ?? 0)) + event.addOns.reduce((n, a) => n + lineTax((adds[a.key] ?? 0) * a.price_cents), 0) : 0;
  const total = event ? seats * (event.priceCents ?? 0) + addOnTotal + tax : 0;

  function changeSeats(n: number) {
    setSeats(n);
    setAdds((prev) => Object.fromEntries(Object.entries(prev).map(([k, v]) => [k, Math.min(v, n)])));
  }

  async function buy() {
    if (!event) return;
    setBusy(true);
    setError("");
    try {
      const res = await post({ action: "checkout", slug: event.slug, seats, addOns: adds });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Couldn't start checkout. Please try again.");
        if (typeof data.seatsLeft === "number") load();
        return;
      }
      track("begin_checkout", { currency: "USD", value: total / 100, items: [{ item_name: event.name, quantity: seats }] });
      window.location.href = data.url;
    } catch {
      setError("Couldn't start checkout. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  const draft = event?.status === "draft";
  const early = event?.status === "early_list";
  const closed = event && !draft && !early && (event.status !== "on_sale" || left < 1);

  return (
    <V2Page title={event ? `${event.name} — Tickets — Wild Foods by Dyllan` : "Tickets — Wild Foods by Dyllan"}>
      {event?.test || draft ? <NoIndex /> : null}
      <TestBar mode={mode} />
      {draft ? (
        <div className="testbar">Preview — this page is not public yet, and tickets are not on sale. Only people with this link can see it.</div>
      ) : null}
      <Html html={renderHeader("/farm-to-table")} />
      <section className="sec s-paper">
        <div className="c">
          {event === undefined ? (
            <p>Loading…</p>
          ) : event === null ? (
            <div className="sh">
              <div className="label">Tickets</div>
              <h2>We couldn't find that event.</h2>
              <p>
                It may have ended or moved. <Link to="/farm-to-table" className="tlink">See upcoming dates</Link>
              </p>
            </div>
          ) : (
            <div className="tk">
              <div>
                {event.logos?.length ? (
                  <div className="tk-logos">
                    {event.logos.map((l) => (
                      <img key={l.src} className="tk-logo" src={l.src} alt={l.name || "Logo"} title={l.name || undefined} />
                    ))}
                  </div>
                ) : null}
                <div className="label">{event.test ? "Test event" : "Tickets"}</div>
                <h1>{event.name}</h1>
                <div className="tk-meta">
                  <span>{longDate(event.date)}</span>
                  {event.time ? <span>{event.time}</span> : null}
                  {event.location ? <span>{event.location}</span> : null}
                </div>
                {/* On phones the ticket box sits below a long description; this jumps to it. */}
                {!event.partner && early ? (
                  <a className="tlink tk-jump" href="#buy">
                    Join the early list
                  </a>
                ) : !event.partner && !closed && !draft ? (
                  <a className="tlink tk-jump" href="#buy">
                    Buy tickets — {money(event.priceCents ?? 0)}
                  </a>
                ) : null}
                <WriteUp event={event} />
              </div>
              {event.partner ? (
                <div className="tk-card">
                  <div className="label">With {event.partner}</div>
                  {event.priceCents ? (
                    <div className="tk-price" style={{ marginTop: 12 }}>
                      {money(event.priceCents)}
                      <small>per guest</small>
                    </div>
                  ) : null}
                  <p className="tk-about" style={{ margin: "16px 0 22px" }}>
                    Tickets for this dinner are sold by {event.partner}.
                  </p>
                  {event.ticketLinks.map((l) => (
                    <a key={l.url} className="btn full" href={l.url} target="_blank" rel="noopener" style={{ marginBottom: 10 }}>
                      {event.ticketLinks.length > 1 ? `Tickets — ${l.label}` : `Get tickets from ${event.partner}`}
                    </a>
                  ))}
                </div>
              ) : early ? (
                <EarlyListCard slug={event.slug} />
              ) : (
              <div className="tk-card" id="buy">
                {released ? <p className="notice">Checkout canceled — your seats were released.</p> : null}
                {error ? <p className="notice err">{error}</p> : null}
                <div className="tk-price">
                  {money(event.priceCents ?? 0)}
                  <small>per guest{rate ? " + tax" : ""}</small>
                </div>
                {closed ? (
                  <>
                    <p className="tk-left">{left < 1 ? "Sold out." : "Ticket sales are closed."}</p>
                    <p className="tk-note">
                      Call or text <a href="tel:14174039265">417-403-9265</a> to ask about openings.
                    </p>
                  </>
                ) : (
                  <>
                    <p className="tk-left">{left <= 10 ? `${left} seat${left === 1 ? "" : "s"} left` : "Seats available"}</p>
                    <div className="tk-row">
                      <div className="what">
                        Seats
                        <small>Up to {maxSeats} per order</small>
                      </div>
                      <Stepper value={seats} min={1} max={maxSeats} onChange={changeSeats} label="seats" />
                    </div>
                    {event.addOns.map((a) => (
                      <div className="tk-row" key={a.key}>
                        <div className="what">
                          {a.name}
                          <small>{money(a.price_cents)} each · optional</small>
                        </div>
                        <Stepper
                          value={adds[a.key] ?? 0}
                          min={0}
                          max={seats}
                          onChange={(n) => setAdds((prev) => ({ ...prev, [a.key]: n }))}
                          label={a.name}
                        />
                      </div>
                    ))}
                    {tax ? (
                      <div className="tk-tax">
                        <span>Sales tax ({rate}%)</span>
                        <span>{money(tax)}</span>
                      </div>
                    ) : null}
                    <div className="tk-total">
                      <span>Total</span>
                      <strong>{money(total)}</strong>
                    </div>
                    <button type="button" className="btn full" onClick={buy} disabled={busy || draft}>
                      {draft ? "Not on sale yet" : busy ? "Opening checkout…" : "Continue to payment"}
                    </button>
                    <p className="tk-note">
                      Discount and gift certificate codes go on the next page. Your seats are held for 30 minutes while you pay. After
                      paying, you'll add each guest's name and any allergies.
                    </p>
                  </>
                )}
              </div>
              )}
            </div>
          )}
        </div>
      </section>
      <Html html={renderFooter()} />
    </V2Page>
  );
}

export function TicketThanksPage() {
  const [params] = useSearchParams();
  const session = params.get("session_id") ?? "";
  const [mode, setMode] = useState<string>();
  const [order, setOrder] = useState<Order | null>();
  const [guests, setGuests] = useState<Guest[]>([]);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let tries = 0;
    let timer: ReturnType<typeof setTimeout>;
    const load = async () => {
      const res = await fetch(`/api/tickets?action=order&session=${encodeURIComponent(session)}`);
      if (!res.ok) return setOrder(null);
      const data = await res.json();
      setMode(data.mode);
      const o: Order = data.order;
      setOrder(o);
      if (o.status === "paid") {
        if (data.mode === "live") trackPurchase(session, o.total ?? 0, o.event?.name ?? "Tickets", o.seats);
        setSaved(o.guestsSaved);
        setGuests(
          Array.from({ length: o.seats }, (_, i) => o.guests[i] ?? { name: i === 0 ? (o.buyerName ?? "") : "", diet: "" }),
        );
      } else if ((o.status === "open" || o.status === "processing") && tries++ < 15) {
        timer = setTimeout(load, 2000);
      }
    };
    load();
    return () => clearTimeout(timer);
  }, [session]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const res = await post({ action: "guests", session, guests });
      const data = await res.json();
      if (!res.ok) return setError(data.error || "Couldn't save. Please try again.");
      setSaved(true);
    } catch {
      setError("Couldn't save. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  const ev = order?.event;

  return (
    <V2Page title="Your tickets — Wild Foods by Dyllan">
      <NoIndex />
      <TestBar mode={mode} />
      <Html html={renderHeader("/farm-to-table")} />
      <section className="sec s-paper">
        <div className="c">
          {order === undefined ? (
            <p>Loading your order…</p>
          ) : order === null ? (
            <div className="sh">
              <div className="label">Tickets</div>
              <h2>We couldn't find that order.</h2>
              <p>
                If you were charged, call or text <a href="tel:14174039265">417-403-9265</a> and Dyllan will sort it out.
              </p>
            </div>
          ) : order.status === "expired" ? (
            <div className="sh">
              <div className="label">Tickets</div>
              <h2>This checkout expired before payment went through.</h2>
              <p>Nothing was charged. {ev ? <Link to={`/tickets/${ev.slug}`} className="tlink">Try again</Link> : null}</p>
            </div>
          ) : order.status !== "paid" ? (
            <div className="sh">
              <div className="label">Tickets</div>
              <h2>Finishing up your payment…</h2>
              <p>This usually takes a few seconds. You can refresh this page.</p>
            </div>
          ) : (
            <div className="tk">
              <div>
                <div className="label">You're going</div>
                <h1>{ev?.name}</h1>
                <div className="tk-meta">
                  {ev ? <span>{longDate(ev.date)}</span> : null}
                  {ev?.time ? <span>{ev.time}</span> : null}
                  {ev?.location ? <span>{ev.location}</span> : null}
                </div>
                <ul className="summary">
                  <li>
                    <span>Seats</span>
                    <span>{order.seats}</span>
                  </li>
                  {order.addOns.map((a) => (
                    <li key={a.name}>
                      <span>{a.name}</span>
                      <span>× {a.qty}</span>
                    </li>
                  ))}
                  {order.discount ? (
                    <li>
                      <span>Discount{order.promoCode ? ` (${order.promoCode})` : ""}</span>
                      <span>−{money(order.discount)}</span>
                    </li>
                  ) : null}
                  {order.tax ? (
                    <li>
                      <span>Sales tax</span>
                      <span>{money(order.tax)}</span>
                    </li>
                  ) : null}
                  <li>
                    <span>Paid</span>
                    <span>{money(order.total ?? 0)}</span>
                  </li>
                </ul>
                <p className="tk-note">
                  Paid by {order.buyerName}
                  {order.buyerEmail ? ` (${order.buyerEmail})` : ""}. Bookmark this page to update guest details later.
                </p>
              </div>
              <form className="tk-card" onSubmit={save}>
                <div className="label">Your guests</div>
                <h3 style={{ fontSize: 30, margin: "10px 0 6px" }}>Who's coming?</h3>
                <p className="tk-note" style={{ marginTop: 0, marginBottom: 14 }}>
                  A name for each seat, and anything Dyllan should plan around — allergies, gluten free, vegetarian, alpha-gal.
                </p>
                {saved ? <p className="notice">Saved — thank you. You can change these any time from this page.</p> : null}
                {error ? <p className="notice err">{error}</p> : null}
                {guests.map((g, i) => (
                  <div className="guest" key={`guest-${i}`}>
                    <span className="num">{i + 1}</span>
                    <label className="field">
                      <span>Name</span>
                      <input
                        value={g.name}
                        required
                        maxLength={120}
                        onChange={(e) => {
                          setSaved(false);
                          setGuests((gs) => gs.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)));
                        }}
                      />
                    </label>
                    <label className="field">
                      <span>Allergies &amp; dietary needs</span>
                      <input
                        value={g.diet}
                        maxLength={300}
                        placeholder="None"
                        onChange={(e) => {
                          setSaved(false);
                          setGuests((gs) => gs.map((x, j) => (j === i ? { ...x, diet: e.target.value } : x)));
                        }}
                      />
                    </label>
                  </div>
                ))}
                <button type="submit" className="btn full" disabled={saving} style={{ marginTop: 18 }}>
                  {saving ? "Saving…" : saved ? "Saved" : "Save guest details"}
                </button>
              </form>
            </div>
          )}
        </div>
      </section>
      <Html html={renderFooter()} />
    </V2Page>
  );
}
