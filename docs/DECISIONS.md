# Architecture Decision Record — Friday

Append-only. Newest last. Each entry: what we decided, what we rejected, and
what it costs. If you reverse one, add a new entry that supersedes it rather
than editing history.

Status: `accepted` · `superseded by ADR-nnn` · `proposed`

---

## ADR-001 — Visual direction: editorial paper
**Date:** 2026-08-29 · **Status:** accepted · **Milestone:** 0

Friday commits to a warm off-white "paper" ground, warm-neutral ink, serif
for content voice and system sans for chrome, with structure carried by 1px
hairlines and whitespace rather than shadows and cards.

**Rejected:**
- *True Notion neutral* (pure white, Inter throughout, blue accent) — maximally
  familiar but visually anonymous; the product would read as a generic SaaS
  tool rather than a research notebook.
- *Terminal-adjacent* (mono, near-black, phosphor accent) — excellent for
  scanning dense logs, hostile to the long-form prose these entries actually
  contain.

**Cost:** a serif/sans split is one more rule to enforce in review. Mitigated
by making it structural in the type scale — `display`/`title`/`heading` are
serif by construction, so a component cannot accidentally get it wrong.

---

## ADR-002 — System font stacks, no bundled webfont
**Date:** 2026-08-29 · **Status:** accepted · **Milestone:** 0

Typography uses `Platform.select`-ed font stacks: on web a CSS stack headed by
Lora and falling back through Iowan Old Style → Palatino → Georgia; on native a
single resolved family (Georgia on iOS, `serif` on Android). No font files are
bundled and no webfont is fetched.

**Rejected:** bundling Lora via `@expo-google-fonts/lora` + `expo-font`.

**Why:** zero network cost, zero FOUT/FOIT, zero added dependency, and no
async font-loading gate on first paint. Iowan/Palatino/Georgia are genuinely
good editorial serifs and are present on effectively every target device.

**Cost:** the serif differs slightly per platform, so the app is not
pixel-identical across OSes. Accepted — the *voice* is consistent, which is
what the design language actually asserts. If brand consistency later
outweighs this, bundling Lora is a contained change: swap `fonts.serif` in
`constants/design.ts` and add the loader gate.

---

## ADR-003 — Web-first, one universal component set
**Date:** 2026-08-29 · **Status:** accepted · **Milestone:** 0

One set of components, styled responsively via `useLayout()`. Every screen is
tuned for wide-viewport web; mobile gets the single-column fallback of the same
components and stays fully usable, but does not get bespoke native treatment
(custom sheets, gesture affordances, native keyboard choreography).

**Rejected:**
- *True parity* — roughly 1.6× the UI work on every milestone, for a surface
  that is currently the secondary use case.
- *Web only, drop native* — throws away the working EAS Android build.

**Cost:** mobile will feel like a good responsive web app rather than a native
one. Revisit if mobile usage becomes primary; the token layer is already
platform-agnostic, so the upgrade path is adding layout branches, not a rewrite.

---

## ADR-004 — Replace the 800px letterbox with a responsive shell
**Date:** 2026-08-29 · **Status:** accepted · **Milestone:** 0 (applied in 1)

The root layout currently pins all web content to `maxWidth: 800`, centred,
with a drop shadow — a phone emulator floating on a desktop screen. This is
removed. The window fills the viewport; a left rail (≥1180) and right context
pane (≥1500) claim the extra width; the *reading column* stays capped at
`layout.measure` (720 ≈ 72ch).

**Why:** the user's reported problems — "lots of unused space on the sides"
and "scroll is bad" — are both symptoms of the letterbox. A fixed 800px column
wastes ~60% of a 1600px screen and makes every list artificially tall, which is
what makes the scroll feel endless.

**Cost:** any layout that assumed a fixed 800px must be re-derived responsively.
All of them are being rewritten in Milestones 1–2 anyway.

---

## ADR-005 — Hairlines, not shadows, carry structure
**Date:** 2026-08-29 · **Status:** accepted · **Milestone:** 0

Inline elements separate with 1px rules and whitespace. The elevation scale has
exactly three steps (`none`, `popover`, `overlay`) and only genuinely floating
layers may use it.

