#![cfg(test)]
extern crate std;

use super::*;
use soroban_sdk::{
    testutils::{Address as _, EnvTestConfig, Ledger},
    token::{StellarAssetClient, TokenClient},
    vec, Address, Env, String, Vec,
};

const C: i128 = 10_0000000; // 10 USDC (7 decimals)
const START_BAL: i128 = 10_000_000_000; // 1,000 USDC

struct T {
    env: Env,
    gun: GunClient<'static>,
    token: TokenClient<'static>,
    users: std::vec::Vec<Address>,
}

fn setup(n: usize) -> T {
    // No snapshot files: some tests run hundreds of circles.
    let env = Env::new_with_config(EnvTestConfig {
        capture_snapshot_at_drop: false,
    });
    env.mock_all_auths();
    env.ledger().with_mut(|l| l.timestamp = 1_000_000);
    let admin = Address::generate(&env);
    let sac = env.register_stellar_asset_contract_v2(admin);
    let token_addr = sac.address();
    let minter = StellarAssetClient::new(&env, &token_addr);
    let gun_addr = env.register(Gun, (token_addr.clone(),));
    let mut users = std::vec::Vec::new();
    for _ in 0..n {
        let u = Address::generate(&env);
        minter.mint(&u, &START_BAL);
        users.push(u);
    }
    T {
        gun: GunClient::new(&env, &gun_addr),
        token: TokenClient::new(&env, &token_addr),
        env,
        users,
    }
}

impl T {
    fn cfg(&self, n: usize, order: Order, collateral: Collateral) -> Config {
        let mut members = Vec::new(&self.env);
        for u in self.users.iter().take(n) {
            members.push_back(u.clone());
        }
        Config {
            name: String::from_str(&self.env, "Kadıköy ladies"),
            local_name: String::from_str(&self.env, "gün"),
            contribution: C,
            period: 7 * 86_400,
            join_window: 86_400,
            members,
            order,
            collateral,
        }
    }

    fn create(&self, n: usize, order: Order, collateral: Collateral) -> u32 {
        self.gun
            .create(&self.users[0], &self.cfg(n, order, collateral))
    }

    fn join_all(&self, id: u32, n: usize) {
        for u in self.users.iter().take(n).skip(1) {
            self.gun.join(&id, u);
        }
    }

    fn advance(&self, secs: u64) {
        self.env.ledger().with_mut(|l| l.timestamp += secs);
    }

    fn bal(&self, i: usize) -> i128 {
        self.token.balance(&self.users[i])
    }

    fn held(&self) -> i128 {
        self.token.balance(&self.gun.address)
    }

    fn recipient(&self, c: &Circle, r: u32) -> usize {
        let idx = c.turns.get_unchecked(r);
        let a = c.members.get_unchecked(idx).addr;
        self.users.iter().position(|u| *u == a).unwrap()
    }

    /// Money the contract should hold for one circle.
    fn owed(&self, c: &Circle) -> i128 {
        let mut s = 0;
        for i in 0..c.members.len() {
            s += c.members.get_unchecked(i).collateral;
            let mk = c.marks.get_unchecked(i);
            if c.status == Status::Active && (mk == ON_TIME || mk == LATE) {
                s += C;
            }
        }
        s
    }

    fn pay_all(&self, id: u32, n: usize) {
        for u in self.users.iter().take(n) {
            self.gun.pay(&id, u);
        }
    }
}

// ------------------------------------------------------------- creation

