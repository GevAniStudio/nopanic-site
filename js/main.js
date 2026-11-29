// NoPanic site scripts

const TOKEN = "AokwwEw3aoxzLtGc8vvbycaooThauRFmddeS4naKpump";
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ---------- copy contract address ---------- */
document.querySelectorAll("[data-copy]").forEach((button) => {
  button.addEventListener("click", async () => {
    const value = document.getElementById(button.dataset.copy)?.textContent.trim();
    if (!value) return;

    try {
      await navigator.clipboard.writeText(value);
    } catch {
      const area = document.createElement("textarea");
      area.value = value;
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      document.execCommand("copy");
      area.remove();
    }

    const label = button.textContent;
    button.textContent = button.dataset.done || "Copied";
    button.classList.add("done");
    setTimeout(() => {
      button.textContent = label;
      button.classList.remove("done");
    }, 1600);
  });
});

/* ---------- the logo moon ----------
   On load it grows from a thin crescent to a half-lit moon,
   then scrolling through the first screen fills it to a full moon. */
const moonLit = document.getElementById("moonLit");
const hero = document.querySelector(".hero");
const LOAD_FROM = 0.04;
const LOAD_TO = 0.5;
let loadPhase = reduceMotion ? LOAD_TO : LOAD_FROM;

function moonPath(phase) {
  const c = 352;
  const r = 362; // a little larger than the disc so the soft edge covers the rim
  const rx = Math.abs(1 - 2 * phase) * r;
  const sweep = phase < 0.5 ? 0 : 1;
  return `M ${c} ${c - r} A ${r} ${r} 0 0 1 ${c} ${c + r} A ${rx} ${r} 0 0 ${sweep} ${c} ${c - r} Z`;
}

function drawMoon() {
  if (!moonLit || !hero) return;
  const scrolled = Math.min(Math.max(window.scrollY / (hero.offsetHeight * 0.6), 0), 1);
  const phase = Math.min(loadPhase + (1 - LOAD_TO) * scrolled, 0.999);
  moonLit.setAttribute("d", moonPath(phase));
}

