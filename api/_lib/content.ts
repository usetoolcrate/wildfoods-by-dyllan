import { excerpt, sentences } from "../../src/lib/sentences.js";
import { ensureContentSchema, ensureEventExtras, ensureSchema, getSql } from "./db.js";
import { emailDyllan } from "./email.js";

/* Site content Dyllan edits in /admin. The first time it runs, it copies what
   used to be hard-coded (signature plates, testimonials, upcoming partner
   dinners) into the database, so nothing changes on the site when this ships.
   A settings flag makes each copy happen once, even if he later deletes
   everything. */

export type PlateRow = { id: number; name: string; image_url: string | null; image_alt: string; rows: { label: string; text: string }[]; position: number; published: boolean };
export type ReviewRow = {
  id: number;
  name: string;
  text: string;
  rating: number | null;
  source: string;
  review_date: string | null;
  shown: boolean;
  position: number;
  google_id: string | null;
  original_text: string | null;
  keep: number[] | null;
  is_new: boolean;
};
export type InquiryRow = {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  event_date: string | null;
  guests: number | null;
  experience: string | null;
  location: string | null;
  details: string | null;
  status: string;
  notified: boolean;
  created_at: string;
};

let ready: Promise<void> | null = null;

// Schema + one-time copies, once per warm function instance.
export function ensureContent(): Promise<void> {
  ready ??= (async () => {
    await ensureEventExtras();
    await ensureContentSchema();
    await seedOnce("seed.plates.v1", seedPlates);
    await seedOnce("seed.reviews.v1", seedReviews);
    await seedOnce("seed.partner-events.v1", seedPartnerEvents);
    await seedOnce("seed.plates.walleye", seedWalleyePlate);
    await seedOnce("seed.recipes.pawpaw-mustard", seedPawpawMustard);
    await seedOnce("seed.recipes.pawpaw-mustard.notes", moveMustardNotes);
    await seedOnce("seed.events.fermentation-2027", seedFermentationClass);
    await seedOnce("seed.events.fermentation-2027.photos", addFermentationPhotos);
    await seedOnce("seed.events.forest-to-table-2027", seedForestToTable);
    await seedOnce("seed.events.forest-to-table-2027.photos", addForestToTablePhotos);
    await seedOnce("seed.events.forest-to-table-2027.times-lodge", updateForestToTableTimesLodge);
    await seedOnce("seed.events.forest-to-table-2027.preview-key", setForestToTablePreviewKey);
    await seedOnce("seed.events.forest-to-table-2027.early-list", openForestToTableEarlyList);
    await seedOnce("seed.settings.google-reviews-url.v2", setGoogleReviewsUrl);
    await seedOnce("seed.reviews.brianna-k", addBriannaReview);
  })().catch((err) => {
    ready = null;
    throw err;
  });
  return ready;
}

async function seedOnce(key: string, run: () => Promise<void>) {
  const sql = getSql();
  const done = (await sql`SELECT 1 FROM site_settings WHERE key = ${key}`) as unknown[];
  if (done.length) return;
  await run();
  await sql`INSERT INTO site_settings (key, value) VALUES (${key}, 'done') ON CONFLICT (key) DO NOTHING`;
}

