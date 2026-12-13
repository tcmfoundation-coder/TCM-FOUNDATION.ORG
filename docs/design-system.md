# TCM Foundation — Design System

Source of truth for tokens defined in `apps/web/src/app/globals.css`. Reference
this doc instead of re-deriving conventions per page.

## Color

Brand purple scale (`brand-50`…`brand-950`), derived from the exact color in
the client-supplied vector logo (`apps/web/public/brand/tcm-logo-purple.svg`):
`#83398a` at 500.

| Token | Hex | Typical use |
|---|---|---|
| `brand-50`/`100` | `#faf4fb` / `#f3e6f5` | Subtle tinted backgrounds |
| `brand-600` | `#94399d` | Primary button background |
| `brand-700` | `#782e7f` | Text-on-white links/accents (8.4:1) |
| `brand-900` | `#471b4b` | Strong accents |
| `brand-950` / `plum` | `#2e1231` | Footer + dark sections (16.8:1 with white text) |

Neutrals use Tailwind's built-in `stone` palette directly — no custom neutral
tokens, to avoid duplicating what Tailwind already provides well.

Semantic: `success` `#15803d`, `warning` `#a16207`, `error` `#b91c1c` — each
≥4.5:1 against white. Never the only signal for a state (always paired with
an icon or text label, not color alone).

`error` carries two darker steps, `error-700` `#991818` and `error-800` `#8a1414`, for
the hover and press of `Button variant="danger"` — the same 600/700/800 shape the brand
ramp uses for `primary`. They exist because those two shades were written into
`button.tsx` as `hover:bg-[#991818] active:bg-[#8a1414]`: the only raw hex in the whole
component tree, and the reason a global re-tune of the error colour would have left the
destructive button behind. `--color-brand-secondary` (`#4b4b4b`) is deleted — nothing in
`apps/web/src` or in this document ever referenced it, and a token with no consumer reads
as a sanctioned colour that no one chose.

## Typography

- **Display/heading font**: Fraunces (variable serif, `--font-display`) — editorial, premium, not ornate.
- **Body font**: Geist Sans (`--font-sans`) — already wired in `layout.tsx`.

| Role | Classes |
|---|---|
| Display | `font-display text-5xl md:text-7xl font-medium tracking-tight` |
| H1 | `font-display text-4xl md:text-5xl font-medium tracking-tight` |
| H2 | `font-display text-3xl md:text-4xl font-medium tracking-tight` |
| H3 | `font-display text-2xl md:text-3xl font-medium` |
| H4 | `font-display text-xl md:text-2xl font-medium` |
| Body Large | `font-sans text-lg leading-relaxed` |
| Body | `font-sans text-base leading-relaxed` |
| Small | `font-sans text-sm` |
| Caption | `font-sans text-xs uppercase tracking-wide text-stone-500` |
| Data tick | `font-sans text-[11px] tabular-nums text-stone-400/500` |

Use these combinations as-is; don't redefine per page.

`Data tick` is the only sub-`text-xs` text in the product and is confined to chart
furniture: axis dates, the delta chip, and the hover tooltip in
`admin/charts/trend-chart.tsx` / `growth-wave.tsx`. At `text-xs` those labels collide
across a four-across tile at 1024px, which is a layout failure rather than a density
choice, and the same series is already published as text (`<ul className="sr-only">`) so
nothing is readable *only* at 11px. Anywhere that is prose, a control, or a message —
including a `<kbd>` hint and a filename under the media picker — the floor is `text-xs`;
those two were `text-[10px]` and are now `text-xs`.

## Spacing / Grid

Tailwind's default spacing scale.

**Public pages** (`src/app/(site)`): one reading container per page —
`mx-auto max-w-6xl px-6 py-16 md:py-24`, narrowed to `max-w-3xl` for article-
length prose. Don't introduce a second public container convention.

