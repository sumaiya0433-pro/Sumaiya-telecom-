## v2 — Service Sort/Category button right side par; version v2
- Service: status line (All / Processing / Complete / Failed / Sort) ab category bar ke turant neeche hai, form ke neeche nahi.
- Service: category bar par swipe slide ab chalta hai (pehle .filter-chips skip rule ki wajah se ignore hota tha).
- Service: Category button hata diya. ⇅ Sort ab status line (📋 All / ⏳ Processing / ✅ Complete / ❌ Failed) ke end mein ek compact line mein hai, mobile par scroll.
- Service section (right side): "⇅ Sort · 📂 Category" compact button. Sort = newest/oldest toggle, Category = category bar show/hide (features-v252.js, app.js jobSortAsc). Shot hata diya.
- Header (right side): Live activity strip upar, Cloud Sync badge + ⚙️ gear uske neeche.
- Settings > Backup: galat change wapas liya gaya (App Version upar, Cloud Sync Log uske neeche).
- Removed the 🧰 Tools panel (features-v189.js) and the PIN lock (features-v190.js, pin-crypto.js). Removed the Settings "Tools & PIN" pane, its quick tile, and staff hide rules.
- features-v191.js now only holds the compact Settings layout, and deletes leftover local PIN keys once.
- Full-backup file restore now REPLACES current data with the backup (was merge). Old deleted or stale entries no longer come back from a file restore. The undo copy is still saved before restoring.
- Auto and Drive restore also use replace.
- Backup now includes UPI and shop brand settings (applied with the existing "newer wins" rule).
- Repair-tools clock dial is kept (it's a clock design, not the Tools panel).
- Known risk: cloud sync can still pull back records that exist in the cloud. Test on two devices before relying on it.

## v2 — Backup includes device settings and delete tombstones
- Backup snapshot now has a `settings` block: theme, auto theme, display layout, UI swipe, stock sort mode, and cash delete-tombstones.
- Restore applies `settings`; tombstones merge as a union so deleted cash entries stay deleted.
- Not included on purpose: `st_pin_hash_v1_` (PIN hash) and Google Drive tokens, for security.
- Known gap: photos are still stripped from auto/Drive snapshots (size limit). The manual download keeps them.

## v1 — App version status in Settings
- Settings > Backup mein "App Version" card: chal rahe build, kab apply hua, latest GitHub deploy, aur status (up-to-date / update available / offline).
- build-info.js + version.json: GitHub Action (.github/workflows/stamp-version.yml) har push par ye files update karta hai (version, commit SHA, build time).
- features-v250.js: "applied" time device par pehli baar naya build chalne par save hota hai.
- sw.js: version.json hamesha network se (no-cache). CACHE_VERSION v250.

## v1 — Automatic stock sync (no popup)
- features-v194.js: startup confirm() popup hata diya. Stock sync ab automatic hota hai.
- Rule 1 (double-deduction guard): agar same item, qty, date (aur sell price) ka unlinked OUT log pehle se hai, to sirf cashId link hota hai, stock dobara nahi katta.
- Rule 2: warna stock se qty kati jaati hai aur OUT log cashId ke saath save hota hai.
- Rule 3: stock kam ho to jitna stock hai utna katta hai (kabhi negative nahi), baaki toast mein dikhta hai.
- Har line ka flag (stockDeducted, mode, autoAt) localStorage `st_v194_stock_flags` mein; ek line do baar process nahi hoti.
- sw.js: CACHE_VERSION v1.

## v248 — Stock-check popup fix
- features-v194.js: startup popup ("Cashbook mein ye stock sales hain...") ab sirf pending lines dikhata hai (jo abhi link/kam nahi hui aur pehle settle nahi hui).
- Har cashbook stock line ka flag alag store hota hai (key: entry id + stock id + qty) in localStorage `st_v194_stock_flags`.
  - OK → stockDeducted: true, stockFixedAt
  - Cancel → stockCheckDismissed: true (silent, dobara nahi aayega)
  - Stock kam ho → stockCheckDismissed + reason 'stock-short' (toast mein dikhaya jata hai)
  - Error → flag nahi lagta, agli baar phir check hota hai
- Purana signature-based check hata diya: ab naye sale add hone par purani settled entries dubara popup mein nahi aati.
- sw.js: CACHE_VERSION v248 (naya code cache se aaye).

## v247 — Sticky top header

- The top shop header now stays fixed at the top while scrolling (`position: sticky`, `top: 0`, `z-index: 900`).
- Solid background and a soft bottom shadow keep scrolled content from showing through.
- CSS only, no parent overflow changes. Cache bumped to `sumaiya-telecom-v247-offline`.

## v246 — Strict owner and staff role assignment

- **Owner role is fixed:** only `skabdulmajid0433@gmail.com` (verified email) gets owner access. A backend admin can be granted owner with the custom claim `admin: true` (set via Firebase Admin SDK). The client cannot set it.
- **Default role is staff:** every other signup is staff. Signup no longer creates a personal shop. A user without an owner staff link sees "No shop access yet" and is signed out.
- **Server-side enforcement (`firestore.rules`):** owner-only writes and reads (shop meta, modules, photos, activity logs, cash entries, staff links, PIN) use `isShopOwner()`, which checks the owner role. Only the owner role can create a shop.
- Cache bumped to `sumaiya-telecom-v246-offline`.

## v241 — Compact recent info: short labels, small text, clear time

- Recent bar shows short labels: **Add**, **Edit**, **Del**.
- Each line shows module, title and the first changed field, in small text.
- Time is short: `5m`, `14:20` for today, or `16 Dec` for older entries.
- Cache bumped to `sumaiya-telecom-v241-offline`.

## v240 — Bigger, more professional brand name

- **SUMAIYA TELECOM** name is larger: 32px on desktop, 28px on phones. Tighter letter spacing for a cleaner look.
- CSS only. Cache bumped to `sumaiya-telecom-v240-offline`.

## v239 — Two-line brand block with Cloud Synced and compact live info on the right

- **Left:** SUMAIYA and TELECOM stacked on two lines.
- **Right:** Cloud Synced ⚙️ on top, with the compact recent-changes info below it.
- Cache bumped to `sumaiya-telecom-v239-offline`.

## v238 — Cloud Sync on one line with the brand name

- **Cloud Sync** and ⚙️ now sit on the same horizontal line, right of SUMAIYA TELECOM. They no longer wrap above or below.
- **Recent changes bar** is on its own full-width row below.
- Cache bumped to `sumaiya-telecom-v238-offline`.

## v237 — Cloud Sync beside the brand name; taller recent bar below

- **Cloud Sync badge** moved to the right of the SUMAIYA TELECOM name, in a compact size. The ⚙️ button is next to it.
- **Recent changes bar** now spans the full width below the name, about 72px tall.
- CSS only. Cache bumped to `sumaiya-telecom-v237-offline`.

## v236 — Bigger brand name, medium-height recent changes bar

- **SUMAIYA TELECOM name** is larger (26px on desktop, 23px on phones).
- **Recent changes bar** beside/below the name is taller (about 58px) with bigger text.
- CSS only. Cache bumped to `sumaiya-telecom-v236-offline`.

## v235 — Recent changes strip beside the SUMAIYA TELECOM brand

- **Header:** the SUMAIYA TELECOM name is set to a medium size. Beside it, the owner now sees the latest 2 Add / Edit / Delete entries from the Live Activity feed, with the module, title, first changed field and time.
- **Tap the strip** to open the Live Activity tab.
- **Owner only:** staff never see the strip.
- **Phones (420px and below):** the strip moves to its own full-width row under the brand.
- **Feed:** the owner's activity feed now starts on login, so the strip works before the Activity tab is opened. Delete sound alert still follows its own on/off setting.
- New file `features-v235.js`. Cache bumped to `sumaiya-telecom-v235-offline`.

## v220 — Pickup balance goes to Cashbook; dark mode follows the device

- **Pickup and Delivery:** Full Paid on a Pickup job now records the balance in the Cashbook at once. When the job is marked Delivered, the same entry is updated, so there is no duplicate.
- **Balance date:** the balance date set on the job (the save day by default) is used.
- **Toast** says "Cashbook mein save ho gaya" for both Pickup and Delivery.
- **Existing Pickup jobs** already marked Paid get their Cashbook entry the next time they are saved.
- **Dark mode:** a device with no saved theme starts in `midnight-dark` if the OS is in dark mode, otherwise `amber` as before. A theme the user picked is never changed.
- Cache bumped to `sumaiya-telecom-v220-offline`, and `app.js?v=220`.

## v219 — Service job Edit: Unpaid / Advance / Full Paid chips

- **Edit form (non-TC jobs):** Payment is now three chips in one compact card: ⏳ Unpaid, 🟡 Advance, ✅ Full Paid. Pickup and Delivery both use them.
- **Unpaid** clears the advance (after confirmation). **Advance** needs an advance amount. **Full Paid** needs a bill amount and fills the balance with the full due, dated today.
- Typing an advance on an Unpaid job switches it to Advance automatically.
- The "Collect Due" pill is removed. Full Paid does the same job.
- The job card label reads ✅ Full Paid / 🟡 Advance / ⏳ Unpaid.
- **Not changed:** a Pickup job's balance still goes to the Cashbook when the job is marked Delivered (existing rule). Full Paid on a Pickup job sets the status and the balance; the cash entry comes at delivery.
- Cache bumped to `sumaiya-telecom-v219-offline`, and `app.js?v=219`.

## v218 — Security hardening, PIN upgrade, code cleanup

- **Staff can no longer drop records:** every module doc now stores `itemIds`. Firestore rules reject a staff write that removes any id, so a delete-and-add swap is blocked.
- **Cashbook:** cash_entries writes from staff must have at most 40 fields (guard against junk fields). A strict field allowlist is not applied yet; it needs a test on live data first.
- **PIN:** new PINs use salted PBKDF2-SHA256 (210,000 rounds). Old PINs still work and are upgraded on the next unlock.
- **App Check:** code is in place (reCAPTCHA v3). It stays off until `SUMAIYA_RECAPTCHA_SITE_KEY` is set in index.html. Enforcement is switched on in the Firebase console.
- **Smaller app shell:** the two embedded logos moved to `brand-assets.js` (about 300 KB less in app.js).
- **Cleanup:** unused variable and Return CSS rule removed.
- **Deploy order:** publish `firestore.rules` **with** this build. Old app versions (before v218) cannot update staff module docs after the rules change.
- Cache bumped to `sumaiya-telecom-v218-offline`, and `app.js?v=218`.

## v211 — Shared photos collection (reconstructed)

- Rules v211: shared photos collection `sumaiya_telecom_shops/{ownerUid}/photos/{photoId}`. Job, stock, order, staff and cashbook photos are stored as separate docs.
- This entry was rebuilt from the rules file header. The original v211 app notes were not in the upload.

## v217 — Delivery tab removed from status line; shorter top Cancel label

- **Filter status line:** The **Delivery** tab is removed. The line now shows Order Book, Collect Order, Complete Order and All.
- **Top bar buttons** (Cancel and Delivery) still filter their orders. The top Cancel button is now labelled **❌ Cancel**, so it fits, and long labels are cut with an ellipsis, not spilled out.
- Cache bumped to `sumaiya-telecom-v217-offline`, and `app.js?v=217`.

## v216 — Cancel tab removed from status line; action label shortened

- **Filter status line:** The **Cancel Order** tab is removed. The status line now shows Order Book, Collect Order, Complete Order, Delivery and All.
- **Top bar Cancel button** still filters cancelled orders.
- **Edit form action button** is now labelled **❌ Cancel** (the action is unchanged).
- Cache bumped to `sumaiya-telecom-v216-offline`, and `app.js?v=216`.

## v215 — Three payment states: Unpaid, Advance, Full Paid

- **Unpaid:** no advance. The full bill is due.
- **Advance:** some advance is taken. The balance shows as **Due** on the form and in the order list.
- **Full Paid:** the balance is received. The status changes only after this, when the order is saved.
- The state is calculated from the amounts. The list card and the form use the same calculation.
- **Unpaid** clears the advance (after confirmation). **Advance** asks for an advance amount first. **Full Paid** asks for a bill total first.
- **Cashbook:** the advance entry is made when there is an advance. The balance entry is made only at Full Paid, dated the day of saving.
- **Fixed:** the list used to show "Paid" for any Complete order. It now follows the same states.
- Cache bumped to `sumaiya-telecom-v215-offline`, and `app.js?v=215`.

## v214 — Compact order edit card: Status / Payment / Action

- **Compact card:** Status, Payment and Action are three small rows in one card, with short labels.
- **Status (edit only):** 📘 Order Book, 📦 Collect, ✅ Complete.
- **Payment:** 💰 Paid and ⏳ Unpaid. Paid opens the due-received box (cash, online, or split).
- **Action (edit only, kept apart from status):** 🚚 Delivery and ❌ Cancel Order. Each saves the order at once. Cancel asks for confirmation.
- **Paid date = save date:** The Paid cashbook entry is dated the day the order is saved, not an older date. The date field is removed from the form.
- **Unpaid removes the due entry.** A Complete order that is Unpaid has no "Order Balance Due" cashbook entry. Orders saved before this version keep their behaviour: Complete counts as paid.
- Cache bumped to `sumaiya-telecom-v214-offline`, and `app.js?v=214`.

## v213 — Order status: filter, form and action buttons

- **Order filter bar:** The **Return** button is replaced by **❌ Cancel Order**. The **🚚 Delivery** button stays.
- **Order filter tabs:** A **🚚 Delivery** tab is added. Delivered orders show there, and cancelled orders show in the **❌ Cancel Order** tab.
- **Add / Edit order status:** The dropdown keeps only **Order Book**, **Collect Order** and **Complete Order**. Cancel, Return and Delivery are removed from it.
- **Action buttons (edit mode only):** Below the status row there are two buttons, **❌ Cancel Order** and **🚚 Delivery**. Each one sets the order's status and saves it at once. Cancel asks for confirmation, because it removes the order's cashbook entries.
- **Existing cancelled or delivered orders** keep their status when opened for edit. They are not reset to Order Book.
- **Return status removed:** The old Return cash logic is gone. Only Cancel removes cashbook entries.
- Cache bumped to `sumaiya-telecom-v213-offline`, and `app.js?v=213`.

## v212 — Security hardening, negative interest fix, cloud PIN sync, icons

- **Firestore rules (v212):**
  - Staff access now requires a **verified email** (`email_verified == true`). Before, anyone who signed up with a staff member's email could act as that staff.
  - Activity log: `actorRole` must match the writer (owner = OWNER, linked staff = STAFF). Fake OWNER lines are blocked.
  - Photos: only jpeg / png / webp / gif data URLs (SVG is rejected).
  - `app_errors` collection rule added. v188 error logging was silently blocked before.
  - New owner-only doc `sumaiya_telecom_secure/{ownerUid}` for PIN sync.
- **Email verification:** Sign-up and login send a verification email if the address is not verified. Owner login is not blocked.
- **Loan interest rate:** Negative or above 100% is rejected on save. The EMI preview is hidden for such values. `computeLoanEmi` ignores invalid rates.
- **Cloud PIN sync (owner only):** The PIN hash is stored in `sumaiya_telecom_secure`. A PIN set on one owner device is used on the others. Staff devices still use only their local PIN check.
- **PWA icons:** Added `icons/` (192 and 512, plus maskable). These are placeholders. Replace them with the real shop logo.
- **Known limit:** A staff member with Edit but not Add can still swap one record for another (same count). Fixing this needs one document per record.
- **Rules must be published** from `firestore.rules` before deploying this build.
- Cache bumped to `sumaiya-telecom-v212-offline`, and `app.js?v=212`.

## v210 — Job photos stored separately in the cloud (fixes Sync Retry)
- **Cause:** All jobs were saved in one cloud document (1 MB limit). With photos inside, it grew to 1–1.5 MB, so every save failed and the app showed "Sync Retry".
- **Fix:** Job photos are uploaded to `sumaiya_telecom_shops/{shop}/photos/{id}`. The jobs document keeps only a small reference. Local data stays complete.
- **Safety:** If a photo cannot be loaded, the sync stops and retries. A photo is never replaced by an empty value.
- **Firestore Rules:** Add the `photos` block (see the rules note) and publish before deploying.
- Cache bumped to `sumaiya-telecom-v210-offline`, and `app.js?v=210`.

## v209 — Settings: 10 / 11 / 12 sub-tab buttons
- Clock Settings (10), UPI ID Settings (11) and Hide Clock (12) are small sub-tab buttons placed right after 9. Tagline.
- Hide Clock button shows On / Off and toggles the clock on the main page.
- Shop Photo section is unchanged.
- Cache bumped to `sumaiya-telecom-v209-offline`, and features-v209.js is registered.

## v208 — Old amount keeps its date when a new amount is added
- When a new amount is added to a paid job on edit, the old payment entry stays on its original date. The new amount goes to today as a separate Extra entry.
- If the amount was never changed, the payment entry still moves to the edit date (v207).
- Cache bumped to `sumaiya-telecom-v208-offline`, and `app.js?v=208`.

## v207 — Edited payment entry moves to today automatically
- Every time you save an edit on a paid job, its Remaining Due entry in the Cashbook moves to the edit's Entry Date (today). No manual Balance date change is needed.
- The amount does not change. Extra amounts still go to today as separate entries.
- Advance entries and Add-In stock entries keep their rules (v200, v193).
- Cache bumped to `sumaiya-telecom-v207-offline`, and `app.js?v=207`.

## v206 — Balance date can be changed on already-paid jobs
- **Bug:** On a job that was already Paid, the Balance date in Edit was ignored on save. The old cashbook date stayed.
- **Fix:** If you change the Balance date in Edit, the existing Remaining Due entry moves to that date. The amount stays the same.
- Extra amounts added later still go to today's Cashbook as Extra (v201).
- Cache bumped to `sumaiya-telecom-v206-offline`, and `app.js?v=206`.

## v205 — Payment entry uses the day it was saved
- **Bug:** When a job's Remaining Due was paid on a later day, the cashbook entry took the old Expected Delivery date (e.g. pickup day) instead of the payment day.
- **Fix:** The payment date is now the Entry Date of the edit (today), unless a Balance date is set explicitly. Expected Delivery no longer sets the cashbook date for non-Tc jobs. Tc jobs are unchanged.
- Works the same for owner and staff.
- Cache bumped to `sumaiya-telecom-v205-offline`, and `app.js?v=205`.

## v204 — Shop UPI (poster QR) shown to staff too
- **Shop UPI:** When a user has not saved a UPI ID, the QR uses the shop UPI `9679100433-5@ybl` with payee `SUMAIYA TELECOM` (same as the poster).
- **Staff:** Staff see the owner's saved UPI (or the shop UPI) in the UPI QR, read-only. A UPI ID the staff member saves for themselves still takes priority.
- Owner can still change the UPI ID in UPI ID Settings.
- Cache bumped to `sumaiya-telecom-v204-offline`, and `app.js?v=204`.

## v203 — ⚙️ Settings shortcut beside Cloud Sync
- A small ⚙️ button sits beside the cloud sync status in the header. One tap opens Settings.
- Hidden for accounts without Settings permission.
- Cache bumped to `sumaiya-telecom-v203-offline`, and features-v203.js is registered.

## v202 — Settings: 8. Quick Settings and 9. Tagline
- **8. ⚡ Quick Settings:** One screen with theme swatches, layout switch (Auto / Mobile / Desktop), and tiles for Tagline, Tools & PIN, Recycle Bin (with count), Drive, Running animation toggle, Backup file download, and Sync log copy. A row of chips jumps to any section 1–9.
- **9. 🏷️ Tagline:** The tagline card moved here from the top of Settings, with a live preview. Behaviour is unchanged.
- Cache bumped to `sumaiya-telecom-v202-offline`, and features-v202.js is registered.

## v201 — Old service edits post to today's Cashbook
- **Amount added later:** When a paid job's total changes on edit (e.g. ₹100 extra), the old Remaining Due entry keeps its date. Only the difference goes to the Cashbook as an Extra (or Refund) entry, dated on the edit's Entry Date.
- **Add-In stock:** Stock OUT and its cashbook entry are dated on the edit's Entry Date (from v200).
- **Delete:** Deleting the job removes its Extra entries too. Deleting an Extra entry by hand does not bring it back on the next edit.
- Cache bumped to `sumaiya-telecom-v201-offline`, and features-v201.js is registered.

## v200 — Service Add-In entry uses the date of the edit
- **Edit service:** When Add-In stock or amount is added or changed, the cashbook entry and the stock OUT log use the Entry Date and Time from the edit form. Before, they used the pickup date.
- The pickup record date does not change, and the advance entry keeps its own date (as in v193).
- Cache bumped to `sumaiya-telecom-v200-offline`, and `app.js?v=200`.

## v199 — Edit: WhatsApp buttons removed; Service Add-In stock returns on delete
- **Edit service:** Send Ready Message and Send Due Reminder buttons are removed from the Edit form.
- **Job delete (Pickup/Delivery):** Stock picked as Add-In returns to Stock. The job goes to the Recycle Bin with its parts list.
- **Add-In cashbook entry delete:** Stock returns, and the job no longer links to that entry. A second delete does not return stock twice.
- **Job restore from Recycle Bin:** Add-In stock is taken out of Stock again (only the quantity that is still available).
- Cache bumped to `sumaiya-telecom-v199-offline`, and features-v199.js is registered.

## v198 — Service: status filter chips, compact date/warranty bar, one-line status buttons
- **Pickup / Delivery filter:** A status row under the Pickup and Delivery tabs shows All, Processing, Complete and Failed, each with a count. Pick one to show only those jobs. Each tab remembers its own choice.
- **Add / Edit service:** Warranty Period, Expected Delivery and Delivery Time are small fields beside the date and time. Delivery Time is now saved on new jobs too.
- **Status buttons:** Tc, Processing, Complete and Failed are shown as one compact line of buttons right below the Remaining Due strip. The hidden status dropdown still holds the value.
- **Job card:** Expected delivery shows the delivery time when it is set.
- Cache bumped to `sumaiya-telecom-v198-offline`, and `app.js?v=198`.

## v197 — Staff: Tools & PIN hidden; cashbook stock sale no longer lost on Edit
- **Staff page:** 🧰 Tools and 🔐 PIN buttons, and the Settings → 7. Tools & PIN section, are hidden for staff accounts (CSS based, so they stay hidden after login or reload).
- **Root cause (stock):** Editing a cashbook entry that had a stock sale could reverse the sale when the picker had not loaded its lines. The stock came back, the Stock OUT history row disappeared, and the entry was saved as \"Edited\" with no stock link. Edit now keeps the existing sale unless you change the stock items yourself.
- **Owner check:** On load, the owner sees cashbook stock sales from the last 7 days that have no matching Stock OUT. Confirm once to deduct them. Cancel is remembered for that set.
- Cache bumped to `sumaiya-telecom-v197-offline`, and features-v194.js is registered.

## v193 — Live date/time in pickup edit; amounts on the entry date
- **Edit form:** Date and time show the current live date and time, and keep updating until you change them yourself. Balance date and time show today for unpaid jobs.
- **Pickup record date stays the same.** Saving an edit no longer changes the pickup date or time. Only amounts use the entry date.
- **Advance:** A new advance goes to the Cashbook on its entry date. Default is today. Change the date yourself to enter it on an older date.
- **Balance:** Due collection uses today by default, or the date you choose.
- **New job:** The advance uses the date and time on the form.
- Cache bumped to `sumaiya-telecom-v193-offline`, and features-v193.js is registered.

## v192 — Service payments land on the correct date
- **Root cause:** Saving a job always stored the "Balance date" field, even when the balance was still unpaid. That old date (usually the pickup date) was then used for the cashbook entry when the balance was collected at delivery.
- **Fix:** The balance date is now saved only when the balance is collected. Unpaid jobs do not keep an old balance date. The edit form defaults to the delivery date, or today if there is none.
- **Advance** still goes to the Cashbook on the pickup date (job date).
- **Balance** goes to the Cashbook on the date it is collected, or on the delivery date.
- Cache bumped to `sumaiya-telecom-v192-offline`, and `app.js?v=192`.

## v191 — Settings: Tools & PIN section, compact layout
- New Settings sub-tab **🧰 7. Tools & PIN**.
- Toggles to show or hide the 🧰 Tools button and the 🔐 PIN button. Hiding a button does not turn off the PIN lock.
- PIN set, change or remove from the same section (owner only).
- Settings are more compact: tab buttons wrap in a grid, tighter padding, and one-line rows.
- Fixed duplicate script and cache registration of features-v190.js from v190.
- Cache bumped to `sumaiya-telecom-v191-offline`.

## v190 — PIN lock (point 6) and automatic photo compression (point 9)
- **PIN lock:** 🔐 button se owner 4 to 6 digit ka PIN set, badal ya hata sakta hai. Jab PIN set ho, cashbook entry delete ya edit karne par aur loan, investment, expense delete karne par PIN maanga jata hai. Ek sahi PIN ke baad 5 minute tak dobara nahi maangega. PIN browser mein hash ke roop mein save hota hai, plain text mein nahi.
- **Photo compression:** Koi bhi photo 1280px tak chhota karke JPEG mein upload hoti hai (150 KB se badi photos par). Isse Firestore ki 1 MB document limit ka khatra kam hota hai.
- Cache bumped to `sumaiya-telecom-v190-offline`.
- **Known limit:** PIN abhi har device par alag set hota hai. Staff device par PIN lock tab hi lagega jab owner wahan PIN set kare. Cloud par PIN sync karna agla step hai.

## v190 — Delete PIN, barcode scan in sale, photo compression
- **Point 6, Delete PIN:** Tools panel (🧰) se 4 to 8 digit PIN set karein. Uske baad cashbook, Khata, loan, investment aur expense delete karne par PIN maangta hai. PIN is device par save hota hai, salted hash mein, plain text mein nahi.
- **Point 7, Barcode scan:** Stock sale picker mein 📷 button. Scan hone par item search mein aa jaata hai, phir qty select karke add karein.
- **Point 9 (part), Photo compression:** 150 KB se badi JPEG/PNG/WebP photos upload se pehle 1024 px tak chhoti hoti hain. Transparent PNG PNG hi rehti hai.
- Cache bumped to `sumaiya-telecom-v190-offline`.

## v189 — Tools panel: Daily closing, WhatsApp Ready msg, Reorder list, Staff performance, Backup check
- New 🧰 floating button (features-v189.js). Existing screens are unchanged.
- **Daily Closing:** IN/OUT totals, cash vs online split, net cash and staff-wise entries for a chosen date. Share or copy.
- **Ready WhatsApp:** pick a job marked Complete and open a WhatsApp message with the customer's phone number and dues.
- **Reorder List:** items below their low-stock limit, with quantities. Share or copy.
- **Staff Performance (this month):** cash entries, jobs, IN and OUT totals per staff.
- **Backup check:** reads a backup file and shows counts only. It does not restore or change any data.
- Cache bumped to `sumaiya-telecom-v189-offline`.

## v188 — Error logging (point 10)
- New file `features-v188.js`: uncaught errors and failed promises are saved to the Firestore collection `app_errors` (message, page, tab, role, user, device). Max 25 per session, duplicates skipped.
- Logging never crashes the app. If Firestore rules block writes, errors are dropped silently.
- **Firestore rules needed:** allow `create` on `app_errors` for signed-in users. Read should be owner-only.
- Cache bumped to `sumaiya-telecom-v188-offline`.

## v187 — Finance data no longer lost after update or reload
- **Root cause 1:** Local finance changes that were not yet in the cloud were treated as "clean" after a page reload or app update. The cloud copy then overwrote them. A persistent "pending sync" flag now keeps them safe until they are saved to the cloud.
- **Root cause 2:** Investments and expenses were replaced by the cloud copy, so local-only items disappeared. They now merge by ID, and deleted items stay deleted (tombstones).
- Loans (finance) were already merged, and that behaviour is unchanged.
- Cache bumped to `sumaiya-telecom-v187-offline`, and `app.js` script tag now loads `?v=187`.

## v186 — Staff sync no longer shows "Sync Retry" on slow networks
- **Root cause:** The sync safety timer gave up at 75 seconds and showed "Sync Retry", even when the sync was still running. On a slow network (staff phones), cash, meta and module steps together often took longer than that.
- **Fix:** The safety timer is now 150 seconds, and the watchdog that restarts a stuck sync is 170 seconds. Each network step still has its own timeout, so a real hang still recovers.
- Service Worker cache bumped to `sumaiya-telecom-v186-offline`.

## v185 — Cashbook "+ Select Stock" opens for owner and staff
- **Root cause fixed:** The stock picker used a helper that was only defined in another picker. With any stock in the list, the picker threw an error before it could open, so the button did nothing.
- **Picker opens first:** The modal now opens before its list is drawn, so a list error can no longer leave the button dead.
- Service Worker cache bumped to `sumaiya-telecom-v185-offline`.

## v184 — Staff can select stock on sale
- **Root cause fixed:** A staff account with "📦 Select Stock on Sale" permission could not read the stock list, so the picker showed no items. The permission now grants read access to stock.
- **Saving a stock sale:** A cashbook entry that includes stock items needs only the Select Stock permission. It no longer also requires Cashbook and Add permissions.
- **Owner note:** If a staff device still shows "⚠️ Sync Retry", check the Firestore rules for the `stock` module. The rules must allow staff with Select Stock to write stock.
- Service Worker cache bumped to `sumaiya-telecom-v184-offline`.

## v183 — Loan categories and loans stay saved (cloud merge fix)
- **Root cause fixed:** A cloud snapshot that arrived after a local change replaced the whole notes data. This brought deleted categories back, removed newly added categories, and could drop recently added loans.
- **Categories:** Each change is timestamped. The most recently changed list wins, so deletes and additions stick.
- **Loans:** Local and cloud loans are merged by id. A loan is never dropped because a cloud copy is older. The newest version of each loan wins.
- **Deleted loans stay deleted:** Deleting a loan leaves a tombstone, so an older cloud copy cannot bring it back.
- Delete still asks for confirmation. Category delete only moves loans to "Other".
- Service Worker cache bumped to `sumaiya-telecom-v183-offline`.

## v182 — Loan data safety
- **No loan is dropped on load:** A loan record without an id is kept and given a new id, instead of being silently removed when the notes data loads.
- Loan delete still requires confirmation. Category delete only moves loans to "Other", it never removes them.
- Service Worker cache bumped to `sumaiya-telecom-v182-offline`.

## v181 — Loan categories: delete and add now stay saved
- **Root cause fixed:** The notes data loader dropped the loan category lists on every load and cloud restore. Deleted categories came back and new ones disappeared. Both lists are now kept.
- **One-time push:** The corrected category list is sent to the cloud once, so staff devices get it too.
- Service Worker cache bumped to `sumaiya-telecom-v181-offline`.

## v180 — Shop photo always shows; staff device fix
- **Default photo embedded in the app:** No longer loads from a file, so cache or file issues cannot break it.
- **Broken saved photo is reset:** If a saved photo fails to display, it is removed and the default is shown.
- **Settings status line:** Shows whether the photo is default or custom, and when it was last updated.
- Service Worker cache bumped to `sumaiya-telecom-v180-offline`.

## v179 — Shop photo reaches staff; broken photo fallback
- **One-time push:** A photo or tagline set before v178 is now pushed to the cloud automatically once, so staff devices receive it.
- **Corrupt photo guard:** A stored photo that is incomplete or not a valid image is dropped and the default photo is shown.
- **Broken image fallback:** If the photo still fails to load, the default photo is shown instead of a broken image.
- Service Worker cache bumped to `sumaiya-telecom-v179-offline`.

## v178 — Shop photo & tagline visible to staff; Loan category panel
- **Staff can see shop photo and tagline:** Photo and tagline are saved in the shared cloud meta document, so every device (including staff) gets them. Newest change wins.
- **Loan categories panel:** Finance → Loans → **🏷️ Categories** opens a panel with each category as a chip. Tap × to delete. Loans in that category move to "Other". "Other" cannot be deleted. You can add a new category from this panel too.
- The filter's 🗑️ still works for the selected category.
- Service Worker cache bumped to `sumaiya-telecom-v178-offline`.

## v177 — Tagline text, emoji and running animation in Settings
- **Settings → Tagline:** Edit the text beside the circle photo (max 40 characters).
- **Emoji:** Pick from presets (🧑‍🔧 default, ⚙️, 🔧, 🛠️, 📱, 🔋, ⚡, 🏃, 🧑‍💻, 💼) or type your own.
- **Running animation:** A toggle makes the emoji move with a small running motion. It is off for users who prefer reduced motion.
- **↺ Default** restores 🧑‍🔧 "Mobile Repairing Technician" with the animation on.
- Service Worker cache bumped to `sumaiya-telecom-v177-offline`.

## v176 — Shop photo adjust (drag + zoom)
- After choosing a photo in Settings → Shop Photo, a **Photo Adjust** screen opens instead of saving at once.
- **Drag** the photo to position it inside the circle.
- **Zoom** with the slider or − / + buttons (1× to 4×). Zoom keeps the centre of the visible area.
- **↺ Reset** returns to the default fit. **Cancel** discards the change. **Save Photo** stores the cropped circle (256 px).
- Service Worker cache bumped to `sumaiya-telecom-v176-offline`.

## v175 — Loan category delete, shop photo in Settings, technician tagline
- **Delete loan category:** Choose a category in the Filter, then tap 🗑️. Custom categories are removed. Default ones (e.g. Gold) are hidden. Loans in that category move to "Other". "Other" cannot be deleted.
- **Shop photo in Settings:** Quick Settings → Shop Photo: 📷 Change uploads a new photo (auto-cropped to a square circle) and ↺ Default restores the original. Stored on this device.
- **Tagline:** Next to the circle photo under SUMAIYA TELECOM, one line: 🧑‍🔧 Mobile Repairing Technician.
- Service Worker cache bumped to `sumaiya-telecom-v175-offline`.

## v174 — Loan categories, filter, EMI & interest; shop photo avatar
- **Loan category:** Category dropdown in the loan form (Bank Loan, Personal, Business, Vehicle, Home, Gold, Credit Card, Other). Use "＋" to add your own.
- **Small filter + add category:** Next to "Add Loan" there is a small Filter dropdown and a "🏷️ + Cat" button.
- **Interest rate and EMI:** Optional "Interest Rate (% p.a.)". With a rate, EMI is calculated from the principal, rate and tenure (start date to end month, both months inclusive). The form shows a live preview: Tenure, EMI, Interest, Total.
- **Interest on every loan:** Each loan card shows Tenure, Interest and Payable. Loans without a rate use the saved EMI × tenure − principal.
- **Shop avatar:** The technician illustration under SUMAIYA TELECOM is replaced by a circular photo (`icons/shop-avatar.png`).
- Service Worker cache bumped to `sumaiya-telecom-v174-offline`.

## v173 — Un-Return + small Return text in PDF
- **Un-Return option:** Editing a RETURN entry now shows **Un-Return**. It turns the entry back into a normal entry (GOT or GAVE, as before), using the amount in the edit field (pre-filled with the original amount).
- **Return / Un-Return buttons:** The edit modal shows **Return** for normal entries and **Un-Return** for RETURN entries.
- **PDF:** RETURN rows print in a small font (7 pt), so the stamp text stays small.
- Service Worker cache bumped to `sumaiya-telecom-v173-offline`.

## v172 — Khata Return fix
- **Return moved into Edit:** The ↩️ button is removed from Khata transaction history. Open ✏️ Edit on an entry and tap **Mark as Return**.
- **Return amount is ₹0:** A RETURN entry now counts as ₹0 in balances. Its original amount is kept and shown as "was ₹…" on the row with the RETURN stamp.
- **Duplicate entry removed:** Returns no longer push an extra "Returned:" GOT copy for suppliers. That copy was adding the amount back, which caused the wrong balance.
- **Migration:** On load (and after cloud restore) old RETURN entries are set to ₹0 and their duplicate copies are removed. This runs once per entry.
- Service Worker cache bumped to `sumaiya-telecom-v172-offline`.

## v171 — Service edit form fixes
- **Pickup / Delivery switch restored** in the service edit form (non-TC jobs). Saving keeps the selected type.
- **"Not delivered / Delivered" dropdown removed** from the edit form. Existing delivered data is kept.
- **Pickup Outcome section removed** from the edit form. Stored outcome values are not changed on save.
- **Warranty Period, Delivery Date and new Delivery Time** placed in one compact row. Delivery time is stored as `deliveryTime`.
- Compact styling for the switch and the warranty row (`v171` block in `styles.css`).
- Service Worker cache bumped to `sumaiya-telecom-v171-offline`.

## v170 (2026-12-09) — Fix "Storage is Full" Alert on Staff Phones & Lightweight Auto-Snapshots
- **Staff Storage Cleanup & Snapshot Exclusion (`app.js`):**
  - Disabled local rolling backup snapshots on **Staff** logins and automatically clears any leftover `_snaps` / pre-restore cache on staff devices so the `"⚠️ Storage is full. The automatic backup could not be saved."` alert never pops up on staff phones.
  - Stripped heavy inline base64 photos from Owner rolling snapshots (`stripInlinePhotosFromSnapshot`) so local browser storage stays light and fast.
- **Version & Cache Bump (`index.html`, `sw.js`):**
  - Bumped `app.js?v=170` and service worker cache to `sumaiya-telecom-v170-offline`.

## v169 (2026-12-09) — Supplier Open Khata Net Balance Bright Green & Red Fix + Cache-Busting
- **Supplier Open Khata Net Balance (`app.js`, `index.html`, `sw.js`):**
  - Applied `!important` inline color priority on `#ledgNetBalance` and `#ledgNetSub` inside **Open Khata** (for both Supplier and Customer):
    - **You Gave (`GAVE`) > You Got (`GOT`)** → Negative net balance (`-₹`) in **Red (`#ff3b30`)**.
    - **You Got (`GOT`) > You Gave (`GAVE`)** → Positive net balance (`₹`) in **Bright Green (`#00e676`)**.
  - Added version query (`app.js?v=169`) and bumped service worker cache to `sumaiya-telecom-v169-offline` so browsers immediately load the updated file instead of serving a cached older `app.js`.

## v168 (2026-12-08) — Supplier Khata Net Balance Color Logic Unified with Customer Khata
- **Supplier Open Khata & Card Net Balance (`app.js`):**
  - Unified `calculatePartyBalance()` for **Supplier** accounts to use the exact same net balance calculation (`You Got - You Gave`) as Customer accounts:
    - **You Give (`GAVE`) > You Got (`GOT`)** → Negative net balance (`-₹`) shown in **Red (`#ff3b30`)** with label **`Due Amount (Mujhe Lena Hai)`**.
    - **You Got (`GOT`) > You Give (`GAVE`)** → Positive net balance (`₹`) shown in **Green (`#34c759`)** with label **`Due Amount (Mujhe Dena Hai)`**.
- Service worker cache bumped to `sumaiya-telecom-v168-offline`.

## v167 (2026-12-08) — Universal Signed Net Balance Color Coding (Negative = Red, Positive = Green)
- **Universal Net Balance Color Rule (`app.js`):**
  - Standardized net balance sign and color coding across **Khata Ledger**, **Khata Party Cards**, **Cashbook Hero (Total & Today's Cash/Online/Net)**, **Opening & Closing Balances**, and **Cashbook Report**:
    - **Negative Net Balance (`< 0`)** displays with a `-₹` sign in **Red (`#ff3b30`)**.
    - **Positive Net Balance (`> 0`)** displays in **Green (`#34c759`)**.
- Service worker cache bumped to `sumaiya-telecom-v167-offline`.

## v166 (2026-12-08) — Customer Khata Red/Green Color Coding & Due Amount Label Fix
- **You Gave (Red) & You Got (Green) History Styling (`app.js`, `features-v76.js`):**
  - Every **You Gave (`GAVE`)** entry in the Khata ledger history now displays completely in **Red (`#ff3b30`)** (including the `YOU GAVE` badge, note/details, date text, border, and amount).
  - Only **You Got (`GOT`)** entries display in **Green (`#34c759`)**.
- **Net Balance Card Label & Color Logic (`app.js`):**
  - When a customer owes you money (**You Gave > You Got**), the Net Balance card displays in **Red (`#ff3b30`)** with the label **`Due Amount (Mujhe Lena Hai)`**.
  - When you owe money to the customer (**You Got > You Gave**), the Net Balance card displays in **Green (`#34c759`)** with the label **`Due Amount (Mujhe Dena Hai)`**.
- Service worker cache bumped to `sumaiya-telecom-v166-offline`.

## v165 (2026-12-08) — Khata Red/Green Color Coding, Due Amount Label & Blank Select Stock Fields
- **Khata Color Coding & Balance Label (`app.js`, `features-v76.js`):**
  - **You Gave (`GAVE`)** entries and buttons now highlight clearly in **Red** (`#ff3b30`), while **You Got (`GOT`)** entries and buttons highlight in **Green** (`#34c759`).
  - Replaced `"Advance Received"` balance label with **`Due Amount (Mujhe Dena Hai)`**.
- **Blank Quantity & Purchase Price in Select Stock (`features-v74.js`):**
  - When opening **Select Stock**, **Quantity** and **Purchase / Sell Price** input fields now remain completely blank (`""`) by default so existing stock values are never accidentally overwritten or corrupted.
- Service worker cache bumped to `sumaiya-telecom-v165-offline`.

## v164 (2026-12-08) — Transaction Color Coding & Stock Picker Category/Search Fix
- **Transaction Type Color Coding (`features-v76.js`):**
  - Updated **You Gave (`GAVE`)** button, heading, and save action to highlight in **Red (`#ff3b30`)**, and **You Got (`GOT`)** to highlight in **Green (`#34c759`)** when toggled inside the Khata transaction modal.
- **Khata Stock Picker Category Filter & Search (`features-v74.js`):**
  - Added interactive category filter pills (`All`, `Display Combo`, `Battery`, etc. with item counts) inside the **Select Stock** modal for Supplier & Customer Khata.
  - Upgraded search matching to support multi-word queries across part name, compatible models, category, and barcode, and ensured missing stock IDs are auto-initialized so every item can be selected cleanly.
- Service worker cache bumped to `sumaiya-telecom-v164-offline`.

## v163 (2026-12-08) — Supplier Khata Stock Auto-Fill & Cashbook Isolation
- **Supplier Khata Stock Auto-Fill (`features-v74.js`):**
  - Selecting or tapping any product from **Select Stock** inside a Supplier Khata entry now automatically populates **quantity** and **purchase cost price** (`it.cost`) and calculates the total bill amount immediately.
  - Allows purchasing/restocking items from suppliers even when current shop stock is `0 pcs`, and updates Stock `IN` (for `You Got`) or `OUT` (for `You Give`/`Return`) cleanly.
- **Cashbook Isolation (`features-v74.js`):**
  - Guaranteed that **You Give (`GAVE`)** and **You Got (`GOT`)** entries in Supplier Khata register strictly in the Supplier's ledger and never update or create entries in the Cashbook.
- Service worker cache bumped to `sumaiya-telecom-v163-offline`.

## v162 (2026-12-08) — Service Edit Add-In & Khata Stock Selection Fix
- **Service Edit Job Form (`app.js`, `features-v74.js`):**
  - Added the **`➕ Add In`** button inside the Service Edit Job form so items can be selected from Stock with custom prices, updating the job bill, recording the entry in Cashbook, and automatically decrementing Stock quantities.
  - Completely removed the **Delivery** option from the Edit Job form.
- **Khata Transaction Stock Selection (`features-v74.js`):**
  - Fixed stock item selection, quantity/price updates, and removal inside Khata transactions (`You Got` / `You Gave`), storing `stockLines` directly on the transaction and keeping the ledger & Cashbook synchronized.
- Service worker cache bumped to `sumaiya-telecom-v162-offline`.

## v161 (2026-12-08) — Owner-only Stock Edit, Delete & Stock Out
- **Stock Section Permissions (`app.js`, `features-v73.js`):**
  - Only the **Owner** can Edit, Delete, Merge, or Stock Out (`- Out`) items in the Stock section.
  - **Staff** members can only add new products (`+ Add Part`) and increase stock (`+ In`).
- Service worker cache bumped to `sumaiya-telecom-v161-offline`.

## v160 (2026-12-08) — Cashbook mobile redesign (CSS only)
- No JS, HTML ids or data logic changed. All changes are in the `v160` block at the end of `styles.css`.
- **Screen space:** The large brand illustration is hidden on the Cashbook tab so the balances and entries start higher.
- **Hero:** Total Balance is the main figure; Today's Balance is secondary.
- **Day bar:** Sticky under the section bar, with compact IN/OUT totals.
- **Entry rows:** Red/green colour strip per entry, bold note, larger amount columns.
- **Bottom dock:** OUT / IN is a floating pill above the safe area. The list has bottom padding so the last entry is never hidden.
- **Calculator:** Amount text is bright green (IN) or red (OUT) for contrast on dark backgrounds.
- **Report footer:** PDF and WhatsApp buttons stay on one line.
- Service worker cache bumped to `sumaiya-telecom-v160-offline`.

## v159 (2026-12-08)
- **Section bar scroll fix (`app.js`, `styles.css`):** The `#mainNavTabBar` section bar had `scroll-behavior: smooth`, so dragging it with a mouse lagged behind the pointer. Drag scrolling now switches to instant scroll while held (`.nav-dragging`).
- **Tab click after drag (`app.js`):** A mouse drag on the section bar could leave a flag set and swallow the next real tab click. The flag now expires automatically and only cancels the click that ends the drag.
- **Sticky section bar (`styles.css`):** The section bar stays pinned at the top (below the safe area) while scrolling long lists, with a soft blur behind it. Theme colours are unchanged.
- **Clear active indicator (`styles.css`):** Active section shows a small accent underline. Works with all themes.
- **Khata slide animation (`app.js`):** Inner-option slide for Khata pointed at a non-existent `#khataList`; now uses `#khataPartiesList`.
- Service worker cache bumped to `sumaiya-telecom-v159-offline`.

## v158 (2026-12-07)
- **Restore Fix (`app.js`):** Restore was blocked with "a backup of the current data could not be created" when browser storage was full (the app stores photos inside local storage). The old restore point is now removed before the new one is saved, which frees space. If storage is still full, a backup file of the current data is downloaded and the owner is asked to confirm before the restore continues. Cancelling leaves current data unchanged.

## v157 (2026-12-07)
- **Staff Edit Fix (`features-v79.js`):** Clicking ⚙️ Edit in Staff Details did nothing for the owner. The staff permission grid wrapper called an undefined `byId()` helper, which threw a ReferenceError before the edit form opened. Replaced with `document.getElementById()`. Saving staff permissions (including the Logout permission) also works again.

## v156 (2026-12-07)
- **Install Reliability (`sw.js`):** Icons are now best-effort in the service worker install. A missing icon file on the server no longer stops the service worker from installing, which was blocking Chrome's "Install" option. Cache bumped to `sumaiya-telecom-v156-offline`.

## v155 (2026-12-07)
- **PWA Install Fix (`manifest.json`, `sw.js`, `icons/`):**
  - Manifest now has a stable `id` and separate `any` and `maskable` icon entries (previously combined as one `"any maskable"` entry).
  - Added maskable icons (192 and 512) with the logo inside the safe zone, so Android does not crop it.
  - Service worker precaches the new icons. Cache bumped to `sumaiya-telecom-v155-offline`.

## v154 (2026-12-07)
- **Staff Dashboard Lock (`app.js`, `styles.css`):**
  - When **📊 View Dashboards & Totals** is OFF, every dashboard is hidden for staff: Khata totals strip, Stock Dashboard and its button, Cashbook hero and daily profit, Staff summary hero and **📊 Summary** button (Staff Summary modal refuses to open), and Finance loan / investment / expense dashboards.
  - One gate (`applyDashboardVisibility`) now drives all of them, with a `body.dash-hidden` CSS rule using `!important`. It is re-applied on every refresh and on live permission changes from the owner.
- **Order Photo Stays Attached (`app.js`, `features-v79.js`):**
  - Removed the duplicate order-photo handler in `features-v79.js` that competed with the main one. `app.js` is now the single implementation.
  - The picker resets after each pick, so the same photo can be selected again.
  - A cloud snapshot no longer overwrites unsynced local orders. Local orders and their photos are merged by ID while local changes are pending.
  - Owner gets a warning when the orders data nears the cloud document size limit.
- **Performance (`app.js`):** order and record photos load lazily with async decoding, which reduces scroll and render lag on long lists.
- **Service worker (`sw.js`):** cache bumped to `sumaiya-telecom-v154-offline`.

## v153 (2026-12-07)
- **Firestore Offline Persistence Logging (`app.js`, `sw.js`):**
  - Confirmed `enablePersistence({ synchronizeTabs: true })` runs right after `firebase.firestore()` so offline entries stay saved locally and sync when back online.
  - Replaced the silent `.catch(() => {})` with a console warning that shows the error code, so a failed persistence setup (multiple tabs, unsupported browser) is no longer hidden.

## v152 (2026-12-07)
- **Easy Section Bar Slide Scrolling (`styles.css`, `app.js`):**
  - Removed sticky `scroll-snap` resistance on `#mainNavTabBar`, added smooth momentum horizontal touch scrolling + pointer drag scrolling, and tuned page swipe thresholds for effortless one-thumb sliding across sections.
- **Hide All Dashboards from Staff Unless Owner Permits (`index.html`, `app.js`):**
  - Added **📊 View Dashboards & Totals** (`perm_dashboards`, default **OFF**) in **Staff → Add / Edit Staff**. Unless explicitly enabled by the Owner, all dashboards (**Khata Totals**, **Stock Analytics**, **Service Dashboard**, **Cashbook Hero & Profit Report**, **Staff Summary**, and **Finance Dashboards**) remain hidden on Staff logins.
- **Permanent Order Deletion (`app.js`):**
  - Added persistent deleted-order ID tracking (`st_deleted_order_ids_v1`) + sync-base tombstones so deleted Order Book records are purged from cloud sync and never reappear.
- **Staff & Owner Photo Persistence Across All Sections (`app.js`, `features-v76.js`, `features-v79.js`, `features-v96.js`):**
  - Fixed photo retention in `mergeRecords()` / `mergeChildren()` and `features-v76.js` so attached photos across **Order**, **Service**, **Tc Service**, **Khata**, **Stock**, **Cashbook**, **Phone Bill**, and **Staff** are never wiped by background cloud sync or overwritten after saving, and standardized lightweight HD compression (`540px`) so cloud sync never drops photos.

## v151 (2026-12-07)
- **Category-Specific Low Alert & Duplicates Filter + Instant Stock Search Clear (`index.html`, `app.js`, `features-v74.js`, `styles.css`, `sw.js`):**
  - Separated **⚠️ Low Alert** and **👯 Duplicates** into a dedicated filter dropdown (`#stockQuickStatusSelect`) right next to the **📂 Category** dropdown (`#stockQuickCatSelect`), so selecting a category (e.g. *Display Combo*) with **⚠️ Low Alert** shows low-stock items exclusively within that category (or across all categories when *All Categories* is selected).
  - Ranked live search results by exact and prefix model match first, and ensured deleting/backspacing all characters in `#stockSearchInput` immediately restores all Stock options and category items without needing to navigate back.

## v150 (2026-12-07)
- **Stock Dashboard Category Dropdown Sync (`app.js`, `sw.js`):**
  - Fixed `renderStockDashboard()` so the **📊 Stock Analytics** category dropdown shows **only** your configured categories (`stockCategoriesConfig`, e.g. up to `Data/charger`) instead of pulling extra/unwanted legacy item categories (`Headphone & Earphone`, `Charger & Cable`, `Power Bank & OTG`, etc.).

## v149 (2026-12-07)
- **Khata Card Cleanup & Direct Attached PDF Share Inside Open Khata (`index.html`, `app.js`, `sw.js`):**
  - Removed the outer **📲 Send PDF** button from Khata list cards (Suppliers & Customers) so outer cards stay clean with **📖 Open Khata**, **✏️ Edit**, and **🗑️**.
  - Inside **📖 Open Khata** (Ledger view), enabled **📲 Send PDF** to generate the original `.pdf` statement and open the native share sheet with the **PDF file directly attached** for WhatsApp (with automatic PDF download + direct `wa.me` chat fallback on desktop browsers).

## v148 (2026-12-07)
- **Staff Stock-Sale Auto Cashbook IN + Stock OUT Across Sections (`index.html`, `app.js`, `features-v74.js`, `sw.js`):**
  - Enabled **📦 + Select Stock** for Staff (when permitted by Owner) inside **Cashbook (+ IN)**, **🔧 Service (+ Add Service)**, **📦 Order (+ Add Order)**, and **👥 Customer Khata**.
  - When Staff selects a spare part (e.g., *Vivo Y20 LCD*) and collects payment (e.g., `₹1000`), saving automatically registers the payment in **Cashbook (+ IN)** and deducts the sold quantity from **Stock (- OUT)** with profit tracking, while keeping manual direct **- Out** locked unless the Owner enables **📤 Direct Stock Out**.

## v147 (2026-12-07)
- **Staff Stock Out Permission Lock (`index.html`, `app.js`, `features-v73.js`, `sw.js`):**
  - Added a dedicated **📤 Can Stock Out (- Out)** permission toggle in **Staff → Add / Edit Staff** (default **OFF** for all staff, including Full Access staff unless explicitly enabled by the Owner).
  - Without Owner permission, staff accounts cannot see or trigger **- Out / - Stock Out** buttons on stock cards, item details, or barcode scan dialogs, and cannot reduce stock quantity in **Edit Stock**.

## v146 (2026-12-07)
- **Note Section `+ Add Note` & Accidental Delete Protection (`app.js`, `features-v76.js`, `sw.js`):**
  - Fixed a bug where background sync (`applyAllLoadedStateToUI()`) silently switched `noteSubTab` to `'ORDERS'` while viewing **📝 Note**, causing **➕ Add Note** to open/save in Order mode instead of Note mode.
  - Separated the **🗑️ Delete** button to the far right of Note cards (away from **Copy** and **Edit**) to prevent accidental touch deletion, and routed deleted Notes to **♻️ Settings → 3. Bin (Recycle Bin)** so any deleted note can be restored anytime.

## v145 (2026-12-07)
- **Stock In Unit Price Keypad & Focus Fix (`app.js`, `sw.js`):** Fixed the issue where tapping **Unit Price (₹)** after typing **Quantity (pcs)** inside **Stock In** (`#stockTxPrice`) hid the mobile keypad because the field was locked `readOnly = true`. **Unit Price (₹)** is now editable during **+ Stock In** (and updates the item's wholesale cost price when saved) while remaining locked during **- Stock Out**, and visual opacity feedback was added for read-only split payment fields.

## v144 (2026-12-07)
- **Order Photo Attachment & Live Camera Fix (`features-v76.js`, `features-v79.js`, `app.js`, `index.html`, `sw.js`):** Fixed a bug where attaching a photo during **+ Add Order** was wiped on save (`features-v76.js` was overwriting `rec.photo` with an empty `noteFormPhoto`), hid the duplicate Note photo row inside Order modals, and connected **📸 Take Live Photo** in Order to the in-app live camera modal (`openLiveCamera('order')`) to match all other sections.

## v143 (2026-12-07)
- **Cashbook Split Payment (`Cash + Online`) for IN & OUT (`index.html`, `app.js`, `styles.css`, `sw.js`):** Added a **Split** option next to **Cash** and **Online** inside the Cashbook entry modal for both **+ IN** and **- OUT** entries, with auto-balancing Cash and Online amount fields, exact breakdown pills in transaction history, and split Cash/UPI balance updates.

## v142 (2026-12-06)
- **Order Top 4-Button Bar (`index.html`, `app.js`):** Replaced the top `+ Category` button in **📦 Order** with **↩️ Return** and **🚚 Delivery** buttons so **📂 Category**, **➕ Add Order**, **↩️ Return**, and **🚚 Delivery** sit together in a single horizontal line (category creation/deletion remains accessible inside the **📂 Category** drawer).
- **Order Book-Only Category Filter (`app.js`):** Category filter chips and counts now filter **📘 Order Book** exclusively without filtering Collect, Complete, Cancel, Return, or Delivery tabs.
- **Return & Delivery Status inside Edit Order (`index.html`, `app.js`, `styles.css`):** Added **↩️ Return** and **🚚 Delivery** status options inside **✏️ Edit Order** so changing an order's status moves it directly into the matching Return or Delivery section.

## v141 (2026-12-06)
- **Order Section Status-Wise Separate Tabs (`index.html`, `app.js`, `sw.js`):** Added dedicated status filter tabs inside **📦 Order** (**📘 Order Book**, **📦 Collect Order**, **✅ Complete Order**, **❌ Cancel Order**, plus **All**) with live counts so each order stage displays separately without mixing.

## v140 (2026-12-06)
- **Service Section Month-Wise Dashboard (`app.js`, `sw.js`):** Added a month filter toolbar (`◀` / `▶` month switcher, native `<input type="month">` picker, **This Month**, and **All Time** toggle) inside the Service **📊 Dashboard** view so monthly Total Due, Service Bill & Collected totals, Delivered items, and Failed/Return counts can be checked instantly.

## v139 (2026-12-06)
- **Cashbook Report full scrolling (`index.html`, `styles.css`):** Wrapped the report filters, Daily Profit Dashboard, and date list inside a dedicated `.cbr-scroll-page` container so the entire report scrolls smoothly on mobile screens.
- **Service Section Analytics Dashboard (`app.js`, `styles.css`):** Added a **📊 Dashboard** option button next to **🚚 Delivery** showing Total Due Amount, Service Profit/Total, Delivered Items count, and Failed/Return Items count.
- **Staff Logout Option Placement (`app.js`, `styles.css`):** Moved the staff **🚪 Logout** button (when Logout permission is enabled) to the very end of the main section tab bar.

## v138 (2026-12-05)
- **Cashbook Report scroll fix (`styles.css`):** The report sheet is now a bounded flex column: the header, filters and footer stay fixed, the daily profit dashboard scrolls within its own area, and the day list scrolls properly. The top of the report can be scrolled into view on mobile again.

## v137 (2026-12-05)
- **Cashbook Report fix (`app.js`):** Transactions saved with `dd/mm/yyyy` dates were compared as raw text, so they landed in the wrong period (counted as opening balance) or disappeared, making totals, closing balance and the PDF wrong. All dates are now normalised before filtering. The "All" range and long ranges (over 400 days) also work fully.

## v136 (2026-12-05)
- **Supplier dropdown crash fix (`features-v76.js`):** `supplierOptionsHtml` now skips empty/invalid party entries and handles a non-array `partiesData`, so a bad record can no longer break the Add/Edit forms.

## v110 (2026-12-05)
- **Stock Section Sorting:** Added a Sort dropdown (`Date: Newest First`, `Date: Oldest First`, `Name: A → Z`, `Name: Z → A`) right above the stock list (works in category views, Low Alert view, and live search).
- **Edit Stock Inside Placeholder Labels:** Added compact inside-input labels (`Part / Model Name`, `Category`, `Compatible Models`, `Quantity (pcs)`, `Alert Limit (pcs)`, `Cost Price (₹)`, `Barcode / QR`, `Last Supplier`, `Supplier Rate (₹)`) inside every input box of the Edit Stock modal so the UI stays clean and self-explanatory even when values are pre-filled.

## v109 (2026-12-04)
- **Clean Order Message Format (`features-v73.js`):** Formatted each order line on WhatsApp and SMS as `Item Name-(stk:qty)-₹rate-order:qty pcs` while keeping Category headings (`📂 Category:`) and quick SMS/WhatsApp share actions.

## v108 (2026-12-04)
- **Critical UI & CSS Layout Recovery (`styles.css`, `sw.js`):** Restored ~20 KB of stylesheet rules (`v87`–`v105` themes, Live Activity timeline, AI Assistant modal, compact forms, and header clock styles) that were accidentally truncated at the tail of `styles.css` in `v107`, eliminating all white blotches and broken layouts across the entire UI.

## v107 (2026-12-04)
- **Fixed-Size Uniform Stock Buttons & Category Grid (`styles.css`):** Locked all 4 Stock bar buttons (`📊 Stock`, `🧾 Smart Note`, `＋ Add`, `📂 Alerts`) and category option pills (`#stockCategoryNav`) to uniform `32px` heights and balanced widths for a crisp mobile interface.
- **Smart Reorder WhatsApp & SMS Message with Category & Small Stock Stamp (`features-v73.js`):** Updated both WhatsApp and SMS order messages to keep Category headings (`📂 Display Combo:`) and format each item clearly as `1. Item Name — Order: X pcs [stk: Y pcs]`.

## v106 (2026-12-04)
- **Compact Single-Line Stock Action Bar (`styles.css`):** Resized all 4 Stock buttons (`📊 Stock`, `🧾 Smart Note`, `＋ Add`, `📂 Alerts`) into an adjustable 4-column single horizontal line (`28px` height, `9.5px` crisp text) so they never overflow or wrap on any mobile screen width.
- **Clean Smart Reorder WhatsApp & SMS Order Message (`features-v73.js`):** Removed category tags (`[Category]`) and stock/cost clutter from WhatsApp and SMS messages, generating a clean numbered order list (`1. Model Name — X pcs` + total items & qty) with dedicated WhatsApp and SMS share buttons.

## v105 (2026-12-04)
- **Universal Compact Add/Edit Forms + Top Small `[📅 Date / 🕒 Time]` Bar (`index.html`, `app.js`, `styles.css`):**
  - Added a compact `[📅 Date / 🕒 Time]` bar at the top of every Add/Edit form across the full UI (`Service`, `Edit Service`, `Tc Service`, `Khata`, `Phone Bill`, `Stock`, `Note/Order`, `Staff Payment`, and `Finance`) and streamlined all form input boxes for clean mobile ergonomics.
- **Direct `💰 Collect Due` + 2-Type Payment (`Cash + Online`) Inside Add Service & Edit Service (`index.html`, `app.js`):**
  - Removed the extra `💳 Payment Mode *` dropdown from both `+ Add Service` and `✏️ Edit Service` forms.
  - Added direct **`💰 Collect Due (₹...)`** buttons inside both `+ Add Service` and `✏️ Edit Service` forms that open the **2-Type Payment (`💵 Cash ₹` + `📱 Online / UPI ₹`)** section, logging the earlier Advance and the later Remaining Due as separate timestamped Cashbook entries.

## v104 (2026-12-04)
- **Service Sheet (+ Add Service) Top Compact Date/Time & Live Remaining Due (`index.html`, `app.js`, `styles.css`):**
  - Moved the Date (`📅`) and Time (`🕒`) inputs to a compact top bar at the very top of the `+ Add Service` form.
  - Added a live **Remaining Due** bar with a **`💰 Collect Due (₹...)`** button right beneath Total Bill & Advance Paid.
- **2-Stage Service Payment Collection (`Cash` / `Online` / `Cash + Online`) & Auto Cashbook Sync (`index.html`, `app.js`):**
  - Advance payment (e.g. `₹100`) logs into Cashbook with its original date/time, while tapping **`💰 Collect Due (₹900)`** on any Pickup/Delivery card opens the **Collect Remaining Due** modal to receive the remaining `₹900` via **Cash**, **Online / UPI**, or **Cash + Online (2-type split)** at the new exact date/time as a separate Cashbook entry.
  - Deleting any Pickup/Delivery service record automatically removes its linked Cashbook entries cleanly for both Owner and Staff.
- **6 New Unique Themes (`index.html`, `app.js`, `styles.css`):** Added **AMOLED Stealth**, **Titanium Frost**, **Crimson Carbon**, **Solar Flare**, **Sakura Velvet**, and **Arctic Mint** in **Settings → 5. Theme**.

## v103 (2026-12-04)
- **Hierarchical Inner-Option First Slide Navigation (`app.js`):** Swiping left/right now cycles smoothly through all inner options of the current section first (`Job Sheets`: Pickup → Delivery; `Tc Service`: Submit → Collect; `Khata`: Customer → Supplier; `Stock`: Categories → Low Alert; `Finance`: Loans → Investments → Expenses; `Settings`: Backup → Drive → Recycle → Display → Theme → Customize), and automatically transitions to the next/previous main section only after the inner options finish.
- **OnePlus 15 / 120Hz Fluid UI & Gesture Performance (`app.js`, `styles.css`, `index.html`):** Added `requestAnimationFrame`-throttled `translate3d` GPU drag, `viewport-fit=cover` safe-area padding, `overscroll-behavior-x: none`, and smooth spring transitions on both inner option lists and main section panes.

## v102 (2026-12-04)
- **Tc / Service Supplier Khata 3-Button & Payment Sync (`app.js`, `features-v76.js`):**
  - Linked the 3 Ledger buttons (**`📥 You Got (Credit)`**, **`📤 You Give (Debit)`**, **`↩️ Return`**) with the **`Unpaid` / `Paid`** Payment buttons in both Add Tc Service and Edit Tc Service forms so selecting `Unpaid` / `Paid` or any of the 3 Ledger buttons automatically updates the Supplier's Khata (`GOT` / `GAVE` / `RETURN`) accurately.
  - Prevented Supplier Tc Service entries from ever being added to the Cashbook (entries register exclusively in the selected Supplier's Khata and sync immediately for both Owner and Staff).

## v101 (2026-12-04)
- **Compact Single-Row Stock Action Bar:** Removed the `📷 Scan` and `🔥 Fast` buttons and resized all remaining Stock buttons (`📊 Stock`, `🧾 Smart Note`, `＋ Add`, `📂 Alerts`) into one sleek, compact horizontal row.
- **Smart Reorder & Category Filter Upgrade (`features-v73.js`):**
  - Displays all stock items grouped by **Category** with instant category filter pills (`All`, `Display Combo`, `Battery`, `Charger & Cable`, etc.) and live search.
  - Calculates exact deficit quantity based on each item's configured `lowAlertQty` (for example, if `lowAlertQty` is `10` and current stock is `3`, it suggests buying/adding `+7 pcs`), plus custom `< N pcs` and `0 Stock` filters.
  - Shows a clean small subtitle under every model title displaying current stock `qty`, `lowAlertQty`, and exact `+N pcs buy/add` needed.

## v100 (2026-12-04)
- **Fixed Double Cashbook Entry on Orders (Owner & Staff):** Removed the duplicate `saveNoteForm` wrapper in `features-v79.js` that was logging both `Order (Order Book)` and `Order Advance` simultaneously, and added automatic cleanup for any previously duplicated `ORD_<id>_ADV` / `ORD_<id>_DONE` entries.
- **Cash + Online Split Payment on New & Edit Orders:** Enabled **Cash + Online** split payment option directly when creating a new Order as well as when editing.
- **Remaining Due Collection on Order Completion:** Added a dedicated **Remaining Due Payment Collection** section (`Cash`, `Online`, or `Cash + Online`) when marking an order **Complete Order**, plus a quick **`💰 Collect Due`** button directly on Order cards.

## v99 (2026-12-04)
- **Script Filename Fix (`index.html`):** Fixed the `<script src="features-v96.js">` tag in `index.html` (which had been accidentally renamed to `features-v98.js`), restoring the `🤖 AI Assistant` floating button, Settings ON/OFF toggle switch, and `🤖 Open AI Assistant Now` button.

## v98 (2026-12-04)
- **AI Assistant Button Visibility Fix:** Fixed floating `🤖 AI Assistant` button visibility check using `#mainAppShell` login state detection so toggling ON/OFF in **Settings → 6. Customize** immediately shows or hides the button, and added a direct **`🤖 Open AI Assistant Now`** button inside Settings.

## v97 (2026-12-04)
- **AI Assistant ON/OFF Toggle Switch:** Added `🤖 AI Management Assistant (Floating Button)` toggle switch inside **Settings → 6. Customize** plus a quick `🔕 Off` button in the AI Assistant header so you can show or hide the floating AI button anytime with 1 tap.

## v96 (2026-12-04)
- **Built-in AI Management Assistant (Owner-Only Copilot):** Added floating `🤖 AI Assistant` (completely hidden for Staff) with 3 modules:
  1. **💬 AI Shop Control:** Manage Stock IN/OUT, Cashbook IN/OUT, Job Status updates, and instant shop profit/stock queries in plain Hinglish/English with 1-tap Confirm Cards.
  2. **🩺 Auto Bug-Fix & Storage Health Doctor:** Detects LocalStorage quota pressure, compresses heavy job photos, repairs duplicate/missing stock IDs, resets stuck sync locks, and captures runtime script warnings.
  3. **💡 Smart Update & Business Ideas:** Auto-generates WhatsApp reorder lists for low-alert Display Combos, flags missing cost prices, tracks unpaid customer bills, and suggests next upgrade ideas.

## v95 (2026-12-04)
- **Instant Single-Tap Search Clear (`×`) Across All Sections:** Enlarged touch hit-area (`30px` button + expanded invisible tap zone) and added immediate `pointerdown`/`touchstart` clearing with `preventDefault()` so tapping `×` clears any search bar in a single smooth tap without needing 2–3 clicks or losing keyboard focus.
- **Display Combo Stock Audit Sync:** Cleaned all 195 `Display Combo` part names to a single primary model name, synced verified physical stock quantities, and capped `lowAlertQty` above `2` down to `2` (while preserving `0` and `1` low-alert thresholds, `compat` models, and `cost` prices untouched).

# Sumaiya Telecom — Changelog

## v92 — Tc/Service entry changes, WhatsApp direct chat, clock removed
- **Tc/Service:** "+ New Tc Service" button renamed to "Add Submit".
- **Payment status:** Only three buttons on the entry forms (Service and Tc/Service): Unpaid, Paid, Advance Paid. "Full Paid" is now "Paid".
- **Supplier khata (Tc/Service):** Saving or editing a Tc entry with a supplier records the bill as You Got. Advance Paid records the advance as You Give. Paid records the rest of the bill as You Give. Return is recorded by hand in the supplier khata. The customer's balance still goes to the Cashbook.
- **Cashbook staff:** Each Cashbook entry for a job carries the name of the staff member who last recorded the advance or the delivery balance.
- **WhatsApp:** PDF sharing opens the saved customer or supplier number directly, without the contact picker. Reorder messages to a supplier open that supplier's number. The PDF still needs to be attached with 📎 in WhatsApp; browsers cannot attach files automatically.
- **Follow-up** button removed from the Service section.
- **Header clock** removed from the top navigation bar (the main-page clock is unchanged).
- Service worker cache bumped to `v92`.

## v91 — Live Staff Activities (owner) + header clock styles
- **Live Staff Activities tab (owner only):** Staff cannot see it. It listens to the activity log in real time (no refresh). Every Add, Edit and Delete in Cashbook, Stock, Khata, Order, Service and TC Service is logged with the staff name, role, module, and changes (old → new).
- **Summary bar:** Today's Actions, Add, Edit and Delete counts.
- **Filters:** All Staffs, All Modules, All Actions, and Date (Today, Yesterday, Custom Date, All dates).
- **Timeline cards:** Green "+ Added", blue "⚡ Edited", red "🗑️ DELETED". Edits show Old → New values. A red LIVE dot marks actions from the last 5 minutes. Time shows like "09:46 PM (Just now)".
- **Deletion alert:** Red glowing border, ⚠️ on the timeline, "CRITICAL ACTION ALERT" and the deleted item's details. Optional delete sound (🔔 toggle, off by default).
- **Security rules:** `activity_logs` is append-only. Owner and linked staff can add. Only the owner can read. No one can edit or delete a log.
- **Header digital clock:** Shown in the app header. Owner chooses Pill, LED Glow, Stacked or Minimal style, and can hide it, in Clock Customize. Uses the same accent colour and 12/24-hour and seconds settings.
- Service worker cache bumped to `v91`.

## v90 — Delete toggle for advance entry
- **Supplier advance (Tc Service):** Recorded only in the supplier's account. Never in the Cashbook. (Unchanged from v89, re-verified.)
- **Delete clears Cashbook entries:** Deleting a Service or Tc job removes its balance entry from the Cashbook. The advance entry is removed too by default.
- **New toggle "Job delete par advance entry bhi Cashbook se hataye":** Shown in the Service Add form and the Service Edit form (Service jobs only). It is ON by default. Turn it OFF to keep the advance entry in the Cashbook when that job is deleted. Restoring the job from the Recycle Bin updates the same entry, so nothing is duplicated. Jobs saved before v90 default to ON.
- Service worker cache bumped to `v90`.

## v89 — Tc customer balance to Cashbook, supplier-only payments, delete clears Cashbook
- **Tc Service customer balance:** When a Tc job is collected and marked Full Paid, the customer's balance (total minus advance) is recorded in the Cashbook on the Collection Date, under the chosen Balance Mode (Cash, Online / UPI, or Cash + Online). Tc Submit and Collect forms have the Balance Mode field.
- **Supplier payments stay in the supplier account:** Tc advance paid to a supplier is recorded only in that supplier's Khata. Supplier balance entries are no longer created in the Cashbook or from Tc Full Payment.
- **Delete removes Cashbook entries:** Deleting a Service or Tc job removes its advance and balance entries from the Cashbook. Restoring the job from the Recycle Bin re-creates them. There is no separate option; removal is automatic.
- Service worker cache bumped to `v89`.

## v88 — Payment status, Cash + Online split, Tc supplier khata
- **Service payment status:** Unpaid, Advance Paid and Full Paid (add and edit forms).
- **Advance to Cashbook:** Saving an Advance Paid job records only the advance, under the chosen mode, on the job date. Editing updates that same entry.
- **Cash + Online split:** Payment Mode now has Cash, Online / UPI and Cash + Online. Cash + Online shows two amount fields; the advance is their sum. The Cashbook keeps one entry with both amounts, and the Cash in Hand and UPI totals include each part.
- **Full Paid balance:** Marking a job Full Paid records only the remaining balance (total minus advance) with its own Balance Mode. On a Delivery job it is dated on the Delivery Date. The advance is never added again.
- **Edit Job:** Supplier and Supplier Charge fields removed. Only "Copy to Tc Service (Submit)" stays.
- **Staff permission:** New "Advance, Split & Adjustable Payments" checkbox. Without it, staff cannot record advances or split payments.
- **Tc Service:** New Note field. Supplier is required when an advance is entered. Tc advance and Full Payment go only to the selected supplier's khata, never the Cashbook. Full Payment is dated on the Collection Date.
- **Tc Service no longer syncs to the customer khata** (the v80 Tc Collect behaviour is turned off).
- Service worker cache bumped to `v88`.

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

## v242 - Backup fix
- Folder picker (showDirectoryPicker) ab sirf desktop browsers par chalta hai; phone aur APK par seedha download.
- APK mein backup Downloads/Sumaiya Telecom webapp backup mein save hota hai.
- Service worker cache v242, app.js?v=242.

## v243 - Staff live activity fix
- Staff cashbook add / edit / stock-sale entries ab Live Activity mein log hote hain (owner ko dikhte hain).
- Staff cashbook edit ab local aur cloud dono mein save hota hai.
- app.js?v=243, cache v243.

## v244 - Top strip
- Top info strip ab owner ke liye hamesha dikhti hai; latest entry owner ya staff dono ka dikhta hai, naam ke saath.
- Koi entry na ho to "No activity yet", feed connect na ho to "Connecting to live feed…".

## v245 - Live Activity top bar
- Live Activity tab ke upar ke chhote bar mein latest 1-2 entries dikhti hain (owner ya staff, naam ke saath), filters se independent.