async function seedPlates() {
  const sql = getSql();
  const count = (await sql`SELECT COUNT(*)::int AS n FROM plates`) as { n: number }[];
  if (count[0]?.n) return;
  const duck = [
    {
      label: "The farms",
      text: "Duck breast from Redbud Duck Co. in Ava. Wild rice with oyster mushrooms from Mo' Mushrooms and onions from Ozarks Farm Stop. Seared daikon radish with a coconut cream reduction, and baby chard.",
    },
    { label: "The chutney", text: "Apple chutney made with mugolio, a syrup of young pine cones — two years in the making." },
    {
      label: "The plate",
      text: "Dyllan worked on this dish for a year before the plating finally came together. “Duck is a delicate protein to work with, because every cut has to be done just right.”",
    },
  ];
  const roulade = [{ label: "The wild", text: "Chanterelles from summer hardwoods, and pawpaw — the Ozarks' native fruit, with a season only a few weeks long." }];
  await sql`
    INSERT INTO plates (name, image_url, image_alt, rows, position) VALUES
      ('Seared duck, wild rice & mugolio apple chutney', '/images/g-duck.jpg',
        'Sliced seared duck breast over wild rice with apple chutney, sage, daikon, and baby chard', ${JSON.stringify(duck)}::text::jsonb, 0),
      ('Chicken roulade, chanterelle & pawpaw', '/images/dish-chanterelle-pawpaw.webp',
        'Chicken roulade with chanterelle mushrooms and a pawpaw glaze', ${JSON.stringify(roulade)}::text::jsonb, 1)
  `;
}

// Dyllan's walleye plate (sent 2026-10-30), added after the gallery went live.
// Goes last; he can reorder it in /admin/plates.
async function seedWalleyePlate() {
  const sql = getSql();
  const have = (await sql`SELECT COUNT(*)::int AS n FROM plates WHERE name ILIKE '%walleye%'`) as { n: number }[];
  if (have[0]?.n) return;
  const rows = [
    {
      label: "The plate",
      text: "A walleye fillet under a walleye mousseline and toasted slivered almonds, over mashed butternut squash, with sumac-glazed carrots — Dyllan's go-to accompaniment.",
    },
    {
      label: "The fish",
      text: "Walleye, also called yellow pickerel, live in lakes across the Ozarks and much of North America. They keep to the deep, cold pockets where the water is freshest and cleanest.",
    },
    { label: "Why walleye", text: "One of Dyllan's favorite fish to work with: “the flavors go so well with a variety of fresh produce.”" },
  ];
  await sql`
    INSERT INTO plates (name, image_url, image_alt, rows, position) VALUES
      ('Walleye almondine, butternut squash & sumac carrots', '/images/dish-walleye.webp',
        'Plates of walleye almondine from above: walleye topped with mousseline and toasted almonds over butternut squash and glazed carrots',
        ${JSON.stringify(rows)}::text::jsonb, (SELECT COALESCE(MAX(position), -1) + 1 FROM plates))
  `;
}

// Dyllan's pawpaw mustard (emailed 2026-10-30), with his steps and chef's notes as written.
const MUSTARD = {
  teaser:
    "Native pawpaw — mango, banana, and a hint of pineapple — whisked with tangy mustard and local honey into a bright, sweet condiment for grilled meats, sandwiches, and charcuterie boards.",
  steps: [
    "Add the pawpaw pulp, mustard, honey, and apple cider vinegar to a mixing bowl.",
    "Whisk everything together until thoroughly combined and smooth.",
    "Add a dash of paprika, salt, and freshly ground black pepper.",
    "Taste and adjust the seasoning to your preference.",
    "Transfer to a clean jar and refrigerate for at least one hour before serving to allow the flavors to come together.",
  ],
  notes: [
    "Feel free to add a little more honey for sweetness, mustard for a sharper bite, or apple cider vinegar for extra acidity.",
    "Whole-grain mustard gives this recipe a rustic texture, while Dijon creates a smoother, more refined condiment.",
    "Storage: Keep refrigerated in a sealed container and use within 3–4 days. This is a fresh mustard, not a shelf-stable canned product.",
  ],
};