**Why:** the current list renders every entry as an elevated card. At ~20
entries the page becomes a stack of drop shadows with no visual hierarchy —
directly the "can't make sense at a glance" complaint. Hairlines let density
increase without visual noise.

**Cost:** on very low-contrast displays hairlines can disappear. Mitigated with
`hairlineStrong` for section-level breaks.

---

## ADR-006 — Rename to "Friday": UI and docs only
**Date:** 2026-08-29 · **Status:** accepted · **Milestone:** 3

The product becomes **Friday**. Changed: app display name, all UI copy, README,
docs. **Unchanged:** `bundleIdentifier` / `android.package`
(`com.basil.myresearchnotebook`), Expo slug, deep-link scheme, EAS `projectId`,
and the repository directory name.

**Why:** changing the Android package makes an installed build a *different
app* — it will not update in place, it appears as a second icon, and the EAS
project must be re-linked. Not worth it for a cosmetic rename.

**Cost:** internal identifiers permanently disagree with the product name. This
is normal and harmless; the mismatch is documented here so nobody "fixes" it.

**Applied in Milestone 3:** display name in `app.json` and `app.config.cjs`;
splash and adaptive-icon backgrounds moved onto the palette (`#FAF9F7` light,
`#131211` dark) from the stock white/blue; login, About and all UI copy; README
rewritten; comment headers in `netlify.toml`, both Apps Script files and the EAS
guide. `package.json` `name` was left as `myresearchnotebook` — it is an internal
identifier and changing it buys nothing.

The **icon and splash artwork are still the Expo template images.** They need a
designer or a generated mark; nothing in this milestone could honestly produce
them.

Two things came out of building it. `/about` is **public** — it explains what
Friday is, which is exactly what someone who cannot get past the sign-in screen
may need to read — so `AppShell` now hides the sign-out control when there is no
signed-in user. And the browser tab title is set imperatively from the root
layout rather than through `Stack.Screen` options: expo-router renders an empty
react-helmet `<title>` ahead of the one in `+html.tsx`, and with headers hidden
the screen `title` option never populates it, leaving the tab blank.

---

## ADR-007 — Tokens are the only styling API
**Date:** 2026-08-29 · **Status:** accepted · **Milestone:** 0

Components read design values exclusively through `useTheme()`. No component
imports `palette` directly, and no component contains a hex value, a font
family, or an off-grid pixel number.

**Why:** it is the only mechanism that makes light/dark, future density modes,
and a future re-skin single-file changes rather than a codebase-wide grep.

**Cost:** slightly more verbose call sites than inline styles. Accepted.

---

## ADR-008 — Field identity by label + glyph, never colour
**Date:** 2026-08-29 · **Status:** accepted · **Milestone:** 0

The eight log fields are distinguished in dense views by a short scan label
(`Read`, `Learnt`, `Built`, …) plus a stable Material glyph, defined once in
`fieldMeta`. They are never distinguished by hue.

**Why:** eight hues is noise, not signal, and it collapses for colour-blind
users and in dark mode. A two-to-three-word label is faster to scan than a
colour legend the reader has to learn. It also keeps the single-accent rule
(ADR-001) intact.

**Cost:** labels take horizontal space in the list row. Budgeted for: the
scan label column is fixed-width and the value truncates, not the label.

---

## ADR-009 — Real routes replace in-screen view modes
**Date:** 2026-08-29 · **Status:** accepted · **Milestone:** 1

Home, new entry and entry detail are now expo-router routes (`/`,
`/entry/new`, `/entry/[id]`). Previously all four views were `viewMode` states
inside a single home screen, which also owned the corpus in local state. The
corpus moved to `contexts/logs-context.tsx`.

**Why:** the state machine was the direct cause of several complaints. Opening
an entry had no URL, so the browser back button did nothing and no view could
be linked or refreshed. Every view re-rendered the whole home screen. And
because the entry view lived *inside* the list screen, editing had to be a
third mode rather than the same page — which is what makes Milestone 2's
inline editor awkward to build against the old shape.

**Cost:** the corpus is fetched once per signed-in user and cached in memory,
so a write must patch the cache as well as the sheet. `LogsProvider` does this
in one place. A stale cache is possible if the sheet is edited directly in
Google Sheets during a session; pull-to-refresh resolves it.

---

## ADR-010 — Expo template scaffolding deleted
**Date:** 2026-08-29 · **Status:** accepted · **Milestone:** 1

