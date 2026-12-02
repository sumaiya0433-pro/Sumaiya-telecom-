# Sumaiya Telecom — Changelog

## v87 — Stock layout, Service edit, staff permissions
- **Staff Select Stock:** New "📦 Select Stock in Cashbook" permission. Staff can use the stock picker only when this is on and Can Edit is also on (stock quantities are changed).
- **Staff Logout:** New "🚪 Logout" permission. Staff with it see a Logout button on their screen, even without Settings access.
- **Stock page buttons:** Cleaned up the overlapping layout rules. Now: Stock Dashboard and Smart Reorder on the first row, then Add Spare, Fast-Moving, Scan and Categories & Low Alert in aligned rows.
- **Tc Service naming:** "Tc/Service", "TC / Service" and "TcServiceSlip" now read "Tc Service" (and "Tc_Service_Slip" for the slip file).
- **Service Edit form:** Every field has a visible label above it. Repairing Cancel / Successful / Failed options are removed from the form (stored values are kept). Pickup Outcome keeps only "Ready" (Return and No Solution removed).
- **Payment Status and Payment Mode are mandatory** in the Service Edit form (Paid / Unpaid, and Cash / Online-UPI).
- **Delivery to Cashbook:** When a job is set to Delivery, its balance (total bill minus advance) is recorded in the Cashbook under the chosen payment mode and the job is marked Paid. Saving again updates the same entry and never duplicates it. The advance was already in the Cashbook when the job was created.
- **Copy to Tc Service:** New button in the Service Edit form creates a Tc Service "Submit" record with the customer, device, fault, bill, advance, payment and lock details. The original record stays and shows a "Copied to Tc Service" tag. Copying a second time is blocked. No new Cashbook entry is made, because the advance was already recorded.
- Service worker cache bumped to `v87`.

## v86 — Owner-only deleted data
- **Staff cannot delete.** The "Can Delete Entries" permission has been removed from the staff form. Staff accounts can add and edit only. Any existing Delete permission on a staff record is ignored.
- **Recycle Bin is owner-only.** Staff can no longer read or write the Recycle Bin. This replaces the v85 change that let staff with Delete permission add to the bin.
- **Firestore rules (v86).** Staff updates cannot remove records from any shared module, including when the staff member has Full Access. Staff can add (with Add permission) and edit (with Edit permission). The Recycle Bin document is readable and writable by the owner only.
- Service worker cache bumped to `v86`.

## v86 — Owner-only deleted data
- **Staff cannot delete.** The "Can Delete Entries" permission has been removed from the staff form. Staff accounts can add and edit only. Any existing Delete permission on a staff record is ignored.
- **Recycle Bin is owner-only.** Staff can no longer read or write the Recycle Bin. This replaces the v85 change that let staff with Delete permission add to the bin.
- **Firestore rules (v86).** Staff updates cannot remove records from any shared module, including when the staff member has Full Access. Staff can add (with Add permission) and edit (with Edit permission). The Recycle Bin document is readable and writable by the owner only.
- Service worker cache bumped to `v86`.

## v85 — Multi-user sync and permission fixes
- **Staff permissions apply live.** Changes the owner makes to a staff member's access now take effect in the staff app without closing and reopening it. Previously the app kept the old permissions from the last login.
- **Access removal.** If the owner removes a staff account, the staff session signs out with a message.
- **Listeners follow permissions.** Shop data listeners are re-attached when a staff member's permissions change, so newly granted modules (for example Cashbook) start syncing immediately.
- **Staff Recycle Bin.** (Superseded in v86: staff no longer have delete access or Recycle Bin access.)
- **Firestore rules (v85).** (Superseded in v86.)
- Service worker cache bumped to `v85`, so devices load the updated files.

## v84 — Service, supplier ledger, staff and stock updates
- **Service (Edit):** Supplier dropdown. A paid service with a supplier credits that supplier's ledger. Deleting or restoring the service rolls the credit back or re-applies it.
- **Service form:** Mandatory Service Status dropdown (Tc Service, Processing, Complete, Failed). Compact layout.
- **Staff page:** Icon-based search, one row for filters and "+ ADD STAFF", balanced dashboard widgets. Auto Attendance is now set per staff member in their detail screen.
- **Stock:** Titles show only the primary model name. Compatible Models are not changed. New read-only **Inventory Audit** shows name trimming suggestions, ambiguous names and duplicate entries.
- **Firestore rules (v84):** Staff updates to shared data are checked by action: adding needs Add, deleting needs Delete, editing needs Edit.
- **Cleanup:** Removed test and audit documents from the package: the `tests/` folder (8 test scripts), `AUDIT_REPORT_v72.md`, `AUDIT_REPORT_v82.md`, `AUDIT_REPORT_v83.md`, `AUDIT_REPORT_v84.md`, `UPGRADE_NOTES.txt`, `SCHEMA_STAFF_STAMP.md` and `FIRESTORE_RULES_STAFF_CASH.txt`. `firestore.rules` is the current rules file. None of the removed files are used by the app.

## Deployment
1. Replace the app folder with the files in this package.
2. Publish `firestore.rules` in Firebase Console > Firestore > Rules.
3. Open the app as the owner while online and wait for "Cloud Synced".
4. Ask one staff member to sign in and confirm: changed permissions appear without reopening, and a deleted record appears in the owner's Recycle Bin.
