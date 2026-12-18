import { Networks } from "@stellar/stellar-sdk";

const env = import.meta.env;

/** Testnet defaults. Every value can be overridden with a VITE_* variable. */
export const CONFIG = {
  rpcUrl: env.VITE_RPC_URL ?? "https://soroban-testnet.stellar.org",
  networkPassphrase: env.VITE_NETWORK_PASSPHRASE ?? Networks.TESTNET,
  /** The Gün contract. */
  gunContract: env.VITE_GUN_CONTRACT ?? "CCLWBMDM4CZYR2ZOUZTJEAJICUGGUZGPDZVKFGFMWSG7PDBBVKH6XA6B",
  /** Circle's testnet USDC, as a Stellar Asset Contract. */
  usdcContract: env.VITE_USDC_CONTRACT ?? "CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA",
  usdcDecimals: 7,
  /** stellar-accounts v0.8.0 smart account build (Smart Account Kit default). */
  accountWasmHash:
    env.VITE_ACCOUNT_WASM_HASH ?? "c514d35ea67eaea9bfc1fb3327854c0c06111bc1ddebd4fe217c504c1004b9e1",
  webauthnVerifier:
    env.VITE_WEBAUTHN_VERIFIER_ADDRESS ?? "CC7EKIHQP3TN4CARQDND6CEOY2UXLWWC2X5GHTD5NLAT7BG5GPZIOM3F",
  /** Fee sponsoring: our own sponsor function (web/api/relay.ts). */
  relayerUrl: env.VITE_RELAYER_URL ?? `${globalThis.location?.origin ?? ""}/api/relay`,
  /** Our test-USDC drip (serverless function), so new members can try a circle. */
  dripUrl: env.VITE_DRIP_URL ?? "/api/drip",
  /** Where to send people when our own drip is empty. */
  faucetUrl: "https://faucet.circle.com",
  explorer: env.VITE_EXPLORER ?? "https://stellar.expert/explorer/testnet",
  appName: "Gün",
};