if (!reduceMotion) {
  const start = performance.now();
  const duration = 2200;
  const step = (now) => {
    const t = Math.min((now - start) / duration, 1);
    const eased = 1 - Math.pow(1 - t, 3);
    loadPhase = LOAD_FROM + (LOAD_TO - LOAD_FROM) * eased;
    drawMoon();
    if (t < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

let moonQueued = false;
window.addEventListener(
  "scroll",
  () => {
    if (moonQueued) return;
    moonQueued = true;
    requestAnimationFrame(() => {
      drawMoon();
      moonQueued = false;
    });
  },
  { passive: true }
);
window.addEventListener("resize", drawMoon);
drawMoon();

/* ---------- live market cap (GeckoTerminal, free, no key) ---------- */
const mcapEl = document.getElementById("mcap");
const liveDot = document.getElementById("liveDot");

function formatUsd(value) {
  if (value >= 1e6) return `$${(value / 1e6).toFixed(2)}M`;
  if (value >= 1e3) return `$${(value / 1e3).toFixed(1)}K`;
  return `$${Math.round(value)}`;
}

async function loadMarketCap() {
  try {
    const res = await fetch(
      `https://api.geckoterminal.com/api/v2/networks/solana/tokens/${TOKEN}/pools`,
      { headers: { Accept: "application/json" } }
    );
    if (!res.ok) throw new Error(res.status);
    const data = await res.json();
    const pools = data.data || [];
    // the pool with the most liquidity carries the real price
    pools.sort(
      (a, b) => Number(b.attributes.reserve_in_usd) - Number(a.attributes.reserve_in_usd)
    );
    const attrs = pools[0]?.attributes;
    const cap = Number(attrs?.market_cap_usd || attrs?.fdv_usd);
    if (!cap) throw new Error("no value");
    mcapEl.textContent = formatUsd(cap);
    liveDot.hidden = false;
  } catch {
    // the free API allows ~30 requests a minute per visitor; if it said no, keep "…" and try again shortly
    if (mcapEl.textContent === "…") setTimeout(loadMarketCap, 20_000);
  }
}

loadMarketCap();
setInterval(loadMarketCap, 60_000);

/* ---------- creator share (GeckoTerminal token info, updated by them every few days) ----------
   Fills two places: the hero stat (#devShare) and the "Creator" line in the token facts (#devShareFact). */
async function loadCreatorShare() {
  const el = document.getElementById("devShare");
  const factEl = document.getElementById("devShareFact");
  if (!el && !factEl) return;
  try {
    const res = await fetch(
      `https://api.geckoterminal.com/api/v2/networks/solana/tokens/${TOKEN}/info`,
      { headers: { Accept: "application/json" } }
    );
    if (!res.ok) return;
    const data = await res.json();
    const pct = Number(data?.data?.attributes?.developer_holding_percentage);
    if (!(pct > 0 && pct < 100)) return;
    const share = `${pct.toFixed(2)}%`;
    if (el) el.textContent = share;
    if (factEl) factEl.textContent = `${share} ${factEl.dataset.suffix || ""}`.trim();
  } catch {
    // keep the "~2.5%" / "About 2.5%" written in the page
  }
}

loadCreatorShare();

/* ---------- cookie consent ----------
   Google Analytics starts in "denied" mode (see the script before the Google tag in <head>).
   Accept switches analytics cookies on; Decline keeps them off and removes any left from before.
   The choice is remembered in localStorage; "Cookie settings" in the footer opens the banner again. */
const consentBox = document.getElementById("consent");
const CONSENT_KEY = "nopa-consent";

function readConsent() {
  try {
    return localStorage.getItem(CONSENT_KEY);
  } catch {
    return null;
  }
}

function removeAnalyticsCookies() {
  const host = location.hostname;
  const domains = ["", host, "." + host, "." + host.split(".").slice(-2).join(".")];
  document.cookie.split(";").forEach((c) => {
    const name = c.split("=")[0].trim();
    if (!name.startsWith("_ga")) return;
    domains.forEach((d) => {
      document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/${d ? `; domain=${d}` : ""}`;
    });
  });
}

function showConsent() {
  if (!consentBox) return;
  consentBox.hidden = false;
  requestAnimationFrame(() => consentBox.classList.add("show"));
}

function saveConsent(value) {
  try {
    localStorage.setItem(CONSENT_KEY, value);
  } catch {}
  if (typeof gtag === "function") gtag("consent", "update", { analytics_storage: value });
  if (value === "denied") removeAnalyticsCookies();
  consentBox.classList.remove("show");
  setTimeout(() => (consentBox.hidden = true), 350);
}

if (consentBox) {
  consentBox.querySelectorAll("[data-consent]").forEach((button) =>
    button.addEventListener("click", () => saveConsent(button.dataset.consent))
  );
  document.getElementById("cookieSettings")?.addEventListener("click", showConsent);
  const saved = readConsent();
  if (!saved) showConsent();
  if (saved === "denied") removeAnalyticsCookies();
}

/* ---------- smooth scroll to sections ----------
   Done in script so it behaves the same in every browser, including in-app ones. */
const header = document.querySelector(".site-header");

function scrollToSection(target, onDone) {
  const offset = (header?.offsetHeight || 0) + 8;
  // the contract address box gets more room above it, so the line before it stays visible
  const extra = target.classList.contains("ca") ? 120 : 0;
  const end = Math.max(target.getBoundingClientRect().top + window.scrollY - offset - extra, 0);
  if (reduceMotion) {
    window.scrollTo(0, end);
    onDone?.();
    return;
  }
  const start = window.scrollY;
  const distance = end - start;
  const duration = Math.min(900, 300 + Math.abs(distance) * 0.15);
  const t0 = performance.now();
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const step = (now) => {
    const t = Math.min((now - t0) / duration, 1);
    window.scrollTo(0, start + distance * ease(t));
    if (t < 1) requestAnimationFrame(step);
    else onDone?.();
  };
  requestAnimationFrame(step);
}

// "Buy $NOPA" in the header: after scrolling, a short lime ring shows where the address is
function flash(el) {
  el.classList.remove("flash");
  void el.offsetWidth; // restart the animation if it is clicked again
  el.classList.add("flash");
}

document.querySelectorAll('a[href^="#"]').forEach((link) => {
  link.addEventListener("click", (event) => {
    const id = link.getAttribute("href").slice(1);
    const target = id ? document.getElementById(id) : document.body;
    if (!target) return;
    event.preventDefault();
    scrollToSection(target, target.classList.contains("ca") ? () => flash(target) : null);
    history.pushState(null, "", id ? `#${id}` : location.pathname);
  });
});

/* ---------- mobile menu ----------
   Closes on a link tap, a tap anywhere outside the menu, Escape, or when the screen gets wide. */
const menuBtn = document.getElementById("menuBtn");
const mobileNav = document.getElementById("mobileNav");

function setMenu(open) {
  mobileNav.classList.toggle("open", open);
  menuBtn.setAttribute("aria-expanded", String(open));
  menuBtn.setAttribute("aria-label", open ? "Close menu" : "Open menu");
}

if (menuBtn && mobileNav) {
  menuBtn.addEventListener("click", () => setMenu(!mobileNav.classList.contains("open")));

  mobileNav.querySelectorAll("a").forEach((link) =>
    link.addEventListener("click", () => setMenu(false))
  );

  document.addEventListener("click", (event) => {
    if (!mobileNav.classList.contains("open")) return;
    if (mobileNav.contains(event.target) || menuBtn.contains(event.target)) return;
    setMenu(false);
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && mobileNav.classList.contains("open")) {
      setMenu(false);
      menuBtn.focus();
    }
  });

  window.matchMedia("(min-width: 961px)").addEventListener("change", (e) => {
    if (e.matches) setMenu(false);
  });
}
