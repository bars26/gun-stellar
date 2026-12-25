//! Gün: rotating savings circles (ROSCA) on Stellar.
//!
//! A closed group of 3 to 12 members pays the same amount of a stablecoin
//! every round. Each round the whole pot goes to one member, in turn, until
//! everyone has received it once. This is the Turkish "altın günü", the
//! Mexican "tanda", the West African "susu" and the East African "chama".
//!
//! The organizer chooses the rules when creating a circle:
//!
//! * **Payout order**: `Set` (the order the members are listed in) or `Draw`
//!   (shuffled on chain with the Soroban PRNG when the last member joins).
//! * **Collateral**: `Flat(k)` (every member locks `k` contributions) or
//!   `Tiered` (the member with turn `t` locks `members - 1 - t`
//!   contributions, i.e. exactly what they owe after their own turn).
//!
//! Round flow: members pay before the due time; anyone may call `settle`
//! once the round is due (or as soon as everyone has paid). Missing payments
//! are covered from the payer's own collateral, so the round still has a
//! full pot, and the miss is marked publicly. The pot is sent straight to
//! the recipient. After the last round all remaining collateral is
//! refunded. If a member misses a payment with no collateral left the
//! circle breaks and winds down (see `wind_down`).
//!
//! **Relocking.** A recipient who missed payments before their own turn has
//! used up collateral they need for the rounds after it. That part of the
//! pot is locked again instead of being paid out. With `Tiered` and
//! `Flat(members - 1)` a member who has had the pot therefore always has
//! enough locked for everything they still owe: nobody can take a pot and
//! break the circle. What can still break it is a member who is waiting for
//! their turn. With `Flat(members - 1)` even that cannot hurt anyone else:
//! only the last member can run out, by never paying, in their own round.
//!
//! Every loop is bounded by the member count (at most 12).
#![no_std]

use soroban_sdk::{
    contract, contracterror, contractevent, contractimpl, contracttype, token, Address, Env,
    String, Vec,
};

pub const MIN_MEMBERS: u32 = 3;
pub const MAX_MEMBERS: u32 = 12;
/// One minute, so a full live demo fits in a short video.
pub const MIN_PERIOD: u64 = 60;
pub const MAX_PERIOD: u64 = 90 * 86_400;
pub const MIN_JOIN_WINDOW: u64 = 60;
pub const MAX_JOIN_WINDOW: u64 = 30 * 86_400;
/// 1,000,000 units of a 7-decimal token (e.g. 1M USDC).
pub const MAX_CONTRIBUTION: i128 = 10_000_000_000_000;
pub const MAX_NAME_LEN: u32 = 48;
pub const MAX_LOCAL_NAME_LEN: u32 = 24;
/// How many circle ids are kept per member for the "my circles" view.
pub const MAX_INDEX: u32 = 50;

const DAY_LEDGERS: u32 = 17_280;
const TTL_THRESHOLD: u32 = 30 * DAY_LEDGERS;
const TTL_EXTEND: u32 = 120 * DAY_LEDGERS;

/// Marks for how a member's contribution reached a round's pot.
pub const UNPAID: u32 = 0;
pub const ON_TIME: u32 = 1;
pub const LATE: u32 = 2;
pub const COVERED: u32 = 3;
pub const MISSED: u32 = 4;

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum Error {
    BadName = 1,
    BadContribution = 2,
    BadPeriod = 3,
    BadJoinWindow = 4,
    BadMemberCount = 5,
    DuplicateMember = 6,
    BadCollateral = 7,
    OrganizerNotMember = 8,
    NotFound = 9,
    NotMember = 10,
    WrongStatus = 11,
    AlreadyJoined = 12,
    JoinClosed = 13,
    AlreadyPaid = 14,
    NotDue = 15,
    BadLocalName = 16,
}

#[contracttype]
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum Order {
    /// Turns follow the order the members are listed in.
    Set,
    /// Turns are shuffled on chain when the last member joins.
    Draw,
}

