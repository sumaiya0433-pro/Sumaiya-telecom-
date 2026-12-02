# SUMAIYA TELECOM v82 — Update Audit

## Source
- Base archive: `SUMAIYA_TELECOM_v81_updated.zip`
- Output archive: `SUMAIYA_TELECOM_v82_updated.zip`

## Implemented
1. Order cards display attached image thumbnails; tapping opens the shared photo lightbox.
2. Order gallery/camera attachment inputs are connected to the existing v79 image compression flow; existing photo is preserved unless replaced/removed.
3. Orders now sync in the dedicated Firestore module `sumaiya_telecom_shops/{ownerUid}/data/orders`.
4. Owner's first online sync migrates legacy `notesData.orders` to the new module by ID, retaining local owner edits for matching IDs and cloud-only records. Root metadata is cleaned only after the module migration succeeds.
5. Staff Order access uses the explicit `orders` permission and `canAdd` / `canEdit` / `canDelete` controls. Notes and Finance remain owner-only. Categories remain owner-managed.
6. Staff order payment Cashbook entries use append-only `cash_entries` and require `cash` + `canAdd`; payment mode remains Cash/Online.
7. Stock `Add Spare` button uses transparent background with matching border and text.
8. Service worker cache version bumped to v82.

## Checks
- `node --check app.js`: PASS
- `node --check features-v76.js`: PASS
- `node --check features-v79.js`: PASS
- Tests v73: 13 PASS
- Tests v74: 8 PASS
- Tests v76: 10 PASS
- Tests v79 static regression: PASS
- Tests v81 static regression: PASS
- Tests v82 static regression: PASS
- HTML duplicate ID check: PASS
- Local script references: PASS
- Firestore live emulator / production integration test: NOT RUN

## Deployment notes
- Upload the complete ZIP contents together.
- Publish the included `firestore.rules` to allow staff with the `orders` permission to access `data/orders`.
- Sign in as Owner online and wait for Cloud Synced to perform the one-time order migration.
- Staff order payment entries additionally require Cashbook + Add permission.
