# Digital Worker Catalog: HubSpot build notes

**Live URL:** www.triowfs.com/platform/digital-workers/catalog (confirm with Courtney)
**Approved version:** https://trio.frogdog.io/digital-worker-catalog/ (Courtney's final edits, 11/30)
**Clean export:** https://trio.frogdog.io/dist/digital-worker-catalog/

This folder holds the page and everything it loads:
- `index.html`: the whole page, plain HTML with one `<style>` block and one script.
- `ds/`: the Trio design tokens (same as the parent page).
- `img/`: the two worker screenshots (Timecard Auditor, Submission Evaluator wide card) and the logos.

## 1. Template

Same setup as the Digital Workers parent page: `layouts/base.html`, global header and footer (drop the `data-preview-chrome` copies), page CSS under its own prefix, and keep the title, meta description and canonical.

## 2. Sections

| # | Section | Class | Notes |
|---|---|---|---|
| 1 | Hero | `.c-hero` | Breadcrumb Platform / Digital Workers / Catalog. Search box. |
| 2 | Catalog | `.c-body` | Worker cards, built by the script from the `WORKERS` list. "Request a Worker" card under the list. |
| 3 | Closing band | `.band` | "Request a Demo" links to www.triowfs.com/request-a-demo. |

## 3. Worker cards: make them editable

The cards come from the `WORKERS` array at the top of the script. Each worker has:

| Field | Example |
|---|---|
| id | timecard-auditor |
| name | Timecard Auditor |
| stages | work, pay (from: intake, source, onboard, work, pay) |
| status | production or development |
| href | the worker's page |
| shot / shotAlt | screenshot and its alt text |
| icon | SVG path |
| job | one-line description |
| checks | list of what it checks |
| escalates | who it escalates to |
| proof | short proof line |
| kw | hidden search keywords |

Turn this into a module repeater (or a HubDB table) and print it into the script as JSON, so Courtney can add workers without code. The script handles the rest.

## 4. Filters

The stage strip, the filter rail and the mobile Filters button ship `hidden`. With two workers there's nothing to filter, so leave them hidden. The markup and script are ready for when the list grows. The Status filter hides itself until there are both production and development workers. Search works now.

## 5. Request a Worker pop-up

The pop-up is a front-end mock. Build one HubSpot form:

| Label | Property | Type | Options | Required |
|---|---|---|---|---|
| Where it happens | *new* | dropdown | Requisitions & intake / Sourcing & submittals / Onboarding & credentialing / Time & attendance / Billing & payroll | yes |
| Describe the task | *new* | multi-line | placeholder: e.g. Checking every extension request against the original contract terms | yes |
| Work email | email | email | placeholder: you@yourhealthsystem.org | yes |

1. Check for existing contact properties first.
2. Submit button: "Send suggestion".
3. After submit, show the thank-you that's in the page: "Thanks, It's Logged." / "Your suggestion goes straight to the team planning the next workers."
4. The script pre-selects "Where it happens" from the stage the visitor is filtering by. Keep that if the form allows it.

## 6. Links

Already absolute: the parent page (www.triowfs.com/platform/digital-workers), Timecard Auditor, Submission Evaluator, Request a Demo.

## 7. Still open with Courtney

1. The catalog URL.
2. Who gets the Request a Worker submissions (notification email).