#[contracttype]
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum Collateral {
    /// Every member locks this many contributions.
    Flat(u32),
    /// The member with turn `t` (0-based) locks `members - 1 - t` contributions.
    Tiered,
}

#[contracttype]
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum Status {
    Forming,
    Active,
    Completed,
    Broken,
    Cancelled,
}

/// What the organizer chooses when creating a circle.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Config {
    pub name: String,
    /// What the group calls it: "gün", "tanda", "susu", "chama", ...
    pub local_name: String,
    /// Token units each member pays per round.
    pub contribution: i128,
    /// Seconds per round.
    pub period: u64,
    /// Seconds the members have to join.
    pub join_window: u64,
    /// The members, organizer included. With `Order::Set` this is the turn order.
    pub members: Vec<Address>,
    pub order: Order,
    pub collateral: Collateral,
}

/// One member's books. Amounts are in token units.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Member {
    pub addr: Address,
    pub joined: bool,
    /// Still locked in the contract.
    pub collateral: i128,
    /// Contributions that reached a pot, including ones covered from collateral.
    pub paid_in: i128,
    /// Pots received, including any part that was locked again as collateral.
    pub received: i128,
    /// Collateral, refunds and compensation sent back to the member.
    pub returned: i128,
    pub late: u32,
    pub covered: u32,
    pub defaulted: bool,
}

/// The record of one closed round.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct RoundRecord {
    pub recipient: Address,
    /// 0 if the round broke and no pot was paid.
    pub pot: i128,
    /// The part of the pot locked again as the recipient's collateral.
    pub relocked: i128,
    pub closed_at: u64,
    /// One mark per member, in member (listed) order.
    pub marks: Vec<u32>,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Circle {
    pub id: u32,
    pub organizer: Address,
    pub cfg: Config,
    pub status: Status,
    pub created_at: u64,
    pub join_by: u64,
    pub started_at: u64,
    pub due_at: u64,
    pub ended_at: u64,
    /// Current round, 0-based. Equals the member count once completed.
    pub round: u32,
    /// `turns[r]` is the index (into `members`) of round `r`'s recipient.
    /// Empty until the circle starts when the order is drawn.
    pub turns: Vec<u32>,
    pub members: Vec<Member>,
    /// Current round's marks, per member.
    pub marks: Vec<u32>,
    pub history: Vec<RoundRecord>,
}

#[contracttype]
#[derive(Clone)]
enum DataKey {
    Token,
    Count,
    Circle(u32),
    Index(Address),
}

// ------------------------------------------------------------------ events

#[contractevent]
pub struct Created {
    #[topic]
    pub id: u32,
    pub organizer: Address,
}

#[contractevent]
pub struct Joined {
    #[topic]
    pub id: u32,
    pub member: Address,
    pub collateral: i128,
}

#[contractevent]
pub struct Started {
    #[topic]
    pub id: u32,
    pub turns: Vec<u32>,
    pub due_at: u64,
}

#[contractevent]
pub struct Paid {
    #[topic]
    pub id: u32,
    pub member: Address,
    pub round: u32,
    pub mark: u32,
}

#[contractevent]
pub struct PotPaid {
    #[topic]
    pub id: u32,
    pub round: u32,
    pub recipient: Address,
    pub pot: i128,
    pub relocked: i128,
    pub marks: Vec<u32>,
}

#[contractevent]
pub struct Ended {
    #[topic]
    pub id: u32,
    pub status: Status,
}

// ---------------------------------------------------------------- contract

#[contract]
pub struct Gun;

#[contractimpl]
impl Gun {
    /// `token` is the stablecoin every circle in this contract uses
    /// (the USDC Stellar Asset Contract on testnet).
    pub fn __constructor(env: Env, token: Address) {
        env.storage().instance().set(&DataKey::Token, &token);
        env.storage().instance().set(&DataKey::Count, &0u32);
    }

