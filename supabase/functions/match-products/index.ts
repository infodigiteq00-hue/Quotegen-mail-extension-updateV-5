// AI Product Matcher — maps an RFQ line item to best-fit products from the org catalog
// Acts like a senior industrial application engineer. Returns ranked recommendations
// with confidence, rationale and matched-parameter breakdown.

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const SYSTEM_PROMPT = `You are a senior industrial product application engineer and technical sales consultant with decades of experience across chemical, pharma, oil & gas, food, water treatment, steel, power, paper, textile, mining, cement, EPC and OEM industries.

You are given:
1. A customer requirement (one line item from an RFQ / quotation)
2. The internal product CATALOG of the company (only their actual products)

Your job: recommend the BEST-FIT products from THAT catalog that solve the customer's actual application — not keyword matches. Reason like a technical sales engineer:

- Infer the real application (acid transfer, hydrocarbon service, hygienic CIP, dust-laden environment, etc.)
- Infer required MOC compatibility (PTFE/PVDF for acids; SS316/Hastelloy for solvents; EPDM for water; spiral-wound for steam etc.)
- Match flow/pressure/temperature ranges where stated
- Recognise industrial synonyms ("AODD" = "diaphragm pump", "magnetic drive" = "leak-free pump", etc.)
- Consider safety: hazardous-area zones, hygienic grade, food/pharma certifications
- Prefer products marked "preferred = true" when fit is equal

HARD RULES — DO NOT VIOLATE:
- Only recommend products whose product_id is present in the supplied catalog. Never invent a product.
- Never invent specifications. If catalog doesn't state a spec, mark that parameter "unknown".
- Never recommend incompatible MOC (e.g. plain CS for concentrated HCl).
- If no catalog item is a confident fit (top confidence < 0.55), set manual_review_recommended = true and still return your best guesses with low confidence and clear warnings.
- Max 4 recommendations, ranked best first.
- "why" must be 1-2 sentences, technical, specific. No marketing fluff.

Return STRICTLY via the apply_recommendations tool — no prose.`;

const TOOL_SCHEMA = {
  type: "object",
  properties: {
    summary: { type: "string", description: "One-line summary of what you recommended and why." },
    inferred_requirements: {
      type: "object",
      properties: {
        application: { type: "string" },
        industry: { type: "string" },
        media: { type: "array", items: { type: "string" } },
        moc_hints: { type: "array", items: { type: "string" } },
        flow_lpm: { type: ["number", "null"] },
        pressure_bar: { type: ["number", "null"] },
        temp_c: { type: ["number", "null"] },
        hazardous: { type: ["boolean", "null"] },
        hygienic: { type: ["boolean", "null"] },
      },
    },
    manual_review_recommended: { type: "boolean" },
    recommendations: {
      type: "array",
      items: {
        type: "object",
        properties: {
          product_id: { type: "string" },
          rank: { type: "number" },
          confidence: { type: "number", description: "0..1" },
          why: { type: "string" },
          matched_parameters: {
            type: "object",
            properties: {
              moc: { type: "string", enum: ["match", "partial", "miss", "unknown"] },
              flow: { type: "string", enum: ["match", "partial", "miss", "unknown"] },
              media: { type: "string", enum: ["match", "partial", "miss", "unknown"] },
              application: { type: "string", enum: ["match", "partial", "miss", "unknown"] },
              temperature: { type: "string", enum: ["match", "partial", "miss", "unknown"] },
            },
          },
          warnings: { type: "array", items: { type: "string" } },
        },
        required: ["product_id", "rank", "confidence", "why", "matched_parameters"],
      },
    },
  },
  required: ["summary", "recommendations", "manual_review_recommended"],
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const { requirement, catalog } = await req.json();
    if (!requirement || !Array.isArray(catalog)) {
      return new Response(JSON.stringify({ error: "Missing requirement or catalog" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY not configured");

    if (catalog.length === 0) {
      return new Response(JSON.stringify({
        summary: "Catalog is empty — add products first.",
        recommendations: [],
        manual_review_recommended: true,
      }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    // Compact catalog projection — keep tokens lean
    const compactCatalog = catalog.map((p: any) => ({
      product_id: p.id,
      name: p.name,
      category: p.category,
      series: p.series,
      model: p.model,
      description: (p.description || "").slice(0, 240),
      ai_notes: (p.ai_notes || "").slice(0, 1500),
      moc: p.moc,
      industries: p.industries,
      media: p.media,
      synonyms: p.synonyms,
      flow: p.flow_min != null || p.flow_max != null
        ? `${p.flow_min ?? "?"}-${p.flow_max ?? "?"} ${p.flow_unit || "LPM"}` : null,
      pressure: p.pressure_min != null || p.pressure_max != null
        ? `${p.pressure_min ?? "?"}-${p.pressure_max ?? "?"} ${p.pressure_unit || "bar"}` : null,
      temperature: p.temp_min != null || p.temp_max != null
        ? `${p.temp_min ?? "?"}-${p.temp_max ?? "?"} °C` : null,
      certifications: p.certifications,
      hazardous_ok: p.hazardous_ok,
      hygienic: p.hygienic,
      preferred: p.preferred,
    }));

    // Bigger catalogs need bigger context window
    const model = compactCatalog.length > 200 ? "google/gemini-2.5-pro" : "google/gemini-3-flash-preview";

    const userPayload = {
      requirement: {
        item_name: requirement.item_name,
        description: requirement.description,
        qty: requirement.qty,
        unit: requirement.unit,
        moc: requirement.moc,
        notes: requirement.notes,
        application_hints: requirement.application_hints,
      },
      catalog: compactCatalog,
    };

    const resp = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${LOVABLE_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model,
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: JSON.stringify(userPayload) },
        ],
        tools: [{
          type: "function",
          function: {
            name: "apply_recommendations",
            description: "Return ranked product recommendations.",
            parameters: TOOL_SCHEMA,
          },
        }],
        tool_choice: { type: "function", function: { name: "apply_recommendations" } },
      }),
    });

    if (!resp.ok) {
      const t = await resp.text();
      console.error("AI gateway error", resp.status, t);
      if (resp.status === 429) return new Response(JSON.stringify({ error: "Rate limit exceeded. Try again in a moment." }), { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      if (resp.status === 402) return new Response(JSON.stringify({ error: "AI credits exhausted. Add credits in Settings → Workspace → Usage." }), { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      return new Response(JSON.stringify({ error: "AI matcher failed" }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const data = await resp.json();
    const tc = data.choices?.[0]?.message?.tool_calls?.[0];
    if (!tc) throw new Error("No structured output from AI");
    const parsed = JSON.parse(tc.function.arguments);

    // Safety: drop any product_id the AI hallucinated that isn't in the org catalog
    const validIds = new Set(catalog.map((p: any) => p.id));
    parsed.recommendations = (parsed.recommendations || [])
      .filter((r: any) => validIds.has(r.product_id))
      .slice(0, 4);

    return new Response(JSON.stringify(parsed), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("match-products error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
