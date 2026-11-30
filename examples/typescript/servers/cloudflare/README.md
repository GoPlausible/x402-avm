# x402 Cloudflare Worker Example Server

A multi-chain x402 resource server running on [Cloudflare Workers](https://workers.cloudflare.com/), built with [Hono](https://hono.dev/) and the upstream `@x402` packages. It provides pay-per-request API endpoints protected by the x402 payment protocol across **Algorand (AVM)**, **Ethereum / Base Sepolia (EVM)**, and **Solana Devnet (SVM)**.

A live instance is deployed at **[example.x402.goplausible.xyz](https://example.x402.goplausible.xyz)**.

## What it does

This worker demonstrates how to build an x402-protected resource server on Cloudflare's edge network. Every protected endpoint:

1. Returns **402 Payment Required** with a `PAYMENT-REQUIRED` header describing accepted payment options.
2. Accepts a signed payment via the `PAYMENT-SIGNATURE` request header.
3. Verifies and settles the payment on-chain through the [GoPlausible facilitator](https://facilitator.goplausible.xyz).
4. Serves the protected content only after successful settlement.

No API keys, sessions, or accounts are needed — payment is the authentication.

## Endpoints

### Landing page

| Route   | Description                                                                          |
| ------- | ------------------------------------------------------------------------------------ |
| `GET /` | Interactive landing page listing all available endpoints with copy-to-clipboard URLs |

### Protected API (JSON response)

Each weather endpoint returns a JSON weather report. All three accept payments on any of the three networks, but present their primary network first in the `accepts` array.

| Route              | Primary network  | Price  | Response                                                  |
| ------------------ | ---------------- | ------ | --------------------------------------------------------- |
| `GET /avm/weather` | Algorand Testnet | $0.001 | `{ "report": { "weather": "sunny", "temperature": 70 } }` |
| `GET /evm/weather` | Base Sepolia     | $0.001 | Same                                                      |
| `GET /svm/weather` | Solana Devnet    | $0.001 | Same                                                      |

### Protected page (HTML response)

Each protected endpoint returns a styled HTML page confirming payment verification.

| Route                | Primary network  | Price  | Response                  |
| -------------------- | ---------------- | ------ | ------------------------- |
| `GET /avm/protected` | Algorand Testnet | $0.001 | Payment confirmation HTML |
| `GET /evm/protected` | Base Sepolia     | $0.001 | Same                      |
| `GET /svm/protected` | Solana Devnet    | $0.001 | Same                      |

### Bazaar discovery

The weather endpoints include [Bazaar discovery extensions](https://www.npmjs.com/package/@x402/extensions) in their 402 response, providing input/output schemas so AI agents and automated clients can discover what the API expects and returns.

## How it works

The server registers three payment schemes — `ExactAvmScheme`, `ExactEvmScheme`, and `ExactSvmScheme` — with an `x402ResourceServer` from `@x402/hono`. A `paymentMiddleware` intercepts all requests, checks the route configuration, and either returns 402 or verifies the attached payment before passing through to the route handler.

```
Client                  Cloudflare Worker                Facilitator
  |                          |                               |
  |--- GET /avm/weather ---->|                               |
  |<--- 402 + PAYMENT-REQ ---|                               |
  |                          |                               |
  | (sign tx off-chain)      |                               |
  |                          |                               |
  |--- GET + PAYMENT-SIG --->|                               |
  |                          |--- verify + settle ---------->|
  |                          |<-- settlement receipt ---------|
  |<--- 200 + JSON ----------|                               |
```

## Setup

### Prerequisites

- Node.js >= 18
- [pnpm](https://pnpm.io/) >= 10.7.0
- A [Cloudflare account](https://dash.cloudflare.com/sign-up) (free tier works)
- Wallet addresses for at least one network (AVM, EVM, or SVM) to receive payments

### Install

From the `examples/typescript/` workspace root:

```bash
pnpm install
```

### Configure

All four values are public: three payee addresses and the facilitator URL. The Worker needs no
secrets, and no private key ever belongs in it.

For local development, copy the template and fill in your addresses:

```bash
cp .dev.vars.example .dev.vars
```

```ini
EVM_ADDRESS=0xYourEvmAddress
SVM_ADDRESS=YourSolanaAddress
AVM_ADDRESS=YourAlgorandAddress
FACILITATOR_URL=https://facilitator.goplausible.xyz
```

For production, the values live in the `vars` block of `wrangler.jsonc`, so they are versioned
with the code and visible in the Worker's settings. The block in this repository holds
GoPlausible's own values for `example.x402.goplausible.xyz` (its treasury addresses): replace
them with yours before you deploy a copy. Don't set the variables in the Cloudflare dashboard
instead: `wrangler deploy` replaces dashboard variables with the config's `vars` block, so the
next deploy would drop them.

- A network is offered only when its address is set. Without any address, or without a usable
  `FACILITATOR_URL`, the paid routes answer `503` instead of a 402 nobody can pay.
- `FACILITATOR_URL` must be a bare `https://` URL with no query string or credentials. If a
  facilitator needs authentication, send it in request headers (`createAuthHeaders` on
  `HTTPFacilitatorClient`), never in the URL: outgoing request URLs are recorded in the zone's
  analytics.

### Run locally

```bash
pnpm --filter cloudflare-x402-example dev
```

The worker starts at `http://localhost:8787`.

### Deploy

```bash
pnpm --filter cloudflare-x402-example run deploy
```

`run` matters: without it, `pnpm deploy` is pnpm's own command for copying a workspace package
into a folder, not this package's `deploy` script.

## Testing with an x402 client

Use any x402-compatible client to test the endpoints. For example, with `@x402/fetch` paying on
Algorand TestNet:

```typescript
import { x402Client, wrapFetchWithPayment } from "@x402/fetch";
import { toClientAvmSigner } from "@x402/avm";
import { ExactAvmScheme } from "@x402/avm/exact/client";

// The paying wallet's key stays on the client side, never in the Worker.
const client = new x402Client().register(
  "algorand:SGO1GKSzyE7IEPItTxCByw9x8FmnrCDe", // Algorand TestNet (CAIP-2)
  new ExactAvmScheme(toClientAvmSigner(process.env.AVM_PRIVATE_KEY!)),
);
const payFetch = wrapFetchWithPayment(fetch, client);

const res = await payFetch("https://example.x402.goplausible.xyz/avm/weather");
console.log(await res.json());
// { report: { weather: "sunny", temperature: 70 } }
```

Or test manually with `curl` to see the 402 flow:

```bash
# Step 1: Get payment requirements
curl -i https://example.x402.goplausible.xyz/avm/weather
# Returns 402 with PAYMENT-REQUIRED header

# Step 2: Send with payment (construct PAYMENT-SIGNATURE from your client)
curl -i -H "PAYMENT-SIGNATURE: <base64-payment-json>" \
  https://example.x402.goplausible.xyz/avm/weather
```

## Security

- **Geo-restrictions.** Requests from North Korea, Iran, Cuba, Syria and Ukraine's Crimea,
  Sevastopol, Donetsk and Luhansk regions get `451`, following the upstream x402 site's
  geolocation middleware (`src/geo.ts`).
- **Logs without secrets.** A signed payment header is a bearer credential until it settles, so
  the logging middleware records only the path and whether a payment header was present, with
  its length. No URLs, query strings, user agents or stack traces; error messages have URLs cut
  down to their origin. Workers Logs keeps these console lines, and per-request invocation
  records are off (`wrangler.jsonc`).
- **Bounded input.** Payment headers over 16 KiB are refused with `431` before they reach the
  facilitator.
- **Fail closed.** Missing configuration gives `503`, never a free or unpayable resource.
- **Only your own hostnames.** `workers_dev` and `preview_urls` are off, so the Worker answers
  only on the routes or custom domain you give it.
- **Pinned dependencies.** Exact versions, install scripts off in the examples workspace
  (`allowBuilds` in `pnpm-workspace.yaml`). Scan dependency changes before installing them, and
  deploy only from a clean, current checkout.

## Project structure

```
cloudflare/
  src/
    index.ts          # Hono app with payment middleware and routes
    views.ts          # HTML pages: landing, paid content, and the browser 402 page
    geo.ts            # Geo-restrictions (451)
  public/
    favicon.ico       # Site favicon
    goPlausible-logo-type-h.png   # GoPlausible logo
  .dev.vars.example   # Template for local environment variables
  package.json        # Dependencies and scripts
  tsconfig.json       # TypeScript configuration
  wrangler.jsonc      # Cloudflare Workers configuration
```

## Links

- [x402 Protocol](https://github.com/coinbase/x402)
- [GoPlausible](https://goplausible.com)
- [x402-avm (Algorand + multi-chain)](https://github.com/GoPlausible/x402-avm/tree/branch-algorand-v2-typescript-algokit-pr-publish)
- [x402 on Algorand documentation](https://github.com/GoPlausible/.github/blob/main/profile/algorand-x402-documentation/README.md)
- [GoPlausible Facilitator](https://facilitator.goplausible.xyz)
- [Live demo](https://x402.goplausible.xyz)

## License

Apache-2.0 — see the repository [LICENSE](https://github.com/GoPlausible/x402-avm/blob/main/LICENSE) for details.