    /// Creates a circle. The organizer must be one of the members and joins
    /// at once, locking their collateral. Returns the circle id.
    pub fn create(env: Env, organizer: Address, cfg: Config) -> Result<u32, Error> {
        organizer.require_auth();
        validate(&cfg, &organizer)?;
        bump_instance(&env);

        let id: u32 = env.storage().instance().get(&DataKey::Count).unwrap_or(0) + 1;
        env.storage().instance().set(&DataKey::Count, &id);

        let now = env.ledger().timestamp();
        let mut members = Vec::new(&env);
        let mut marks = Vec::new(&env);
        for a in cfg.members.iter() {
            members.push_back(Member {
                addr: a,
                joined: false,
                collateral: 0,
                paid_in: 0,
                received: 0,
                returned: 0,
                late: 0,
                covered: 0,
                defaulted: false,
            });
            marks.push_back(UNPAID);
        }
        let mut turns = Vec::new(&env);
        if cfg.order == Order::Set {
            for i in 0..cfg.members.len() {
                turns.push_back(i);
            }
        }
        let mut c = Circle {
            id,
            organizer: organizer.clone(),
            join_by: now + cfg.join_window,
            cfg,
            status: Status::Forming,
            created_at: now,
            started_at: 0,
            due_at: 0,
            ended_at: 0,
            round: 0,
            turns,
            members,
            marks,
            history: Vec::new(&env),
        };
        for m in c.members.iter() {
            add_index(&env, &m.addr, id);
        }
        Created {
            id,
            organizer: organizer.clone(),
        }
        .publish(&env);
        join_member(&env, &mut c, &organizer)?;
        save(&env, &c);
        Ok(id)
    }

    /// A listed member joins by locking their collateral. When the last
    /// member joins the circle starts.
    pub fn join(env: Env, id: u32, member: Address) -> Result<(), Error> {
        member.require_auth();
        let mut c = load(&env, id)?;
        if c.status != Status::Forming {
            return Err(Error::WrongStatus);
        }
        if env.ledger().timestamp() > c.join_by {
            return Err(Error::JoinClosed);
        }
        join_member(&env, &mut c, &member)?;
        save(&env, &c);
        Ok(())
    }

    /// Pays this round's contribution.
    pub fn pay(env: Env, id: u32, member: Address) -> Result<(), Error> {
        member.require_auth();
        let mut c = load(&env, id)?;
        if c.status != Status::Active {
            return Err(Error::WrongStatus);
        }
        let i = index_of(&c, &member).ok_or(Error::NotMember)?;
        if c.marks.get_unchecked(i) != UNPAID {
            return Err(Error::AlreadyPaid);
        }
        let amount = c.cfg.contribution;
        token_client(&env).transfer(&member, env.current_contract_address(), &amount);
        let mark = if env.ledger().timestamp() <= c.due_at {
            ON_TIME
        } else {
            LATE
        };
        let mut m = c.members.get_unchecked(i);
        m.paid_in += amount;
        if mark == LATE {
            m.late += 1;
        }
        c.members.set(i, m);
        c.marks.set(i, mark);
        Paid {
            id,
            member,
            round: c.round,
            mark,
        }
        .publish(&env);
        save(&env, &c);
        Ok(())
    }