#[test]
fn create_validates_config() {
    let t = setup(13);
    let org = &t.users[0];
    let ok = t.cfg(4, Order::Set, Collateral::Tiered);

    let mut c = ok.clone();
    c.name = String::from_str(&t.env, "");
    assert_eq!(t.gun.try_create(org, &c), Err(Ok(Error::BadName)));

    let mut c = ok.clone();
    c.local_name = String::from_str(&t.env, "");
    assert_eq!(t.gun.try_create(org, &c), Err(Ok(Error::BadLocalName)));

    let mut c = ok.clone();
    c.contribution = 0;
    assert_eq!(t.gun.try_create(org, &c), Err(Ok(Error::BadContribution)));

    let mut c = ok.clone();
    c.period = 59;
    assert_eq!(t.gun.try_create(org, &c), Err(Ok(Error::BadPeriod)));

    let mut c = ok.clone();
    c.join_window = MAX_JOIN_WINDOW + 1;
    assert_eq!(t.gun.try_create(org, &c), Err(Ok(Error::BadJoinWindow)));

    let c = t.cfg(2, Order::Set, Collateral::Tiered);
    assert_eq!(t.gun.try_create(org, &c), Err(Ok(Error::BadMemberCount)));
    let c = t.cfg(13, Order::Set, Collateral::Tiered);
    assert_eq!(t.gun.try_create(org, &c), Err(Ok(Error::BadMemberCount)));

    let c = t.cfg(4, Order::Set, Collateral::Flat(4));
    assert_eq!(t.gun.try_create(org, &c), Err(Ok(Error::BadCollateral)));

    let mut c = ok.clone();
    c.members.set(2, t.users[1].clone());
    assert_eq!(t.gun.try_create(org, &c), Err(Ok(Error::DuplicateMember)));

    let mut c = ok.clone();
    c.members.set(0, t.users[5].clone());
    assert_eq!(
        t.gun.try_create(org, &c),
        Err(Ok(Error::OrganizerNotMember))
    );

    // 12 members is allowed.
    let c = t.cfg(12, Order::Draw, Collateral::Flat(0));
    assert_eq!(t.gun.create(org, &c), 1);
    assert_eq!(t.gun.count(), 1);
}

#[test]
fn organizer_joins_on_create_with_tiered_collateral() {
    let t = setup(4);
    let id = t.create(4, Order::Set, Collateral::Tiered);
    let c = t.gun.circle(&id);
    assert_eq!(c.status, Status::Forming);
    // Organizer is first in turn order: locks members-1 = 3 contributions.
    assert_eq!(c.members.get_unchecked(0).collateral, 3 * C);
    assert!(c.members.get_unchecked(0).joined);
    assert_eq!(t.bal(0), START_BAL - 3 * C);
    assert_eq!(t.gun.collateral_due(&id, &t.users[1]), 2 * C);
    assert_eq!(t.gun.collateral_due(&id, &t.users[3]), 0);
    assert_eq!(t.gun.circles_of(&t.users[2]), vec![&t.env, id]);
}

#[test]
fn join_rules() {
    let t = setup(5);
    let id = t.create(4, Order::Set, Collateral::Flat(1));
    let outsider = &t.users[4];
    assert_eq!(t.gun.try_join(&id, outsider), Err(Ok(Error::NotMember)));
    assert_eq!(
        t.gun.try_join(&id, &t.users[0]),
        Err(Ok(Error::AlreadyJoined))
    );
    assert_eq!(t.gun.try_join(&99, &t.users[1]), Err(Ok(Error::NotFound)));
    t.gun.join(&id, &t.users[1]);
    assert_eq!(
        t.gun.try_join(&id, &t.users[1]),
        Err(Ok(Error::AlreadyJoined))
    );
    t.advance(86_401);
    assert_eq!(t.gun.try_join(&id, &t.users[2]), Err(Ok(Error::JoinClosed)));
}

#[test]
fn last_join_starts_the_circle() {
    let t = setup(4);
    let id = t.create(4, Order::Set, Collateral::Tiered);
    t.join_all(id, 4);
    let c = t.gun.circle(&id);
    assert_eq!(c.status, Status::Active);
    assert_eq!(c.due_at, 1_000_000 + 7 * 86_400);
    assert_eq!(t.held(), (3 + 2 + 1) * C);
    assert_eq!(t.held(), t.owed(&c));
}

// --------------------------------------------------------- happy path

fn run_full(order: Order, collateral: Collateral, n: usize) {
    let t = setup(n);
    let id = t.create(n, order, collateral);
    t.join_all(id, n);
    let mut seen = std::vec::Vec::new();
    for r in 0..n as u32 {
        let c = t.gun.circle(&id);
        assert_eq!(c.round, r);
        let who = t.recipient(&c, r);
        let locked = c.members.get_unchecked(c.turns.get_unchecked(r)).collateral;
        let before = t.bal(who);
        t.pay_all(id, n);
        assert_eq!(t.held(), t.owed(&t.gun.circle(&id)));
        // Everyone paid: settle works before the due time.
        t.gun.settle(&id);
        // The recipient paid their own share and got the pot; in the last
        // round they also get their remaining collateral back.
        let refund = if r == n as u32 - 1 { locked } else { 0 };
        assert_eq!(t.bal(who), before - C + C * n as i128 + refund);
        seen.push(who);
        t.advance(3600);
    }
    let c = t.gun.circle(&id);
    assert_eq!(c.status, Status::Completed);
    assert_eq!(t.held(), 0);
    seen.sort();
    seen.dedup();
    assert_eq!(seen.len(), n, "every member received exactly once");
    // Nobody gains or loses money in an honest circle.
    for i in 0..n {
        assert_eq!(t.bal(i), START_BAL, "member {i} ends even");
    }
    assert_eq!(c.history.len(), n as u32);
}

