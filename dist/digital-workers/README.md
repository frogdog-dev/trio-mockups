# Digital Workers parent page: HubSpot build notes

**Live URL:** www.triowfs.com/platform/digital-workers (the Timecard Auditor breadcrumb already links here; it 404s today)
**Approved version:** https://trio.frogdog.io/digital-workers-v2/ (Courtney's final edits, 11/30)
**Clean export:** https://trio.frogdog.io/dist/digital-workers/

This folder holds the page and everything it loads:
- `index.html`: the whole page, plain HTML with one `<style>` block and one script.
- `ds/`: the Trio design tokens (same files the Submission Evaluator and Workforce Is Yours pages use).
- `img/`: the Governed for Trust photo and the logos.
- `overview/`: Courtney's overview animation as code (see 3).

## 1. Template

1. Build it like the Submission Evaluator: `layouts/base.html`, a `dnd_area` with one module per section, page CSS under its own prefix (e.g. `css/dw/dw-base.css`).
2. Use the global header and footer. The `<header class="sx-gh">` and `<footer class="tw-ft">` in `index.html` are preview copies, marked `data-preview-chrome`. Drop them and their CSS.
3. The page sets Open Sans through `ds/tokens/fonts.css`. Load it the same way the SE page does.
4. Keep the title, meta description and canonical from the `<head>`.

## 2. Sections (one module each)

| # | Section | Class | Notes |
|---|---|---|---|
| 1 | Hero | `.p-hero` | Breadcrumb Platform / Digital Workers. "Browse the Catalog" button. Right side is the animated "anatomy" card (script, see 4). |
| 2 | Statement | `.p-state` | One line of copy. |
| 3 | See it work | `.p-vid` | Overview animation (see 3) and the two worker cards. |
| 4 | Not a chatbot | `.p-what` | Annotated anatomy. |
| 5 | Your team stays in control | `.p-ctl` | Tabs (script, see 4). |
| 6 | Boundaries by design | `.p-trust` | Always / Never lists on the darker blue. |
| 7 | Applied AI principles | `.p-gov` | Governed for Trust photo, link to /platform/ai-approach. |
| 8 | Lifecycle | `.p-life` | Where in the program a worker can run. |
| 9 | Closing band | `.band` | "Request a Demo" button opens the demo pop-up (see 5). |

Make the two worker cards in section 3 a repeater (name, icon, one-line job, link), so Courtney can add workers.

## 3. Overview animation

Courtney's overview animation runs as code, not as a video file. It's HTML and inline SVG drawn by script, so it stays sharp at any size. The logos inside it are SVG.

- `overview/dw-overview.js`: everything in one file, about 370 KB (React, the animation, the icons and logos). It doesn't load anything from outside.
- `overview/src/`: the source, if anything needs to change.

**Hook it up:**
1. Upload `overview/dw-overview.js` to the theme (e.g. `js/dw-overview.js`).
2. Set `OV_SRC` at the top of the page script to its URL: `{{ get_asset_url('../../js/dw-overview.js') }}`.
3. Leave the rest of the "Overview animation" block as is. It loads the file only when the section scrolls into view.

**How it behaves:**
- Plays once, 57 seconds, when it first scrolls into view.
- Our Play/Pause and Restart buttons under the frame control it.
- With reduced motion turned on, it doesn't autoplay. It shows a still frame until Play is pressed.
- It scales to the width of `.p-vid .frame` (16:9).
- The page needs Open Sans (from `ds/tokens/fonts.css`), because the animation uses it too.

**API, if you need it:** `TrioDWOverview.mount(el, { autoplay, onState })` returns `{ play, pause, toggle, restart, seek(seconds), destroy }`. `onState` gets `{ playing, time, ended }`.

**To change it:** edit `overview/src/scenes.jsx` (the scenes) or `scenes-data.js` (section timings), then run `npm install` and `npm run build` in `overview/src/`. That rewrites `overview/dw-overview.js`.

## 4. Scripts

Everything is in the one `<script>` at the bottom.
- **Hero anatomy card:** runs six sample timecards and submissions through the card, clearing or escalating each, for two rounds while it's on screen. Pauses on hover and has its own pause button. Respects reduced motion. The sample items are in the `AITEMS` array.
- **Control tabs:** an accessible tab list (arrow keys, Home and End).
- **Overview animation:** see 3.
- **Demo pop-up:** see 5.

## 5. Request a Demo pop-up

The pop-up in the export is a front-end mock: a 4-field form, then a fake calendar. Replace it with:
1. The same HubSpot form the Submission Evaluator demo uses (`45dfbfd1-ef9f-49c1-af68-82d99917eea3`, with the required State dropdown), or a copy of it if Trio wants these leads tracked separately.
2. A HubSpot meetings embed in place of the form after submit, if Trio has a digital-worker demo calendar.

If there's no calendar, change the pop-up lead line ("you'll go straight to the calendar") to the SE wording ("We'll reply within one business day to schedule").

## 6. Links

All links are already absolute:
- Catalog: www.triowfs.com/platform/digital-workers/catalog (the URL this package assumes; see 7)
- Timecard Auditor: www.triowfs.com/platform/digital-workers/timecard-auditor
- Submission Evaluator: www.triowfs.com/platform/digital-workers/submission-evaluator
- Applied AI: www.triowfs.com/platform/ai-approach

## 7. Still open with Courtney

1. The catalog URL. This package uses `/platform/digital-workers/catalog`.
2. Which form and calendar the demo pop-up should use (see 5).