    /// Closes the current round. Anyone may call it once the round is due,
    /// or earlier if every member has paid. Unpaid contributions are covered
    /// from collateral; the pot goes to the round's recipient, minus what
    /// they must lock again for payments missed before their turn.
    pub fn settle(env: Env, id: u32) -> Result<(), Error> {
        let mut c = load(&env, id)?;
        if c.status != Status::Active {
            return Err(Error::WrongStatus);
        }
        let now = env.ledger().timestamp();
        let all_paid = c.marks.iter().all(|m| m != UNPAID);
        if !all_paid && now <= c.due_at {
            return Err(Error::NotDue);
        }
        let amount = c.cfg.contribution;
        let n = c.members.len();
        let mut broken = false;
        for i in 0..n {
            if c.marks.get_unchecked(i) != UNPAID {
                continue;
            }
            let mut m = c.members.get_unchecked(i);
            if m.collateral >= amount {
                m.collateral -= amount;
                m.paid_in += amount;
                m.covered += 1;
                c.marks.set(i, COVERED);
            } else {
                m.defaulted = true;
                c.marks.set(i, MISSED);
                broken = true;
            }
            c.members.set(i, m);
        }

        let r = c.round;
        let ri = c.turns.get_unchecked(r);
        let recipient = c.members.get_unchecked(ri).addr;
        if broken {
            c.history.push_back(RoundRecord {
                recipient,
                pot: 0,
                relocked: 0,
                closed_at: now,
                marks: c.marks.clone(),
            });
            wind_down(&env, &mut c);
            c.status = Status::Broken;
            c.ended_at = now;
            Ended {
                id,
                status: Status::Broken,
            }
            .publish(&env);
            save(&env, &c);
            return Ok(());
        }

        let pot = amount * n as i128;
        let mut rm = c.members.get_unchecked(ri);
        // The recipient leaves this round with the collateral the rule asks
        // for, capped at the rounds they still owe. Whatever earlier misses
        // used up is kept back from the pot (always less than the pot).
        let needed = collateral_for(&c, ri).min(amount * (n - 1 - r) as i128);
        let relocked = (needed - rm.collateral).max(0);
        send(&env, &recipient, pot - relocked);
        rm.received += pot;
        rm.collateral += relocked;
        c.members.set(ri, rm);
        c.history.push_back(RoundRecord {
            recipient: recipient.clone(),
            pot,
            relocked,
            closed_at: now,
            marks: c.marks.clone(),
        });
        PotPaid {
            id,
            round: r,
            recipient,
            pot,
            relocked,
            marks: c.marks.clone(),
        }
        .publish(&env);
        for i in 0..n {
            c.marks.set(i, UNPAID);
        }
        c.round += 1;
        if c.round == n {
            // Every member has received the pot once: refund all collateral.
            for i in 0..n {
                let mut m = c.members.get_unchecked(i);
                if m.collateral > 0 {
                    send(&env, &m.addr, m.collateral);
                    m.returned += m.collateral;
                    m.collateral = 0;
                    c.members.set(i, m);
                }
            }
            c.status = Status::Completed;
            c.ended_at = now;
            Ended {
                id,
                status: Status::Completed,
            }
            .publish(&env);
        } else {
            c.due_at = c.due_at.max(now) + c.cfg.period;
        }
        save(&env, &c);
        Ok(())
    }

    /// Cancels a circle that has not started and refunds every collateral
    /// locked so far. The organizer may cancel any time while forming;
    /// anyone may cancel once the join window has passed.
    pub fn cancel(env: Env, id: u32) -> Result<(), Error> {
        let mut c = load(&env, id)?;
        if c.status != Status::Forming {
            return Err(Error::WrongStatus);
        }
        let now = env.ledger().timestamp();
        if now <= c.join_by {
            c.organizer.require_auth();
        }
        for i in 0..c.members.len() {
            let mut m = c.members.get_unchecked(i);
            if m.collateral > 0 {
                send(&env, &m.addr, m.collateral);
                m.returned += m.collateral;
                m.collateral = 0;
                c.members.set(i, m);
            }
        }
        c.status = Status::Cancelled;
        c.ended_at = now;
        Ended {
            id,
            status: Status::Cancelled,
        }
        .publish(&env);
        save(&env, &c);
        Ok(())
    }

    // ------------------------------------------------------------ views

    pub fn circle(env: Env, id: u32) -> Result<Circle, Error> {
        load(&env, id)
    }

    pub fn count(env: Env) -> u32 {
        env.storage().instance().get(&DataKey::Count).unwrap_or(0)
    }

    pub fn token(env: Env) -> Address {
        env.storage().instance().get(&DataKey::Token).unwrap()
    }

    /// The circles a member belongs to, newest last (at most 50).
    pub fn circles_of(env: Env, member: Address) -> Vec<u32> {
        env.storage()
            .persistent()
            .get(&DataKey::Index(member))
            .unwrap_or(Vec::new(&env))
    }