#[test]
fn full_circle_set_tiered() {
    run_full(Order::Set, Collateral::Tiered, 4);
}

#[test]
fn full_circle_set_flat() {
    run_full(Order::Set, Collateral::Flat(2), 5);
}

#[test]
fn full_circle_draw_tiered() {
    run_full(Order::Draw, Collateral::Tiered, 6);
}

#[test]
fn full_circle_draw_no_collateral_twelve() {
    run_full(Order::Draw, Collateral::Flat(0), 12);
}

#[test]
fn draw_is_a_permutation_and_refunds_tier_excess() {
    let t = setup(7);
    let id = t.create(7, Order::Draw, Collateral::Tiered);
    // Before the draw everyone locks the maximum.
    assert_eq!(t.gun.collateral_due(&id, &t.users[3]), 6 * C);
    t.join_all(id, 7);
    let c = t.gun.circle(&id);
    let mut turns: std::vec::Vec<u32> = c.turns.iter().collect();
    turns.sort();
    assert_eq!(turns, (0..7).collect::<std::vec::Vec<u32>>());
    for r in 0..7u32 {
        let idx = c.turns.get_unchecked(r);
        let m = c.members.get_unchecked(idx);
        assert_eq!(m.collateral, C * (6 - r) as i128, "turn {r} keeps its tier");
    }
    assert_eq!(t.held(), C * (6 + 5 + 4 + 3 + 2 + 1) as i128);
}

// ------------------------------------------------------ missed payments

#[test]
fn settle_before_due_needs_everyone_paid() {
    let t = setup(3);
    let id = t.create(3, Order::Set, Collateral::Tiered);
    t.join_all(id, 3);
    t.gun.pay(&id, &t.users[0]);
    assert_eq!(t.gun.try_settle(&id), Err(Ok(Error::NotDue)));
    assert_eq!(t.gun.try_pay(&id, &t.users[0]), Err(Ok(Error::AlreadyPaid)));
}

#[test]
fn missed_payment_is_covered_and_recipient_gets_full_pot() {
    let t = setup(4);
    let id = t.create(4, Order::Set, Collateral::Tiered);
    t.join_all(id, 4);
    // Round 1 (recipient user0): user1 pays late, user2 never pays.
    t.gun.pay(&id, &t.users[0]);
    t.gun.pay(&id, &t.users[3]);
    t.advance(7 * 86_400 + 1);
    t.gun.pay(&id, &t.users[1]);
    let before = t.bal(0);
    t.gun.settle(&id);
    assert_eq!(t.bal(0), before + 4 * C);
    let c = t.gun.circle(&id);
    let h = c.history.get_unchecked(0);
    assert_eq!(h.marks, vec![&t.env, ON_TIME, LATE, COVERED, ON_TIME]);
    assert_eq!(c.members.get_unchecked(1).late, 1);
    assert_eq!(c.members.get_unchecked(2).covered, 1);
    assert_eq!(c.members.get_unchecked(2).collateral, 0); // had 1*C
    assert_eq!(t.held(), t.owed(&c));
    // Next due keeps the schedule from the late settle.
    assert_eq!(c.due_at, 1_000_000 + 7 * 86_400 + 1 + 7 * 86_400);
}

#[test]
fn tiered_covers_a_recipient_who_stops_paying_after_their_turn() {
    // user0 pays round 1, takes the first pot and then never pays again.
    // Tiered collateral (3 contributions) covers every remaining round.
    let t = setup(4);
    let id = t.create(4, Order::Set, Collateral::Tiered);
    t.join_all(id, 4);
    t.pay_all(id, 4);
    t.gun.settle(&id);
    for _ in 1..4 {
        t.advance(7 * 86_400 + 1);
        for u in t.users.iter().skip(1) {
            t.gun.pay(&id, u);
        }
        t.advance(7 * 86_400);
        t.gun.settle(&id);
    }
    let c = t.gun.circle(&id);
    assert_eq!(c.status, Status::Completed);
    assert_eq!(c.members.get_unchecked(0).covered, 3);
    // Honest members end exactly even; the defaulter paid with collateral.
    for i in 1..4 {
        assert_eq!(t.bal(i), START_BAL);
    }
    assert_eq!(t.bal(0), START_BAL);
    assert_eq!(t.held(), 0);
}

