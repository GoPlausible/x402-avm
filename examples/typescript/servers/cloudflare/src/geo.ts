/**
 * Geo-restrictions, following the upstream x402 site's geolocation middleware
 * (x402-foundation/x402, "feat: added geolocation middleware to site (#316)"):
 * requests from these countries and regions get HTTP 451.
 *
 * Upstream's list, plus Sevastopol (UA-40): the city on the Crimean peninsula,
 * which ISO 3166-2 lists separately from Crimea (UA-43).
 *
 * On Cloudflare the location comes from `request.cf`: `country` is the
 * ISO 3166-1 alpha-2 code, `regionCode` the ISO 3166-2 subdivision code
 * without the country prefix (e.g. "43"). A request without a country is
 * treated as "US", as upstream does.
 */

const BLOCKED_COUNTRIES = ["KP", "IR", "CU", "SY"]; // North Korea, Iran, Cuba, Syria

const BLOCKED_REGIONS: Record<string, string[]> = {
  UA: ["43", "40", "14", "09"], // Crimea, Sevastopol, Donetsk, Luhansk
};

export const GEO_BLOCK_MESSAGE = "Access denied: This service is not available in your region";

/** True when a request from this country/region must be refused. */
export function isGeoBlocked(country?: string | null, regionCode?: string | null): boolean {
  const c = country || "US";
  if (BLOCKED_COUNTRIES.includes(c)) return true;
  return !!regionCode && (BLOCKED_REGIONS[c]?.includes(regionCode) ?? false);
}
