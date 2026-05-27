import { Quotation, QuotationItem } from "@/lib/quotation";

const baseItem = (over: Partial<QuotationItem>): QuotationItem => ({
  id: `it-${Math.random().toString(36).slice(2, 8)}`,
  item_name: "Item",
  description: "",
  qty: 1,
  unit: "nos",
  moc: "",
  unit_price: 100,
  discount: 0,
  group: "Items",
  ...over,
});

const baseQuote = (over: Partial<Quotation>): Quotation => ({
  quote_no: "Q-TEST-0001",
  date: "2026-05-24",
  valid_until: "2026-06-23",
  subject: "Test quotation",
  client: {
    contact_person: "Jane Doe",
    company_name: "Acme Corp",
    email: "jane@acme.test",
    phone: "+1 555 0100",
    address: "1 Test Street, Test City",
  },
  items: [],
  terms: {
    payment_terms: "50% advance, 50% on delivery",
    delivery_terms: "Ex-works",
    delivery_timeline: "4-6 weeks",
    shipping_terms: "FOB",
    incoterms: "FOB Mumbai",
  },
  notes: ["Prices valid for 30 days.", "Taxes extra as applicable."],
  urgency: "normal",
  tax_percent: 18,
  currency: "INR",
  layout: {
    mode: "default",
    show_category_headers: true,
    auto_hide_empty: true,
    image_size: "small",
  },
  custom_columns: [],
  ...over,
});

/** Small quote — fits comfortably on one page. */
export const sampleSmallQuote = (): Quotation =>
  baseQuote({
    items: [
      baseItem({ item_name: "Steel pipe 2in", qty: 10, unit_price: 250 }),
      baseItem({ item_name: "Flange", qty: 20, unit_price: 80 }),
      baseItem({ item_name: "Gasket pack", qty: 5, unit_price: 120 }),
    ],
  });

/** Long quote — many items across categories, forces multi-page. */
export const sampleLongQuote = (): Quotation => {
  const items: QuotationItem[] = [];
  for (let i = 0; i < 18; i++) {
    items.push(
      baseItem({
        item_name: `Pumps · SKU-${100 + i}`,
        description: "Cast-iron centrifugal pump, suitable for industrial water transfer.",
        qty: 2 + i,
        unit_price: 4500 + i * 75,
        group: "Pumps",
      }),
    );
  }
  for (let i = 0; i < 14; i++) {
    items.push(
      baseItem({
        item_name: `Valves · V-${i + 1}`,
        description: "Stainless steel ball valve, threaded ends, PN16.",
        qty: 4,
        unit_price: 320 + i * 10,
        group: "Valves",
      }),
    );
  }
  for (let i = 0; i < 10; i++) {
    items.push(
      baseItem({
        item_name: `Fittings · F-${i + 1}`,
        qty: 50,
        unit_price: 18,
        group: "Fittings",
      }),
    );
  }
  return baseQuote({ items });
};

/** Edge case — a category change occurs near the bottom of a page. */
export const sampleCategoryEdgeQuote = (): Quotation => {
  const items: QuotationItem[] = [];
  for (let i = 0; i < 22; i++) {
    items.push(baseItem({ item_name: `A-Group item ${i + 1}`, group: "Group A" }));
  }
  // single Group B item with a long description right at the page boundary
  items.push(
    baseItem({
      item_name: "B-Group flagship product",
      description:
        "Detailed multi-line description meant to push this row's height above average so it is more likely to cross a page boundary together with the Group B category header.",
      group: "Group B",
    }),
  );
  for (let i = 0; i < 8; i++) {
    items.push(baseItem({ item_name: `B-Group item ${i + 2}`, group: "Group B" }));
  }
  return baseQuote({ items });
};

/** Edge case — items fill exactly to the end and totals must stay attached. */
export const sampleTotalsAtBoundaryQuote = (): Quotation => {
  const items: QuotationItem[] = [];
  for (let i = 0; i < 28; i++) {
    items.push(baseItem({ item_name: `Line ${i + 1}`, qty: 1, unit_price: 99 + i }));
  }
  return baseQuote({ items });
};