/// Runs a circle to its end. Member `i` skips the rounds set in `skips[i]`
/// (bit r = round r) and pays every other round on time.
fn run_skipping(t: &T, id: u32, skips: &[u32]) -> Circle {
    for r in 0..skips.len() {
        for (i, s) in skips.iter().enumerate() {
            if s & (1 << r) == 0 {
                t.gun.pay(&id, &t.users[i]);
            }
        }
        t.advance(7 * 86_400 + 1);
        t.gun.settle(&id);
        if t.gun.circle(&id).status != Status::Active {
            break;
        }
    }
    t.gun.circle(&id)
}

#[test]
fn tiered_breaks_when_the_last_member_misses_round_one() {
    // The last member in turn order locks nothing, so their first miss
    // already breaks a tiered circle.
    let t = setup(4);
    let id = t.create(4, Order::Set, Collateral::Tiered);
    t.join_all(id, 4);
    let c = run_skipping(&t, id, &[0, 0, 0, 0b0001]);
    assert_eq!(c.status, Status::Broken);
    assert!(c.members.get_unchecked(3).defaulted);
    let h = c.history.get_unchecked(0);
    assert_eq!(h.pot, 0);
    assert_eq!(h.marks, vec![&t.env, ON_TIME, ON_TIME, ON_TIME, MISSED]);
    // No pot had been paid yet: the round's payments and the collateral go
    // back, so nobody loses money, but nobody gets a pot either.
    for i in 0..4 {
        assert_eq!(t.bal(i), START_BAL);
    }
    assert_eq!(t.held(), 0);
}

#[test]
fn a_member_who_never_pays_relocks_part_of_the_pot_and_gains_nothing() {
    // user0 locks 3, never pays and has the first turn. Round 1 uses up one
    // contribution, so one is kept back from the pot: 3 are locked again and
    // cover rounds 2 to 4.
    for rule in [Collateral::Tiered, Collateral::Flat(3)] {
        let t = setup(4);
        let id = t.create(4, Order::Set, rule);
        t.join_all(id, 4);
        for u in t.users.iter().skip(1) {
            t.gun.pay(&id, u);
        }
        t.advance(7 * 86_400 + 1);
        let before = t.bal(0);
        t.gun.settle(&id);
        assert_eq!(t.bal(0), before + 3 * C);
        let c = t.gun.circle(&id);
        let h = c.history.get_unchecked(0);
        assert_eq!((h.pot, h.relocked), (4 * C, C));
        assert_eq!(c.members.get_unchecked(0).collateral, 3 * C);
        assert_eq!(c.members.get_unchecked(0).received, 4 * C);
        assert_eq!(t.held(), t.owed(&c));
        for _ in 1..4 {
            for u in t.users.iter().skip(1) {
                t.gun.pay(&id, u);
            }
            t.advance(7 * 86_400 + 1);
            t.gun.settle(&id);
        }
        let c = t.gun.circle(&id);
        assert_eq!(c.status, Status::Completed);
        assert_eq!(c.members.get_unchecked(0).covered, 4);
        for i in 0..4 {
            assert_eq!(t.bal(i), START_BAL, "member {i} ends even");
        }
        assert_eq!(t.held(), 0);
    }
}

#[test]
fn relocking_never_asks_for_more_than_the_rule() {
    // Flat(1), 4 members. user1 misses round 1 (covered) and takes the pot
    // in round 2: one contribution is locked again, not the two they owe.
    let t = setup(4);
    let id = t.create(4, Order::Set, Collateral::Flat(1));
    t.join_all(id, 4);
    let c = run_skipping(&t, id, &[0, 0b1101, 0, 0]);
    let h = c.history.get_unchecked(1);
    assert_eq!((h.pot, h.relocked), (4 * C, C));
    // It covers round 3; round 4 breaks the circle. A low flat collateral
    // does not stop a member from leaving after the pot.
    assert_eq!(c.status, Status::Broken);
    assert!(c.members.get_unchecked(1).defaulted);
    assert_eq!(c.members.get_unchecked(1).covered, 2);
    assert_eq!(t.held(), 0);
}

