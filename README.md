# Gün: savings circles on Stellar

**gün · tanda · susu · chama.** A group of friends pays the same amount every round, and each round the whole pot goes to one of them, until everyone has had it once. Hundreds of millions of people save this way without a bank: the *altın günü* in Turkey, the *tanda* in Mexico, the *susu* in West Africa, the *chama* in Kenya, the *hui* in China.

The hard part has never been the maths. It is trust: someone takes the pot early and stops paying, or the organizer keeps the money. Gün puts the pot and the books on Stellar, so nobody has to trust the organizer, and makes it usable by people who have never touched crypto:

- **No seed phrases.** Members sign in with a passkey (Face ID, Touch ID, Android biometrics). Their account is a smart wallet made with Stellar's [Smart Account Kit](https://github.com/stellar/smart-account-kit).
- **No fees to think about.** A fee sponsor pays every transaction, so members never see XLM.
- **Stablecoin money.** Circles run in USDC.
- **The organizer picks the rules.** Payout order is either *set* by the organizer or *drawn* on chain. Collateral is either *flat* (everyone locks the same number of payments) or *tiered* (whoever gets the pot earlier locks more).
- **Collateral covers misses.** If someone misses a payment, their own collateral pays it, so the recipient still gets the full pot. The miss is marked publicly. With tiered collateral every member is guaranteed the full pot, even if someone takes the first pot and disappears.
- **Phone-first, Turkish and English,** with the members drawn around a ring and the current recipient highlighted.