Removed: the `(tabs)` group and its About screen, `modal.tsx`,
`parallax-scroll-view`, `hello-wave`, `haptic-tab`, `external-link`,
`collapsible`, `icon-symbol`, `debug-info`, `parsed-text-view`, and the four
`research-log-*` view components superseded by `components/entry/`.

**Why:** all were unreachable after ADR-009, and two of them (`markdown-view`,
`parsed-text-view`) were the only files in the repo that failed `tsc`. The
bottom tab bar in particular fought the web-first direction — two tabs, one of
which was a static About page.

**Cost:** the About screen is gone for now. Its content described the
multi-step form and the old field prompts, so it was already wrong. A real one
returns in Milestone 3 with the rest of the Friday branding.

`components/themed-text.tsx` and `themed-view.tsx` survive only because
`app/login.tsx` still uses them; both go when login is rebranded in Milestone 3.

---

## ADR-011 — Autosave replaces the Save button
**Date:** 2026-08-29 · **Status:** accepted · **Milestone:** 2

Entry edits save themselves. `hooks/use-autosave.ts` debounces 1200ms,
coalesces edits across fields into one patch, allows only one write in flight
at a time, and flushes on mode change, navigation and tab close. The bar shows
what the save is doing (Unsaved changes → Saving… → Saved 14:32), and a failed
save keeps the patch and offers Retry rather than dropping the text.

**Why:** the brief was "too many unnecessary clicks". A Save button is one
mandatory click per edit plus the anxiety of remembering it.

**Why those three properties specifically:** the backend is a Google Apps
Script driving a Sheet. A round trip is roughly 1–2s and Apps Script
serialises calls per deployment, so naive per-keystroke or per-field saving
would queue writes faster than they drain. Coalescing plus single-flight keeps
a burst of typing to one write.

**Cost:** a save can fail after the user has looked away. Mitigated by keeping
the failed patch in memory, surfacing the error in the bar, and blocking tab
close while a write is pending. It is not durable across a hard crash — an
offline queue is out of scope until the corpus justifies it.

---

## ADR-012 — Markdown source when writing, rendered when reading
**Date:** 2026-08-29 · **Status:** accepted · **Milestone:** 2

Read mode renders markdown. Write mode shows the raw source. There is no
live-rendering (WYSIWYG) editor.

**Rejected:** a rich-text editor that renders formatting as you type, as Notion
does.

**Why:** React Native's `TextInput` has no rich-text model. Faking one means
overlaying styled text on a transparent input and reimplementing caret
placement, selection and text layout — and getting that subtly wrong is worse
for a writing tool than showing the source. Markdown is also already the
storage format, so the source *is* the truth rather than a lossy export of it.

**Cost:** the user sees `*asterisks*` while typing. Accepted, given the
audience writes markdown anyway. If this becomes the top complaint, the
contained fix is a live-preview pane rather than an inline WYSIWYG.

**Consolation:** read and write use the same label, measure and vertical
rhythm, so toggling does not reflow the page, and clicking any field in read
mode opens write mode with that field already focused.

---

## ADR-013 — `date` carries a local timestamp with offset, and stays text
**Date:** 2026-08-29 · **Status:** accepted · **Milestone:** 4

New entries store the day *and* the time they were started, in one text column:

    2026-08-29T14:32:07+05:30

No migration was run. Rows written before this stay date-only, forever.

**Why this exact shape.** Google Sheets coerces anything it recognises as a
date into a real date cell, and Apps Script then serialises that cell back as a
UTC ISO string — which is precisely how a `2026-08-27` entry returns as
`2026-08-26T18:30:00.000Z` and renders a day early west of Greenwich (the bug
fixed in Milestone 1). A space-separated `2026-08-29 14:32` is coerced exactly
this way. The `T`-separated form with an explicit offset is not, so it survives
as text — and `created_at` has always used that shape, which is the standing
proof it round-trips intact.

The offset is not decoration: it makes the wall clock the writer saw
recoverable wherever the row is later read.

**Rejected:**
- *A separate `time` column* — a second column to keep in sync with the first,
  and every read would have to handle one being present without the other.
- *Backfilling old rows from `created_at`* — `created_at` is when the row was
  written, which for a back-filled entry is a different day entirely. It would
  manufacture a fact rather than record one.