/// Three members, every combination of missed rounds by all of them.
fn check_every_combination(rule: Collateral) {
    const N: usize = 3;
    std::thread::scope(|s| {
        for first in 0..4u32 {
            s.spawn(move || {
                for x in (first..1 << (N * N)).step_by(4) {
                    let skips = [x & 7, x >> 3 & 7, x >> 6 & 7];
                    let t = setup(N);
                    let id = t.create(N, Order::Set, rule);
                    t.join_all(id, N);
                    let c = run_skipping(&t, id, &skips);
                    assert_eq!(t.held(), 0);
                    for i in 0..N {
                        let m = c.members.get_unchecked(i as u32);
                        let tag = std::format!("{rule:?} {skips:?} member {i}");
                        // The books explain every balance.
                        assert_eq!(
                            t.bal(i),
                            START_BAL + m.received - m.paid_in - m.collateral,
                            "{tag}"
                        );
                        if c.status == Status::Completed {
                            assert_eq!(t.bal(i), START_BAL, "{tag}");
                        }
                        // Whoever breaks the circle never had a pot and
                        // never comes out ahead.
                        if m.defaulted {
                            assert_eq!(c.status, Status::Broken, "{tag}");
                            assert_eq!(m.received, 0, "{tag}");
                            assert!(t.bal(i) <= START_BAL, "{tag}");
                        }
                        // With the most flat collateral, a member who pays
                        // every round always gets the full pot in hand.
                        if rule == Collateral::Flat(N as u32 - 1) && skips[i] == 0 {
                            assert_eq!(m.received, N as i128 * C, "{tag}");
                            assert_eq!(c.history.get_unchecked(i as u32).relocked, 0);
                            assert!(t.bal(i) >= START_BAL, "{tag}");
                        }
                    }
                }
            });
        }
    });
}

#[test]
fn tiered_nobody_takes_the_pot_and_breaks_the_circle() {
    check_every_combination(Collateral::Tiered);
}

#[test]
fn full_flat_secures_every_member_who_pays() {
    check_every_combination(Collateral::Flat(2));
}

#[test]
fn no_collateral_miss_breaks_and_winds_down() {
    let t = setup(4);
    let id = t.create(4, Order::Set, Collateral::Flat(0));
    t.join_all(id, 4);
    // Round 1 fine: user0 receives 40.
    t.pay_all(id, 4);
    t.gun.settle(&id);
    // Round 2: user0 vanishes.
    for u in t.users.iter().skip(1) {
        t.gun.pay(&id, u);
    }
    t.advance(7 * 86_400 * 2 + 1);
    t.gun.settle(&id);
    let c = t.gun.circle(&id);
    assert_eq!(c.status, Status::Broken);
    assert!(c.members.get_unchecked(0).defaulted);
    assert_eq!(c.history.get_unchecked(1).pot, 0);
    // Round-2 payments were refunded; honest members are down only round 1.
    for i in 1..4 {
        assert_eq!(t.bal(i), START_BAL - C);
    }
    assert_eq!(t.bal(0), START_BAL + 3 * C);
    assert_eq!(t.held(), 0);
}

#[test]
fn partial_collateral_breaks_after_cover() {
    // Flat(1): user0 takes the first pot, is covered once, then breaks
    // the circle. Money is conserved and the contract ends empty.
    let t = setup(5);
    let id = t.create(5, Order::Set, Collateral::Flat(1));
    t.join_all(id, 5);
    t.pay_all(id, 5);
    t.gun.settle(&id); // user0 gets 50
                       // user0 misses round 2 (covered) and round 3 (breaks).
    for r in 0..2 {
        for u in t.users.iter().skip(1) {
            t.gun.pay(&id, u);
        }
        t.advance(7 * 86_400 * 2 + 1);
        t.gun.settle(&id);
        let c = t.gun.circle(&id);
        if r == 0 {
            assert_eq!(c.status, Status::Active);
        } else {
            assert_eq!(c.status, Status::Broken);
        }
    }
    assert_eq!(t.held(), 0);
    let total: i128 = (0..5).map(|i| t.bal(i)).sum();
    assert_eq!(total, 5 * START_BAL, "no money created or lost");
}