> Testnet only. Live app: _not deployed yet_ · Contract: [`CCLWBMDM…XA6B`](https://stellar.expert/explorer/testnet/contract/CCLWBMDM4CZYR2ZOUZTJEAJICUGGUZGPDZVKFGFMWSG7PDBBVKH6XA6B)

## Who it is for

Groups who already save together: neighbours, colleagues, family, diaspora communities sending money home. Gün does not replace the social side of a circle; it removes the parts that go wrong: the organizer holding cash, arguments over who paid, and the member who stops paying after their turn.

## How a circle works

1. **Create.** The organizer names the circle, says what the group calls it (gün, tanda, susu, chama …), sets the amount and round length (weekly, monthly, or 2 minutes for a demo), lists 3 to 12 members by address, and picks the payout order and the collateral rule. The organizer joins at once.
2. **Join.** Each member opens the invite link, signs in with a passkey and locks their collateral. When the last member joins, the circle starts. With a drawn order, the turns are shuffled at this moment.
3. **Pay.** Every round each member pays the contribution before the due time.
4. **Settle.** Once the round is due, or as soon as everyone has paid, anyone can close it. Unpaid contributions are taken from the payer's collateral (🛡️ covered), and the whole pot goes straight to that round's recipient.
5. **Finish.** After the last round all remaining collateral is refunded.

If a member misses a payment and has no collateral left, the circle *breaks* and winds down: everything paid into that round is returned, and honest members get their collateral back. Fully secured circles (tiered, or flat with members − 1 payments) can never break.

### Collateral, precisely

| Rule | Member with turn *t* (0-based) of *n* locks | Guarantee |
|---|---|---|
| Tiered | (*n* − 1 − *t*) × contribution | Fully secured: after receiving the pot, a member's collateral equals exactly what they still owe |
| Flat(*k*) | *k* × contribution | Fully secured when *k* = *n* − 1; otherwise covers *k* misses per member |

With a drawn order and tiered collateral the turn is unknown at join time, so everyone locks *n* − 1 payments and the excess is refunded the moment the order is drawn.

### Randomness

A drawn order uses the Soroban PRNG (Fisher–Yates over the member list) when the last member joins. The seed comes from the network, so no member can choose their turn. Validators could in theory bias it, which is acceptable for a payout order and is stated here rather than hidden.

## Architecture

```
contracts/gun/      Soroban contract (Rust): one contract holds every circle
web/                Vite + TypeScript app (no framework)
  src/chain.ts      contract encoding, reads (simulation), writes (passkey-signed)
  src/ring.ts       the members-on-a-ring SVG
  api/relay.ts      fee sponsor, compatible with Smart Account Kit's relayerUrl
  api/_policy.ts    what the sponsor will pay for (Gün calls, USDC transfers, wallet deploys)
  api/drip.ts       test-USDC drip so new members can try a circle
scripts/live-run.sh one full circle on testnet with the Stellar CLI
```

- **Contract.** All money moves through the USDC Stellar Asset Contract. Pots and refunds are pushed directly to members; every loop is bounded by the member count (at most 12). Persistent storage per circle with TTL extension; one index of circle ids per member (last 50).
- **Passkeys.** `smart-account-kit` creates a WebAuthn passkey and deploys a smart account (stellar-accounts v0.8.0 build `c514d35e…`) whose signer is that passkey. Every Gün call is signed by the passkey as a Soroban authorization entry.
- **Fee sponsoring.** SDF's shared relayer proxy only accepts its own demo origin, so Gün runs its own sponsor in `web/api/relay.ts`. It accepts the kit's `{func, auth}` payload, refuses anything but Gün calls, USDC transfers and deployments of the approved smart-account build, caps the resource fee, rate-limits per IP, and submits with a sponsor account.

## Testnet deployment

| What | ID |
|---|---|
| Gün contract | [`CCLWBMDM4CZYR2ZOUZTJEAJICUGGUZGPDZVKFGFMWSG7PDBBVKH6XA6B`](https://stellar.expert/explorer/testnet/contract/CCLWBMDM4CZYR2ZOUZTJEAJICUGGUZGPDZVKFGFMWSG7PDBBVKH6XA6B) |
| Wasm hash | `1e48648280bdc41e5e92eb5e59ff5107297445eac062dd7a668dbc823471053f` |
| Upload tx | [`1334f22d…`](https://stellar.expert/explorer/testnet/tx/1334f22d70465802e4b8aba580ab6cd1454c94d816ee86399b28f8e961584021) |
| Deploy tx | [`c3e27b35…`](https://stellar.expert/explorer/testnet/tx/c3e27b35dcc5ff763d7d6ddc08ef559d8bce20364207ed87de64e551cd53388b) |
| Token | testnet USDC SAC [`CBIELTK6…DAMA`](https://stellar.expert/explorer/testnet/contract/CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA) (issuer `GBBD47IF…LFLA5`) |
| Smart account build | `c514d35ea67eaea9bfc1fb3327854c0c06111bc1ddebd4fe217c504c1004b9e1` |
| WebAuthn verifier | `CC7EKIHQP3TN4CARQDND6CEOY2UXLWWC2X5GHTD5NLAT7BG5GPZIOM3F` |

## Live run on testnet

LIVE_RUN_PLACEHOLDER

## How to run

Requirements: Rust (stable) with the `wasm32v1-none` target, the [Stellar CLI](https://developers.stellar.org/docs/tools/cli/install-cli) (v30+), Node 22+.

### Contract

```bash
cargo test                      # 19 tests
stellar contract build          # target/wasm32v1-none/release/gun.wasm
```

Deploy your own copy (testnet):

```bash
stellar keys generate me --network testnet --fund
stellar contract deploy --wasm target/wasm32v1-none/release/gun.wasm \
  --source me --network testnet --alias gun \
  -- --token CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA
```

Run a full circle from the CLI (needs identities `gun-deployer`, `gun-ayse`, `gun-mehmet` with USDC trustlines and about 3 testnet USDC each, from [faucet.circle.com](https://faucet.circle.com)):

```bash
./scripts/live-run.sh           # writes docs/live-run.md with every tx hash
```

### Web app

```bash
cd web
npm ci
cp .env.example .env.local      # add a funded testnet SPONSOR_SECRET (and DRIP_SECRET with USDC)
npm run dev                     # http://localhost:5195, serves api/ too
npm test                        # 12 tests
```

Open it on a device with a passkey (any recent phone or laptop), tap **Create my account**, and copy your address from the home page. The organizer pastes members' addresses when creating a circle and shares the invite link.

## Prior work and what is new

Gün is inspired by our earlier entry, [Gün on gno.land](https://github.com/bars26/gun-circles), and reuses its rules and test ideas; the Stellar code is new.

Other ROSCA projects exist on Stellar (for example SoroSave, stellar-rosca, clixpesa's soroban-rosca). Gün differs in passkey sign-in with sponsored fees, organizer-chosen payout order and collateral, tiered collateral that fully secures every member, and a phone-first bilingual UI for people who have never used crypto.

## License

MIT
