// Single shared pagination + measurement engine.
//
// Both the live preview and the PDF export render via <QuotationPreview>,
// which delegates ALL page-splitting decisions to this hook. The hook:
//
//   1. Renders a hidden, full-width (A4 content area) measurement layer
//      that contains every block + the full/compact headers + the footer.
//   2. Measures their natural pixel heights via getBoundingClientRect.
//   3. Feeds those measurements into the pure `paginate()` algorithm from
//      ./pagination, which enforces keep-with-next chains, header/footer
//      safe zones, and per-page available content height.
//
// Because the measurement layer is always rendered at the real A4 content
// width (CONTENT_W_PX), pagination is identical regardless of whether the
// surrounding container is CSS-scaled (preview) or printed at 1:1 (PDF).
// This guarantees the on-screen preview and the exported PDF always agree
// on page count and per-page content.

import { ReactNode, useLayoutEffect, useMemo, useRef, useState } from "react";
import { paginate, PaginationBlock } from "./pagination";

export const PX_PER_MM = 3.7795275591;
export const PAGE_W_MM = 210;
export const PAGE_H_MM = 297;
export const PAGE_M_MM = 14;
export const CONTENT_W_PX = (PAGE_W_MM - 2 * PAGE_M_MM) * PX_PER_MM;
export const INNER_PAGE_H_PX = (PAGE_H_MM - 2 * PAGE_M_MM) * PX_PER_MM;

export interface DocBlock extends PaginationBlock {
  /** Rendered node for the measurement layer (and for the real page). */
  measureNode: ReactNode;
}

export interface UsePaginatedDocumentArgs {
  blocks: DocBlock[];
  headerFull: ReactNode;
  headerCompact: ReactNode;
  /** Footer node used for height reservation (page 1's footer is fine). */
  footer: ReactNode;
  /** Stable key derived from inputs — forces re-measure when content changes. */
  measureKey: string;
  /** Extra px reserved on every page (e.g. shared table thead rendered once per page). */
  extraGutterPx?: number;
  /** Per-block height delta added to the measured height (e.g. -theadH to remove the per-row thead). */
  perBlockOverhead?: (block: DocBlock, index: number) => number;
}

export interface PaginatedDocument {
  pages: number[][];
  totalPages: number;
  measured: boolean;
  /** Mount this somewhere in the tree (it's hidden). */
  measurementLayer: ReactNode;
}

export function usePaginatedDocument({
  blocks,
  headerFull,
  headerCompact,
  footer,
  measureKey,
  extraGutterPx = 0,
  perBlockOverhead,
}: UsePaginatedDocumentArgs): PaginatedDocument {
  const blockRefs = useRef<(HTMLDivElement | null)[]>([]);
  const headerFullRef = useRef<HTMLDivElement>(null);
  const headerCompactRef = useRef<HTMLDivElement>(null);
  const footerRef = useRef<HTMLDivElement>(null);

  const measureLayoutHeight = (el: HTMLElement | null) => {
    if (!el) return 0;
    // offsetHeight is intentionally used instead of getBoundingClientRect().height.
    // The live preview is CSS-scaled to fit the right pane; DOMRect heights are
    // transform-scaled there, which makes pagination think all rows fit on page 1.
    return el.offsetHeight || el.scrollHeight || el.getBoundingClientRect().height || 0;
  };

  const [heights, setHeights] = useState<number[]>([]);
  const [headerFullH, setHeaderFullH] = useState(0);
  const [headerCompactH, setHeaderCompactH] = useState(0);
  const [footerH, setFooterH] = useState(0);

  useLayoutEffect(() => {
    blockRefs.current = blockRefs.current.slice(0, blocks.length);
    const hs = blocks.map((_, i) => measureLayoutHeight(blockRefs.current[i]));
    setHeights(hs);
    setHeaderFullH(measureLayoutHeight(headerFullRef.current));
    setHeaderCompactH(measureLayoutHeight(headerCompactRef.current));
    setFooterH(measureLayoutHeight(footerRef.current));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [measureKey]);

  const measured = heights.length === blocks.length && headerFullH > 0;

  const adjustedHeights = useMemo(
    () =>
      perBlockOverhead
        ? heights.map((h, i) =>
            blocks[i] ? Math.max(0, h + perBlockOverhead(blocks[i], i)) : h,
          )
        : heights,
    [heights, blocks, perBlockOverhead],
  );

  const pages = useMemo<number[][]>(() => {
    if (!measured) return [blocks.map((_, i) => i)];
    return paginate({
      blocks,
      heights: adjustedHeights,
      headerFullH,
      headerCompactH,
      footerH,
      innerPageH: INNER_PAGE_H_PX,
      gutter: 6 + extraGutterPx,
    });
  }, [measured, blocks, adjustedHeights, headerFullH, headerCompactH, footerH, extraGutterPx]);

  const measurementLayer = (
    <div
      aria-hidden
      className="print-measurement-layer"
      style={{
        position: "absolute",
        left: "-99999px",
        top: 0,
        width: `${CONTENT_W_PX}px`,
        visibility: "hidden",
        pointerEvents: "none",
      }}
    >
      <div ref={headerFullRef}>{headerFull}</div>
      <div ref={headerCompactRef}>{headerCompact}</div>
      <div ref={footerRef}>{footer}</div>
      {blocks.map((b, i) => (
        <div
          key={`m-${b.id}`}
          ref={(el) => (blockRefs.current[i] = el)}
        >
          {b.measureNode}
        </div>
      ))}
    </div>
  );

  return { pages, totalPages: pages.length, measured, measurementLayer };
}
