// Headless check of the passkey-wallet deployment path through the Gün fee
// sponsor: builds the exact {func, auth} Smart Account Kit sends when a user
// taps "Create my account" (with a freshly generated P-256 key instead of a
// WebAuthn ceremony), posts it to the sponsor, and waits for the wallet
// contract to exist on testnet.
//
//   node scripts/check-sponsor-deploy.mjs [relayUrl]
import { webcrypto, randomBytes } from "node:crypto";
import { rpc } from "@stellar/stellar-sdk";
import { MemoryStorage, SmartAccountKit } from "smart-account-kit";

const RELAY = process.argv[2] ?? "http://localhost:5195/api/relay";
const RPC = "https://soroban-testnet.stellar.org";

const kit = new SmartAccountKit({
  rpcUrl: RPC,
  networkPassphrase: "Test SDF Network ; September 2015",
  accountWasmHash: "c514d35ea67eaea9bfc1fb3327854c0c06111bc1ddebd4fe217c504c1004b9e1",
  webauthnVerifierAddress: "CC7EKIHQP3TN4CARQDND6CEOY2UXLWWC2X5GHTD5NLAT7BG5GPZIOM3F",
  relayerUrl: RELAY,
  storage: new MemoryStorage(),
  indexerUrl: false,
});

const pair = await webcrypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign"]);
const publicKey = new Uint8Array(await webcrypto.subtle.exportKey("raw", pair.publicKey)); // 65 bytes
const credentialId = randomBytes(16);

const deployment = await kit.buildDeployTransaction(credentialId, publicKey);
const func = deployment.func.toXdr("base64");
const auth = deployment.auth.map((e) => e.toXdr("base64"));
const res = await fetch(RELAY, {
  method: "POST",
  headers: { "content-type": "application/json", origin: "http://localhost:5195" },
  body: JSON.stringify({ func, auth }),
});
const body = await res.json();
console.log("sponsor:", res.status, JSON.stringify(body));
if (!body.success) process.exit(1);
const tx = await new rpc.Server(RPC).pollTransaction(body.data.hash, { attempts: 20 });
console.log("tx:", body.data.hash, tx.status);
process.exit(tx.status === "SUCCESS" ? 0 : 1);