**Authenticated workspace** (`src/app/admin`): deliberately **not** width-capped.
`AdminChrome` supplies the padding (`px-4 py-6 sm:px-6 lg:px-8`) and the content
region fills the space left by the sidebar, because an admin screen is a working
surface, not an article: tables, tile grids and charts are meant to spread across
1280→2560px. A `max-w-*` belongs on an individual block that needs a measure — a
form column, a paragraph, a dialog — and never on a page wrapper. The rule to
apply: *if the element is something you read, cap it; if it is something you
work through, let it fill.*

Responsive grids are built from the content up, so wide screens get more columns
rather than a wider margin: KPI tiles `sm:2 lg:4 2xl:5`, quick-access tiles
`sm:2 lg:3 2xl:4`, trend tiles `sm:2 xl:4`.

## Radius and elevation

One radius in the interface: **`rounded-sm` (4px)** for every control, card,
input, dialog and menu. `rounded-full` is reserved for genuinely round things —
avatars and the status dots in the Accounts legend. Editorial imagery on the public
site keeps `rounded-2xl`, which is a photo treatment rather than a UI radius. Chart
marks are the one sub-scale: columns in `TrendChart` use `rounded-[2px]`, because a
30-day series at four columns is ~6px wide per day and 4px rounds it into a lozenge.
No `rounded-md`/`rounded-lg`/`rounded-xl` in new work.

Three elevation tiers, defined once in `globals.css` and used as
`shadow-card` / `shadow-raised` / `shadow-overlay`. No component uses a raw
Tailwind shadow utility.

The active row in the admin rail is not elevation, and used to be written as if it
were: `shadow-[inset_2px_0_0_0_…]` — a raw shadow utility holding a 2px bar. It is now
a `before:` pseudo-element (`before:absolute before:inset-y-1 before:left-0
before:w-0.5 before:bg-brand-600`) on the already-`relative` link, which is laid out of
flow, so it cannot shift the label the way a `border-l-2` would. The rule to keep: the
three tiers describe how far a *surface* floats, and nothing else borrows the property.

| Tier | For | Examples |
|---|---|---|
| `shadow-card` | a resting surface in the page flow | KPI cards, table containers, the admin welcome panel, quick-access tiles |
| `shadow-raised` | a surface that lifts temporarily out of the page | profile popover, mobile nav dropdown, sticky bar, skip-link chip, login panel, the hover state of a clickable card |
| `shadow-overlay` | a surface that floats above a dismissed page | dialogs, the mobile admin drawer, toasts |

## Admin shell

`AdminChrome` owns the frame (sidebar, header, scrolling content region, mobile
drawer state, sidebar collapse). Two invariants hold because of it:

- `AdminChrome` renders the only `<main>` and the only page-level padding, so
  admin pages return plain `<div>`s — never their own `<main>`, viewport-height
  centring, or `px-*`/`py-*` page padding.
- `AdminHeader` renders the page's single `<h1>` from the navigation table, so a
  page section is an `<h2>` (`SectionHeading`) or lower. `app/admin/(authenticated)/mfa-setup`
  used to add its own `<h1>` ("Set Up Two-Factor Authentication") on top of the header's
  ("Two-Factor Setup"): the workspace showed two titles for one screen. Screens that are
  not rail destinations still get their title from the table — `EXTRA_PAGES` exists for
  exactly that.
  The one exception is `app/admin/error.tsx` and `app/admin/not-found.tsx`. A boundary
  replaces the whole page subtree, and `app/admin/layout.tsx` renders the chrome only when
  it resolved a session, so the same boundary must read correctly with a sidebar and header
  present *and* alone on a sign-in session. It therefore keeps its own `<h1>` — an error
  state whose only heading is an `<h2>` under a section title named "Bogus" would be worse
  than the duplicate. Nothing else under `/admin` may add an `<h1>`.
