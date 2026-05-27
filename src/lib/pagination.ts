// Pure pagination engine for the quotation document renderer.
//
// Given a list of measured blocks (each with a height and an optional
// `keepWithNext` flag that chains it to the following block) and the
// page geometry, return the assignment of block indices to pages.
//
// Invariants the algorithm enforces:
//   1. A block chain started by `keepWithNext=true` is never split across
//      pages — it moves to the next page as a single unit.
//   2. Page 1 reserves space for the full header; later pages reserve space
//      for the compact header. Every page reserves space for the footer.
//   3. The sum of block heights on any page never exceeds the available
//      content height for that page (header + footer subtracted).
//   4. At least one block is placed on each page (we never emit an empty
//      page just because a chain doesn't fit — it still gets pushed).

export interface PaginationBlock {
  id: string;
  keepWithNext?: boolean;
}

export interface PaginationInput {
  blocks: PaginationBlock[];
  heights: number[];
  headerFullH: number;
  headerCompactH: number;
  footerH: number;
  innerPageH: number;
  /** Safety gutter subtracted from the available content height. */
  gutter?: number;
}

export const paginate = ({
  blocks,
  heights,
  headerFullH,
  headerCompactH,
  footerH,
  innerPageH,
  gutter = 6,
}: PaginationInput): number[][] => {
  if (blocks.length === 0) return [];
  if (heights.length !== blocks.length) {
    throw new Error("paginate: heights and blocks length mismatch");
  }

  const availFor = (pageIdx: number) => {
    const headerH = pageIdx === 0 ? headerFullH : headerCompactH;
    return Math.max(50, innerPageH - headerH - footerH - gutter);
  };

  const chainHeight = (start: number) => {
    let h = 0;
    let i = start;
    while (i < blocks.length) {
      h += heights[i];
      if (!blocks[i].keepWithNext) break;
      i++;
    }
    return h;
  };

  const out: number[][] = [];
  let cur: number[] = [];
  let used = 0;
  let pageIdx = 0;
  let avail = availFor(0);

  for (let i = 0; i < blocks.length; i++) {
    const isChainStart = i === 0 || !blocks[i - 1].keepWithNext;
    const needed = isChainStart ? chainHeight(i) : heights[i];
    if (cur.length > 0 && used + needed > avail) {
      out.push(cur);
      cur = [];
      used = 0;
      pageIdx++;
      avail = availFor(pageIdx);
    }
    cur.push(i);
    used += heights[i];
  }
  if (cur.length) out.push(cur);
  return out;
};

/**
 * Verify that no chain (sequence of blocks linked by `keepWithNext`) is
 * split across two pages. Returns the offending chain start indices.
 */
export const findBrokenChains = (
  blocks: PaginationBlock[],
  pages: number[][],
): number[] => {
  const pageOf = new Map<number, number>();
  pages.forEach((p, pi) => p.forEach((bi) => pageOf.set(bi, pi)));
  const broken: number[] = [];
  for (let i = 0; i < blocks.length - 1; i++) {
    if (blocks[i].keepWithNext && pageOf.get(i) !== pageOf.get(i + 1)) {
      broken.push(i);
    }
  }
  return broken;
};

/** Returns pages whose summed block heights exceed the available area. */
export const findOverflowPages = (
  pages: number[][],
  heights: number[],
  headerFullH: number,
  headerCompactH: number,
  footerH: number,
  innerPageH: number,
  gutter = 6,
): number[] => {
  const bad: number[] = [];
  pages.forEach((p, pi) => {
    const avail = Math.max(
      50,
      innerPageH - (pi === 0 ? headerFullH : headerCompactH) - footerH - gutter,
    );
    const used = p.reduce((s, bi) => s + heights[bi], 0);
    if (used > avail) bad.push(pi);
  });
  return bad;
};
