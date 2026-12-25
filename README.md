# Gün: savings circles on Stellar

**gün · tanda · susu · chama.** A group of friends pays the same amount every round, and each round the whole pot goes to one of them, until everyone has had it once. Hundreds of millions of people save this way without a bank: the *altın günü* in Turkey, the *tanda* in Mexico, the *susu* in West Africa, the *chama* in Kenya, the *hui* in China.

The hard part has never been the maths. It is trust: someone takes the pot early and stops paying, or the organizer keeps the money. Gün puts the pot and the books on Stellar, so nobody has to trust the organizer, and makes it usable by people who have never touched crypto:

- **No seed phrases.** Members sign in with a passkey (Face ID, Touch ID, Android biometrics). Their account is a smart wallet made with Stellar's [Smart Account Kit](https://github.com/stellar/smart-account-kit).
- **No fees to think about.** A fee sponsor pays every transaction, so members never see XLM.
- **Stablecoin money.** Circles run in USDC.
- **The organizer picks the rules.** Payout order is either *set* by the organizer or *drawn* on chain. Collateral is either *flat* (everyone locks the same number of payments) or *tiered* (whoever gets the pot earlier locks more).
- **Collateral covers misses.** If someone misses a payment, their own collateral pays it for as long as it lasts, so the pot is still full. The miss is marked publicly. With tiered collateral, whoever has had the pot always has enough locked for everything they still owe, so nobody can take the pot and walk away.
- **Phone-first, Turkish and English,** with the members drawn around a ring and the current recipient highlighted.

