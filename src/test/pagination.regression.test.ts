import { describe, it, expect } from "vitest";
import {
  paginate,
  findBrokenChains,
  findOverflowPages,
  PaginationBlock,
} from "@/lib/pagination";
import { Quotation } from "@/lib/quotation";
import {
  sampleSmallQuote,
  sampleLongQuote,
  sampleCategoryEdgeQuote,
  sampleTotalsAtBoundaryQuote,
} from "./fixtures/sampleQuotations";

// Replica of the block list QuotationPreview builds, paired with synthetic
// heights tuned to match what the real DOM measurement layer reports for
// the styles defined in QuotationPreview.tsx. The heights are deliberately
// rounded up so any regression in the algorithm shows up as a real overflow.
const HEIGHTS = {
  clientSubject: 110,
  categoryRow: 28,
  itemRow: 44,
  itemRowWithDesc: 64,
  totals: 90,
  commercial: 110,
  notes: 70,
};

const GEOM = {
  innerPageH: 1057,
  headerFullH: 140,
  headerCompactH: 40,
  footerH: 56,
};

type Built = { blocks: PaginationBlock[]; heights: number[]; meta: Record<string, number> };

const buildBlocks = (q: Quotation): Built => {
  const blocks: PaginationBlock[] = [];
  const heights: number[] = [];
  const meta: Record<string, number> = {};

  blocks.push({ id: "client-subject", keepWithNext: q.items.length > 0 });
  heights.push(HEIGHTS.clientSubject);

  let lastGroup: string | undefined;
  q.items.forEach((it, i) => {
    const g = it.group || "Items";
    if (q.layout.show_category_headers !== false && g !== lastGroup) {
      blocks.push({ id: `cat-${g}-${i}`, keepWithNext: true });
      heights.push(HEIGHTS.categoryRow);
      lastGroup = g;
    }
    blocks.push({ id: `it-${it.id}`, keepWithNext: false });
    heights.push(it.description ? HEIGHTS.itemRowWithDesc : HEIGHTS.itemRow);
  });

  // Glue the last item row to totals (matches QuotationPreview behaviour).
  if (q.items.length > 0) {
    blocks[blocks.length - 1].keepWithNext = true;
  }
  meta.totalsIdx = blocks.length;
  blocks.push({ id: "totals" });
  heights.push(HEIGHTS.totals);

  // Optional tail blocks.
  blocks.push({ id: "commercial" });
  heights.push(HEIGHTS.commercial);
  blocks.push({ id: "notes" });
  heights.push(HEIGHTS.notes);

  return { blocks, heights, meta };
};

const runChecks = (built: Built) => {
  const pages = paginate({ ...GEOM, ...built });
  return {
    pages,
    broken: findBrokenChains(built.blocks, pages),
    overflow: findOverflowPages(
      pages,
      built.heights,
      GEOM.headerFullH,
      GEOM.headerCompactH,
      GEOM.footerH,
      GEOM.innerPageH,
    ),
  };
};

const expectClean = (built: Built, label: string) => {
  const r = runChecks(built);
  expect(r.broken, `${label}: broken keep-with-next chains`).toEqual([]);
  expect(r.overflow, `${label}: pages exceeding available height`).toEqual([]);
  // Totals must always sit on the same page as the last item row.
  const lastItemIdx = built.meta.totalsIdx - 1;
  const totalsIdx = built.meta.totalsIdx;
  const pageOf = (bi: number) => r.pages.findIndex((p) => p.includes(bi));
  expect(pageOf(totalsIdx), `${label}: totals page`).toBe(pageOf(lastItemIdx));
  return r;
};

describe("pagination regression — sample quotations", () => {
  it("small quote fits on a single page with no broken chains", () => {
    const built = buildBlocks(sampleSmallQuote());
    const r = expectClean(built, "small");
    expect(r.pages.length).toBe(1);
  });

  it("long multi-category quote paginates without isolating headings or splitting totals", () => {
    const built = buildBlocks(sampleLongQuote());
    const r = expectClean(built, "long");
    expect(r.pages.length).toBeGreaterThan(1);

    // No page may start with a category header that is the last block on that page.
    r.pages.forEach((page, pi) => {
      page.forEach((bi, posOnPage) => {
        const id = built.blocks[bi].id;
        if (id.startsWith("cat-")) {
          const isLastOnPage = posOnPage === page.length - 1;
          expect(isLastOnPage, `page ${pi + 1} ends with orphan category header ${id}`).toBe(false);
        }
      });
    });
  });

  it("category change near a page boundary keeps header with first item of group", () => {
    const built = buildBlocks(sampleCategoryEdgeQuote());
    const r = expectClean(built, "category-edge");

    // Find every category header block and confirm the next block lives on the same page.
    built.blocks.forEach((b, i) => {
      if (!b.id.startsWith("cat-")) return;
      const headerPage = r.pages.findIndex((p) => p.includes(i));
      const nextPage = r.pages.findIndex((p) => p.includes(i + 1));
      expect(headerPage, `category header ${b.id} separated from its first item`).toBe(nextPage);
    });
  });

  it("totals stay attached even when items fill exactly to the page boundary", () => {
    const built = buildBlocks(sampleTotalsAtBoundaryQuote());
    expectClean(built, "totals-boundary");
  });
});