#[test]
fn breaking_on_own_turn_conserves_money() {
    // Flat(2), 4 members. user3 (last turn) pays round 1, then misses:
    // covered twice from collateral, and the third miss breaks the circle.
    let t = setup(4);
    let mut cfg = t.cfg(4, Order::Set, Collateral::Flat(2));
    cfg.contribution = C;
    let id = t.gun.create(&t.users[0], &cfg);
    t.join_all(id, 4);
    // Make user3 hold less than needed: they pay round 1, then miss.
    t.pay_all(id, 4);
    t.gun.settle(&id); // pot to user0
                       // Rounds 2 and 3: user3 misses twice -> covered twice (2C) -> collateral 0.
    for _ in 0..2 {
        for u in t.users.iter().take(3) {
            t.gun.pay(&id, u);
        }
        t.advance(7 * 86_400 * 2 + 1);
        t.gun.settle(&id);
    }
    let c = t.gun.circle(&id);
    assert_eq!(c.status, Status::Active);
    assert_eq!(c.members.get_unchecked(3).collateral, 0);
    // Round 4 is user3's own turn; they miss again -> broken.
    for u in t.users.iter().take(3) {
        t.gun.pay(&id, u);
    }
    t.advance(7 * 86_400 * 2 + 1);
    t.gun.settle(&id);
    let c = t.gun.circle(&id);
    assert_eq!(c.status, Status::Broken);
    assert_eq!(t.held(), 0);
    let total: i128 = (0..4).map(|i| t.bal(i)).sum();
    assert_eq!(total, 4 * START_BAL);
    // user3 paid round 1 plus 2C collateral and received nothing.
    assert_eq!(t.bal(3), START_BAL - 3 * C);
}

// --------------------------------------------------------------- cancel

#[test]
fn cancel_rules_and_refunds() {
    let t = setup(4);
    let id = t.create(4, Order::Set, Collateral::Tiered);
    t.gun.join(&id, &t.users[1]);
    t.gun.cancel(&id); // organizer (mocked auth)
    let c = t.gun.circle(&id);
    assert_eq!(c.status, Status::Cancelled);
    assert_eq!(t.bal(0), START_BAL);
    assert_eq!(t.bal(1), START_BAL);
    assert_eq!(t.held(), 0);
    assert_eq!(
        t.gun.try_join(&id, &t.users[2]),
        Err(Ok(Error::WrongStatus))
    );
    assert_eq!(t.gun.try_cancel(&id), Err(Ok(Error::WrongStatus)));
}

#[test]
fn cancel_needs_organizer_auth_inside_join_window() {
    let env = Env::default();
    let admin = Address::generate(&env);
    let sac = env.register_stellar_asset_contract_v2(admin);
    let token = sac.address();
    let gun_addr = env.register(Gun, (token.clone(),));
    let gun = GunClient::new(&env, &gun_addr);
    let users: std::vec::Vec<Address> = (0..3).map(|_| Address::generate(&env)).collect();
    let mut members = Vec::new(&env);
    for u in &users {
        members.push_back(u.clone());
    }
    let cfg = Config {
        name: String::from_str(&env, "x"),
        local_name: String::from_str(&env, "tanda"),
        contribution: C,
        period: 60,
        join_window: 600,
        members,
        order: Order::Set,
        collateral: Collateral::Flat(0),
    };
    env.mock_all_auths();
    let id = gun.create(&users[0], &cfg);
    // Without mocked auth, cancel inside the window fails.
    env.set_auths(&[]);
    assert!(gun.try_cancel(&id).is_err());
    // After the window anyone can cancel, no auth needed.
    env.ledger().with_mut(|l| l.timestamp += 601);
    gun.cancel(&id);
    assert_eq!(gun.circle(&id).status, Status::Cancelled);
}

#[test]
fn pay_requires_member_and_active() {
    let t = setup(5);
    let id = t.create(3, Order::Set, Collateral::Flat(0));
    assert_eq!(t.gun.try_pay(&id, &t.users[0]), Err(Ok(Error::WrongStatus)));
    t.join_all(id, 3);
    assert_eq!(t.gun.try_pay(&id, &t.users[4]), Err(Ok(Error::NotMember)));
    assert_eq!(t.gun.try_settle(&99), Err(Ok(Error::NotFound)));
}

#[test]
fn many_circles_share_one_contract_without_mixing_money() {
    let t = setup(6);
    let a = t.create(3, Order::Set, Collateral::Tiered);
    let mut cfg = t.cfg(6, Order::Draw, Collateral::Flat(5));
    cfg.contribution = 3 * C;
    let b = t.gun.create(&t.users[0], &cfg);
    t.join_all(a, 3);
    t.join_all(b, 6);
    t.pay_all(a, 3);
    let ca = t.gun.circle(&a);
    let cb = t.gun.circle(&b);
    assert_eq!(t.held(), t.owed(&ca) + t.owed(&cb));
    assert_eq!(t.gun.circles_of(&t.users[0]), vec![&t.env, a, b]);
    assert_eq!(t.gun.circles_of(&t.users[5]), vec![&t.env, b]);
}