async function seedPawpawMustard() {
  await ensureSchema();
  const sql = getSql();
  const have = (await sql`SELECT COUNT(*)::int AS n FROM recipes WHERE slug = 'ozarks-pawpaw-mustard' OR title ILIKE '%pawpaw mustard%'`) as { n: number }[];
  if (have[0]?.n) return;
  const ingredients = [
    "1 cup ripe pawpaw pulp, seeds and skin removed",
    "½ cup whole-grain or Dijon mustard",
    "¼ cup honey",
    "2 tablespoons apple cider vinegar",
    "A dash of paprika",
    "Salt and freshly ground black pepper, to taste",
  ];
  await sql`
    INSERT INTO recipes (slug, title, tag, time, teaser, ingredients, steps, notes, image_url)
    VALUES ('ozarks-pawpaw-mustard', 'Ozarks Pawpaw Mustard', 'Foraged Fruit', '10 min + 1 hr chill', ${MUSTARD.teaser},
      ${JSON.stringify(ingredients)}::text::jsonb, ${JSON.stringify(MUSTARD.steps)}::text::jsonb,
      ${JSON.stringify(MUSTARD.notes)}::text::jsonb, '/images/recipe-pawpaw-mustard.jpg')
  `;
}

// The first version went out before recipes had chef's notes, with the notes
// folded into the steps. Move them over unless the recipe was edited since.
async function moveMustardNotes() {
  await ensureSchema();
  const sql = getSql();
  await sql`
    UPDATE recipes SET teaser = ${MUSTARD.teaser}, steps = ${JSON.stringify(MUSTARD.steps)}::text::jsonb,
      notes = ${JSON.stringify(MUSTARD.notes)}::text::jsonb, updated_at = now()
    WHERE slug = 'ozarks-pawpaw-mustard' AND jsonb_array_length(steps) = 7 AND notes = '[]'::jsonb AND updated_at = created_at
  `;
}

// Dyllan's own class, from his 11/3 email, word for word apart from the class
// details block (date, time, place and price show above the text already).
const FERMENTATION_ABOUT = `Discover the ancient art of fermentation with Chef Dyllan Dale of Wild Foods by Dyllan! Fermentation has been used for thousands of years to preserve food, develop complex flavors, and transform simple ingredients into something extraordinary. In this hands-on class, we’ll explore the fascinating world of beneficial microorganisms and learn how to harness their power in our own kitchens.

With years of experience working with fermented foods, Chef Dyllan will guide participants through the science, techniques, and traditions behind fermentation, with an emphasis on seasonal, locally sourced ingredients.

What you’ll learn:
• The science behind fermentation and how it works
• The difference between fermentation and pickling
• Proper sanitation, equipment, and fermentation safety
• Techniques for fermenting vegetables and other ingredients
• How to develop unique flavors through fermentation
• Tips for maintaining and troubleshooting ferments at home

Participants will gain hands-on experience and the knowledge needed to confidently begin fermenting in their own kitchens. Whether you’re a complete beginner or looking to expand your culinary skills, this class offers an approachable introduction to one of the oldest and most fascinating methods of food preservation.

With only 15 spots available, this intimate class allows for personalized instruction, hands-on learning, and plenty of opportunities to ask questions. The exact class location in Nixa, Missouri, will be provided upon ticket purchase.`;

async function seedFermentationClass() {
  const sql = getSql();
  const found = (await sql`
    SELECT 1 FROM ticket_events WHERE event_date = '2027-01-09'::date AND name ILIKE '%ferment%'
  `) as unknown[];
  if (found.length) return;
  await sql`
    INSERT INTO ticket_events (slug, name, event_date, time_label, location, about, price_cents, capacity, max_per_order, status, kind, photos)
    VALUES ('the-art-of-fermentation-2027-01-09', 'The Art of Fermentation', '2027-01-09'::date, '2:00–4:00 PM', 'Nixa, MO',
      ${FERMENTATION_ABOUT}, 3500, 15, 8, 'on_sale', 'workshop', ${JSON.stringify(FERMENTATION_PHOTOS)}::text::jsonb)
    ON CONFLICT (slug) DO NOTHING
  `;
}

// All three photos from his email; the first live version had only the jars.
const FERMENTATION_PHOTOS = ["/images/events/fermentation-jars.jpg", "/images/events/fermentation-class.jpg", "/images/events/foraging-dyllan.jpg"];

