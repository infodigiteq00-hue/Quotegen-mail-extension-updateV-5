import { supabase } from "@/integrations/supabase/client";

export interface Product {
  id: string;
  name: string;
  model: string | null;
  series: string | null;
  category: string | null;
  description: string | null;
  image_url: string | null;
  unit_price: number | null;
  currency: string | null;
  unit: string | null;
  availability: string | null;
  delivery_timeline: string | null;
  specific_terms: string | null;
  tags: string[] | null;
  // application intelligence (AI Product Matcher)
  industries?: string[] | null;
  media?: string[] | null;
  moc?: string[] | null;
  flow_min?: number | null;
  flow_max?: number | null;
  flow_unit?: string | null;
  pressure_min?: number | null;
  pressure_max?: number | null;
  pressure_unit?: string | null;
  temp_min?: number | null;
  temp_max?: number | null;
  certifications?: string[] | null;
  synonyms?: string[] | null;
  preferred?: boolean | null;
  hazardous_ok?: boolean | null;
  hygienic?: boolean | null;
  ai_notes?: string | null;
  created_at?: string;
  updated_at?: string;
}

/** Curated sample dataset for testing the AI Product Matcher. */
export const SAMPLE_INDUSTRIAL_PRODUCTS: Partial<Product>[] = [
  {
    name: "Air Operated Double Diaphragm Pump", category: "Pumps", series: "AODD",
    description: "Air-operated double diaphragm pump for corrosive chemicals, solvents, sludge and hazardous-zone transfer.",
    moc: ["PTFE", "PVDF", "Aluminium", "SS316"], industries: ["chemical", "pharma", "oil_gas"],
    media: ["acid", "solvent", "sludge", "corrosive_chemicals"],
    synonyms: ["AODD", "diaphragm pump", "air pump", "double diaphragm"],
    flow_min: 50, flow_max: 1000, flow_unit: "LPM", hazardous_ok: true, preferred: true,
    unit: "Nos", currency: "INR", unit_price: 185000, delivery_timeline: "3-4 weeks ex-works",
  },
  {
    name: "Magnetic Drive Centrifugal Pump", category: "Pumps", series: "MagDrive",
    description: "Sealless leak-free centrifugal pump for acid circulation and hazardous chemical transfer.",
    moc: ["Polypropylene", "PVDF"], industries: ["chemical", "pharma"],
    media: ["acid", "hazardous_chemicals", "corrosive_chemicals"],
    synonyms: ["magnetic drive", "sealless pump", "leak-free pump", "mag drive"],
    flow_min: 20, flow_max: 400, flow_unit: "LPM", preferred: true,
    unit: "Nos", currency: "INR", unit_price: 145000, delivery_timeline: "4 weeks",
  },
  {
    name: "PTFE Lined Ball Valve", category: "Valves",
    description: "PTFE-lined ball valve for corrosive chemicals, acid lines, pharma transfer and solvent pipelines.",
    moc: ["PTFE", "CS"], industries: ["chemical", "pharma"],
    media: ["acid", "solvent", "corrosive_chemicals"],
    synonyms: ["lined ball valve", "PTFE valve", "chemical valve"],
    temp_min: -20, temp_max: 180, preferred: true,
    unit: "Nos", currency: "INR", unit_price: 12500, delivery_timeline: "2 weeks",
  },
  {
    name: "SS316 Butterfly Valve", category: "Valves",
    description: "Stainless steel butterfly valve for water, utility, food processing and low-pressure process lines.",
    moc: ["SS316"], industries: ["food", "water_treatment", "utility"],
    media: ["water", "utility"], hygienic: true,
    synonyms: ["butterfly valve", "wafer valve"],
    pressure_min: 0, pressure_max: 10, pressure_unit: "bar",
    unit: "Nos", currency: "INR", unit_price: 4500, delivery_timeline: "1-2 weeks",
  },
  {
    name: "Spiral Wound Gasket", category: "Gaskets",
    description: "Spiral wound gasket for high-pressure steam lines, refinery and hydrocarbon service.",
    moc: ["SS316", "Graphite"], industries: ["oil_gas", "power", "refinery"],
    media: ["steam", "hydrocarbons"],
    synonyms: ["SWG", "spiral wound", "metal gasket"], preferred: true,
    temp_min: -40, temp_max: 550,
    unit: "Nos", currency: "INR", unit_price: 850, delivery_timeline: "1 week",
  },
  {
    name: "EPDM Rubber Gasket", category: "Gaskets",
    description: "Economical EPDM rubber gasket for water and utility services, non-aggressive chemicals.",
    moc: ["EPDM"], industries: ["water_treatment", "utility"],
    media: ["water", "utility"],
    synonyms: ["rubber gasket", "EPDM"],
    temp_min: -30, temp_max: 120,
    unit: "Nos", currency: "INR", unit_price: 120, delivery_timeline: "1 week",
  },
  {
    name: "Sparkler Filter Press", category: "Filtration",
    description: "Sparkler-type filter press for pharma polishing, edible oil filtration and batch fine filtration.",
    moc: ["SS304", "SS316"], industries: ["pharma", "food"],
    media: ["pharma_liquids", "edible_oil"], hygienic: true, preferred: true,
    synonyms: ["sparkler filter", "filter press", "polishing filter"],
    unit: "Nos", currency: "INR", unit_price: 425000, delivery_timeline: "6-8 weeks",
  },
  {
    name: "Bag Filter Housing", category: "Filtration",
    description: "Multi-bag filter housing for process, cooling water and utility filtration applications.",
    moc: ["SS304", "SS316", "CS"], industries: ["water_treatment", "utility", "chemical"],
    media: ["water", "cooling_water", "utility"],
    synonyms: ["bag filter", "filter housing"],
    unit: "Nos", currency: "INR", unit_price: 85000, delivery_timeline: "3-4 weeks",
  },
];

export const listProducts = async (): Promise<Product[]> => {
  const { data, error } = await supabase.from("products").select("*").order("name", { ascending: true });
  if (error) throw error;
  return (data || []) as Product[];
};

export const upsertProduct = async (p: Partial<Product>, orgId?: string) => {
  const payload = { ...p, updated_at: new Date().toISOString() };
  if (p.id) {
    const { error } = await supabase.from("products").update(payload).eq("id", p.id);
    if (error) throw error;
  } else {
    if (!orgId) throw new Error("Missing organization context");
    const { error } = await supabase.from("products").insert({ ...payload, org_id: orgId } as any);
    if (error) throw error;
  }
};

export const deleteProduct = async (id: string) => {
  const { error } = await supabase.from("products").delete().eq("id", id);
  if (error) throw error;
};

/** Loose match: tokens from query (e.g. "ns-series pump") fuzzy match name/model/series/category */
export const matchProducts = (products: Product[], query: string): Product[] => {
  if (!query) return products;
  const tokens = query.toLowerCase().split(/[\s,/-]+/).filter((t) => t.length >= 2);
  if (tokens.length === 0) return products;
  const score = (p: Product) => {
    const hay = [p.name, p.model, p.series, p.category, p.description].filter(Boolean).join(" ").toLowerCase();
    let s = 0;
    for (const t of tokens) if (hay.includes(t)) s += 1;
    return s;
  };
  return products
    .map((p) => ({ p, s: score(p) }))
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s)
    .map((x) => x.p);
};
