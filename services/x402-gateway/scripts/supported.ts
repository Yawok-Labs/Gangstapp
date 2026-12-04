/**
 * Lists what x402 facilitators advertise for Hedera (no keys needed).
 *
 *   pnpm poc:supported [facilitatorUrl ...]
 */
import { HTTPFacilitatorClient } from "@x402/core/server";

const urls = process.argv.slice(2).length
  ? process.argv.slice(2)
  : [
      "https://x402.org/facilitator",
      "https://api.testnet.blocky402.com",
      "https://testnet.facilitator.launa.dev",
    ];

for (const url of urls) {
  try {
    const supported = await new HTTPFacilitatorClient({ url }).getSupported();
    const hedera = supported.kinds.filter((kind) => kind.network.startsWith("hedera:"));
    console.log(`${url}: ${hedera.length ? "" : "no Hedera support"}`);
    for (const kind of hedera)
      console.log(
        `  v${kind.x402Version} ${kind.scheme} ${kind.network} ${JSON.stringify(kind.extra ?? {})}`,
      );
  } catch (error) {
    console.log(`${url}: unreachable (${error instanceof Error ? error.message : String(error)})`);
  }
}