async function addFermentationPhotos() {
  const sql = getSql();
  await sql`
    UPDATE ticket_events SET photos = ${JSON.stringify(FERMENTATION_PHOTOS)}::text::jsonb, photo = NULL, updated_at = now()
    WHERE slug = 'the-art-of-fermentation-2027-01-09' AND photos = '["/images/events/fermentation-jars.jpg"]'::jsonb
  `;
}

// The June 2027 retreat, from Dyllan's 12/19 email, lightly trimmed to fit the 2,000-character
// About field. A draft on purpose: checkout would add Missouri sales tax to a Wisconsin event,
// add-ons have no limit (the lodge has five beds). Times, photos and the lodge price per bed came 12-20/21.
const FOREST_TO_TABLE_ABOUT = `Join Wild Foods by Dyllan and Melissa Ketelsen (Chicory Chickadee) for an intimate weekend celebrating wild foods, fungi, elevated cuisine and our connection to nature.

Nestled within Wisconsin’s beautiful Driftless Region, this experience brings together guided foraging, wild food education and exceptional culinary craftsmanship.

Saturday, June 26, from 10 AM
• Guided foraging and mushroom identification
• Wild food education and responsible harvesting
• An elevated five-course wild food dinner showcasing seasonal and foraged ingredients
• Optional overnight camping and lodging

Sunday, June 27, wrapping up by 11 AM
• A specially prepared wild food breakfast for overnight guests

Your hosts
Melissa Ketelsen of Chicory Chickadee is a Wisconsin-based forager, mushroom educator and content creator passionate about fungi, ecological conservation and wild foods.

Chef Dyllan Dale is a wild foods chef, certified mushroom inspector and foraging educator with nearly 15 years of professional culinary experience.

The location
Defiance Springs is a secluded retreat nestled within a 110-acre valley near Viroqua, Wisconsin, with wooded bluffs, natural springs, a trout stream, maintained hiking trails, saunas and a wooden hot tub. The property will be reserved exclusively for our group. Learn more: https://defiancesprings.pplx.app

Overnight accommodations (optional, subject to availability)
• Primitive camping: bring your own tent and camping equipment.
• Comfort camping: furnished tents with mattresses, bedding and lighting.
• Communal lodge: shared sleeping loft with five beds (each bed sleeps two), climate control and a full bathroom.

Limited to 25 guests.`;

async function seedForestToTable() {
  const sql = getSql();
  const found = (await sql`
    SELECT 1 FROM ticket_events WHERE event_date = '2027-06-26'::date AND name ILIKE '%forest to table%'
  `) as unknown[];
  if (found.length) return;
  const addOns = [
    { key: "comfort-camping", name: "Comfort camping", price_cents: 1500 },
    { key: "communal-lodge", name: "Communal lodge", price_cents: 3000 },
  ];
  await sql`
    INSERT INTO ticket_events (slug, name, event_date, time_label, location, about, price_cents, capacity, max_per_order, add_ons, status, kind)
    VALUES ('from-forest-to-table-2027-06-26', 'From Forest to Table', '2027-06-26'::date, 'Saturday–Sunday, June 26–27', 'Defiance Springs, Viroqua, WI',
      ${FOREST_TO_TABLE_ABOUT}, 25000, 25, 8, ${JSON.stringify(addOns)}::text::jsonb, 'draft', 'dinner')
    ON CONFLICT (slug) DO NOTHING
  `;
}