- The trail above that `<h1>` is passed `singleLine`. The bar is a fixed `h-16 shrink-0`
  row, and at 390px a two-segment trail wrapped inside it: the crumb sat at `top=-6`
  against a header box of `0..64`, so the first segment was cut off by its own bar.
  Below `sm` only the root and the current page survive and the current one truncates —
  the section name is repeated by the `<h1>`, so nothing is lost. `Breadcrumbs` still
  wraps by default: public detail pages trail an arbitrary title ("Downloadable
  Materials › <a 90-character heading>"), and ellipsising *that* would hide what the
  visitor is reading.
- The content region scrolls without a visible bar (`[scrollbar-width:none]` plus
  the WebKit rule). Because the layout is `h-screen overflow-hidden`, this region is
  the *only* scroller in the workspace, so its native bar sat at the right edge
  beneath a fixed header — where it reads as decoration rather than the page
  scrollbar people look for. Wheel, trackpad, keyboard and the skip link still move
  it, and the 15px returns to the content.

- The sidebar collapses to a 5rem icon rail on desktop (`lg+`). Collapsing is a
  real width change: 16rem becomes 5rem, so the workspace gains 11rem. The
  preference is a cookie, `tcm-admin-rail`, named once in `src/lib/admin-rail.ts`:
  `AdminChrome` writes it on toggle and `app/admin/layout.tsx` reads it with
  `cookies()` and passes it in as the initial state, so the *server* renders the
  rail already at its saved width. Anything the browser applies after hydration —
  `localStorage` plus a class, an inline script on `<html>`,
  `useSyncExternalStore` — paints 16rem first and then shoves the workspace 11rem
  sideways, which is a layout shift on every load.
- That constant is in `src/lib/admin-rail.ts`, not in `admin-chrome.tsx`, because
  a Server Component cannot import a *value* from a `"use client"` module: it gets
  a client reference, so `RAIL_COLLAPSED_COOKIE` arrives as `undefined` and the
  server's cookie lookup silently misses while the cookie is plainly present in
  the request. The failure is invisible — no error, no lint, just the wrong width
  on first paint.
  Below `lg` the sidebar is always a full-width drawer with labels; the collapse
  control is hidden because there is nothing on screen to collapse.
- An icon-only rail still names every stop twice: an `sr-only` label for the
  accessible name, plus a hover **and** focus flyout rendered as a sibling of the
  sidebar (inside the aside, the drawer's `translate` makes it a containing block
  and the flyout would be clipped). The flyout is measured from the sidebar's own
  right edge, not the item's, so it clears the rail instead of covering it; the
  rail hides its own scrollbar at `lg` while collapsed, where 15px would take a
  fifth of the column and push every icon off centre.
- Navigation destinations come from one table, `src/lib/admin-nav.ts`. The
  sidebar renders it, `sectionsForRoles()` feeds the header quick-jump, and
  `canOpenSection()` decides whether a dashboard card may link out at all. Adding
  a route in that table makes it appear in all three; nothing may keep a second
  copy of the nav list or a per-page role array.
- The header quick-jump searches admin *sections*, not records: the API's
  `/search` covers published public content only, and there is no cross-entity
  admin search endpoint. Likewise there is no notification store, so the shell has
  no bell — a control that opens an empty panel is worse than no control.
- `buttonStyles()` concatenates, it does not merge: `bg-brand-600 text-white` from
  the default `primary` variant survives a later `text-stone-600` in the same
  string, because for same-specificity utilities the generated stylesheet's order
  decides, not the order in `class`. So a rail item is *not* a styled button — it
  carries its own class list. Every other `buttonStyles()` call passes an explicit
  `variant`; the one that relied on the default painted all 25 nav items solid
  purple and made the active row indistinguishable from the rest.
- A closed mobile drawer is `invisible`, not merely `-translate-x-full`. A
  translated panel still holds focus, so 23 links and a close button sat in the tab
  order off the left edge of the screen; `visibility: hidden` removes them and
  `lg:visible` returns the rail at desktop widths. `visibility` is in the
  transition list so the slide-out still plays. Escape closes it and focus returns
  to the trigger.
- The quick-jump input claims Escape and closes the palette. Left alone, Chromium
  spends the first Escape inside a `type="search"` field clearing the text, so a
  palette with something typed in it needs two presses — the opposite of what a
  command palette is for.

## Data visualisation

Charts are hand-rolled SVG/CSS — no chart library, so there is no second styling
system to keep aligned with these tokens. Two components, both in
`src/components/admin/charts`, and both render only fields present in
`GET /dashboard/analytics`: no series is drawn from a constant.

- **`TrendChart`** plots a 30-day daily count as one column per day, not a
  connected line. A daily count is discrete, so column height encodes it directly;
  a polyline invites reading shape out of a series that is mostly zeros, and
  stretching one to the card width turned a single quiet day into a spike. Each
  day keeps a faint `bg-stone-100` track behind its `bg-brand-600` fill so an
  inactive period still shows a complete timeline rather than a flat line that
  looks like a chart which failed to draw. Hovering a column raises it to
  `brand-700` and shows a `date · count` readout. The card states the period total,
  the peak day and how many days were active as text, and repeats the non-zero
  series in an `sr-only` list, so the trend is never picture-only.
- **`GrowthWave`** is the one curved chart, on the Accounts card, and it plots a
  *cumulative* total. `trends.userGrowth` is accounts **created per day**, so
  drawing it raw beside a headline of "3 total accounts" shows twenty-seven zeros
  and a spike; accumulating the same numbers answers what the card asks and lands
  on the headline figure at the right edge. The y-domain is the series' own
  min..max rather than zero-to-max, because at three accounts a zero baseline pins
  a truthful curve to the bottom of the plot where it reads as a chart that failed
  to draw. Both bounds are printed as text
  (`+3 added · 0 to 3 total`), so the shape is never the only carrier of the
  number, and the Active/Deactivated split stays as a dot legend instead of a bar.
  Control points are clamped to each segment's own range so a smooth curve cannot
  overshoot into a peak the data doesn't contain, and every stroke carries
  `vector-effect: non-scaling-stroke` because the stretched viewBox would
  otherwise turn a 2px line into a wedge.

Neither invents a shape at the empty end of the scale: an all-zero `TrendChart`
period is labelled "No activity in the last 30 days" and a level `GrowthWave`
"No new accounts in the last 30 days" — facts about the data, not a flat line
implying one.

Both charts are client components now, which is what made their dates a problem:
`toLocaleDateString(undefined, …)` resolves that `undefined` from the host's ICU
default, and the two passes disagree — the Node process renders `14 Nov`, Chromium
renders `Nov 14`, and React discards the server tree when the texts differ. So every
chart label goes through `charts/date-labels.ts`, which pins the locale to `en-GB`
and the timezone to UTC. Any formatting added to these cards later belongs there too;
while the charts were server-only the divergence was invisible, so the convention is
worth keeping deliberately rather than reverting to the ambient default.

## Motion

Tokens in `globals.css` (`:root`), with the Tailwind `@theme inline` bridge exposing
the easings as `ease-soft` / `ease-enter`:

- `--motion-fast: 140ms` — colour and small-state changes (button hover/press, nav
  underline, row tint).
- `--motion-base: 200ms` — the default for anything a pointer causes.
- `--motion-slow: 340ms` — only for things that arrive or leave: reveals, pop-ins.
- `--reveal-distance: 14px` — the single travel distance used by every scroll reveal.

Components name these in class strings — `duration-(--motion-fast)`,
`duration-(--motion-base)` — rather than writing `duration-150`/`duration-200`, and
`@theme inline` sets `--default-transition-duration: var(--motion-fast)` so the bare
`transition`/`transition-colors` utilities take the same value instead of Tailwind's
stock 150ms. Before this, 33 sites timed themselves against literals: the delivered hover,
row-tint and nav transitions measured 0.15s in the browser while the scale above said
140ms, so the documented rhythm and the shipped rhythm disagreed and no rule in the scale
was reachable by a component. Literal durations are the thing to avoid even when they
happen to match a token, because they are the only kind of drift a re-tune cannot find.

The one deliberate sub-scale value is `.tcm-magnetic[data-magnet="active"]`'s
`transition-duration: 90ms`. A magnetic control tracks the pointer *inside* the control,
so anything at hover length reads as lag rather than as attraction; it is faster than
`--motion-fast` on purpose and does not extend the scale.

No animation library. Everything below is CSS plus `IntersectionObserver`,
`requestAnimationFrame` and delegated listeners, reusing dependencies already
installed.

**Reduced motion has three independent guards**, because one of them failing must
not leave content invisible or moving:

1. the global `prefers-reduced-motion: reduce` block in `globals.css` neutralises
   every transition/animation;
2. the reveal and magnetic hooks check the media query and refuse to arm;
3. the reveal's *pending* state is explicitly overridden to `opacity: 1;
   transform: none` under reduced motion, so a component that forgets to ask cannot
   hide content.

### Sticky headers shrink without moving the page

`§3` asks for a nav that shrinks on scroll and `§9` forbids content jumping. Those
conflict for any in-flow element: an in-flow sticky bar's height *is* layout, so
animating it shifts every block below by the difference at the threshold.

- Public site: `.tcm-header-shell` is the sticky element and keeps a constant height;
  `.tcm-header-bar` is absolutely positioned inside it, so its height animates out of
  flow. The shell is `pointer-events: none` and the bar sets it back to `auto` —
  otherwise a transparent band at the top of every page would silently swallow clicks
  on whatever scrolled under it.
- Admin workspace: the header is a flex sibling of the scrolling region, not an
  overlay, so there is nothing to shrink without reflowing the content column. It
  gains `box-shadow: var(--shadow-raised)` instead. Frosting it would mean a
  `backdrop-filter` over a region it does not overlap.
- Both are driven by `useScrolledMarker`, which writes `data-scrolled` straight to the
  node inside a rAF-coalesced passive scroll listener. Scrolling changes no React
  state, so the navigation, its active-link logic and the page never re-render.
- Where `backdrop-filter` is unsupported the bar falls back to solid `#ffffff` via
  `@supports not (…)`. A translucent bar with no blur fails contrast over imagery.

### Reveals are armed after paint, never in markup

`Reveal` / `RevealGroup` (`components/ui/reveal.tsx`) set `data-reveal(-group)="pending"`
in a `useLayoutEffect`. Consequences, all deliberate:

- server HTML contains no reveal attribute, so with JavaScript disabled or before the
  bundle arrives the content is simply visible;
- an element already inside the viewport on first render is never armed — the heading
  you land on does not fade in under your eyes;
- the observer disconnects on first intersection and the state attribute is *removed*
  ~800ms later, which is what makes a reveal happen once and stops the reveal's easing
  and stagger delay governing that element's later hover states.

`RevealGroup` targets direct children with `:nth-child()` delays (45ms steps, capped at
six), so a 6-up grid needs one observer and no wrapper element per card. It accepts
`as="ul"` because two of the grids are real lists whose children are `<li>`.

### Magnetic buttons are opt-in and pointer-only

`Magnetic` transforms a wrapper `<span>`, never the control, so the button keeps its own
hover/active/focus styling and the whole hit area moves together. Listeners attach only
when `(hover: hover) and (pointer: fine)` and the motion preference allows it — a control
that follows a finger is a control that misfires. Applied to primary asks only
(header Donate, hero CTA, Get Involved Donate, the admin "Add …" button) and never to a
destructive one; `will-change` is set only while the pointer is inside.

### One dropdown implementation

`Menu` / `MenuItem` (`components/ui/menu.tsx`) is now the only menu in the app; the
hand-rolled popover in `admin-header.tsx` was removed rather than left beside it. Trigger
carries `aria-haspopup="menu"` + `aria-expanded`, the panel is `role="menu"`, items are
`role="menuitem"` with `tabindex="-1"`: arrows/Home/End move between items, Tab closes and
lets focus leave the menu, Escape closes and refocuses the trigger, `pointerdown` outside
closes. Item height reaches 44px on touch via `max-md:min-h-11`.

### Loading and arrival

- `Skeleton` draws a static block with one highlight swept across it on a transform,
  replacing `animate-pulse`. Under reduced motion the sweep stops and the block stays a
  flat shape — a skeleton must not need animation to be legible.
- Skeletons are laid out to the geometry of what replaces them: `LoadingTable` uses the
  loaded table's cell padding and `shadow-card`, and the admin `loading.tsx` boundaries
  mirror the dashboard's and the list pages' header/table blocks. Header height is declared
  (`HEAD_GEOM`, `h-10 px-4 py-2.5`) rather than inherited from content: a sort button is an
  inline-flex sitting on the baseline, so its line box measures 20px against a plain
  12px placeholder bar, and the header row grew 33px → 40px when data arrived, moving every
  body row with it. One constant for both trees is what makes the swap measurable at Δ0.
- Toasts enter with `tcm-toast-in` and carry a 4px rule in the variant colour, so success,
  warning and error are distinguishable without relying on the icon or the hue alone.
- `BackToTop` appears after ~0.8 of a viewport of scrolling in the content region it
  watches (`source`), not the window — in the admin the window never moves. It sits
  bottom-**left** there because the toast stack owns bottom-right, and the public
  instance lifts above the cookie banner with `body:has([data-cookie-banner])`. That
  selector is deliberately structural: the banner is mounted from the root layout, so it
  is on the admin surfaces as well, and the control clears it without either component
  having to know about the other.
- `AnchorScroll` is one delegated `click` listener on `document`, not
  `html { scroll-behavior: smooth }`. A global rule would also animate the router's
  scroll-to-top on every route change. Opt out per link with `data-no-smooth` (the skip
  links do: a skip link that glides is a skip link that delays).
- It is registered on the **capture** phase, which is not a style choice. The header
  Donate is a Next `<Link>`, and the router's own handler runs at the React root —
  earlier in bubble order than anything listening on `document`. Attached in the bubble
  phase, `event.defaultPrevented` was already `true` by the time the intercept looked,
  so it skipped precisely the links it exists for: the router refetched the current
  route for a hash-only change and jumped instantly, while a plain `<a href="#…">`
  glided. Capture runs before every handler on the page, so the same-document case is
  claimed here and the router never sees the click.
- The landing offset is `html { scroll-padding-top: 5.5rem }` and nothing else. A
  per-section `scroll-mt-*` on top of it would stack, and each section would need to
  know the header's shrunk height. Focus after a skip-link jump lands on the target
  region via `tabIndex={-1}`, so a keyboard user is inside the page, not still on the
  link.

### The segmented code field verifies itself

`OtpInput` is six real inputs rather than one field painted to look segmented, because
advancing focus, walking back, splitting a paste and correcting a single digit all need to
know which box the caret is in. Only the **first** box carries
`autocomplete="one-time-code"`: iOS writes an SMS code into the tagged field and password
managers write all six digits at once, so tagging every box invites a manager to put
`123456` into each of them. `inputDigit` spreads whatever arrives across the row, which is
also how letters and punctuation are refused without a `keydown` handler that would block
IME and dead keys too.

- A completed row schedules verification ~250ms later instead of firing on the keystroke.
  A code corrected across two or three boxes then costs **one** attempt, not one per digit
  — the backend locks the account after five failures and the network after ten in five
  minutes, so a duplicate is not free.
- The page says almost nothing until it has something to say. One heading, one line of
  description, six boxes, one escape link; a state's copy appears only in that state and is
  one short sentence — "Invalid or expired code. Try again." The slow-request line is a
  **timer** at 4s, not a permanent caption, and there is no progress bar at all: nothing
  knows how far along the request is, and a fabricated percentage is a number that merely
  moves. The request is awaited to the end either way, because a client-side timeout on a
  state-changing auth POST would declare failure on a request the server may already have
  completed.
- Success is the server's verdict, never a client assertion. `router.refresh()` on the
  current route is what finishes the navigation — this page redirects once a session exists
  — and which dashboard arrives is `/roles/me`'s answer, not a role read in the browser.
- Rejection shakes on `transform` only, so no box moves the row, and the checkmark declares
  `pathLength=1` so both strokes draw on a normalised 0→1 dash instead of a measured
  circumference. Reduced motion collapses the drawing in CSS and deliberately **not** the
  confirmation hold: that 850ms is reading time, and shortening it would take the answer
  away from the people who asked for less movement.

### Verified in a browser, not by the build

Every motion rule above was measured in Chromium at 1440px and 390px, and five things
about this stack turned out to be unknowable any other way — each produced a false result
before it was understood:

- **Origin matters.** `next dev` answers `403` for `/_next/*` on a Host it does not
  recognise, so the suite runs against `http://localhost:3000`. On
  `http://127.0.0.1:3000` the document still renders — the server HTML and the Tailwind
  classes are identical — while no bundle loads and nothing hydrates. No reveal arms, no
  magnetic wrapper moves, no anchor glides; a run that does not know this reports working
  components as broken.
- **Buffered interception cannot show `loading.tsx`.** Holding a response in order to
  inspect it (Playwright's `route()`) withholds the streamed *shell* as well, which is the
  only moment a route skeleton exists. Making the loading state observable means splitting
  the stream: release the bytes up to the last visible placeholder block, pause, then
  release the rest. Static assets pass through untouched, so the styles measured
  downstream are the delivered ones.
- **The delivered stylesheet is the contract.** Prefixed declarations are read by the
  browser that receives them after minification, not the ones in the source: Lightning CSS
  collapses a `backdrop-filter` pair to the *later* declaration, so `-webkit-` first and
  unprefixed last is the only ordering that keeps the blur in Chromium.
- **A timer armed during an event closes over the render before it.** The auto-verify call
  read `slots` from state instead of the code handed to it, so it fired against a render
  where the sixth box was still empty and returned early — every single time. `tsc`,
  `eslint` and 17 unit tests on the pure digit buffer all passed, because the bug is not in
  the buffer and not in the types. The browser reported it as `0 requests`, which no
  assertion about copy, contrast or box width would ever have surfaced.
- **Where a rule is applied is measurable, which selector-reading is not.** The public
  header shrinks at `data-scrolled` while its shell keeps a constant height; the admin
  header is a flex sibling that cannot shrink without reflowing the content column, so it
  answers with `box-shadow` instead. `offsetTop` before and after the threshold is what
  proves the difference rather than asserts it.

The focus floor at `globals.css:156` exists because of browser testing in the other
direction: a link that forgot its own `focus-visible:*` utilities fell back to the UA's
1px `auto`, which vanished against the brand mark. It is written with `:where()` so it
contributes zero specificity and any utility on the element still wins.

## Icons

- **UI icons**: `lucide-react` — one consistent outline set (search, menu,
  chevrons, arrow, calendar, map-pin, phone, mail, user, heart, book, play,
  external-link). Never emoji as a UI icon.
- **Social brand icons**: `react-icons/fa6` (Font Awesome 6 Brands) —
  official recognizable marks (Facebook, Instagram, LinkedIn, YouTube, X,
  TikTok), not lucide's generic outlines. (Simple Icons' React package was
  tried first but doesn't ship a LinkedIn mark in the installed version —
  Font Awesome 6 has the full set in one consistent style, so it's the
  single source for every social icon rather than mixing two sets.)
