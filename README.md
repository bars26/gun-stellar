# Gün: savings circles on Stellar

**gün · tanda · susu · chama.** A group of friends pays the same amount every round, and each round the whole pot goes to one of them, until everyone has had it once. Hundreds of millions of people save this way without a bank: the *altın günü* in Turkey, the *tanda* in Mexico, the *susu* in West Africa, the *chama* in Kenya, the *hui* in China.

The hard part has never been the maths. It is trust: someone takes the pot early and stops paying, or the organizer keeps the money. Gün puts the pot and the books on Stellar, so nobody has to trust the organizer, and makes it usable by people who have never touched crypto:

- **No seed phrases.** Members sign in with a passkey (Face ID, Touch ID, Android biometrics). Their account is a smart wallet made with Stellar's [Smart Account Kit](https://github.com/stellar/smart-account-kit).
- **No fees to think about.** A fee sponsor pays every transaction, so members never see XLM.
- **Stablecoin money.** Circles run in USDC.
- **The organizer picks the rules.** Payout order is either *set* by the organizer or *drawn* on chain. Collateral is either *flat* (everyone locks the same number of payments) or *tiered* (whoever gets the pot earlier locks more).
- **Collateral covers misses.** If someone misses a payment, their own collateral pays it for as long as it lasts, so the recipient still gets the full pot. The miss is marked publicly. With tiered collateral, a member who pays every round up to and including their own turn has enough locked for everything they owe after it, even if they then disappear. A member who misses more payments than they locked breaks the circle.
- **Phone-first, Turkish and English,** with the members drawn around a ring and the current recipient highlighted.