async function seedReviews() {
  const sql = getSql();
  const count = (await sql`SELECT COUNT(*)::int AS n FROM reviews`) as { n: number }[];
  if (count[0]?.n) return;
  await sql`
    INSERT INTO reviews (name, text, source, shown, position) VALUES
      ('Noah H.', 'I was skeptical at first — I couldn''t pronounce any of the dishes on the menu. I couldn''t believe how incredibly good the food tasted. A 10 out of 10 night.', 'site', true, 0),
      ('Jobeth S.', 'A wonderful, quiet evening of meeting new friends and enjoying an artfully prepared, wild foraged, six-course dinner. I will be returning as often as possible.', 'site', true, 1),
      ('Julie S.', 'I never liked venison before I had it at one of the pop-ups. Now the flavors are seared in my memory and one I hope to repeat at one of his next pop-up events.', 'site', false, 2),
      ('Amy H.', 'The Wild Foods dinner was a delightful exploration of foraged ingredients. Dyllan''s dedication to crafting a meal that honored nature''s offerings was evident in every meticulously plated course.', 'site', false, 3)
  `;
}

// Brianna's Google review of 12-31, from a private chef family, shown first and shortened
// to its first two sentences. Her full words are kept, so the Google sync links this row
// instead of adding a copy, and Dyllan can pick other sentences in /admin/reviews.
const BRIANNA_REVIEW = `Our family has had the absolute pleasure of having Dyllan as our private chef for the past four months, and I truly cannot recommend him enough!

As a busy family of six, having someone prepare delicious, healthy meals and snacks for us each week has been such a game changer. Dyllan takes so much pride in his work, using only locally sourced, organic ingredients, and you can genuinely taste the difference. It’s such a wonderful feeling knowing exactly what you’re feeding your family without the daily stress of meal planning, grocery shopping and cooking.

We are temporarily taking a break due to our winter travel schedule, but I couldn’t let this season end without sharing how wonderful our experience has been.

Private chef services aren’t something you hear about often in our area, but if you’ve ever considered it, I cannot recommend giving Dyllan a try enough. Whether you’re a busy parent, looking to prioritize your health, or simply wanting more quality time with your family, his services are such a worthwhile investment!`;

async function addBriannaReview() {
  const sql = getSql();
  const keep = [0, 1];
  const text = excerpt(sentences(BRIANNA_REVIEW), keep);
  // Already here from the Google sync? Show that row instead of adding a second one.
  const have = (await sql`
    SELECT id FROM reviews WHERE COALESCE(original_text, text) LIKE 'Our family has had the absolute pleasure of having Dyllan%'
  `) as { id: number }[];
  if (have[0]) {
    await sql`
      UPDATE reviews SET original_text = ${BRIANNA_REVIEW}, keep = ${JSON.stringify(keep)}::text::jsonb, text = ${text}, shown = true, is_new = false,
        position = (SELECT COALESCE(MIN(position), 0) - 1 FROM reviews), updated_at = now()
      WHERE id = ${have[0].id}
    `;
    return;
  }
  await sql`
    INSERT INTO reviews (name, text, original_text, keep, rating, source, review_date, shown, position)
    VALUES ('Brianna K.', ${text}, ${BRIANNA_REVIEW}, ${JSON.stringify(keep)}::text::jsonb, 5, 'google', '2026-12-31'::date, true,
      (SELECT COALESCE(MIN(position), 0) - 1 FROM reviews))
  `;
}

