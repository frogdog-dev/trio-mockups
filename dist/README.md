# dist/ — production finals for HubSpot conversion

Cleaned exports of the approved Trio concept pages, generated from `_unified/` with all review-only chrome removed (concept chooser nav, "design draft" banner, Atarim script, and dead CSS). Real Trio nav/footer + content preserved.

## Pages
- `home/`, `mi/` (Market Intelligence), `digital-worker/`, `applied-ai/` (AI Approach), `timecard-auditor/` (approved 2026-10-02, FAQ updated 10/5), `displacement/` (The Workforce Is Yours, approved 2026-10-02; self-contained, its own `ds/` styles, see its README), `brand/` (internal reference), `agency-partnerships/` (Agency Experience, see its README), `digital-workers/` (Digital Workers parent page, approved 2026-11-30, see its README), `digital-worker-catalog/` (Digital Worker Catalog, approved 2026-11-30, see its README)

## Notes for the HubSpot pass
- Internal cross-links are relative (`../mi/`, `../home/`) — remap to real URLs on import.
- External nav links already point to `https://www.triowfs.com/...`.
- MI persona photos are real (`mi/assets/persona-*.jpg`); MI product image at `mi/assets/mi-ui-live.png`.
- Shared styles/JS: `assets/css/site.css`, `assets/js/site.js`.
