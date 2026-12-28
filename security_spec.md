# Kanto GO (151 Edition) — Firestore Security Specification

## 1. Data Invariants
1. **Zero-Trust Default Deny**: Every collection not explicitly matched is denied for all reads and writes.
2. **Verified Identity Mandate**: All reads and writes require an authenticated user (`request.auth != null`) with a verified email (`request.auth.token.email_verified == true`).
3. **Strict PII & Save Isolation**: `/trainers/{trainerId}` is strictly owner-only (`trainerId == request.auth.uid`) for `get`, `create`, and `update`; `list` and `delete` are forbidden.
4. **No Collection Scraping (`list` Hardening)**:
   - `/trainers` and `/publicTrainers` and `/gymClaims` forbid `list` entirely.
   - `/publicTrainers/{friendCode}` supports direct `get` only by exact 12-digit Friend Code (`^[0-9]{4}-[0-9]{4}-[0-9]{4}$`), containing zero PII.
   - `/trainers/{trainerId}/pokemon` and `/trainers/{trainerId}/friends` allow `list` ONLY when `trainerId == request.auth.uid` AND `resource.data.ownerId/ownerUid == request.auth.uid`.
5. **Master Gate Relational Integrity**: Subcollection writes under `/trainers/{trainerId}/pokemon/{pokemonId}` and `/trainers/{trainerId}/friends/{friendUid}` require `exists(/databases/$(database)/documents/trainers/$(trainerId))`.
6. **Gen 1 & Gen 2 Species Boundary**: All `OwnedPokemon.speciesId` and `GymClaim.defenderSpeciesId` MUST satisfy `1 <= speciesId <= 251`.
7. **Temporal & Immutability Integrity**: `createdAt` (on trainer create) and `updatedAt` (on all creates/updates) MUST equal `request.time`. Owner UIDs, document IDs, and `createdAt`/`caughtAt`/`addedAt` are immutable once created.
8. **Strict Key Allowlists & Size Guards**: Every entity validates exact keys via `hasAll` + `hasOnly` on create and `affectedKeys().hasOnly(...)` on update, with `.size()` caps on every string, map, and array.

---

## 2. The "Dirty Dozen" Attack Payloads (Must All Return `PERMISSION_DENIED`)

1. **Identity Spoofing on Trainer Create** (`POST /trainers/victimUid` as `attackerUid`):
   ```json
   { "uid": "victimUid", "trainerName": "Spoofer", "team": "valor", "level": 50 }
   ```
2. **Shadow Field Injection on Trainer Update** (`PATCH /trainers/attackerUid`):
   ```json
   { "trainerName": "Ash", "isAdmin": true, "role": "superadmin" }
   ```
3. **Unverified Email Write** (auth token with `email_verified: false` writing `/trainers/attackerUid`):
   ```json
   { "uid": "attackerUid", "trainerName": "Unverified", "team": "mystic" }
   ```
4. **Gen 3+ Species Injection on Pokémon Create** (`POST /trainers/attackerUid/pokemon/pkm_bad`):
   ```json
   { "id": "pkm_bad", "ownerId": "attackerUid", "speciesId": 386, "cp": 9999 }
   ```
5. **Cross-Owner Pokémon Creation / Ownership Hijack** (`POST /trainers/attackerUid/pokemon/pkm_1`):
   ```json
   { "id": "pkm_1", "ownerId": "victimUid", "speciesId": 25, "cp": 500 }
   ```
6. **Oversized ID Poisoning (1.5KB Document ID)** (`POST /trainers/attackerUid/pokemon/<1500_char_id>`):
   ```json
   { "id": "aaaa...1500_chars", "ownerId": "attackerUid", "speciesId": 25 }
   ```
7. **Array Exhaustion (Denial-of-Wallet >251 Pokédex entries)** (`PATCH /trainers/attackerUid`):
   ```json
   { "caughtSpeciesIds": [1, 2, 3, "...300_elements"] }
   ```
8. **Immutable Field Tampering (`createdAt` overwrite on update)** (`PATCH /trainers/attackerUid`):
   ```json
   { "createdAt": "2020-01-01T00:00:00Z", "trainerName": "Ash" }
   ```
9. **Client-Forged Timestamp (`updatedAt` != `request.time`)** (`POST /gymClaims/gym_1`):
   ```json
   { "gymId": "gym_1", "gymName": "Pewter", "team": "valor", "leaderUid": "attackerUid", "leaderName": "Ash", "defenderSpeciesId": 6, "defenderCp": 2500, "updatedAt": "2020-01-01T00:00:00Z" }
   ```
10. **Collection Scraping (`list /publicTrainers` or `list /trainers`)**:
    ```json
    { "operation": "list", "path": "/publicTrainers" }
    ```
11. **Public Trainer Hijack (Updating another user's Friend Code card)** (`PATCH /publicTrainers/9999-8888-7777` owned by `victimUid`):
    ```json
    { "uid": "attackerUid", "trainerName": "Hijacked", "team": "valor", "level": 40, "friendCode": "9999-8888-7777", "totalCaught": 151 }
    ```
12. **Self-Friending / Value Poisoning on Gym Claim** (`POST /trainers/attackerUid/friends/attackerUid` & `POST /gymClaims/gym_1` with 1MB `leaderName`):
    ```json
    { "ownerUid": "attackerUid", "friendUid": "attackerUid", "trainerName": "Self" }
    ```