// The partner dinners that were hard-coded on the site as of Oct 2026.
async function seedPartnerEvents() {
  const sql = getSql();
  const rows = [
    {
      slug: "open-fire-dinner-at-the-ranch-2026-10-23",
      name: "Open Fire Dinner at the Ranch",
      date: "2026-10-23",
      time: "6–8pm",
      location: "Walnut Shade, MO",
      about: "A family-style dinner cooked over an open fire at Parmele Ranch Co., built around ingredients sourced close to home. Seating is intentionally limited.",
      price: 17500,
      partner: "Parmele Ranch Co.",
      links: [{ label: "Tickets", url: "https://parmeleranchco.com/open-fire-at-the-ranch/" }],
    },
    {
      slug: "fall-harvest-dinner-2026-11-06",
      name: "Fall Harvest Dinner",
      date: "2026-11-06",
      time: "6–8pm",
      location: "Ozark, MO",
      about:
        "A collaborative dinner in the farmstead, built on the foraged and farm ingredients of late autumn. Non-alcoholic pairings included; an alcohol pairing is available as an add-on. 18+.",
      price: null,
      partner: "Finley Farms",
      links: [
        {
          label: "Tickets",
          url: "https://www.sevenrooms.com/experiences/theozarkmillatfinleyfarmsevents/fall-harvest-dinner-with-wild-foods-by-dyllan-6349774408040448?group_venue=theozarkmillatfinleyfarmsevents&venues=theozarkmillatfinleyfarmsevents%2Cthegarrisonatfinleyfarms",
        },
      ],
    },
  ];
  for (const r of rows) {
    await sql`
      INSERT INTO ticket_events (slug, name, event_date, time_label, location, about, price_cents, capacity, kind, partner, ticket_links, status)
      VALUES (${r.slug}, ${r.name}, ${r.date}::date, ${r.time}, ${r.location}, ${r.about}, ${r.price}, NULL, 'dinner', ${r.partner},
        ${JSON.stringify(r.links)}::text::jsonb, 'on_sale')
      ON CONFLICT (slug) DO NOTHING
    `;
  }
}

// "Read all reviews on Google" opens his reviews (by place ID). Replaces only
// a blank or the first try (a Maps cid link that opens an empty card), so a
// link Dyllan saved in /admin/reviews stays.
async function setGoogleReviewsUrl() {
  const now = await getSetting("google_reviews_url");
  if (!now || now === "https://maps.google.com/?cid=10728641359400384934")
    await setSetting("google_reviews_url", "https://search.google.com/local/reviews?placeid=ChIJA0fK7cRijUkRNYA242XwKZw");
}

export async function getSetting(key: string): Promise<string> {
  const sql = getSql();
  const rows = (await sql`SELECT value FROM site_settings WHERE key = ${key}`) as { value: string }[];
  return rows[0]?.value ?? "";
}

export async function setSetting(key: string, value: string) {
  const sql = getSql();
  await sql`
    INSERT INTO site_settings (key, value) VALUES (${key}, ${value})
    ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()
  `;
}

export async function notifyInquiry(i: InquiryRow): Promise<boolean> {
  const lines = [
    `New private dining inquiry from ${i.name}`,
    "",
    `Date: ${i.event_date || "—"}`,
    `Guests: ${i.guests ?? "—"}`,
    `Experience: ${i.experience || "—"}`,
    `Where: ${i.location || "—"}`,
    `Email: ${i.email}`,
    `Phone: ${i.phone || "—"}`,
    "",
    i.details ? `What they're picturing:\n${i.details}` : "",
    "",
    "Reply to this email to answer them directly. All inquiries: /admin/inquiries on the website.",
  ];
  return emailDyllan({
    subject: `Private dining inquiry: ${i.name}${i.event_date ? ` — ${i.event_date}` : ""}${i.guests ? `, ${i.guests} guests` : ""}`,
    text: lines.join("\n"),
    replyTo: i.email,
    idempotencyKey: `inquiry-${i.id}`,
  });
}

// Dyllan's photos of Defiance Springs, emailed 2026-12-20. The first is the main photo and the share image.
// Only fills an empty photo list, so photos added in the admin are never overwritten.
async function addForestToTablePhotos() {
  const sql = getSql();
  const photos = [
    "barn-sunset",
    "farmstead-fall",
    "tent-meadow",
    "tents-night",
    "forest-trail",
    "lodge-kitchen",
    "lodge-beds",
    "hot-tub",
  ].map((name) => `/images/events/forest-to-table/${name}.jpg`);
  await sql`
    UPDATE ticket_events SET photos = ${JSON.stringify(photos)}::text::jsonb, updated_at = now()
    WHERE slug = 'from-forest-to-table-2027-06-26' AND photos = '[]'::jsonb
  `;
}

