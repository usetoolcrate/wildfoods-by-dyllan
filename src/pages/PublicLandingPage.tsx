import {
  V2Page,
  Html,
  renderHeader,
  renderFooter,
  renderBook,
  renderDinnerList,
  renderRolls,
  useSiteEvents,
  PRIVATE_CHEF_TIERS,
  type SiteEvent,
} from "@/pages/v2";
import { PlateGallery } from "@/pages/site/PlateGallery";
import { Reviews } from "@/pages/site/Reviews";

const HERO = `${renderHeader("/")}

<section class="hero s-paper">
  <div class="c hero-in">
    <div>
      <div class="label">Chef Dyllan Dale · Springfield, Missouri</div>
      <h1>The forest and field, served as fine dining.</h1>
      <p>Farm-to-table dinners and private chef service, built on small Ozarks farms and seasonal produce — and finished with wild foods Dyllan forages himself.</p>
      <div class="hero-cta">
        <a class="btn" href="#dinners">Upcoming farm dinners</a>
        <a class="tlink" href="#private-chef">Book a private chef</a>
      </div>
    </div>
    <figure class="hero-img">
      <img src="/images/g-chef-plating.jpg" alt="Chef Dyllan Dale plating a long table of courses in black gloves" style="object-position:center 30%;">
      <figcaption>Plating a full dinner service by hand.</figcaption>
    </figure>
  </div>
</section>`;

// The event Dyllan wants up front (12-27). The button follows its status in /admin/tickets,
// and the section goes away when the event is unpublished or its date has passed.
const FEATURED = { slug: "from-forest-to-table-2027-06-26", over: "2027-06-27T00:00:00-05:00" };

function renderFeatured(events: SiteEvent[] | null): string {
  const event = events?.find((e) => e.slug === FEATURED.slug);
  if ((events && !event) || Date.now() > Date.parse(FEATURED.over)) return "";
  // Until the events load, show the early list wording so the page doesn't jump.
  const status = event?.status ?? "early_list";
  const open = status === "on_sale" && (event?.seatsLeft ?? 0) > 0;
  const note =
    status === "early_list"
      ? "Limited to 25 guests. Tickets open soon, and the early list hears first."
      : open
        ? "Limited to 25 guests. Tickets are on sale now."
        : "Tickets are no longer on sale.";
  const cta = status === "early_list" ? "Join the early list" : open ? "Get tickets" : "See the details";
  return `<section class="sec s-sand" id="featured">
  <div class="c split feat">
    <figure class="wide">
      <img src="/images/events/forest-to-table/barn-sunset.jpg" alt="The barn at Defiance Springs lit up at sunset, below a wooded bluff" style="object-position:center 80%;">
    </figure>
    <div>
      <div class="label">Featured event · June 26–27, 2027</div>
      <h2>From Forest to Table</h2>
      <p>An intimate weekend of wild foods, fungi, and fine dining in Wisconsin's Driftless Region. Dyllan and forager Melissa Ketelsen (Chicory Chickadee) host guided foraging, mushroom identification, and an elevated five-course wild food dinner at Defiance Springs, near Viroqua.</p>
      <p>${note}</p>
      <a class="btn" href="/tickets/${FEATURED.slug}">${cta}</a>
    </div>
  </div>
</section>`;
}

const DINNERS_HEAD = `    <div class="sh split">
      <div>
        <div class="label">Farm dinners</div>
        <h2>At the table this season</h2>
      </div>
      <p>Ticketed dinners set at the farms, ranches, and orchards that raise the food. Each menu is crafted from farm-fresh ingredients, seasonal produce, and wild foods foraged throughout the Ozarks.</p>
    </div>
    <figure class="band">
      <img src="/images/g-dinner-dusk.jpg" alt="Dyllan speaking to guests at an outdoor dinner at dusk, under string lights" style="object-position:center 40%;">
    </figure>`;

const DINNERS_AFTER = `<div class="after-list"><a class="tlink" href="/farm-to-table">All dates, workshops &amp; catering</a></div>`;

const WORK = `<section class="sec s-paper">
  <div class="c">
    <div class="sh center">
      <div class="label">The work</div>
      <h2>What goes into every plate</h2>
      <p>Ingredients are curated from local farms, through real relationships with Ozarks growers, ranchers, and makers — with wild foods foraged by hand when the season allows. Every menu is built from scratch, and every plate is finished by hand before it leaves the kitchen.</p>
    </div>
    <div class="steps">
      <figure>
        <img src="/images/g-local-produce.jpg" alt="Pawpaws and tomatoes in a linen-lined basket at an orchard dinner">
        <figcaption><span class="n">01</span><strong>Sourced</strong>Curated from local farms, orchards, and growers at the peak of their season.</figcaption>
      </figure>
      <figure>
        <img src="/images/g-hands-plating.jpg" alt="Hands placing garnish on a long row of plated courses" style="object-position:center 55%;">
        <figcaption><span class="n">02</span><strong>Finished</strong>Every plate completed by hand at the pass.</figcaption>
      </figure>
      <figure>
        <img src="/images/g-teal-course.jpg" alt="A composed first course of beets, cured fish, and greens on a teal plate">
        <figcaption><span class="n">03</span><strong>Composed</strong>One course, built around what the season gave that week.</figcaption>
      </figure>
      <figure>
        <img src="/images/dish-short-rib.webp" alt="A braised short rib course carried out to the table" style="object-position:40% center;">
        <figcaption><span class="n">04</span><strong>Served</strong>Course by course, at the farm or in your home.</figcaption>
      </figure>
    </div>
  </div>
</section>`;

