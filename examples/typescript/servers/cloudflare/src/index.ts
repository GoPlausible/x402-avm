import { paymentMiddleware, x402ResourceServer, type PaywallProvider } from "@x402/hono";
import { ExactEvmScheme } from "@x402/evm/exact/server";
import { ExactSvmScheme } from "@x402/svm/exact/server";
import { ExactAvmScheme } from "@x402/avm/exact/server";
import { HTTPFacilitatorClient } from "@x402/core/server";
import { declareDiscoveryExtension } from "@x402/extensions/bazaar";
import { Hono, type Context } from "hono";
import { GEO_BLOCK_MESSAGE, isGeoBlocked } from "./geo";
import { landingPage, paidPage, paymentRequiredPage } from "./views";

type Bindings = {
  EVM_ADDRESS: string;
  SVM_ADDRESS: string;
  AVM_ADDRESS: string;
  FACILITATOR_URL: string;
};

const app = new Hono<{ Bindings: Bindings }>();

/** Paths behind the paywall (see `routes` below). */
const PAID_PATHS = new Set([
  "/avm/weather",
  "/evm/weather",
  "/svm/weather",
  "/avm/protected",
  "/evm/protected",
  "/svm/protected",
]);

/** Price of every paid route, shown on the pages too. */
const PRICE = "$0.001";

/** The 402 page browsers get before paying (instead of upstream's developer note). */
const paywall: PaywallProvider = {
  generateHtml: (paymentRequired) => paymentRequiredPage(paymentRequired, PRICE),
};

/** A signed payment header is a few KB at most; anything larger is refused unread. */
const MAX_PAYMENT_HEADER_BYTES = 16 * 1024;

/** Config values are public (addresses, a URL); blank or whitespace counts as unset. */
function setting(value: string | undefined): string {
  return (value ?? "").trim();
}

/**
 * The facilitator URL must be a bare https URL: no credentials and no query
 * string. Keys never travel in URLs (outgoing request URLs are recorded in the
 * zone's analytics); a facilitator that needs auth gets it in headers.
 */
function facilitatorUrlOf(env: Bindings): string | null {
  const raw = setting(env.FACILITATOR_URL);
  try {
    const url = new URL(raw);
    if (url.protocol !== "https:" || url.username || url.password || url.search) return null;
    return raw;
  } catch {
    return null;
  }
}

/** Error text for logs: name and message, with any URL cut down to its origin. */
function safeErrText(err: unknown): string {
  const name = err instanceof Error ? err.name : "Error";
  const message = err instanceof Error ? err.message : String(err);
  const redacted = message.replace(/https?:\/\/[^\s"'<>]+/g, (u) => {
    try {
      return new URL(u).origin;
    } catch {
      return "<url>";
    }
  });
  return `${name}: ${redacted.slice(0, 300)}`;
}

function createPaymentMiddleware(env: Bindings, facilitatorUrl: string) {
  const facilitatorClient = new HTTPFacilitatorClient({ url: facilitatorUrl });

  // A network is offered only when its payee address is configured.
  const offer = (network: `${string}:${string}`, payTo: string) =>
    payTo ? { scheme: "exact", price: PRICE, network, payTo } : null;
  const avm = offer("algorand:SGO1GKSzyE7IEPItTxCByw9x8FmnrCDe", setting(env.AVM_ADDRESS));
  const evm = offer("eip155:84532", setting(env.EVM_ADDRESS));
  const svm = offer("solana:EtWTRABZaYq6iMfeYKouRu166VU2xqa1", setting(env.SVM_ADDRESS));
  const present = <T>(list: Array<T | null>): T[] => list.filter((x): x is T => x !== null);

  const avmAccepts = present([avm, evm, svm]);
  const evmAccepts = present([evm, avm, svm]);
  const svmAccepts = present([svm, avm, evm]);

  const weatherExtensions = {
    ...declareDiscoveryExtension({
      input: { city: "San Francisco" },
      inputSchema: {
        properties: { city: { type: "string", description: "City name" } },
        required: ["city"],
      },
      output: {
        example: { report: { weather: "sunny", temperature: 70 } },
      },
    }),
  };

  const server = new x402ResourceServer(facilitatorClient)
    .register("eip155:84532", new ExactEvmScheme())
    .register("solana:EtWTRABZaYq6iMfeYKouRu166VU2xqa1", new ExactSvmScheme())
    .register("algorand:SGO1GKSzyE7IEPItTxCByw9x8FmnrCDe", new ExactAvmScheme());

  const routes = {
    "GET /avm/weather": {
      accepts: avmAccepts,
      description: "Weather data",
      mimeType: "application/json",
      extensions: weatherExtensions,
    },
    "GET /evm/weather": {
      accepts: evmAccepts,
      description: "Weather data",
      mimeType: "application/json",
      extensions: weatherExtensions,
    },
    "GET /svm/weather": {
      accepts: svmAccepts,
      description: "Weather data",
      mimeType: "application/json",
      extensions: weatherExtensions,
    },
    "GET /avm/protected": {
      accepts: avmAccepts,
      description: "Protected content",
      mimeType: "text/html",
    },
    "GET /evm/protected": {
      accepts: evmAccepts,
      description: "Protected content",
      mimeType: "text/html",
    },
    "GET /svm/protected": {
      accepts: svmAccepts,
      description: "Protected content",
      mimeType: "text/html",
    },
  };

  return paymentMiddleware(routes, server, undefined, paywall);
}