> Testnet only. Live app: **[gun-stellar-bars26.vercel.app](https://gun-stellar-bars26.vercel.app)** · [Demo video (2 min)](https://youtu.be/XX0Mm4PjNBE) · Contract: [`CAWUZPVH…Y26T`](https://stellar.expert/explorer/testnet/contract/CAWUZPVHVMTYU7EB7E45KJZM7L37PRBI54DXXAUO3RXZ5GQ5S3NSY26T)

## Who it is for

Groups who already save together: neighbours, colleagues, family, diaspora communities sending money home. Gün does not replace the social side of a circle; it targets the parts that go wrong: the organizer holding cash, arguments over who paid, and the member who stops paying after their turn.

## How a circle works

1. **Create.** The organizer names the circle, says what the group calls it (gün, tanda, susu, chama …), sets the amount and round length (weekly, monthly, or 2 minutes for a demo), lists 3 to 12 members by address, and picks the payout order and the collateral rule. The organizer joins at once.
2. **Join.** Each member opens the invite link, signs in with a passkey and locks their collateral. When the last member joins, the circle starts. With a drawn order, the turns are shuffled at this moment.
3. **Pay.** Every round each member pays the contribution before the due time.
4. **Settle.** Once the round is due, or as soon as everyone has paid, anyone can close it. Unpaid contributions are taken from the payer's collateral (🛡️ covered), and the pot goes straight to that round's recipient. If the recipient used up collateral before their turn, that part of the pot is locked again (🔒) instead of being paid out.
5. **Finish.** After the last round all remaining collateral is refunded.

If a member misses a payment and has no collateral left, the circle *breaks* and winds down: everything paid into that round is returned, and honest members get their remaining collateral back. Pots already paid out are not recovered, so members still waiting for their turn lose what they paid in earlier rounds.

### Collateral, precisely

| Rule | Member with turn *t* (0-based) of *n* locks | What it secures |
|---|---|---|
| Tiered | (*n* − 1 − *t*) × contribution | Nobody can take the pot and break the circle: after their turn, a member's collateral equals exactly what they still owe |
| Flat(*n* − 1) | (*n* − 1) × contribution | The same, and every member who pays every round gets the full pot, whatever the others do |
| Flat(*k*), *k* < *n* − 1 | *k* × contribution | *k* missed payments per member, before their turn and again after it |

**Relocking.** Collateral spent before a member's own turn would be missing after it: a first member who never pays could take the pot, let their collateral run out and break the last round. So `settle` checks the recipient's collateral, and keeps back from the pot whatever is needed to bring it up to the rule again, capped at the rounds they still owe. That first member now ends exactly even, and everyone else gets their pot.

**What can still break a circle.** In a tiered circle, a member who is waiting for their turn and misses more payments than they locked. The last member locks nothing, so one miss by them is enough. Whoever does this never had a pot and cannot come out ahead, but the others who are still waiting lose what they paid in earlier rounds. With Flat(*n* − 1) only the last member can run out, by never paying at all, and only in their own round, when everyone else has had the pot. A lower Flat(*k*) is a matter of trust: a member can also run out after their turn.

The tests in `contracts/gun/src/test.rs` run a three-member circle through every combination of missed rounds by all members, with tiered collateral and with Flat(*n* − 1).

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
| Gün contract | [`CAWUZPVHVMTYU7EB7E45KJZM7L37PRBI54DXXAUO3RXZ5GQ5S3NSY26T`](https://stellar.expert/explorer/testnet/contract/CAWUZPVHVMTYU7EB7E45KJZM7L37PRBI54DXXAUO3RXZ5GQ5S3NSY26T) |
| Wasm hash | `62f1e3f543e0cd517774a36fd4f43bbfcc2d419b731870ba8cd3724ec5a9fd76` |
| Upload tx | [`fe1be90a…`](https://stellar.expert/explorer/testnet/tx/fe1be90a200fabd63548dc9f78445a9684ca75a8e4a0d145ea4812830d84e236) |
| Deploy tx | [`e0b0a58c…`](https://stellar.expert/explorer/testnet/tx/e0b0a58cbe9bd304f26f47e9c170cb20aaf3a8631e67d46bd3641637fdd8198d) |
| Token | testnet USDC SAC [`CBIELTK6…DAMA`](https://stellar.expert/explorer/testnet/contract/CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA) (issuer `GBBD47IF…LFLA5`) |
| Smart account build | `c514d35ea67eaea9bfc1fb3327854c0c06111bc1ddebd4fe217c504c1004b9e1` |
| WebAuthn verifier | `CC7EKIHQP3TN4CARQDND6CEOY2UXLWWC2X5GHTD5NLAT7BG5GPZIOM3F` |

The first version, without relocking, is still on testnet at [`CCLWBMDM…XA6B`](https://stellar.expert/explorer/testnet/contract/CCLWBMDM4CZYR2ZOUZTJEAJICUGGUZGPDZVKFGFMWSG7PDBBVKH6XA6B). The demo video shows that version; its circles are not listed in the app any more.

## Live run on testnet

One complete circle, run with `scripts/live-run.sh` on 2026-12-25 with real testnet USDC: three members, set order, **tiered** collateral, 1 USDC per round, 60-second rounds. This is the worst case for the others: the organizer has the first turn and never pays a single round. Collateral covers all three misses. Of the first 3 USDC pot the organizer gets 2, and 1 is locked again for the rounds they still owe. Ayşe pays one round late. Ayşe and Mehmet each get the full 3 USDC pot, and every member ends exactly even. Round marks: round 1 🛡️✅✅ (🔒 1 USDC), round 2 🛡️⏰✅, round 3 🛡️✅✅.

| Step | Transaction |
|---|---|
| Organizer creates the circle and locks 2 USDC (tiered, turn 1) | [`a7debe4fbf85…`](https://stellar.expert/explorer/testnet/tx/a7debe4fbf855a319761f23a76942a0d75426fc4eff6d8379d8d3be714f6a82b) |
| Ayşe joins, locks 1 USDC (turn 2) | [`68c46778dfc2…`](https://stellar.expert/explorer/testnet/tx/68c46778dfc2374bb6ab49764ee104b981c18f3b46250d5d687726b327b456be) |
| Mehmet joins, locks 0 USDC (turn 3); circle starts | [`d45a0b63e3fe…`](https://stellar.expert/explorer/testnet/tx/d45a0b63e3fea5465b393d9a106e757fc3aa2db275f22f6a33d5d0c15184d2d7) |
| Round 1: Ayşe pays 1 USDC | [`3df5c3dd83e7…`](https://stellar.expert/explorer/testnet/tx/3df5c3dd83e79b67c4b7c3b6fc6a1b2b68e6207642483f06bd0514081a478aaa) |
| Round 1: Mehmet pays 1 USDC | [`c1803f818901…`](https://stellar.expert/explorer/testnet/tx/c1803f81890168f8545b5792252d502782f6b8f85424da1a9ea4d36296b37561) |
| Round 1 settled: organizer's missed payment covered from collateral; of the 3 USDC pot the organizer gets 2 and 1 is locked again | [`8ef31039e566…`](https://stellar.expert/explorer/testnet/tx/8ef31039e566a55ad5ace3706e0f3917807482fe391b552beb731891546c0fb6) |
| Round 2: Mehmet pays on time | [`5750e60e2074…`](https://stellar.expert/explorer/testnet/tx/5750e60e2074ac0cfad84525de4b3679042a05ff8e6c5f43acc79e7800526290) |
| Round 2: Ayşe pays late | [`260bcb992222…`](https://stellar.expert/explorer/testnet/tx/260bcb992222673d1f304650f376b1b9860cc0df8cd6dfa72b9856e99d6edb5a) |
| Round 2 settled: covered again, 3 USDC pot to Ayşe | [`cd360eac102e…`](https://stellar.expert/explorer/testnet/tx/cd360eac102e4424d8a968245e27650f519bf97baef7f1493ab926b223df9c91) |
| Round 3: Ayşe pays 1 USDC | [`74834bee3b34…`](https://stellar.expert/explorer/testnet/tx/74834bee3b343a4ea7577835001f6e1f8beb42c931a4b59667ee8475b7127fac) |
| Round 3: Mehmet pays 1 USDC | [`09d67bc41976…`](https://stellar.expert/explorer/testnet/tx/09d67bc41976b34ee96decbd0522bdc11cf640c04370c22c84f4cda6374a3eab) |
| Round 3 settled: covered again, 3 USDC pot to Mehmet; circle completed | [`61cc76632f6e…`](https://stellar.expert/explorer/testnet/tx/61cc76632f6ec1c7823fc476941750ae200a14fb6deecf1408aab57aeb4ed4d4) |

Full log with the final on-chain state of circle 1: [docs/live-run.md](docs/live-run.md). The run on the first version of the contract (2026-12-18, the organizer pays round 1 and then stops): [docs/live-run-v1.md](docs/live-run-v1.md).

### From the app, with a passkey

The same flow from the live site on 2026-12-25, with a real passkey wallet ([`CARBVA2S…FIKV`](https://stellar.expert/explorer/testnet/contract/CARBVA2SQDRNUBPHLA4PXFARANEQFAIJ4SW36HFWOB5E2ZNE6OF6FIKV)) and Touch ID. The Gün sponsor (`GAQ5VMLB…W6XK`) paid every fee; the member never held XLM. [Circle 2](https://gun-stellar-bars26.vercel.app/#/c/2), tiered collateral, the passkey member has turn 2.

| Step | Transaction |
|---|---|
| "Create my account": passkey smart wallet deployed through the sponsor | [`d877475fb992…`](https://stellar.expert/explorer/testnet/tx/d877475fb99275dd88b4164149e96e76b4fc49a0dfae990058222223635a5202) |
| Passkey member joins, locks 1 USDC; last member, so the circle starts | [`ea8d9ad4c336…`](https://stellar.expert/explorer/testnet/tx/ea8d9ad4c336c6a3aa1ed8944f09ea13680dd1164c70455c448293dc47a3c019) |
| Passkey member pays round 1 (1 USDC, marked on time) | [`583c95dea216…`](https://stellar.expert/explorer/testnet/tx/583c95dea216cf32fbb97b96ead2bb5c8c43167da9238bb90d7d1d4dd10e49d2) |
| Passkey member pays round 2, their own turn | [`3372cd8a1a95…`](https://stellar.expert/explorer/testnet/tx/3372cd8a1a9585e3a7970fcf1e1ad8939c54fd47cc7588a029fd8f19eabae8ba) |
| Passkey member closes round 2 from the app; the 3 USDC pot arrives in their wallet | [`b7fc1848a111…`](https://stellar.expert/explorer/testnet/tx/b7fc1848a1119c6cbfd15953c304130dad65a519e07984d705ab1279e6d89d5e) |
| Passkey member pays round 3 | [`59a2a1355549…`](https://stellar.expert/explorer/testnet/tx/59a2a1355549a073bd3a17ee7b619eaa3ebabaf375ca89f4d65f486240265e30) |
| Passkey member closes round 3: 3 USDC pot to Mehmet, collateral refunded, circle completed and everyone even | [`0423a65bfd57…`](https://stellar.expert/explorer/testnet/tx/0423a65bfd57f102a5d3ae8e1ba8e3d5f9a8f0d42c92f910be0432cd9d336e03) |

## How to run

Requirements: Rust (stable) with the `wasm32v1-none` target, the [Stellar CLI](https://developers.stellar.org/docs/tools/cli/install-cli) (v30+), Node 22+.

### Contract

```bash
cargo test                      # 24 tests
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
npm test                        # 18 tests
```

Open it on a device with a passkey (any recent phone or laptop), tap **Create my account**, and copy your address from the home page. The organizer pastes members' addresses when creating a circle and shares the invite link.

## Prior work and what is new

Gün is inspired by our earlier entry, [Gün on gno.land](https://github.com/bars26/gun-circles), and reuses its rules and test ideas; the Stellar code is new.

Other ROSCA projects exist on Stellar (for example SoroSave, stellar-rosca, clixpesa's soroban-rosca). Gün differs in passkey sign-in with sponsored fees, organizer-chosen payout order and collateral, tiered collateral sized to what each member owes after their turn, and a phone-first bilingual UI for people who have never used crypto.

## License

MIT
