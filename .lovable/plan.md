# AI Product Matcher

Goal: turn the catalog into an intelligent recommender. When an RFQ line item is loaded (or a user clicks "AI suggest"), Lovable AI reads the requirement + the full org catalog, returns ranked best-fit products with rationale, confidence, and matched parameters. Sales rep approves / edits / replaces before it lands in the quotation.

## Scope (Phase 1 — ship now)

1. Extend `products` schema with application-intelligence fields (industries, media, temperature/pressure/flow ranges, certifications, synonyms, preferred flag).
2. New edge function `match-products` — sends the line item + a compact catalog snapshot to Lovable AI, returns structured recommendations via tool-calling.
3. New `<ProductMatcherPanel/>` that opens from each quotation line item:
   - "AI suggest best-fit" button
   - primary + 2-3 alternates
   - confidence %, "Why this fits", matched parameters chips
   - Approve → links the product (reuses existing `LinkedProduct` flow), Edit, Compare, Dismiss
4. Bulk "AI match all lines" action in the editor toolbar (loops line items, shows results in a side drawer).
5. Catalog form updates so admins can fill the new application fields (industries, media, ranges, synonyms, preferred).
6. Seed script / "Load sample industrial dataset" button in Catalog (only visible to firm_admin) that inserts the 8 sample products from the brief for testing.
7. Low-confidence guard: if top score < 0.55, AI returns `manual_review_recommended: true` and the panel shows a warning instead of a confident pick.

## Deferred (acknowledged, schema-ready, not built)

- Learning from approvals/rejections (we'll log events in `match_feedback` table but not train on it yet)
- Inventory-aware ranking, margin optimization, competitor replacement
- Cross-sell / upsell / smart BOM
- Per-customer recommendation memory

## Data model

```text
products  (add columns)
  industries text[]          -- ["chemical","pharma","oil_gas",...]
  media text[]               -- ["acid","solvent","steam","water",...]
  moc text[]                 -- ["PTFE","PVDF","SS316",...]
  flow_min numeric, flow_max numeric, flow_unit text   -- e.g. LPM
  pressure_min numeric, pressure_max numeric, pressure_unit text
  temp_min numeric, temp_max numeric                   -- °C
  certifications text[]      -- ["ATEX","FDA","3A",...]
  synonyms text[]            -- ["AODD","diaphragm pump",...]
  preferred boolean default false
  hazardous_ok boolean
  hygienic boolean

match_feedback              -- future learning signal, write-only for now
  id, org_id, document_id, line_item_id,
  suggested_product_id, action ('approved'|'edited'|'replaced'|'dismissed'),
  confidence numeric, created_by, created_at
```

RLS: same org-scoped pattern as `products`.

## Edge function: `match-products`

Input: `{ requirement: {item_name, description, qty, unit, moc?, notes?, application_hints?}, catalog: Product[] (compact projection) }`

System prompt frames the model as a senior industrial application engineer. Forbidden: making up specs, recommending incompatible MOC, overconfident matches.

Tool schema (structured output):
```json
{
  "recommendations": [{
    "product_id": "uuid",
    "rank": 1,
    "confidence": 0.0,
    "why": "1-2 sentence rationale",
    "matched_parameters": {
      "moc": "match|partial|miss",
      "flow": "match|partial|miss|unknown",
      "media": "match|partial|miss|unknown",
      "application": "match|partial|miss"
    },
    "warnings": ["string"]
  }],
  "inferred_requirements": {
    "application": "string", "media": ["..."], "moc_hints": ["..."],
    "flow_lpm": null, "pressure_bar": null, "temp_c": null,
    "industry": "string"
  },
  "manual_review_recommended": false,
  "summary": "one line"
}
```

Model: `google/gemini-3-flash-preview` (fast, cheap, good for this size context). Fallback to `google/gemini-2.5-pro` if catalog > 200 items (bigger context).

Catalog projection sent to model is trimmed to fields above + id/name/category — never raw pricing-only or marketing fluff.

## Frontend

New files:
- `src/lib/matcher.ts` — `matchLineItem(item, catalog)` calls edge function, types
- `src/components/ProductMatcherPanel.tsx` — drop-in panel under each line item, replaces/augments existing `ProductPicker` "Link product" affordance with an "✨ AI suggest" button next to it
- `src/components/MatchDrawer.tsx` — full-quotation bulk match results, per-line approve/edit/skip
- `src/pages/Catalog.tsx` — add the new editable fields (industries multi-select, media multi-select, MOC chips, ranges, synonyms, preferred toggle) + "Load sample industrial dataset" button

Minimal edits:
- `src/components/QuotationEditor.tsx` — toolbar button "✨ AI match all"
- `src/components/ProductPicker.tsx` — show "AI suggest" alongside "Link product" when no product is linked yet

## Approval UX

Per recommendation card:
- Header: confidence pill (green ≥80%, amber 55-79%, red <55 "manual review")
- Body: product name + category + key matched chips (MOC ✓ · Flow ✓ · Media ✓)
- "Why this fits" expandable
- Actions: **Approve** (calls existing link flow, writes `match_feedback` action=approved) · **Edit before insert** · **Replace with another** · **Dismiss**

## Safety guardrails

- Prompt explicitly forbids inventing specs not present in catalog
- If model returns a product_id not in the org's catalog → drop it client-side
- Hard cap of 4 recommendations
- `manual_review_recommended` short-circuits the confident UI and shows a yellow "Have a technical engineer verify" banner
- All inserts still go through human approve click

## Build order

1. Migration: add columns to `products`, create `match_feedback` table + RLS
2. `match-products` edge function
3. `lib/matcher.ts`
4. `ProductMatcherPanel` + integrate into `ProductPicker`
5. Catalog form: new fields + sample-data seed button
6. Bulk "AI match all" drawer
7. Smoke test with the 4 RFQ test cases from the brief

Confirm and I'll start with the migration.