> Testnet only. Live app: **[gun-stellar-bars26.vercel.app](https://gun-stellar-bars26.vercel.app)** · [Demo video (2 min)](https://youtu.be/XX0Mm4PjNBE) · Contract: [`CCLWBMDM…XA6B`](https://stellar.expert/explorer/testnet/contract/CCLWBMDM4CZYR2ZOUZTJEAJICUGGUZGPDZVKFGFMWSG7PDBBVKH6XA6B)

## Who it is for

Groups who already save together: neighbours, colleagues, family, diaspora communities sending money home. Gün does not replace the social side of a circle; it targets the parts that go wrong: the organizer holding cash, arguments over who paid, and the member who stops paying after their turn.

## How a circle works

1. **Create.** The organizer names the circle, says what the group calls it (gün, tanda, susu, chama …), sets the amount and round length (weekly, monthly, or 2 minutes for a demo), lists 3 to 12 members by address, and picks the payout order and the collateral rule. The organizer joins at once.
2. **Join.** Each member opens the invite link, signs in with a passkey and locks their collateral. When the last member joins, the circle starts. With a drawn order, the turns are shuffled at this moment.
3. **Pay.** Every round each member pays the contribution before the due time.
4. **Settle.** Once the round is due, or as soon as everyone has paid, anyone can close it. Unpaid contributions are taken from the payer's collateral (🛡️ covered), and the whole pot goes straight to that round's recipient.
5. **Finish.** After the last round all remaining collateral is refunded.

If a member misses a payment and has no collateral left, the circle *breaks* and winds down: everything paid into that round is returned, and honest members get their remaining collateral back. Pots already paid out are not recovered, so members who have not had their turn lose what they paid in earlier rounds. No collateral rule makes a circle unbreakable.

### Collateral, precisely

| Rule | Member with turn *t* (0-based) of *n* locks | What it covers |
|---|---|---|
| Tiered | (*n* − 1 − *t*) × contribution | Everything a member owes after their turn, if they paid every round up to and including it. The last member locks nothing |
| Flat(*k*) | *k* × contribution | *k* misses per member, at most *n* − 1 |

A circle breaks exactly when one member misses more payments than they locked. Two cases to know about before choosing:

- **A member who has not had a turn yet can break a tiered circle.** If the last member misses round 1, the circle ends there. No pot has been paid, so everyone gets their money back.
- **A member who never pays at all can still receive a pot.** The first member of a tiered circle locks *n* − 1 payments. If they never pay, that covers every round but the last, including the one whose pot they receive; the last round then breaks, they end one payment ahead, and the last member loses the *n* − 1 payments they made. Flat(*n* − 1) has the same limit.

The tests in `contracts/gun/src/test.rs` check this rule in a four-member circle, for every turn and every combination of rounds one member can miss.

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

One complete circle, run with `scripts/live-run.sh` on 2026-12-18 with real testnet USDC: three members, set order, **tiered** collateral, 1 USDC per round, 60-second rounds. The organizer takes the first pot and then stops paying; Ayşe pays one round late. Tiered collateral covers both of the organizer's missed payments, every recipient gets the full 3 USDC pot, and every member ends exactly even (paid 3, received 3, collateral returned). Round marks: round 1 ✅✅✅, round 2 🛡️⏰✅, round 3 🛡️✅✅.

| Step | Transaction |
|---|---|
| Organizer creates the circle and locks 2 USDC (tiered, turn 1) | [`c8b9e9406899…`](https://stellar.expert/explorer/testnet/tx/c8b9e94068998f145da5e4c7311ba6030bcfa7afcf1103e70cf2e6fa3de2fd7b) |
| Ayşe joins, locks 1 USDC (turn 2) | [`c693395557ee…`](https://stellar.expert/explorer/testnet/tx/c693395557ee73e62fa68446434ecde6dc9d441160bd4642c218809947450f68) |
| Mehmet joins, locks 0 USDC (turn 3); circle starts | [`ed9fb813ecfe…`](https://stellar.expert/explorer/testnet/tx/ed9fb813ecfe42b11295a90f4edaab7aaeb7d49df53108d32652b1e4f48f13c9) |
| Round 1: deployer pays 1 USDC | [`cfea6d288524…`](https://stellar.expert/explorer/testnet/tx/cfea6d288524b2e20289e1f0ff03d15b3121bcfa4bca886cd971815e2d079883) |
| Round 1: ayse pays 1 USDC | [`f8e296eb6ede…`](https://stellar.expert/explorer/testnet/tx/f8e296eb6edef706bca45e7380cd27eb69bfc64f2caa4d222d2085c3873d0ac6) |
| Round 1: mehmet pays 1 USDC | [`fe2f7df993e4…`](https://stellar.expert/explorer/testnet/tx/fe2f7df993e47e1df535952c6c832114e99a279af9158c909615c7d99ad975d2) |
| Round 1 settled: 3 USDC pot to the organizer | [`ad2d4f04ce6d…`](https://stellar.expert/explorer/testnet/tx/ad2d4f04ce6d1bf334c5b1e98311f225edf070813a90dce84825fc0584ffd2cd) |
| Round 2: Mehmet pays on time | [`c26fddf6112f…`](https://stellar.expert/explorer/testnet/tx/c26fddf6112fbb108657e0be675ca503db599f748c2ae4c05801d941aedd2120) |
| Round 2: Ayşe pays late | [`3ce0c3ac9238…`](https://stellar.expert/explorer/testnet/tx/3ce0c3ac92381f6237e6ea2959273cb25a2bdc0da097f4eb2fb87c28b575c4f7) |
| Round 2 settled: organizer's missed payment covered from collateral, 3 USDC pot to Ayşe | [`17219503c7f9…`](https://stellar.expert/explorer/testnet/tx/17219503c7f91e05331f6e4f33c22c23d55ed3fc5d6822501181141496332a20) |
| Round 3: ayse pays 1 USDC | [`f31ce752b34a…`](https://stellar.expert/explorer/testnet/tx/f31ce752b34a209f6282159a43221199efb4386356af7fb851ecfa6552cfd618) |
| Round 3: mehmet pays 1 USDC | [`2358d6add002…`](https://stellar.expert/explorer/testnet/tx/2358d6add002ef4105d2aa1a9f5af2e56b5afabef5f6f2b5f9b6ef0d939238fa) |
| Round 3 settled: covered again, 3 USDC pot to Mehmet; circle completed, collateral refunded | [`6ad289e9fdf5…`](https://stellar.expert/explorer/testnet/tx/6ad289e9fdf566949fdf34c90b06f237ba038a5484e60ce96fa095326ab8ef2d) |

Full log with the final on-chain state of circle 2: [docs/live-run.md](docs/live-run.md).

### From the app, with a passkey

The same flow from the web app on 2026-12-18, signed with Touch ID by a real passkey wallet ([`CA4RKOAY…FK4M`](https://stellar.expert/explorer/testnet/contract/CA4RKOAYHCXYIC76UGUWRAITS2RE7VK2HNZQUVULWZRUI27RQ42CFK4M)), every fee paid by the Gün sponsor (`GAQ5VMLB…W6XK`); the member never held XLM. Circle 3, tiered collateral, the passkey member has turn 2.

| Step | Transaction |
|---|---|
| "Create my account": passkey smart wallet deployed through the sponsor | [`5f907aac3821…`](https://stellar.expert/explorer/testnet/tx/5f907aac3821bdb8250dbdace7122fd7aa0f386e52b78671a996bb2041a9956b) |
| Passkey member joins, locks 1 USDC; last member, so the circle starts | [`a5d882aa677a…`](https://stellar.expert/explorer/testnet/tx/a5d882aa677a22f11649982f8fa99930b3e888524d37baf5b4c90f4303db2699) |
| Passkey member pays round 1 (1 USDC, marked on time) | [`23c400e7124b…`](https://stellar.expert/explorer/testnet/tx/23c400e7124b137f8ec85d9482de460c69a9648f7e89ade696ff88b70dc24f72) |

## How to run

Requirements: Rust (stable) with the `wasm32v1-none` target, the [Stellar CLI](https://developers.stellar.org/docs/tools/cli/install-cli) (v30+), Node 22+.

### Contract

```bash
cargo test                      # 22 tests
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

Other ROSCA projects exist on Stellar (for example SoroSave, stellar-rosca, clixpesa's soroban-rosca). Gün differs in passkey sign-in with sponsored fees, organizer-chosen payout order and collateral, tiered collateral sized to what each member owes after their turn, and a phone-first bilingual UI for people who have never used crypto.

## License

MIT