    /// What `member` must lock to join circle `id`.
    pub fn collateral_due(env: Env, id: u32, member: Address) -> Result<i128, Error> {
        let c = load(&env, id)?;
        let i = index_of(&c, &member).ok_or(Error::NotMember)?;
        Ok(collateral_for(&c, i))
    }
}

// ----------------------------------------------------------------- helpers

fn validate(cfg: &Config, organizer: &Address) -> Result<(), Error> {
    if cfg.name.is_empty() || cfg.name.len() > MAX_NAME_LEN {
        return Err(Error::BadName);
    }
    if cfg.local_name.is_empty() || cfg.local_name.len() > MAX_LOCAL_NAME_LEN {
        return Err(Error::BadLocalName);
    }
    if cfg.contribution < 1 || cfg.contribution > MAX_CONTRIBUTION {
        return Err(Error::BadContribution);
    }
    if cfg.period < MIN_PERIOD || cfg.period > MAX_PERIOD {
        return Err(Error::BadPeriod);
    }
    if cfg.join_window < MIN_JOIN_WINDOW || cfg.join_window > MAX_JOIN_WINDOW {
        return Err(Error::BadJoinWindow);
    }
    let n = cfg.members.len();
    if !(MIN_MEMBERS..=MAX_MEMBERS).contains(&n) {
        return Err(Error::BadMemberCount);
    }
    if let Collateral::Flat(k) = cfg.collateral {
        if k > n - 1 {
            return Err(Error::BadCollateral);
        }
    }
    let mut org_in = false;
    for i in 0..n {
        let a = cfg.members.get_unchecked(i);
        if &a == organizer {
            org_in = true;
        }
        for j in 0..i {
            if cfg.members.get_unchecked(j) == a {
                return Err(Error::DuplicateMember);
            }
        }
    }
    if !org_in {
        return Err(Error::OrganizerNotMember);
    }
    Ok(())
}

/// Collateral member `i` locks on joining. With a drawn order and tiered
/// collateral the turn is unknown at join time, so everyone locks the
/// maximum and the excess is returned when the order is drawn.
fn collateral_for(c: &Circle, i: u32) -> i128 {
    let n = c.members.len();
    let rounds = match c.cfg.collateral {
        Collateral::Flat(k) => k,
        Collateral::Tiered => match c.cfg.order {
            Order::Draw if c.turns.is_empty() => n - 1,
            _ => n - 1 - turn_of(c, i),
        },
    };
    c.cfg.contribution * rounds as i128
}

fn turn_of(c: &Circle, i: u32) -> u32 {
    c.turns.first_index_of(i).unwrap_or(0)
}

fn join_member(env: &Env, c: &mut Circle, member: &Address) -> Result<(), Error> {
    let i = index_of(c, member).ok_or(Error::NotMember)?;
    let mut m = c.members.get_unchecked(i);
    if m.joined {
        return Err(Error::AlreadyJoined);
    }
    let due = collateral_for(c, i);
    if due > 0 {
        token_client(env).transfer(member, env.current_contract_address(), &due);
    }
    m.joined = true;
    m.collateral = due;
    c.members.set(i, m);
    Joined {
        id: c.id,
        member: member.clone(),
        collateral: due,
    }
    .publish(env);
    if c.members.iter().all(|m| m.joined) {
        start(env, c);
    }
    Ok(())
}

