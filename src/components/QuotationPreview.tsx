import { Fragment, ReactNode, useMemo, useRef, useState, useLayoutEffect, useCallback } from "react";
import { Quotation, QuotationItem, computeTotals, currencySymbol, lineTotal } from "@/lib/quotation";
import { BrandingSettings, DEFAULT_BRANDING } from "@/lib/branding";
import {
  usePaginatedDocument,
  DocBlock,
  PAGE_W_MM,
  PAGE_H_MM,
  PAGE_M_MM,
  PX_PER_MM,
} from "@/lib/usePaginatedDocument";


// Back-compat: accept either a minimal brand triple or a full BrandingSettings.
export type PreviewBrand = BrandingSettings | { company: string; tagline: string; address: string };

interface Props {
  q: Quotation;
  brand: PreviewBrand;
  docTitle?: string;
}

const IMAGE_SIZES = {
  small: { px: 64, cls: "h-16 w-16", colW: "w-20" },
  medium: { px: 96, cls: "h-24 w-24", colW: "w-28" },
  large: { px: 144, cls: "h-36 w-36", colW: "w-40" },
} as const;

const CONTENT_W_PX = (PAGE_W_MM - 2 * PAGE_M_MM) * PX_PER_MM;


const toBranding = (b: PreviewBrand): BrandingSettings => ({
  ...DEFAULT_BRANDING,
  ...(b as Partial<BrandingSettings>),
});

type Block = {
  id: string;
  kind: "item" | "other";
  // For "other": the rendered node. For "item": the <tr> row only.
  node: ReactNode;
  keepWithNext?: boolean;
};