// Dyllan's answers 2026-12-21: 10 AM Saturday to 11 AM Sunday; the lodge is $30 per bed, two people per bed.
// Swaps only the original wording, so anything changed in the admin since stays as it is.
async function updateForestToTableTimesLodge() {
  const sql = getSql();
  const slug = "from-forest-to-table-2027-06-26";
  const oldAddOns = [
    { key: "comfort-camping", name: "Comfort camping", price_cents: 1500 },
    { key: "communal-lodge", name: "Communal lodge", price_cents: 3000 },
  ];
  const newAddOns = [
    { key: "comfort-camping", name: "Comfort camping", price_cents: 1500 },
    { key: "communal-lodge", name: "Communal lodge bed (sleeps two)", price_cents: 3000 },
  ];
  await sql`
    UPDATE ticket_events SET time_label = 'Saturday 10 AM – Sunday 11 AM, June 26–27', updated_at = now()
    WHERE slug = ${slug} AND time_label = 'Saturday–Sunday, June 26–27'
  `;
  await sql`
    UPDATE ticket_events SET about = replace(replace(replace(about,
        ${OLD_SAT_T}, ${NEW_SAT_T}),
        ${OLD_SUN_T}, ${NEW_SUN_T}),
        ${OLD_LODGE_T}, ${NEW_LODGE_T}), updated_at = now()
    WHERE slug = ${slug}
  `;
  await sql`
    UPDATE ticket_events SET add_ons = ${JSON.stringify(newAddOns)}::text::jsonb, updated_at = now()
    WHERE slug = ${slug} AND add_ons = ${JSON.stringify(oldAddOns)}::text::jsonb
  `;
}
const OLD_SAT_T = "Saturday, June 26\n•";
const NEW_SAT_T = "Saturday, June 26, from 10 AM\n•";
const OLD_SUN_T = "Sunday, June 27\n•";
const NEW_SUN_T = "Sunday, June 27, wrapping up by 11 AM\n•";
const OLD_LODGE_T = "• Communal lodge, $30 additional: shared sleeping loft with five beds,";
const NEW_LODGE_T = "• Communal lodge, $30 per bed (each bed sleeps two): shared sleeping loft with five beds,";

// A known preview key for the retreat draft, so its preview link could be texted to Dyllan
// before anyone opened the admin (12-22). Every other event gets a random key on its own.
// Dyllan, 12-23: launch the retreat now, with no prices while he works them out, and an
// early list signup instead of tickets. Takes the prices out of the text, adds Melissa's photo
// second, and opens the early list. Only touches the event while it is still the untouched draft.
async function openForestToTableEarlyList() {
  const sql = getSql();
  const rows = (await sql`
    SELECT id, status, about, photos FROM ticket_events WHERE slug = 'from-forest-to-table-2027-06-26'
  `) as { id: number; status: string; about: string; photos: string[] }[];
  const e = rows[0];
  if (!e || e.status !== "draft") return;
  const about = e.about
    .replace("• Primitive camping, complimentary: bring", "• Primitive camping: bring")
    .replace("• Comfort camping, $15 additional: furnished", "• Comfort camping: furnished")
    .replace(
      "• Communal lodge, $30 per bed (each bed sleeps two): shared sleeping loft with five beds, climate",
      "• Communal lodge: shared sleeping loft with five beds (each bed sleeps two), climate",
    );
  const melissa = "/images/events/forest-to-table/melissa.jpg";
  const photos = e.photos.includes(melissa) ? e.photos : [...e.photos.slice(0, 1), melissa, ...e.photos.slice(1)];
  await sql`
    UPDATE ticket_events SET status = 'early_list', about = ${about}, photos = ${JSON.stringify(photos)}::text::jsonb, updated_at = now()
    WHERE id = ${e.id} AND status = 'draft'
  `;
}

async function setForestToTablePreviewKey() {
  const sql = getSql();
  await sql`UPDATE ticket_events SET preview_key = 'f08fcf6fc777bf2c1f97' WHERE slug = 'from-forest-to-table-2027-06-26'`;
}
