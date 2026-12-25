#!/usr/bin/env bash
# Runs one complete Gün circle on Stellar testnet with three CLI identities
# and real testnet USDC, and writes every transaction hash to
# docs/live-run.md.
#
# Scenario (Set order, Tiered collateral, 1 USDC per round, 60 s rounds):
#   The organizer has the first turn and never pays a single round.
#   round 1  the organizer's miss is covered from collateral; the pot is
#            theirs, but 1 USDC of it is locked again for the rounds they owe
#   round 2  covered again; Ayşe pays late; the pot goes to Ayşe
#   round 3  covered again; the pot goes to Mehmet
#   end      everyone ends even, the organizer included
#
# Needs: stellar CLI, identities gun-deployer / gun-ayse / gun-mehmet with
# USDC trustlines and about 3 USDC each, and the contract alias "gun".
set -euo pipefail

NET=testnet
GUN=${GUN:-gun}
OUT=${OUT:-docs/live-run.md}
EXPLORER=https://stellar.expert/explorer/testnet/tx
export STELLAR_NO_UPDATE_CHECK=1

D=$(stellar keys address gun-deployer 2>/dev/null)
A=$(stellar keys address gun-ayse 2>/dev/null)
M=$(stellar keys address gun-mehmet 2>/dev/null)

log() { printf '%s\n' "$*" | tee -a "$OUT"; }

# invoke <source> <label> -- <args...>: prints the result, logs the tx hash.
invoke() {
  local src=$1 label=$2
  shift 3
  local out
  out=$(stellar contract invoke --id "$GUN" --source "$src" --network $NET -- "$@" 2>&1) || {
    echo "$out" >&2
    exit 1
  }
  local hash
  hash=$(printf '%s\n' "$out" | sed -n 's/.*Signing transaction: \([0-9a-f]\{64\}\).*/\1/p' | tail -1)
  # Log to the file and stderr only: stdout carries the call's result.
  printf '| %s | [`%s…`](%s/%s) |\n' "$label" "${hash:0:12}" "$EXPLORER" "$hash" | tee -a "$OUT" >&2
  printf '%s\n' "$out" | tail -1
}

view() { stellar contract invoke --id "$GUN" --source gun-deployer --network $NET --send=no -- "$@" 2>/dev/null | tail -1; }

mkdir -p "$(dirname "$OUT")"
: >"$OUT"
log "# Live testnet run"
log ""
log "Contract \`$(stellar contract alias show "$GUN" --network $NET 2>/dev/null)\`, token: testnet USDC."
log "Organizer \`$D\`, Ayşe \`$A\`, Mehmet \`$M\`. Run on $(date -u '+%Y-%m-%d %H:%M UTC')."
log ""
log "| Step | Transaction |"
log "|---|---|"

CFG=$(printf '{"name":"Live run","local_name":"gün","contribution":"10000000","period":60,"join_window":600,"members":["%s","%s","%s"],"order":"Set","collateral":"Tiered"}' "$D" "$A" "$M")
ID=$(invoke gun-deployer "Organizer creates the circle and locks 2 USDC (tiered, turn 1)" -- create --organizer "$D" --cfg "$CFG")
ID=${ID//\"/}
invoke gun-ayse "Ayşe joins, locks 1 USDC (turn 2)" -- join --id "$ID" --member "$A" >/dev/null
invoke gun-mehmet "Mehmet joins, locks 0 USDC (turn 3); circle starts" -- join --id "$ID" --member "$M" >/dev/null

wait_due() {
  local due
  due=$(view circle --id "$ID" | python3 -c 'import json,sys; print(json.load(sys.stdin)["due_at"])')
  while [ "$(date +%s)" -le "$((due + 5))" ]; do sleep 5; done
}

# Round 1: the organizer never pays.
invoke gun-ayse "Round 1: Ayşe pays 1 USDC" -- pay --id "$ID" --member "$A" >/dev/null
invoke gun-mehmet "Round 1: Mehmet pays 1 USDC" -- pay --id "$ID" --member "$M" >/dev/null
wait_due
invoke gun-mehmet "Round 1 settled: organizer's missed payment covered from collateral; of the 3 USDC pot the organizer gets 2 and 1 is locked again" -- settle --id "$ID" >/dev/null

# Round 2: Mehmet on time, Ayşe late, organizer never.
invoke gun-mehmet "Round 2: Mehmet pays on time" -- pay --id "$ID" --member "$M" >/dev/null
wait_due
invoke gun-ayse "Round 2: Ayşe pays late" -- pay --id "$ID" --member "$A" >/dev/null
invoke gun-ayse "Round 2 settled: covered again, 3 USDC pot to Ayşe" -- settle --id "$ID" >/dev/null

# Round 3: organizer misses again.
invoke gun-ayse "Round 3: Ayşe pays 1 USDC" -- pay --id "$ID" --member "$A" >/dev/null
invoke gun-mehmet "Round 3: Mehmet pays 1 USDC" -- pay --id "$ID" --member "$M" >/dev/null
wait_due
invoke gun-ayse "Round 3 settled: covered again, 3 USDC pot to Mehmet; circle completed" -- settle --id "$ID" >/dev/null

log ""
log "Final state of circle $ID:"
log ""
log '```json'
view circle --id "$ID" | python3 -m json.tool | tee -a "$OUT" >/dev/null
log '```'
