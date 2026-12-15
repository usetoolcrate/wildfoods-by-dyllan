import { V2Page, Html, renderHeader, renderFooter, renderBook, EMAIL } from "@/pages/v2";
import { NoIndex } from "@/pages/site/TicketPages";

/* Chef's wish list (Dyllan, 2026-12-14): kitchen gear he would love, so guests
   and fans can buy him something. Buyers order from the store and ship to
   Dyllan; nothing is paid through this site. DRAFT: not in the nav, noindex,
   and the "why" lines are drafts until Dyllan sends his own (he OK'd listing
   his mailing address and any good smoking gun, 2026-12-15). Photos are the stores' own product shots, saved
   in public/images/wish/ (2026-12-15). */

type Wish = {
  name: string;
  store: string;
  url: string;
  why: string;
  /** Set when someone has bought it, so nobody doubles up. */
  gifted?: boolean;
  image?: string;
};

// Store links are clean (no one else's referral code).
const WISHES: Wish[] = [
  {
    name: "VEVOR 2-quart ice cream maker with built-in compressor",
    store: "VEVOR",
    image: "/images/wish/vevor.webp",
    url: "https://www.vevor.com/hard-serve-ice-cream-machines-c_11634/vevor-2-quart-automatic-ice-cream-machine-electric-yogurt-gelato-make-black-p_010712055016",
    why: "Wild-fruit ice creams and sorbets for the dessert course (pawpaw, mulberry, spruce tip), churned on site with no pre-freezing.",
  },
  {
    name: "Piping bottle, 50 ml",
    store: "Meesterslijpers",
    image: "/images/wish/pb50.webp",
    url: "https://www.meesterslijpers.nl/en/piping-bottle-50-ml-bpa-free-acid-resistant",
    why: "For the small dots and lines of sauce that finish a plate.",
  },
  {
    name: "Piping bottle, 100 ml",
    store: "Meesterslijpers",
    image: "/images/wish/pb100.webp",
    url: "https://www.meesterslijpers.nl/en/piping-bottle-100-ml-bpa-free-acid-resistant",
    why: "The bigger sibling, for purees and vinaigrettes during service.",
  },
  {
    name: "André Verdier x Anne-Sophie Pic spatula set (3)",
    store: "Meesterslijpers",
    image: "/images/wish/spat.webp",
    url: "https://www.meesterslijpers.nl/en/andre-verdier-anne-sophie-pic-spatula-set-of-3",
    why: "Offset spatulas for plating, made with three-Michelin-star chef Anne-Sophie Pic.",
  },
  {
    name: "Breville Commercial Smoking Gun Pro (CSM700)",
    store: "Amazon",
    image: "/images/wish/smoker.webp",
    url: "https://www.amazon.com/dp/B01MSB5USZ",
    why: "Cold smoke under a cloche at the table: hickory over a dessert, applewood through a cocktail. Any good-quality culinary smoking gun works; this is just one he likes.",
  },
];

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function renderWish(w: Wish): string {
  const pic = w.image
    ? `<img src="${esc(w.image)}" alt="${esc(w.name)}">`
    : `<span class="wl-ph">Photo to come</span>`;
  const action = w.gifted
    ? `<span class="wl-gifted">Gifted, thank you!</span>`
    : `<a class="btn" href="${esc(w.url)}" target="_blank" rel="noopener">Buy this for Dyllan</a>`;
  return `<article class="wl-item${w.gifted ? " is-gifted" : ""}">
    <figure class="wl-img">${pic}</figure>
    <div class="wl-body">
      <div class="label">${esc(w.store)}</div>
      <h3>${esc(w.name)}</h3>
      <p>${esc(w.why)}</p>
      <div class="wl-act">${action}</div>
    </div>
  </article>`;
}

const STYLES = `
  .v2 .wl-draft{background:#fff4d6;border-bottom:1px solid #e6cf8f;font-size:14px;padding:10px 0;text-align:center;}
  .v2 .wl-h1{font-size:clamp(42px,5.4vw,74px);line-height:1.0;margin:22px 0 24px;}
  .v2 .wl-intro{max-width:680px;color:var(--ink-2);margin:0 0 48px;}
  .v2 .wl-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:28px;}
  .v2 .wl-item{background:var(--white);border:1px solid var(--line);display:flex;flex-direction:column;}
  .v2 .wl-item.is-gifted{opacity:.6;}
  .v2 .wl-img{aspect-ratio:1/1;background:var(--sage);border-bottom:1px solid var(--line);display:flex;align-items:center;justify-content:center;overflow:hidden;}
  .v2 .wl-img img{width:100%;height:100%;object-fit:cover;}
  .v2 .wl-ph{font-size:13px;letter-spacing:.12em;text-transform:uppercase;color:var(--ink-2);}
  .v2 .wl-body{padding:24px 24px 26px;display:flex;flex-direction:column;flex:1;}
  .v2 .wl-body h3{font-size:26px;line-height:1.15;margin:6px 0 10px;}
  .v2 .wl-body p{margin:0 0 22px;color:var(--ink-2);font-size:16px;}
  .v2 .wl-act{margin-top:auto;}
  .v2 .wl-gifted{font-size:13px;font-weight:500;letter-spacing:.12em;text-transform:uppercase;color:var(--accent);}
  .v2 .wl-how{margin-top:64px;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:28px;border-top:1px solid var(--ink);padding-top:32px;}
  .v2 .wl-how h3{font-size:24px;margin:0 0 8px;}
  .v2 .wl-how p{margin:0;color:var(--ink-2);font-size:16px;}
  .v2 .wl-gc{margin-top:56px;}
  @media (max-width:760px){ .v2 .wl-how{grid-template-columns:minmax(0,1fr);} }
`;

const BODY = `<div class="wl-draft">Draft for review: not linked from the site and hidden from search.</div>
${renderHeader("/wish-list")}
<section class="sec s-paper">
  <div class="c">
    <div class="label">Chef's wish list</div>
    <h1 class="wl-h1">Tools for the next dinner</h1>
    <p class="wl-intro">A few things Dyllan has his eye on for the kitchen. If you've eaten at one of his tables and want to say thanks,
    any of these goes straight into the next menu. Buy it from the store and have it shipped to him; nothing is paid through this site.</p>
    <div class="wl-grid">${WISHES.map(renderWish).join("")}</div>
    <div class="wl-how">
      <div><h3>1. Pick something</h3><p>Each button opens the store's own page.</p></div>
      <div><h3>2. Ship it to Dyllan</h3><p>Have it shipped straight to him:<br><strong>Dyllan Dale<br>RR2 Box 2788<br>Seymour, MO 65746</strong></p></div>
      <div><h3>3. Let him know</h3><p>Email <a href="mailto:${EMAIL}">${EMAIL}</a> so he can mark it gifted and nobody buys it twice.</p></div>
    </div>
    <p class="wl-gc">Rather not pick gear? A <a href="/gift-certificates"><u>gift certificate</u></a> works toward any of his dinners and workshops.</p>
  </div>
</section>
${renderBook({ title: "Questions about a gift?", sub: "Call or email; Dyllan is happy to help." })}
${renderFooter()}`;

export function WishListPage() {
  return (
    <V2Page title="Chef's Wish List | Wild Foods by Dyllan">
      <NoIndex />
      <style dangerouslySetInnerHTML={{ __html: STYLES }} />
      <Html html={BODY} />
    </V2Page>
  );
}
