# Staff Entry Stamp - Data Schema (v38)

## Identity source
- Sign-in: Firebase Auth email/password (unchanged).
- Staff identity: `sumaiya_telecom_staff_links/{staffEmail}` doc, field `staffName` (set by owner in Staff Management).
- Owner identity: signed-in user's `displayName` (fallback: email prefix).

## New fields on every NEW record (set once at creation, never changed on edit)
| Field | Type | Example | Meaning |
|---|---|---|---|
| enteredBy | string | "Ravi" | Display name of who created the entry (staff name or owner name) |
| enteredByEmail | string | "ravi@gmail.com" | Lowercase login email of the creator |
| enteredRole | "STAFF" \| "OWNER" | "STAFF" | Role at time of creation |
| enteredAt | ISO string | "2026-11-30T10:12:00.000Z" | Creation timestamp |

Stock IN/OUT log rows (`items[].log[]`) get `enteredBy` only.

## Where stored
- Jobs / TC: `sumaiya_telecom_shops/{ownerUid}/data/jobs` -> `items[]`
- Khata parties: `.../data/parties` -> `items[]`; khata ledger rows in `items[].entries[]`
- Phone deals: `.../data/phoneDeals` -> `items[]`
- Stock: `.../data/stock` -> `items[]`, log rows in `items[].log[]`
- Cashbook: staff entries keep existing `cash_entries/{id}.staffName` (rules require it); owner entries get the four fields above in local/cash data.

## Firestore rules
No change required. Module docs only check top-level keys (`items`, `updatedAt`, `purgedIds`), so new item-level fields are allowed. The `cash_entries` staff create rule uses `hasOnly`, so staff cash entries intentionally do NOT get the new fields (they use `staffName`).

## Limitation
Stamping is done in the app. The rules do not verify `enteredBy` on module items. For server-enforced stamping, the cash path (`cash_entries`) is the only collection where rules can enforce it.
