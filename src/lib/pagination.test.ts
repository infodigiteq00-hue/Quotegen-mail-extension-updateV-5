import { describe, it, expect } from "vitest";
import {
  paginate,
  findBrokenChains,
  findOverflowPages,
  PaginationBlock,
} from "@/lib/pagination";

// Page geometry approximating the live A4 renderer (in CSS pixels):
//   inner page area ~ 1057px, header full ~ 140px, header compact ~ 40px,
//   footer ~ 50px. These mirror the values produced by the real DOM
//   measurement layer closely enough for algorithmic regression tests.
const GEOM = {
  innerPageH: 1057,
  headerFullH: 140,
  headerCompactH: 40,
  footerH: 50,
};

const blk = (id: string, keepWithNext = false): PaginationBlock => ({ id, keepWithNext });

describe("paginate (pure algorithm)", () => {
  it("returns a single page when everything fits", () => {
    const blocks = [blk("a"), blk("b"), blk("c")];
    const pages = paginate({ ...GEOM, blocks, heights: [100, 200, 150] });
    expect(pages).toEqual([[0, 1, 2]]);
  });

  it("splits onto multiple pages when content exceeds one page", () => {
    const blocks = Array.from({ length: 12 }, (_, i) => blk(`b${i}`));
    const heights = Array(12).fill(120); // 1440 total > one page available
    const pages = paginate({ ...GEOM, blocks, heights });
    expect(pages.length).toBeGreaterThan(1);
    expect(pages.flat()).toEqual(blocks.map((_, i) => i));
    expect(findOverflowPages(pages, heights, GEOM.headerFullH, GEOM.headerCompactH, GEOM.footerH, GEOM.innerPageH)).toEqual([]);
  });

  it("never splits a keep-with-next chain across pages (no isolated headings)", () => {
    // Block 0 fills most of page 1; blocks 1+2 form a chain (category header + first item).
    const blocks = [blk("filler"), blk("cat-header", true), blk("first-item")];
    // filler chosen so cat-header alone would still fit but the chain would not.
    const heights = [800, 40, 90];
    const pages = paginate({ ...GEOM, blocks, heights });
    expect(findBrokenChains(blocks, pages)).toEqual([]);
    // Chain should land together on page 2.
    const pageOfHeader = pages.findIndex((p) => p.includes(1));
    const pageOfItem = pages.findIndex((p) => p.includes(2));
    expect(pageOfHeader).toBe(pageOfItem);
  });

  it("keeps the totals block attached to the last item row", () => {
    // Last item is flagged keepWithNext so totals can't drift to a fresh page alone.
    const blocks = [
      ...Array.from({ length: 9 }, (_, i) => blk(`item-${i}`)),
      blk("last-item", true),
      blk("totals"),
    ];
    const heights = [...Array(9).fill(95), 95, 80];
    const pages = paginate({ ...GEOM, blocks, heights });
    const lastItemIdx = 9;
    const totalsIdx = 10;
    const lastItemPage = pages.findIndex((p) => p.includes(lastItemIdx));
    const totalsPage = pages.findIndex((p) => p.includes(totalsIdx));
    expect(totalsPage).toBe(lastItemPage);
    expect(findBrokenChains(blocks, pages)).toEqual([]);
  });

  it("respects per-page available height (no header/footer overlap)", () => {
    const blocks = Array.from({ length: 30 }, (_, i) => blk(`b${i}`));
    const heights = Array(30).fill(85);
    const pages = paginate({ ...GEOM, blocks, heights });
    const overflow = findOverflowPages(
      pages,
      heights,
      GEOM.headerFullH,
      GEOM.headerCompactH,
      GEOM.footerH,
      GEOM.innerPageH,
    );
    expect(overflow).toEqual([]);
  });

  it("first page reserves more space than later pages (full vs compact header)", () => {
    const blocks = Array.from({ length: 20 }, (_, i) => blk(`b${i}`));
    const heights = Array(20).fill(100);
    const pages = paginate({ ...GEOM, blocks, heights });
    // Page 0 should host fewer rows than page 1 because of the bigger header.
    expect(pages[0].length).toBeLessThan(pages[1].length);
  });

  it("does not crash when a single chain is taller than one page (oversize content)", () => {
    // A chain whose total height exceeds one page available area cannot be
    // kept together by any algorithm — we just verify the renderer degrades
    // gracefully: every block is emitted exactly once and no page is empty.
    const chain = [
      blk("c0", true),
      blk("c1", true),
      blk("c2", true),
      blk("c3", true),
      blk("c4"),
    ];
    const blocks = [blk("intro"), ...chain];
    const heights = [60, 300, 300, 300, 300, 300];
    const pages = paginate({ ...GEOM, blocks, heights });
    expect(pages.flat().sort((a, b) => a - b)).toEqual([0, 1, 2, 3, 4, 5]);
    pages.forEach((p) => expect(p.length).toBeGreaterThan(0));
  });


  it("returns an empty pages array for no blocks", () => {
    expect(paginate({ ...GEOM, blocks: [], heights: [] })).toEqual([]);
  });

  it("throws when heights and blocks lengths disagree", () => {
    expect(() => paginate({ ...GEOM, blocks: [blk("a")], heights: [] })).toThrow();
  });
});