export const QuotationPreview = ({ q, brand, docTitle }: Props) => {
  const B = toBranding(brand);
  const totals = computeTotals(q);
  const sym = currencySymbol(q.currency);
  const docLabel = docTitle || "Quotation";
  const dt = docLabel.toLowerCase();
  const recipientLabel =
    dt.includes("purchase order") ? "Vendor"
    : dt.includes("work order") ? "Contractor"
    : dt.includes("delivery") || dt.includes("dispatch") ? "Ship To"
    : dt.includes("invoice") ? "Bill To"
    : "Quotation To";
  const showValidity = dt.includes("quotation") || dt.includes("proforma");
  const fmt = (n: number) =>
    n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const layout = q.layout || {};
  const showCatHeaders = layout.show_category_headers !== false;
  const autoHide = layout.auto_hide_empty !== false;
  const hidden = new Set(layout.hidden_columns || []);
  const imgSize = IMAGE_SIZES[layout.image_size || "small"];
  const customCols = q.custom_columns || [];
  const labelOverrides = layout.column_labels || {};

  const HEADER_BG = B.table_colors.header;
  const ACCENT = B.table_colors.accent;
  const ROW_BG = B.table_colors.row;

  // ---------- Group ordering ----------
  const seen: string[] = [];
  q.items.forEach((it) => {
    const g = it.group || "Items";
    if (!seen.includes(g)) seen.push(g);
  });
  const savedGroups = (layout.group_order || []).filter((g) => seen.includes(g));
  const order: string[] = [...savedGroups, ...seen.filter((g) => !savedGroups.includes(g))];
  const items = [...q.items].sort(
    (a, b) => order.indexOf(a.group || "Items") - order.indexOf(b.group || "Items"),
  );

  const hasAny = (pred: (it: QuotationItem) => boolean) => q.items.some(pred);
  const nonEmpty = {
    image: hasAny((it) => !!(it.linked?.show_image && it.linked.image_url)),
    moc: hasAny((it) => !!it.moc?.trim()),
    qty: hasAny((it) => (it.qty ?? 0) !== 0),
    unit: hasAny((it) => !!it.unit?.trim()),
    rate: hasAny((it) => (it.unit_price ?? 0) !== 0),
    discount: hasAny((it) => (it.discount ?? 0) !== 0),
  };
  const splitDescription = !nonEmpty.image;
  const customNonEmpty = (key: string) =>
    hasAny((it) => {
      const v = it.custom?.[key];
      return v !== undefined && v !== null && String(v).trim() !== "" && v !== 0;
    });

  type Col = {
    id: string;
    label: string;
    w?: string;
    render: (it: QuotationItem, i: number) => ReactNode;
    align?: "right" | "left";
    alwaysShow?: boolean;
  };
  const allCols: Col[] = [
    {
      id: "item",
      label: labelOverrides["item"] || "Item",
      alwaysShow: true,
      render: (it) => {
        const linked = it.linked;
        const showSuggestion = !!linked;
        const showClientRef = showSuggestion && it.keep_client_reference;
        const displayName = showSuggestion ? (linked!.name || it.item_name) : it.item_name;
        const displayDesc = showSuggestion && linked!.show_description ? (linked!.description || "") : it.description;
        return (
          <>
            {showClientRef && (
              <div className="mb-1.5 pb-1.5 border-b border-dashed border-neutral-300">
                <div className="text-[9px] uppercase tracking-wider text-neutral-500 font-semibold">Client Requested</div>
                <div className="text-neutral-700">{it.item_name}</div>
                {it.description && <div className="text-[10px] text-neutral-500 font-normal mt-0.5">{it.description}</div>}
              </div>
            )}
            {showSuggestion && showClientRef && (
              <div className="text-[9px] uppercase tracking-wider font-semibold mb-0.5" style={{ color: ACCENT }}>Our Suggestion</div>
            )}
            <div className="font-medium">{displayName}</div>
            {!splitDescription && displayDesc && (
              <div className="text-[10px] text-neutral-600 font-normal mt-0.5 leading-snug">{displayDesc}</div>
            )}
          </>
        );
      },
    },
    ...(splitDescription
      ? [{
          id: "description",
          label: labelOverrides["description"] || "Description",
          render: (it: QuotationItem) => {
            const linked = it.linked;
            const desc = linked && linked.show_description ? (linked.description || "") : it.description;
            return desc ? <span className="text-neutral-700 leading-snug">{desc}</span> : null;
          },
        } as Col]
      : []),
    {
      id: "image",
      label: labelOverrides["image"] || "Image",
      w: imgSize.colW,
      render: (it) =>
        it.linked?.show_image && it.linked.image_url ? (
          <img src={it.linked.image_url} alt="" className={`${imgSize.cls} object-cover rounded border border-neutral-200`} />
        ) : null,
    },
    { id: "moc", label: labelOverrides["moc"] || "MOC", render: (it) => <span className="font-mono text-[10px]">{it.moc}</span> },
    { id: "qty", label: labelOverrides["qty"] || "Qty", w: "w-12", align: "right", render: (it) => it.qty },
    { id: "unit", label: labelOverrides["unit"] || "Unit", w: "w-12", render: (it) => <span className="text-neutral-600">{it.unit}</span> },
    {
      id: "rate",
      label: labelOverrides["rate"] || "Rate",
      w: "w-20",
      align: "right",
      render: (it) => <span className="font-mono">{it.linked && it.linked.show_price === false ? "—" : fmt(it.unit_price)}</span>,
    },
    { id: "discount", label: labelOverrides["discount"] || "Disc", w: "w-16", align: "right", render: (it) => {
      const d = it.discount || 0;
      if (!d) return <span className="font-mono">—</span>;
      return <span className="font-mono">{it.discount_type === "amount" ? `${sym}${fmt(d)}` : `${d}%`}</span>;
    } },
    ...customCols.map<Col>((c) => ({
      id: `custom:${c.key}`,
      label: c.label,
      render: (it) => <span className="text-neutral-700">{String(it.custom?.[c.key] ?? "")}</span>,
    })),
  ];

  const visibleCols = allCols.filter((c) => {
    if (hidden.has(c.id)) return false;
    if (c.alwaysShow) return true;
    if (c.id === "description")
      return splitDescription && hasAny((it) => {
        const desc = it.linked && it.linked.show_description ? (it.linked.description || "") : it.description;
        return !!desc?.trim();
      });
    if (!autoHide) return true;
    if (c.id === "image") return nonEmpty.image;
    if (c.id === "moc") return nonEmpty.moc;
    if (c.id === "qty") return nonEmpty.qty;
    if (c.id === "unit") return nonEmpty.unit;
    if (c.id === "rate") return nonEmpty.rate;
    if (c.id === "discount") return nonEmpty.discount;
    if (c.id.startsWith("custom:")) return customNonEmpty(c.id.slice(7));
    return true;
  });
  const colOrder = layout.column_order || [];
  visibleCols.sort((a, b) => {
    const ia = colOrder.indexOf(a.id);
    const ib = colOrder.indexOf(b.id);
    if (ia === -1 && ib === -1) return 0;
    if (ia === -1) return 1;
    if (ib === -1) return -1;
    return ia - ib;
  });

  const colCount = visibleCols.length + 2;

  // ---------- Header / Footer renderers ----------
  const logoSizePx = Math.round((B.logo_size_mm || 28) * PX_PER_MM);
  const logoEl = B.logo_url && (B.header_type === "image" || B.header_type === "hybrid" || B.header_type === "text") ? (
    <img src={B.logo_url} alt="logo" style={{ height: logoSizePx, width: "auto", maxWidth: logoSizePx * 2.5, objectFit: "contain" }} />
  ) : null;

  const contactLine = [B.email, B.phone, B.website].filter(Boolean).join(" · ");

  const CompanyBlock = (
    <div className={B.logo_alignment === "center" ? "text-center" : B.logo_alignment === "right" ? "text-right" : ""}>
      {B.header_type !== "image" && (
        <div className="text-[28px] font-serif leading-none">{B.company || "Your Company"}</div>
      )}
      {B.show_tagline && B.tagline && B.header_type !== "image" && (
        <div className="text-xs text-neutral-500 mt-1.5">{B.tagline}</div>
      )}
      {B.address && (
        <div className="text-[10px] text-neutral-500 mt-3 max-w-[70mm] leading-snug">{B.address}</div>
      )}
      {contactLine && (
        <div className="text-[10px] text-neutral-500 mt-1 leading-snug">{contactLine}</div>
      )}
      {B.gst && <div className="text-[10px] text-neutral-500 mt-1">GST: {B.gst}</div>}
    </div>
  );

  const MetaBlock = (
    <div className="text-right">
      <div className="text-[10px] uppercase tracking-[0.2em] text-neutral-500">{docTitle || "Quotation"}</div>
      {B.show_quote_number && <div className="text-2xl font-mono mt-1">{q.quote_no}</div>}
      <div className="text-[10px] text-neutral-500 mt-1">Date: {q.date}</div>
      {B.show_validity && showValidity && q.valid_until && (
        <div className="text-[10px] text-neutral-500">Valid Until: {q.valid_until}</div>
      )}
    </div>
  );

  const renderFullHeader = () => {
    if (B.header_layout === "centered") {
      return (
        <div className="pb-4 border-b-2 text-center" style={{ borderColor: HEADER_BG }}>
          {logoEl && <div className="flex justify-center mb-3">{logoEl}</div>}
          {CompanyBlock}
          <div className="mt-3 flex justify-center">{MetaBlock}</div>
        </div>
      );
    }
    if (B.header_layout === "stacked") {
      return (
        <div className="pb-4 border-b-2" style={{ borderColor: HEADER_BG }}>
          {logoEl && (
            <div className={`mb-3 flex ${B.logo_alignment === "center" ? "justify-center" : B.logo_alignment === "right" ? "justify-end" : "justify-start"}`}>
              {logoEl}
            </div>
          )}
          <div className="flex items-start justify-between">
            {CompanyBlock}
            {MetaBlock}
          </div>
        </div>
      );
    }
    const left =
      B.header_layout === "details-right" ? MetaBlock : (
        <div className="flex items-start gap-4">
          {logoEl && B.logo_alignment === "left" && <div>{logoEl}</div>}
          {CompanyBlock}
          {logoEl && B.logo_alignment === "center" && <div>{logoEl}</div>}
        </div>
      );
    const right =
      B.header_layout === "details-right" ? (
        <div className="flex items-start gap-4">
          {CompanyBlock}
          {logoEl && <div>{logoEl}</div>}
        </div>
      ) : (
        MetaBlock
      );
    return (
      <div className="flex items-start justify-between pb-4 border-b-2" style={{ borderColor: HEADER_BG }}>
        {left}
        {right}
      </div>
    );
  };

  const renderCompactHeader = () => (
    <div className="flex items-center justify-between pb-2 mb-2 border-b" style={{ borderColor: HEADER_BG }}>
      <div className="flex items-center gap-2">
        {logoEl && <img src={B.logo_url!} alt="" style={{ height: Math.min(28, logoSizePx * 0.6), width: "auto", objectFit: "contain" }} />}
        <div className="text-[12px] font-semibold text-neutral-700">{B.company || "Your Company"}</div>
      </div>
      <div className="text-[10px] font-mono text-neutral-500">{q.quote_no}</div>
    </div>
  );

  const renderFooter = (pageNum: number, totalPages: number) => {
    const pageLabel =
      B.page_number_style === "x-of-y" ? `${pageNum} / ${totalPages}` :
      B.page_number_style === "simple" ? `${pageNum}` :
      `Page ${pageNum} of ${totalPages}`;
    return (
      <div className="mt-3">
        {B.footer_type !== "none" && (
          <div
            className={`pt-3 text-[10px] text-neutral-500 text-center ${B.footer_divider ? "border-t" : ""}`}
            style={B.footer_divider ? { borderColor: "#e5e7eb" } : undefined}
          >
            {B.footer_text ? (
              <pre className="whitespace-pre-wrap font-sans">{B.footer_text}</pre>
            ) : (
              <>This quotation is valid for 30 days from the date of issue · {B.company}</>
            )}
          </div>
        )}
        {B.page_numbering_enabled && (
          <div
            className={`mt-1 text-[10px] text-neutral-400 ${
              B.page_number_position === "bottom-right"
                ? "text-right"
                : B.page_number_position === "bottom-center"
                  ? "text-center"
                  : "text-center"
            }`}
          >
            {pageLabel}
          </div>
        )}
      </div>
    );
  };

  // ---------- Build content blocks (excluding header & footer) ----------
  const ClientSubjectBlock = (
    <div className="grid grid-cols-2 gap-6 mt-4 mb-4">
      <div>
        <div className="text-[10px] uppercase tracking-wider text-neutral-500 mb-1.5">{recipientLabel}</div>
        <div className="text-sm font-semibold">{q.client.company_name || "—"}</div>
        <div className="text-xs text-neutral-700 mt-0.5">Attn: {q.client.contact_person || "—"}</div>
        {q.client.address && <div className="text-[11px] text-neutral-600 mt-1 leading-snug">{q.client.address}</div>}
        <div className="text-[11px] text-neutral-600 mt-1">
          {q.client.email}
          {q.client.email && q.client.phone ? " · " : ""}
          {q.client.phone}
        </div>
      </div>
      <div>
        <div className="text-[10px] uppercase tracking-wider text-neutral-500 mb-1.5">Subject</div>
        <div className="text-sm font-medium leading-snug">{q.subject || docLabel}</div>
      </div>
    </div>
  );

  // Items table head — used inside each page's items section AND wraps each row
  // during measurement so per-row height is realistic.
  const ItemsTableHead = (
    <thead>
      <tr className="text-left" style={{ background: HEADER_BG, color: "white" }}>
        <th className="px-2 py-2 w-8 text-center">#</th>
        {visibleCols.map((c) => (
          <th key={c.id} className={`px-2 py-2 ${c.w || ""} ${c.align === "right" ? "text-right" : ""}`}>
            {c.label}
          </th>
        ))}
        <th className="px-2 py-2 text-right w-24">Amount</th>
      </tr>
    </thead>
  );

  const renderItemRow = (it: QuotationItem, index1: number) => (
    <tr className="border-b border-neutral-200 align-top" style={it.highlight ? { background: "#fff7d6" } : undefined}>
      <td className="px-2 py-2 text-center text-neutral-500">{index1}</td>
      {visibleCols.map((c) => (
        <td key={c.id} className={`px-2 py-2 ${c.align === "right" ? "text-right" : ""}`}>
          {c.render(it, index1 - 1)}
        </td>
      ))}
      <td className="px-2 py-2 text-right font-mono font-semibold">{sym}{fmt(lineTotal(it))}</td>
    </tr>
  );

  const renderCategoryRow = (g: string) => (
    <tr>
      <td
        colSpan={colCount}
        className="px-3 py-1.5 text-[10px] uppercase tracking-[0.18em] font-bold border-y"
        style={{ background: ROW_BG, color: ACCENT, borderColor: ACCENT + "55" }}
      >
        {g}
      </td>
    </tr>
  );

  // Build item blocks. node is JUST the <tr> for items (no surrounding table) —
  // the page renderer wraps consecutive item rows in a single <table><thead/>.
  // The measurement layer wraps every item row individually in its own table
  // (slight over-measure on subsequent rows is acceptable — keeps us safe).
  // Minimum items we try to keep glued to a new category header.
  // If at least this many items can't fit on the current page, the whole
  // chain (header + first MIN_ITEMS items) is pushed to the next page.
  // If the category has fewer items than MIN_ITEMS, all of them chain.
  const MIN_ITEMS_WITH_CATEGORY = 3;
  const itemBlocks: Block[] = [];
  let lastGroup: string | undefined;
  // Pre-compute item counts per consecutive group so we know chain length.
  const groupRemaining: number[] = new Array(items.length).fill(0);
  for (let i = items.length - 1; i >= 0; i--) {
    const g = items[i].group || "Items";
    const nextG = i + 1 < items.length ? items[i + 1].group || "Items" : null;
    groupRemaining[i] = g === nextG ? groupRemaining[i + 1] + 1 : 1;
  }
  items.forEach((it, i) => {
    const g = it.group || "Items";
    const isNewGroup = g !== lastGroup;
    if (showCatHeaders && isNewGroup) {
      itemBlocks.push({
        id: `cat-${g}-${i}`,
        kind: "item",
        keepWithNext: true, // chain header into the next N items below
        node: renderCategoryRow(g),
      });
      lastGroup = g;
    }
    // How many items remain in this group starting at i (inclusive)?
    const remainingInGroup = groupRemaining[i];
    // Position within the group's first chain (1-indexed): item #1, #2, ...
    const posInGroup = remainingInGroup === 0
      ? 1
      : (items.slice(0, i).filter((x, j) => (x.group || "Items") === g && (j === 0 || (items[j - 1].group || "Items") !== g || true)).length, 0);
    // Simpler: count how many items of this group precede i.
    let precedingInGroup = 0;
    for (let j = i - 1; j >= 0 && (items[j].group || "Items") === g; j--) precedingInGroup++;
    const indexInGroup = precedingInGroup; // 0-based
    const groupSize = precedingInGroup + remainingInGroup;
    const chainLen = Math.min(MIN_ITEMS_WITH_CATEGORY, groupSize);
    // Chain the first (chainLen - 1) items of the group with the next block,
    // so that header + chainLen items all stay together as one unit.
    const isInOpeningChain = indexInGroup < chainLen - 1;
    itemBlocks.push({
      id: `it-${it.id}`,
      kind: "item",
      keepWithNext: isInOpeningChain ? true : undefined,
      node: renderItemRow(it, i + 1),
    });
  });

  if (q.items.length === 0) {
    itemBlocks.push({
      id: "empty",
      kind: "item",
      node: (
        <tr><td colSpan={colCount} className="text-center py-8 text-neutral-400">No items</td></tr>
      ),
    });
  }

  const TotalsBlock: Block = {
    id: "totals",
    kind: "other",
    node: (
      <div className="flex justify-end mt-3">
        <div className="w-72 text-[11px]">
          <div className="flex justify-between py-1"><span className="text-neutral-600">Subtotal</span><span className="font-mono">{sym}{fmt(totals.subtotal)}</span></div>
          <div className="flex justify-between py-1"><span className="text-neutral-600">Tax ({q.tax_percent}%)</span><span className="font-mono">{sym}{fmt(totals.tax)}</span></div>
          <div className="flex justify-between py-2 mt-1 border-t-2 text-sm font-semibold" style={{ borderColor: HEADER_BG }}>
            <span>Grand Total</span><span className="font-mono">{sym}{fmt(totals.grand)}</span>
          </div>
        </div>
      </div>
    ),
  };

  const commercialEntries = (
    [
      ["Payment", q.terms.payment_terms],
      ["Delivery", q.terms.delivery_terms],
      ["Timeline", q.terms.delivery_timeline],
      ["Shipping", q.terms.shipping_terms],
      ["Incoterms", q.terms.incoterms],
    ] as const
  ).filter(([, v]) => v);

  const CommercialBlock: Block | null = commercialEntries.length
    ? {
        id: "commercial",
        kind: "other",
        node: (
          <div className="mt-5 grid grid-cols-2 gap-x-8 gap-y-2 text-[11px]">
            <div className="col-span-2 text-[10px] uppercase tracking-wider text-neutral-500 mb-1">Commercial Terms</div>
            {commercialEntries.map(([k, v]) => (
              <div key={k} className="flex gap-2">
                <span className="text-neutral-500 w-20 shrink-0">{k}:</span>
                <span>{v}</span>
              </div>
            ))}
          </div>
        ),
      }
    : null;

  const productNotes = q.items
    .map((it, idx) => {
      if (!it.linked) return null;
      const parts: { label: string; value: string }[] = [];
      if (it.linked.show_delivery && it.linked.delivery_timeline) parts.push({ label: "Delivery", value: it.linked.delivery_timeline });
      if (it.linked.show_terms && it.linked.specific_terms) parts.push({ label: "T&C", value: it.linked.specific_terms });
      if (parts.length === 0) return null;
      return { idx: idx + 1, name: it.linked.name || it.item_name, parts };
    })
    .filter(Boolean) as { idx: number; name: string; parts: { label: string; value: string }[] }[];

  const ProductNotesBlock: Block | null = productNotes.length
    ? {
        id: "product-notes",
        kind: "other",
        node: (
          <div className="mt-5 text-[11px]">
            <div className="text-[10px] uppercase tracking-wider text-neutral-500 mb-1.5">Product-specific Delivery & Terms</div>
            <ul className="space-y-1 text-neutral-700">
              {productNotes.map((n) => (
                <li key={n.idx} className="leading-snug">
                  <span className="font-semibold">#{n.idx} {n.name}:</span>{" "}
                  {n.parts.map((p, i) => (
                    <span key={i}>{i > 0 && " · "}<span className="text-neutral-500">{p.label}:</span> {p.value}</span>
                  ))}
                </li>
              ))}
            </ul>
          </div>
        ),
      }
    : null;

  const NotesBlock: Block | null = q.notes.length
    ? {
        id: "notes",
        kind: "other",
        node: (
          <div className="mt-5 text-[11px]">
            <div className="text-[10px] uppercase tracking-wider text-neutral-500 mb-1.5">Notes</div>
            <ul className="list-disc pl-4 space-y-0.5 text-neutral-700">
              {q.notes.map((n, i) => <li key={i}>{n}</li>)}
            </ul>
          </div>
        ),
      }
    : null;

  const TermsBlock: Block | null =
    B.terms_usage === "auto" && B.standard_terms?.trim()
      ? {
          id: "terms",
          kind: "other",
          node: (
            <div className="mt-5 text-[11px]">
              <div className="text-[10px] uppercase tracking-wider text-neutral-500 mb-1.5">Terms & Conditions</div>
              <pre className="whitespace-pre-wrap font-sans text-neutral-700 leading-snug">{B.standard_terms}</pre>
            </div>
          ),
        }
      : null;

  const CustomNotesBlock: Block | null = B.custom_notes?.trim()
    ? {
        id: "custom-notes",
        kind: "other",
        node: (
          <div className="mt-5 text-[11px]">
            <div className="text-[10px] uppercase tracking-wider text-neutral-500 mb-1.5">Additional Notes</div>
            <pre className="whitespace-pre-wrap font-sans text-neutral-700 leading-snug">{B.custom_notes}</pre>
          </div>
        ),
      }
    : null;

  const BankBlock: Block | null =
    B.bank_usage === "auto" && (B.bank_name || B.bank_account_number)
      ? {
          id: "bank",
          kind: "other",
          node: (
            <div className="mt-5 text-[11px]">
              <div className="text-[10px] uppercase tracking-wider text-neutral-500 mb-1.5">Bank Details</div>
              <div className="grid grid-cols-2 gap-x-8 gap-y-1 text-neutral-700">
                {B.bank_name && <div><span className="text-neutral-500">Bank:</span> {B.bank_name}</div>}
                {B.bank_account_name && <div><span className="text-neutral-500">Account Name:</span> {B.bank_account_name}</div>}
                {B.bank_account_number && <div><span className="text-neutral-500">A/C No:</span> {B.bank_account_number}</div>}
                {B.bank_ifsc && <div><span className="text-neutral-500">IFSC/SWIFT:</span> {B.bank_ifsc}</div>}
                {B.bank_branch && <div><span className="text-neutral-500">Branch:</span> {B.bank_branch}</div>}
                {B.bank_upi && <div><span className="text-neutral-500">UPI:</span> {B.bank_upi}</div>}
              </div>
            </div>
          ),
        }
      : null;

  // Reserve totals near final items: pair last item with totals (keepWithNext)
  // so we never end up with all items on one page and only totals on the next.
  if (itemBlocks.length > 0) {
    itemBlocks[itemBlocks.length - 1] = {
      ...itemBlocks[itemBlocks.length - 1],
      keepWithNext: true,
    };
  }

  const blocks: Block[] = [
    { id: "client-subject", kind: "other", node: ClientSubjectBlock, keepWithNext: itemBlocks.length > 0 },
    ...itemBlocks,
    TotalsBlock,
    CommercialBlock,
    ProductNotesBlock,
    NotesBlock,
    TermsBlock,
    CustomNotesBlock,
    BankBlock,
  ].filter(Boolean) as Block[];

  // ---------- Measurement node builder ----------
  // For item rows, wrap each row in its own <table>+<thead> so column widths
  // and padding match real rendering. Extra <thead> height is a safe over-
  // estimate that prevents page overflow.
  // Measure the items <thead> height once. We render every item block wrapped
  // in its own table+thead during measurement so per-row column widths match
  // reality. But the REAL render only shows one thead per page (shared table),
  // so we:
  //   1) subtract theadH from each item-block's measured height, and
  //   2) reserve theadH once per page via extraGutterPx.
  // This eliminates the 20+ phantom theads that were inflating pagination.
  const theadProbeRef = useRef<HTMLTableElement>(null);
  const [theadH, setTheadH] = useState(0);
  useLayoutEffect(() => {
    const el = theadProbeRef.current?.querySelector("thead");
    if (el) setTheadH(el.offsetHeight || el.scrollHeight || el.getBoundingClientRect().height);
  }, []);

  const measureNodeFor = (b: Block): ReactNode =>
    b.kind === "item" ? (
      <table className="w-full text-[11px] border-collapse">
        {ItemsTableHead}
        <tbody>{b.node}</tbody>
      </table>
    ) : (
      b.node
    );

  // Convert local Block[] -> DocBlock[] for the shared engine.
  const docBlocks: DocBlock[] = blocks.map((b) => ({
    id: b.id,
    keepWithNext: b.keepWithNext,
    measureNode: measureNodeFor(b),
  }));

  const fullHeaderNode = renderFullHeader();
  const compactHeaderNode = renderCompactHeader();
  // Footer height depends on page count, but we only need a representative
  // height for reservation — use page 1's footer as the reference.
  const footerSampleNode = renderFooter(1, 1);

  const measureKey = useMemo(
    () => docBlocks.map((b) => b.id).join("|") + "::" + JSON.stringify({ q, B }),
    [docBlocks, q, B],
  );

  const perBlockOverhead = useCallback(
    (b: DocBlock) => (b.id.startsWith("it-") || b.id.startsWith("cat-") ? -theadH : 0),
    [theadH],
  );

  // ---- Shared pagination + measurement engine (single source of truth) ----
  const { pages, totalPages, measurementLayer } = usePaginatedDocument({
    blocks: docBlocks,
    headerFull: fullHeaderNode,
    headerCompact: compactHeaderNode,
    footer: footerSampleNode,
    measureKey,
    extraGutterPx: theadH,
    perBlockOverhead,
  });

  // ---------- Render ----------
  // Group blockIdxs so consecutive "item" blocks render inside ONE shared table.
  const renderPageBlocks = (blockIdxs: number[]) => {
    const out: ReactNode[] = [];
    let itemRun: number[] = [];
    const flushItems = () => {
      if (itemRun.length === 0) return;
      out.push(
        <table key={`tbl-${itemRun[0]}`} className="w-full text-[11px] border-collapse">
          {ItemsTableHead}
          <tbody>
            {itemRun.map((bi) => (
              <Fragment key={blocks[bi].id}>{blocks[bi].node}</Fragment>
            ))}
          </tbody>
        </table>,
      );
      itemRun = [];
    };
    blockIdxs.forEach((bi) => {
      if (blocks[bi].kind === "item") {
        itemRun.push(bi);
      } else {
        flushItems();
        out.push(<Fragment key={blocks[bi].id}>{blocks[bi].node}</Fragment>);
      }
    });
    flushItems();
    return out;
  };

  const Page = ({ blockIdxs, pageIdx }: { blockIdxs: number[]; pageIdx: number }) => (
    <div
      className="print-area bg-white text-[#0a0f1f] mx-auto relative"
      style={{
        width: `${PAGE_W_MM}mm`,
        height: `${PAGE_H_MM}mm`,
        padding: `${PAGE_M_MM}mm`,
        boxSizing: "border-box",
        overflow: "hidden",
        marginBottom: pageIdx < totalPages - 1 ? "20px" : 0,
        pageBreakAfter: pageIdx < totalPages - 1 ? "always" : "auto",
        breakAfter: pageIdx < totalPages - 1 ? "page" : "auto",
      }}
    >
      {/* Decorative inset frame in brand header color */}
      <div
        aria-hidden
        className="pointer-events-none absolute"
        style={{
          top: "6mm",
          left: "6mm",
          right: "6mm",
          bottom: "6mm",
          border: `1pt solid ${HEADER_BG}`,
          borderRadius: "3pt",
          zIndex: 1,
        }}
      />


      {B.watermark_enabled && B.watermark_url && (
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 flex items-center justify-center"
          style={{ zIndex: 0 }}
        >
          <img
            src={B.watermark_url}
            alt=""
            style={{
              opacity: (B.watermark_opacity ?? 10) / 100,
              width: `${B.watermark_size ?? 80}%`,
              maxWidth: "80%",
              objectFit: "contain",
            }}
          />
        </div>
      )}
      <div className="relative h-full flex flex-col" style={{ zIndex: 1 }}>
        <div className="shrink-0">{pageIdx === 0 ? fullHeaderNode : compactHeaderNode}</div>
        <div className="flex-1 min-h-0 overflow-hidden">{renderPageBlocks(blockIdxs)}</div>
        <div className="shrink-0">{renderFooter(pageIdx + 1, totalPages)}</div>
      </div>
    </div>
  );

  return (
    <div className="quotation-doc" style={{ ["--content-w-px" as never]: `${CONTENT_W_PX}px` }}>
      {/* Hidden probe: real-styled thead at exact content width, used to compute theadH. */}
      <div aria-hidden className="print-measurement-layer" style={{ position: "absolute", left: "-99999px", top: 0, width: `${CONTENT_W_PX}px`, visibility: "hidden", pointerEvents: "none" }}>
        <table ref={theadProbeRef} className="w-full text-[11px] border-collapse">
          {ItemsTableHead}
        </table>
      </div>
      {measurementLayer}
      <div className="flex flex-col items-center gap-0">
        {pages.map((blockIdxs, pi) => (
          <Page key={`page-${pi}`} blockIdxs={blockIdxs} pageIdx={pi} />
        ))}
      </div>
    </div>
  );
};