**Four formats are now live in that column** and every read must cope: the new
stamp, legacy date-only, older rows Sheets already coerced to UTC datetimes,
and whatever a human has typed into a cell by hand. `toDate()` in
`utils/entry.ts` is the single funnel; nothing calls `parseISO` on sheet data
directly. 27 assertions covering all four shapes, plus sorting and range
filtering, were run against the built bundle.

**Consequences:**
- The time is *recorded, not edited*. It is a fact about the entry, not a
  setting. Changing the day keeps the clock (`withCalendarDate`).
- A row that never had a time stays date-only when its day is edited. Attaching
  "now" would both fabricate a time and quietly migrate the row.
- `toDraft()` no longer normalises an existing `date`. Doing so rewrote every
  row the moment it was opened — a migration by accident.
- Where a legacy row has no time, the UI shows none rather than guessing.

**Cost:** the column holds four shapes indefinitely, so `toDate()` can never be
simplified away. That is the price of not migrating, and it is paid in one
well-tested function.

**Requires an Apps Script redeploy — but only for insurance.** The script now
pins the `date` cell of each written row to plain-text format
(`forceDateColumnToText`), so a column that has inherited a date format from
older rows cannot coerce a new write. Everything works without redeploying,
because the stamp is not coerced today; redeploy to be safe against Sheets
getting cleverer about parsing.

---

## ADR-014 — Search is a client-side TF-IDF index, built in memory
**Date:** 2026-08-29 · **Status:** accepted · **Milestone:** 5

Full-text search over every field of every entry. The inverted index is built
in the browser from the corpus already in `LogsProvider`, cached against that
array in a `WeakMap` (`getIndex`), and rebuilt only when an entry is created,
edited or deleted.

**Why not a precomputed or server-side index.** The corpus is one entry per
day: 70 today, ~3,700 after a decade. Measured on the built bundle at that
ten-year size, the whole index builds in **63ms** and a query takes **2.9ms**.
There is nothing to buy with a server round trip or a build step, and something
real to lose — an index that can fall out of step with the sheet. This decision
does not need revisiting until the corpus grows by two orders of magnitude,
which one-entry-a-day cannot reach.

**Ranking is `lnc.ltc` cosine TF-IDF:** sublinear term frequency
`1 + log(tf)`, L2-normalised document and query vectors. Normalisation is what
makes a short entry squarely about a topic outrank a long entry that mentions
it in passing — verified in the tests.

**A full Porter stemmer, not a suffix stripper.** A conservative stripper was
tried first: it handled plurals and `-ing`, but left `compression` and
`compress` as unrelated terms, which for this corpus is exactly the miss that
matters. `utils/stem.ts` implements Porter steps 1a–5b and is verified against
72 vectors from the canonical test vocabulary.

**idf is BM25's smoothed form**, `log(1 + (N - df + 0.5) / (df + 0.5))`. The
first implementation used `log(1 + N/df)`, which the tests caught as too weak:
a term appearing in *every* entry still scored log(2) ≈ 0.69, so in a query
mixing a common word with a rare one the common word dragged unrelated entries
up the ranking. The BM25 form decays to near zero at df = N while staying
strictly positive, so a query for a word that happens to appear everywhere
still returns results in a sensible order rather than nothing at all.

**Also decided:**
- All eight fields weigh the same. Boosting one would be a guess about what
  matters, and the entry that answers a query is not reliably in one field.
- Terms are OR-ed, not AND-ed. For a notebook, recall beats strict conjunction.
  Quoted `"phrases"` are the exception and act as a filter, since asking for one
  is an explicit request for exactly that.
- A trailing partial word is matched as a prefix, so results appear before the
  word is finished — unless the query ends in whitespace, which signals the word
  is complete.
- Results show *why* they matched: the field name plus a snippet windowed on the
  densest cluster of hits, with the hits marked. Fields are long paragraphs, so
  the head of the field is usually not the reason it matched.
- `tf-idf` tokenises to `tf` and `idf`, so searching either finds it.

**Cost:** the index lives in memory for the session. At 3,700 entries that is a
few megabytes, which is fine; a corpus far beyond this design point would want
lazy building or a compact postings representation.