// --- Geo-restrictions (see src/geo.ts): answered before anything else ---
app.use("/*", async (c, next) => {
  const cf = c.req.raw.cf;
  const country = typeof cf?.country === "string" ? cf.country : null;
  const region = typeof cf?.regionCode === "string" ? cf.regionCode : null;
  if (isGeoBlocked(country, region)) {
    return c.text(GEO_BLOCK_MESSAGE, 451);
  }
  await next();
});

// --- Global request/response logging middleware ---
// Logs never carry payment payloads, query strings, user agents or stack
// traces: a signed payment header is a bearer credential until it settles, and
// URLs can carry keys. Headers are logged by presence and length only.
app.use("/*", async (c, next) => {
  const start = Date.now();
  const method = c.req.method;
  const path = c.req.path;

  // Log incoming request
  console.log(`[x402] --> ${method} ${path}`);
  console.log(`[x402]     Accept: ${c.req.header("accept") ?? "(none)"}`);

  // Log payment-related headers (presence and length only)
  const paymentSig = c.req.header("payment-signature");
  const xPayment = c.req.header("x-payment");
  if (paymentSig) {
    console.log(`[x402]     PAYMENT-SIGNATURE: present (${paymentSig.length} chars)`);
  } else if (xPayment) {
    console.log(`[x402]     X-PAYMENT: present (${xPayment.length} chars)`);
  } else {
    console.log(`[x402]     Payment header: (none)`);
  }

  try {
    await next();
  } catch (err) {
    const elapsed = Date.now() - start;
    console.error(`[x402] !!! ${method} ${path} threw after ${elapsed}ms`);
    console.error(`[x402]     Error: ${safeErrText(err)}`);
    throw err;
  }

  const elapsed = Date.now() - start;
  const status = c.res.status;

  // Log response
  if (status === 402) {
    console.log(`[x402] <-- ${status} Payment Required (${elapsed}ms)`);
    const paymentRequired = c.res.headers.get("PAYMENT-REQUIRED");
    if (paymentRequired) {
      console.log(`[x402]     PAYMENT-REQUIRED header set (${paymentRequired.length} chars)`);
    }
  } else if (status >= 400) {
    console.warn(`[x402] <-- ${status} ${method} ${path} (${elapsed}ms)`);
    console.warn(`[x402]     Content-Type: ${c.res.headers.get("content-type") ?? "(none)"}`);
  } else {
    console.log(`[x402] <-- ${status} OK (${elapsed}ms)`);
  }

  // Log settlement header if present
  const paymentResponse = c.res.headers.get("PAYMENT-RESPONSE");
  if (paymentResponse) {
    console.log(`[x402]     PAYMENT-RESPONSE header set — settlement succeeded`);
  }
});

// --- Payment middleware (applied after logging) ---
app.use("/*", async (c, next) => {
  if (!PAID_PATHS.has(c.req.path)) return next();

  // Oversized payment headers are refused before they reach the facilitator.
  const header = c.req.header("payment-signature") ?? c.req.header("x-payment") ?? "";
  if (header.length > MAX_PAYMENT_HEADER_BYTES) {
    return c.json({ error: "payment_header_too_large" }, 431);
  }

  // Fail closed: without a usable facilitator URL or any payee, a paid route
  // answers 503 instead of issuing a 402 nobody can pay (or serving for free).
  const facilitatorUrl = facilitatorUrlOf(c.env);
  const hasPayee = [c.env.AVM_ADDRESS, c.env.EVM_ADDRESS, c.env.SVM_ADDRESS].some((v) => setting(v));
  if (!facilitatorUrl || !hasPayee) {
    console.error("[x402] payment configuration incomplete: FACILITATOR_URL (bare https URL) and at least one payee address are required");
    return c.json({ error: "payment_not_configured" }, 503);
  }

  console.log(`[x402] Running payment middleware for ${c.req.method} ${c.req.path}`);
  const middleware = createPaymentMiddleware(c.env, facilitatorUrl);
  return middleware(c, next);
});

// --- Route handlers ---

app.get("/", (c) => {
  console.log("[route] GET / — serving landing page");
  return c.html(landingPage(PRICE));
});

const weatherHandler = (c: Context<{ Bindings: Bindings }>) => {
  console.log(`[route] ${c.req.method} ${c.req.path} — payment verified, serving weather JSON`);
  return c.json({
    report: {
      weather: "sunny",
      temperature: 70,
    },
  });
};

app.get("/avm/weather", weatherHandler);
app.get("/evm/weather", weatherHandler);
app.get("/svm/weather", weatherHandler);

const protectedHandler = (c: Context<{ Bindings: Bindings }>) => {
  console.log(`[route] ${c.req.method} ${c.req.path} — payment verified, serving protected HTML`);
  return c.html(paidPage());
};

app.get("/avm/protected", protectedHandler);
app.get("/evm/protected", protectedHandler);
app.get("/svm/protected", protectedHandler);

export default app;