fn start(env: &Env, c: &mut Circle) {
    let n = c.members.len();
    if c.cfg.order == Order::Draw {
        // Fisher-Yates with the Soroban PRNG. The seed comes from the
        // network, so no member can pick their turn; validators could in
        // theory bias it, which is acceptable for a turn order.
        let mut t = Vec::new(env);
        for i in 0..n {
            t.push_back(i);
        }
        let mut i = n - 1;
        while i > 0 {
            let j = env.prng().gen_range::<u64>(0..=i as u64) as u32;
            let a = t.get_unchecked(i);
            let b = t.get_unchecked(j);
            t.set(i, b);
            t.set(j, a);
            i -= 1;
        }
        c.turns = t;
        if c.cfg.collateral == Collateral::Tiered {
            // Return what each member locked beyond their tier.
            for i in 0..n {
                let mut m = c.members.get_unchecked(i);
                let keep = collateral_for(c, i);
                let excess = m.collateral - keep;
                if excess > 0 {
                    send(env, &m.addr, excess);
                    m.returned += excess;
                    m.collateral = keep;
                    c.members.set(i, m);
                }
            }
        }
    }
    let now = env.ledger().timestamp();
    c.status = Status::Active;
    c.started_at = now;
    c.due_at = now + c.cfg.period;
    Started {
        id: c.id,
        turns: c.turns.clone(),
        due_at: c.due_at,
    }
    .publish(env);
}

/// A member missed a payment with no collateral left. Wind the circle down
/// as fairly as the money still in the contract allows:
///
/// 1. Everything paid into the broken round goes back to whoever paid it
///    (a covered payment goes back to the member whose collateral paid it).
/// 2. Honest members get their remaining collateral back.
///
/// A defaulter has no collateral left by definition (collateral is always a
/// whole number of contributions, and a member only defaults when it cannot
/// cover one), so there is nothing of theirs to redistribute. Pots already
/// paid out are not recovered; the books show each member's `paid_in` and
/// `received` so the loss is visible. With `Tiered` and `Flat(members - 1)`
/// the defaulter has never had a pot (see "Relocking" above); with a lower
/// `Flat(k)` they may have.
fn wind_down(env: &Env, c: &mut Circle) {
    let n = c.members.len();
    let amount = c.cfg.contribution;
    for i in 0..n {
        let mark = c.marks.get_unchecked(i);
        let mut m = c.members.get_unchecked(i);
        if mark == ON_TIME || mark == LATE || mark == COVERED {
            m.paid_in -= amount;
            m.returned += amount;
            send(env, &m.addr, amount);
        }
        if !m.defaulted && m.collateral > 0 {
            send(env, &m.addr, m.collateral);
            m.returned += m.collateral;
            m.collateral = 0;
        }
        c.members.set(i, m);
    }
}

fn index_of(c: &Circle, a: &Address) -> Option<u32> {
    c.cfg.members.first_index_of(a)
}

fn token_client(env: &Env) -> token::TokenClient<'_> {
    let t: Address = env.storage().instance().get(&DataKey::Token).unwrap();
    token::TokenClient::new(env, &t)
}

fn send(env: &Env, to: &Address, amount: i128) {
    if amount > 0 {
        token_client(env).transfer(&env.current_contract_address(), to, &amount);
    }
}

fn load(env: &Env, id: u32) -> Result<Circle, Error> {
    env.storage()
        .persistent()
        .get(&DataKey::Circle(id))
        .ok_or(Error::NotFound)
}

fn save(env: &Env, c: &Circle) {
    let key = DataKey::Circle(c.id);
    env.storage().persistent().set(&key, c);
    env.storage()
        .persistent()
        .extend_ttl(&key, TTL_THRESHOLD, TTL_EXTEND);
    bump_instance(env);
}

fn bump_instance(env: &Env) {
    env.storage()
        .instance()
        .extend_ttl(TTL_THRESHOLD, TTL_EXTEND);
}

fn add_index(env: &Env, member: &Address, id: u32) {
    let key = DataKey::Index(member.clone());
    let mut ids: Vec<u32> = env
        .storage()
        .persistent()
        .get(&key)
        .unwrap_or(Vec::new(env));
    if ids.len() >= MAX_INDEX {
        ids.pop_front();
    }
    ids.push_back(id);
    env.storage().persistent().set(&key, &ids);
    env.storage()
        .persistent()
        .extend_ttl(&key, TTL_THRESHOLD, TTL_EXTEND);
}

#[cfg(test)]
mod test;