const BOTTOM = `<section class="menu-sec" id="private-chef">
  <img class="menu-bg" src="/images/g-plating-lamp.jpg" alt="">
  <div class="c">
    <div class="menu-card">
      <div class="label">Private chef</div>
      <h2>A restaurant-level dinner, in your home</h2>
      <p class="intro">Every menu starts with a conversation about your tastes, your guests, and the season, then is built from scratch. Farm-to-table, wild, or a blend of both.</p>
      <div class="menu-list">
        ${PRIVATE_CHEF_TIERS.map(
          (t) => `<div class="course">
          <div class="price">${t.price}</div>
          <h3>${t.name}</h3>
          <p>${t.short}</p>
        </div>`
        ).join("\n        ")}
      </div>
      <div class="menu-foot">
        Five-guest minimum · 50% non-refundable deposit reserves your date<br>
        Menu, sourcing, cooking, service &amp; cleanup included
        <div><a class="tlink" href="/private-chef#inquire">Check your date</a></div>
      </div>
    </div>
  </div>
</section>

<section class="sec s-sand">
  <div class="c split rev">
    <figure>
      <img src="/images/g-chef-standing.jpg" alt="Chef Dyllan Dale in a black chef coat, standing in a kitchen before service" style="object-position:center 35%;">
    </figure>
    <div>
      <div class="label">The chef</div>
      <h2>Dyllan Dale</h2>
      <p>Dyllan grew up in the Ozarks countryside and started in restaurant kitchens at sixteen, washing dishes and bussing tables. He worked his way up the line and was managing a kitchen by twenty-eight.</p>
      <p>He learned under his mentor, Rob Connoley of Bulrush in St. Louis, and attended culinary school before starting a family and launching Wild Foods by Dyllan as a private chef in the Ozarks. He brings more than a decade in professional kitchens to every menu, and lives in Seymour, Missouri, with his wife and five kids.</p>
      <blockquote>“I don't think I will ever leave the Ozarks — I hope to bring the flavors of the forest and field to people through fine dining and education.”</blockquote>
      <a class="tlink" href="/story">Read his story</a>
    </div>
  </div>
</section>`;

const BOTTOM_AFTER_REVIEWS = `<section class="sec s-white">
  <div class="c">
    ${renderRolls()}
  </div>
</section>

<section class="sec s-sand" id="service-area">
  <div class="c area">
    <div>
      <div class="label">Service area</div>
      <h2>Cooking across Missouri and the Ozarks</h2>
      <p>Private dinners, catering, farm dinners, and foraging walks — anywhere in Missouri, plus Northwest Arkansas and Eastern Oklahoma.</p>
    </div>
    <ul class="towns">
      <li><span class="region">All of Missouri</span><span class="incl">Including Springfield, Branson, Lake of the Ozarks, St. Louis, and Kansas City</span></li>
      <li><span class="region">Northwest Arkansas</span></li>
      <li><span class="region">Eastern Oklahoma</span></li>
    </ul>
  </div>
</section>

<section class="sec s-paper">
  <div class="c cards three">
    <a href="/learn">
      <img class="card-img" src="/images/creek-foraging.jpg" alt="Dyllan foraging along an Ozarks creek with his dog">
      <div class="label">Learn</div>
      <h3>Foraging walks &amp; classes</h3>
      <p>Two- and four-hour walks on your land, one-on-one consultations, and teaching for schools, conferences, and community groups.</p>
      <span class="tlink">Rates &amp; booking</span>
    </a>
    <a href="/recipes">
      <img class="card-img" src="/images/g-raspberry-tart.jpg" alt="A raspberry tart topped with meringue kisses and mint">
      <div class="label">Recipes</div>
      <h3>From Dyllan's kitchen</h3>
      <p>Foraged fruits, ferments, nuts, and preserves — searchable and ready to print for the kitchen counter.</p>
      <span class="tlink">Browse recipes</span>
    </a>
    <a href="https://mogrown.com/products/forage-the-ozarks-t-shirt-with-wild-foods-by-dyllan-t-shirt-only" target="_blank" rel="noopener">
      <img class="card-img" src="/images/mogrown-tee.jpg" alt="The Forage the Ozarks t-shirt, worn with a woven foraging basket">
      <div class="label">Wear it</div>
      <h3>Forage the Ozarks tee</h3>
      <p>A Wild Foods by Dyllan collaboration with MOGROWN. From $35, sizes S–3XL.</p>
      <span class="tlink">Shop on MOGROWN</span>
    </a>
  </div>
</section>

${renderBook()}
${renderFooter()}`;

export function PublicLandingPage() {
  const events = useSiteEvents();
  return (
    <V2Page title="Wild Foods by Dyllan — Farm-to-Table Dining in the Ozarks">
      <Html html={HERO} />
      <Html html={renderFeatured(events)} />
      <section className="sec s-pine" id="dinners">
        <div className="c">
          <Html html={DINNERS_HEAD} />
          <Html html={renderDinnerList({ dinnersOnly: true, events })} />
          <Html html={DINNERS_AFTER} />
        </div>
      </section>
      <Html html={WORK} />
      <PlateGallery />
      <Html html={BOTTOM} />
      <Reviews />
      <Html html={BOTTOM_AFTER_REVIEWS} />
    </V2Page>
  );
}
