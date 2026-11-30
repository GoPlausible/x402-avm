/**
 * HTML pages of the example: the landing page, the page served after a
 * successful payment, and the 402 page browsers see before paying.
 *
 * The look follows GoPlausible's x402 sites (x402.goplausible.xyz and
 * facilitator.goplausible.xyz): the same colours, fonts and light/system/dark
 * theme toggle, with the theme choice kept under the same `x402_theme` key.
 */

import type { PaymentRequired } from "@x402/hono";

/** HTML-escape a value for interpolation into markup. */
export function esc(value: unknown): string {
  return String(value ?? "").replace(/[&<>"']/g, (ch) =>
    ch === "&" ? "&amp;" : ch === "<" ? "&lt;" : ch === ">" ? "&gt;" : ch === '"' ? "&quot;" : "&#39;",
  );
}

/** A string literal safe inside an inline `<script>` (no `</script>` breakout). */
function scriptString(value: string): string {
  return JSON.stringify(value).replace(/</g, "\\u003c");
}

const EXT = `target="_blank" rel="noopener noreferrer"`;

const LINKS = {
  goplausible: "https://goplausible.com",
  facilitator: "https://facilitator.goplausible.xyz",
  x402OnAlgorand: "https://x402.goplausible.xyz",
  source:
    "https://github.com/GoPlausible/x402-avm/tree/branch-algorand-v2-typescript-algokit-pr-publish/examples/typescript/servers/cloudflare",
} as const;

const icon = (body: string) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;

const ICON = {
  copy: icon(`<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1"/>`),
  check: icon(`<path d="M20 6L9 17l-5-5"/>`),
  lock: icon(`<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 018 0v4"/>`),
  back: icon(`<path d="M19 12H5M12 19l-7-7 7-7"/>`),
  sun: icon(`<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>`),
  monitor: icon(`<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>`),
  moon: icon(`<path d="M21 12.8A9 9 0 1111.2 3a7 7 0 009.8 9.8z"/>`),
};

const FONTS = `<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@500;600;700&family=IBM+Plex+Sans:wght@400;500;600&family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet">`;

const CSS = `
:root{
  --bg:#090C10;--bg2:#0E141B;--card:#10171F;--card2:#131C25;
  --border:rgba(255,255,255,.10);--border2:rgba(255,255,255,.055);
  --text:#EAF1F8;--muted:#8A97A7;--faint:#5E6A78;
  --accent:#2EE6C5;--accent-ink:#04140F;--accent-soft:rgba(46,230,197,.12);
  --algo:#7BA3F5;--evm:#B79BFF;--sol:#5BE08A;
  --shadow:0 24px 60px rgba(0,0,0,.55);
  color-scheme:dark;
}
:root[data-theme="light"]{
  --bg:#EEF2F6;--bg2:#FFFFFF;--card:#FFFFFF;--card2:#F5F8FB;
  --border:rgba(13,20,27,.12);--border2:rgba(13,20,27,.07);
  --text:#0C141C;--muted:#56636F;--faint:#8A95A1;
  --accent-soft:rgba(46,230,197,.14);
  --algo:#3F6FD8;--evm:#7B55D9;--sol:#23A55A;
  --shadow:0 20px 44px rgba(20,40,65,.13);
  color-scheme:light;
}
*{box-sizing:border-box}
html,body{margin:0;padding:0}
body{
  min-height:100vh;display:flex;flex-direction:column;
  background:var(--bg);color:var(--text);
  font:15px/1.6 'IBM Plex Sans',system-ui,-apple-system,sans-serif;
  -webkit-font-smoothing:antialiased;
}
a{color:inherit;text-decoration:none}
code{font-family:'JetBrains Mono',ui-monospace,monospace}
::selection{background:rgba(46,230,197,.25)}
img{max-width:100%}

/* header */
.top{position:sticky;top:0;z-index:10;backdrop-filter:blur(14px);background:color-mix(in srgb,var(--bg2) 88%,transparent);border-bottom:1px solid var(--border2)}
.top-in{max-width:1080px;margin:0 auto;padding:12px 24px;display:flex;align-items:center;gap:16px}
.brand{display:flex;align-items:center;gap:12px;flex:none}
.brand img{height:40px;width:auto;display:block}
.brand-name{display:flex;flex-direction:column;line-height:1.15;padding-left:12px;border-left:1px solid var(--border)}
.brand-name b{font-family:'Space Grotesk',sans-serif;font-weight:600;font-size:15px;letter-spacing:-.2px}
.brand-name span{font-size:11.5px;color:var(--muted)}
.nav{margin-left:auto;display:flex;align-items:center;gap:4px}
.nav a{padding:8px 12px;border-radius:8px;font-size:13.5px;color:var(--muted);transition:color .15s}
.nav a:hover{color:var(--text)}
.theme{display:inline-flex;gap:2px;padding:3px;margin-left:6px;border:1px solid var(--border);border-radius:999px;background:var(--card)}
.theme button{display:inline-flex;align-items:center;justify-content:center;width:28px;height:26px;padding:0;border:0;border-radius:999px;background:transparent;color:var(--muted);cursor:pointer}
.theme button:hover{color:var(--text)}
.theme button.on{background:color-mix(in srgb,var(--text) 11%,transparent);color:var(--text)}
.theme svg{width:15px;height:15px}

/* page */
main{flex:1;width:100%;max-width:1080px;margin:0 auto;padding:56px 24px 24px}
.chip{display:inline-flex;align-items:center;gap:8px;padding:5px 12px 5px 9px;margin-bottom:22px;border:1px solid var(--border);border-radius:999px;background:var(--card);font-size:12.5px;color:var(--muted)}
.chip .dot{width:7px;height:7px;border-radius:50%;background:var(--accent);box-shadow:0 0 0 3px var(--accent-soft)}
.chip code{font-size:11px;color:var(--accent);background:var(--accent-soft);padding:1px 7px;border-radius:999px}
h1{font-family:'Space Grotesk',sans-serif;font-weight:700;font-size:clamp(32px,5vw,52px);line-height:1.08;letter-spacing:-1.2px;margin:0 0 20px;max-width:820px}
h1 em{font-style:normal;color:var(--accent)}
.lead{font-size:16.5px;color:var(--muted);max-width:760px;margin:0 0 26px}
.lead strong{color:var(--text);font-weight:600}
.lead a,.panel a.inline{color:var(--accent)}
.lead a:hover,.panel a.inline:hover{text-decoration:underline}
.nets{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 26px}
.net-pill{display:inline-flex;align-items:center;gap:8px;padding:6px 14px;border:1px solid var(--border);border-radius:999px;background:var(--card);font-size:12.5px;font-weight:500}
.net-pill i{width:8px;height:8px;border-radius:50%;background:currentColor}
.algo{color:var(--algo)}.evm{color:var(--evm)}.sol{color:var(--sol)}
.eyebrow{font-family:'JetBrains Mono',monospace;font-size:12px;letter-spacing:1px;text-transform:uppercase;color:var(--accent);margin:44px 0 14px}
.grid{display:grid;grid-template-columns:repeat(3,1fr);gap:14px}
.ep{position:relative;display:block;padding:18px 20px;border:1px solid var(--border);border-radius:16px;background:var(--card);transition:border-color .15s}
.ep:hover{border-color:var(--accent)}
.ep .net{font-size:11.5px;font-weight:600;letter-spacing:.8px;text-transform:uppercase;margin-bottom:6px}
.ep .path{font-family:'JetBrains Mono',monospace;font-size:13.5px;color:var(--text)}
.ep .price{font-size:12.5px;color:var(--faint);margin-top:6px}
.copy{position:absolute;top:14px;right:14px;display:inline-flex;align-items:center;justify-content:center;width:30px;height:30px;padding:0;border:1px solid var(--border);border-radius:8px;background:var(--card2);color:var(--muted);cursor:pointer;transition:color .15s,border-color .15s}
.copy:hover{color:var(--text);border-color:var(--accent)}
.copy.done{color:var(--accent);border-color:var(--accent)}
.copy svg{width:14px;height:14px}

/* single-card pages (after payment, 402) */
.panel{max-width:580px;margin:8px auto 0;padding:40px 36px;border:1px solid var(--border);border-radius:20px;background:var(--card);box-shadow:var(--shadow);text-align:center}
.panel .mark{display:flex;align-items:center;justify-content:center;width:56px;height:56px;margin:0 auto 20px;border-radius:16px;background:var(--accent-soft);color:var(--accent)}
.panel .mark svg{width:28px;height:28px}
.panel .eyebrow{margin:0 0 10px}
.panel h1{font-size:clamp(28px,4vw,36px);margin:0 auto 12px}
.panel p{color:var(--muted);margin:0 0 14px}
.panel p strong{color:var(--text);font-weight:600}
.panel hr{border:0;border-top:1px solid var(--border2);margin:24px 0}
.badge{display:inline-block;font-family:'JetBrains Mono',monospace;font-size:11px;letter-spacing:.8px;padding:4px 12px;border:1px solid var(--border);border-radius:999px;color:var(--muted)}
.back{display:inline-flex;align-items:center;gap:6px;margin-top:6px;font-size:13.5px;color:var(--muted)}
.back:hover{color:var(--accent)}
.back svg{width:15px;height:15px}
.req{list-style:none;display:grid;gap:8px;margin:0 0 20px;padding:0;text-align:left}
.req li{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:12px 14px;border:1px solid var(--border2);border-radius:12px;background:var(--card2);font-size:13.5px;font-weight:500}
.req code{font-size:12px;font-weight:400;color:var(--muted)}

/* footer */
footer{margin-top:64px;border-top:1px solid var(--border2);background:var(--bg2)}
.foot{max-width:1080px;margin:0 auto;padding:22px 24px 32px;display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:12px;font-size:13px;color:var(--faint)}
.foot a{color:var(--accent)}
.foot a:hover{opacity:.85}

@keyframes fu{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:none}}
.fu{animation:fu .6s ease both}
@media (prefers-reduced-motion:reduce){.fu{animation:none}}
@media (max-width:820px){.grid{grid-template-columns:1fr}}
@media (max-width:640px){
  .top-in{padding:10px 16px;gap:10px}
  .brand-name,.nav .hide-sm{display:none}
  .brand img{height:34px}
  main{padding:36px 16px 16px}
  .panel{padding:32px 22px}
  .foot{padding:20px 16px 28px}
}
`;

/** Sets the theme before first paint: the saved choice, else the system's. */
const THEME_INIT = `<script>(function(){var m="system";try{m=localStorage.getItem("x402_theme")||"system";}catch(e){}if(m!=="light"&&m!=="dark")m="system";var r=m==="system"?(window.matchMedia&&matchMedia("(prefers-color-scheme: light)").matches?"light":"dark"):m;var d=document.documentElement;d.setAttribute("data-theme",r);d.setAttribute("data-theme-mode",m);})();</script>`;

const THEME_SCRIPT = `<script>
(function(){
  var mq=window.matchMedia&&matchMedia("(prefers-color-scheme: light)");
  function apply(m){
    var d=document.documentElement;
    var r=m==="system"?(mq&&mq.matches?"light":"dark"):m;
    d.setAttribute("data-theme",r);d.setAttribute("data-theme-mode",m);
    document.querySelectorAll(".theme button").forEach(function(b){b.classList.toggle("on",b.getAttribute("data-mode")===m);});
  }
  document.querySelectorAll(".theme button").forEach(function(b){
    b.addEventListener("click",function(){var m=b.getAttribute("data-mode");try{localStorage.setItem("x402_theme",m);}catch(e){}apply(m);});
  });
  if(mq&&mq.addEventListener)mq.addEventListener("change",function(){if(document.documentElement.getAttribute("data-theme-mode")==="system")apply("system");});
  apply(document.documentElement.getAttribute("data-theme-mode")||"system");
})();
</script>`;

const THEME_TOGGLE = `<div class="theme" role="group" aria-label="Theme">
<button type="button" data-mode="light" aria-label="Light" title="Light">${ICON.sun}</button>
<button type="button" data-mode="system" aria-label="System" title="System">${ICON.monitor}</button>
<button type="button" data-mode="dark" aria-label="Dark" title="Dark">${ICON.moon}</button>
</div>`;

function header(): string {
  return `<header class="top"><div class="top-in">
<div class="brand">
<a href="${LINKS.goplausible}" ${EXT}><img src="/goPlausible-logo-type-h.png" alt="GoPlausible" height="40"></a>
<a class="brand-name" href="/"><b>x402 on Algorand</b><span>Testing x402 Resources</span></a>
</div>
<nav class="nav" aria-label="Main">
<a class="hide-sm" href="${LINKS.x402OnAlgorand}" ${EXT}>x402 on Algorand</a>
<a href="${LINKS.facilitator}" ${EXT}>Facilitator</a>
${THEME_TOGGLE}
</nav>
</div></header>`;
}

function footer(): string {
  return `<footer><div class="foot">
<span>Facilitator by <a href="${LINKS.goplausible}" ${EXT}>GoPlausible</a> &middot; Read more about <a href="${LINKS.x402OnAlgorand}" ${EXT}>The x402 on Algorand</a></span>
<span class="badge">TESTNET</span>
</div></footer>`;
}

function page(title: string, body: string, scripts = ""): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${esc(title)}</title>
<link rel="icon" href="/favicon.ico" type="image/x-icon">
<meta name="theme-color" media="(prefers-color-scheme: dark)" content="#090C10">
<meta name="theme-color" media="(prefers-color-scheme: light)" content="#EEF2F6">
${THEME_INIT}
${FONTS}
<style>${CSS}</style>
</head>
<body>
${header()}
<main>
${body}
</main>
${footer()}
${THEME_SCRIPT}
${scripts}
</body>
</html>`;
}

const CARD_NETWORKS = [
  { prefix: "avm", label: "Algorand", cls: "algo" },
  { prefix: "evm", label: "Ethereum", cls: "evm" },
  { prefix: "svm", label: "Solana", cls: "sol" },
] as const;

function endpointCards(resource: "weather" | "protected", price: string): string {
  return CARD_NETWORKS.map(({ prefix, label, cls }) => {
    const path = `/${prefix}/${resource}`;
    return `<a class="ep" href="${path}">
<button type="button" class="copy" data-path="${path}" aria-label="Copy URL of ${path}" title="Copy URL">${ICON.copy}</button>
<div class="net ${cls}">${label}</div>
<div class="path">${path}</div>
<div class="price">${esc(price)}</div>
</a>`;
  }).join("\n");
}

const COPY_SCRIPT = `<script>
(function(){
  var COPY=${scriptString(ICON.copy)},DONE=${scriptString(ICON.check)};
  document.querySelectorAll(".copy").forEach(function(btn){
    btn.addEventListener("click",function(e){
      e.preventDefault();e.stopPropagation();
      if(!navigator.clipboard)return;
      navigator.clipboard.writeText(location.origin+btn.getAttribute("data-path")).then(function(){
        btn.classList.add("done");btn.innerHTML=DONE;
        setTimeout(function(){btn.classList.remove("done");btn.innerHTML=COPY;},1500);
      });
    });
  });
})();
</script>`;

/** Landing page: what x402 is, and the six paid test endpoints. */
export function landingPage(price: string): string {
  const body = `<section class="fu">
<div class="chip"><span class="dot"></span><code>x402</code>Algorand &middot; Base &middot; Solana &middot; TestNet</div>
<h1>Pay-per-Request API <em>Testing Endpoints</em></h1>
<p class="lead">
<strong>x402</strong> is an open protocol for machine-to-machine payments over HTTP.
It extends the <strong>402 Payment Required</strong> status code with a standardised
header-based flow &mdash; clients receive payment requirements, sign a transaction,
and attach it as a header on retry. The server verifies and settles on-chain before
serving the response. No accounts, no sessions, no API keys.
</p>
<div class="nets">
<span class="net-pill algo"><i></i>Algorand Testnet (AVM)</span>
<span class="net-pill evm"><i></i>Ethereum / Base Sepolia (EVM)</span>
<span class="net-pill sol"><i></i>Solana Devnet (SVM)</span>
</div>
<p class="lead">
All endpoints below run on <strong>testnet</strong> networks and cost
<strong>${esc(price)}</strong> per request. Payment verification and settlement is handled
by the <a href="${LINKS.goplausible}" ${EXT}>GoPlausible</a>
<a href="${LINKS.facilitator}" ${EXT}>facilitator</a>.
Each route accepts all three networks but presents its primary network first.
</p>
</section>

<div class="eyebrow">// Protected API &mdash; JSON response</div>
<div class="grid">
${endpointCards("weather", price)}
</div>

<div class="eyebrow">// Protected URL &mdash; HTML response</div>
<div class="grid">
${endpointCards("protected", price)}
</div>`;
  return page("x402 AVM Testnet", body, COPY_SCRIPT);
}

/** Served by the protected HTML routes once the payment has been verified and settled. */
export function paidPage(): string {
  const body = `<div class="panel fu">
<div class="mark">${ICON.check}</div>
<div class="eyebrow">// Access granted</div>
<h1>Payment Verified</h1>
<p>
Congratulations! Your x402 payment was successfully processed
and settled on-chain. You now have access to this protected resource.
</p>
<hr>
<p>
This content is served by a Cloudflare Worker using the
<strong>x402</strong> payment protocol
with support for Algorand, Ethereum, and Solana.
</p>
<span class="badge">x402 PROTOCOL</span>
<hr>
<a class="back" href="/">${ICON.back} All test endpoints</a>
</div>`;
  return page("Access Granted", body);
}

const NETWORK_NAMES: Record<string, { name: string; cls: string }> = {
  "algorand:SGO1GKSzyE7IEPItTxCByw9x8FmnrCDe": { name: "Algorand TestNet", cls: "algo" },
  "eip155:84532": { name: "Base Sepolia", cls: "evm" },
  "solana:EtWTRABZaYq6iMfeYKouRu166VU2xqa1": { name: "Solana Devnet", cls: "sol" },
};

const shortAddress = (a: string) => (a.length > 14 ? `${a.slice(0, 6)}…${a.slice(-4)}` : a);

/**
 * The 402 page browsers get before paying. Browsers can't pay here (there is
 * no wallet UI), so it lists the payment options and points to an x402 client.
 */
export function paymentRequiredPage(paymentRequired: PaymentRequired, price: string): string {
  const options = paymentRequired.accepts
    .map((req) => {
      const known = NETWORK_NAMES[req.network];
      const name = known ? known.name : req.network;
      return `<li><span class="${known ? known.cls : ""}">${esc(name)}</span><code title="${esc(req.payTo)}">pay to ${esc(shortAddress(String(req.payTo)))}</code></li>`;
    })
    .join("\n");
  const body = `<div class="panel fu">
<div class="mark">${ICON.lock}</div>
<div class="eyebrow">// HTTP 402 &middot; Payment required</div>
<h1>Payment Required</h1>
<p>
This resource is protected by the <strong>x402</strong> payment protocol and costs
<strong>${esc(price)}</strong> per request, in USDC on any of these networks:
</p>
<ul class="req">
${options}
</ul>
<p>
Pay with an x402 client: it reads the payment requirements from the
<code>PAYMENT-REQUIRED</code> header, signs a payment and retries with a
<code>PAYMENT-SIGNATURE</code> header. See the
<a class="inline" href="${LINKS.source}" ${EXT}>client example in this example's README</a>.
</p>
<hr>
<a class="back" href="/">${ICON.back} All test endpoints</a>
</div>`;
  return page("Payment Required", body);
}