Verified with 32 assertions against the built bundle, covering the Porter
vocabulary, tokenising, query parsing, retrieval, ranking order, idf
discrimination, phrase filtering, snippet construction, and build/query timing
at ten-year scale.

---

## ADR-015 — Native's direct Apps Script access is an accepted risk
**Date:** 2026-08-29 · **Status:** accepted · **Milestone:** 6

`getApiUrl()` sends iOS and Android traffic straight to the Apps Script URL,
which is deployed "Anyone" and verifies no token of its own. Only the web path
is checked, at the Netlify function. This stays as it is.

**Why.** The app has one user, who is also its author, and the native builds are
not being rebuilt from this codebase. Closing the gap means either putting a
verifier inside the Apps Script or routing native through the proxy — work with
no benefit to the only person affected, who has weighed it.

**What the risk actually is,** stated once so it is not misremembered: the
exposure is not "other users might see the data" — it is that the Apps Script
URL is a bearer credential. Anyone who obtains it can read and write the whole
corpus without any token. Keep it out of screenshots, issues and pasted logs.

**This does not extend to attachments.** Drive writes go through the
authenticated proxy as originally specified (ADR-016). Web is the platform under
development, and adding a second unauthenticated write path is not something
this decision licenses.

**To reverse:** add Firebase token verification inside the Apps Script
(`doGet`/`doPost` can verify a JWT against Google's public keys), or point
`getApiUrl()` at the deployed proxy on native too.

---

## ADR-016 — The keyword index ranks by concentration, not frequency
**Date:** 2026-08-29 · **Status:** accepted · **Milestone:** 7

The Index shows what the notebook keeps returning to, weighted. It reuses the
Milestone 5 search index, which needed two additions: collection-wide term
frequency, and a display spelling per stem.

**Two rankings were tried and rejected before this one.**

*Raw occurrence* — the obvious reading of "weighted by occurrence" — puts
`paper`, `read`, `work`, `notes` at the top. That is vocabulary describing what
kind of document this is, not what any of it is about, and a stopword list
cannot help because these are not stopwords.

*`df × idf`* looks principled and is quietly wrong. Because idf collapses as a
term approaches every entry, the product peaks at roughly half the corpus, so
it rewards a word for sitting at a particular frequency rather than for
mattering. Tested against a corpus with a deliberately planted theme, the top of
the list came back `interesting`, `took` — filler that happened to appear in
about half the entries, ranked *above* the actual subject. This was caught by
the tests, not by reading the code.

**What ships is collection-level TF-IDF: total occurrences × idf.** The thing
that separates a theme from filler is not how many entries contain it but how
*concentrated* it is — a theme is used repeatedly inside the entries about it,
filler is used once, everywhere. On the same test corpus the planted themes
take the top two places, the filler falls to sixth and seventh, and a word in 53
of 58 entries lands at #18 with a weight of 11 against the theme's 79.

**Also decided:**
- The number shown is plain document frequency ("in 14 entries") even though the
  weight is not. That is the fact a reader can go and check; the weight only
  orders the list and sets the bar length.
- Terms in a single entry are excluded. One mention is a detail, not a theme.
- A corpus under three entries shows nothing. With that little to compare,
  every word looks equally important and saying so is worse than saying nothing.
- Stems are for matching, not reading. The index now keeps the most frequent
  spelling actually written for each stem, so the list says `compression`, not
  `compress`. Ties go to the shorter spelling.
- Selecting a keyword filters the entry list through the URL (`/?keyword=…`)
  rather than component state, so a theme can be linked, reloaded, and reached
  from the full index page.

**Cost:** the index carries a `tf` map and a `display` map it did not need for
search. Both are small — one entry per distinct term, not per posting.

Verified with 21 assertions against the built bundle, including a synthetic
corpus built specifically to trap a naive ranking.

---

## ADR-017 — The wide breakpoint drops from 1500 to 1380
**Date:** 2026-08-29 · **Status:** accepted · **Milestone:** 7 ·
**Amends:** ADR-003

`breakpoints.xl` moves to 1380, which is where the right-hand pane appears.

**Why.** Rail (232) + a full reading measure (720) + aside (292) plus gutters
needs about 1340. At 1500 the pane could not appear on a 1440-wide laptop —
which is most laptops — so the Index would have been invisible to its own
author on the machine he uses. The three panes genuinely fit from 1380.

**Cost:** between 1380 and 1500 the centre column is narrower than
`measureWide` (980). It stays above the reading measure of 720, so lines never
get too short to read comfortably.

---

## ADR-018 — Attachments live in Drive, and Drive is the only record of them
**Date:** 2026-08-29 · **Status:** accepted · **Milestone:** 6

Files are uploaded to one Drive folder and tagged with the entry they belong to
via Drive's `appProperties`. **Nothing about attachments is written to the
sheet.**

**Rejected:** an `attachments` column holding JSON.

**Why:** it would need a manual schema change to a live sheet, and it would
create a second copy of the truth. Delete a file in Drive and the sheet would
still advertise it; the app would show an attachment that no longer exists.
With `appProperties` the file *is* the record — remove it in Drive and it is
simply gone from the entry, with nothing to reconcile.

**Cost:** one extra call to list attachments on load, and grouping by entry in
memory. Both are trivial at a few files per entry, and the call is lazy — a
notebook with no attachments never contacts Drive.

---

## ADR-019 — The proxy authorises uploads; the bytes bypass it
**Date:** 2026-08-29 · **Status:** accepted · **Milestone:** 6

`/api/drive` verifies the caller's Firebase ID token, then asks Drive to open a
**resumable upload session** and hands the browser that session URL. The browser
PUTs the file to Google directly.

**Why not stream the file through the function.** Netlify caps a function
request body at 6MB, which after base64 leaves roughly 4.5MB of real file —
useless for a paper.

**Why this still satisfies "writes only through the authenticated proxy."** The
session URL is not a credential. It is single-use, expires, and can write
exactly one file into one folder that the *proxy* chose. The browser never holds
an OAuth token, and no upload happens that the proxy did not authorise. Verified:
a caller passing its own `parents` or `appProperties` cannot override either —
both are fixed server-side.

**Other things the tests pin down:**
- Listing returns only files carrying the `friday` tag, so anything else in the
  folder is invisible to the app.
- Delete refuses any file outside the folder, any untagged file, and any unknown
  id — and *trashes* rather than purges, so a mis-click is recoverable from the
  Drive bin.
- Inline previews are capped at 3.5MB, under Netlify's response limit; anything
  larger opens in Drive.
- The access token is cached in the warm container, so a burst of calls costs one
  token exchange rather than one each.
- An expired refresh token is reported as such, naming the likely cause (an
  unpublished consent screen) rather than a bare `invalid_grant`.

**Cost:** attachments are web-only. Native would need its own upload path, and
per ADR-015 native is not being developed against this codebase.

Verified with 28 assertions against the function with Google stubbed, plus an
end-to-end pass over the real UI against a local stand-in — upload with
progress, drag and drop, image previews through the authenticated media route,
delete, and a failed upload surfacing its reason inline.

---

## ADR-020 — A past entry opens beside the editor, read-only
**Date:** 2026-12-28 · **Status:** accepted

The entry page can show another entry in a side pane while writing. It opens on
the entry before the current one, with older/newer controls and a searchable
picker. The pane's edge drags, and the width is remembered.

Which entry is showing lives in the URL (`?ref=<id>`, or `ref=list` for the
picker), so it survives a reload and a new entry moving to its own page.

**Rejected:**
- *An editable second entry* — two live editors make it easy to type into the
  wrong day. "Open" goes to the entry's own page instead.
- *An overlay below 900px* — there is no room for two columns, and covering the
  editor defeats the purpose. The control is hidden there.

**Cost:** the reference is not available on phones.

---

## ADR-021 — A new entry's first save does not change route
**Date:** 2026-12-28 · **Status:** accepted · **Amends:** ADR-011

`/entry/new` stays mounted after its first save and records the id in its own
URL (`/entry/new?id=<id>`). It moves to `/entry/<id>` on switching to read mode,
and a reload redirects there.

**Why:** replacing the route on first save remounted the editor about a second
into writing. Focus was lost, and so was anything typed during the save.

**Cost:** until then the URL is the longer form, and Delete is only offered
once the entry is on its own page.

---

## Open items (not yet decided)

- ~~**Timestamp migration**~~ — settled in ADR-013: new entries carry a local
  timestamp with offset, historical rows are deliberately left alone.
