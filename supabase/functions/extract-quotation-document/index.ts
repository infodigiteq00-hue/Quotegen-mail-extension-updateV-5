import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";

const SYSTEM_PROMPT = `You are an elite B2B sales engineer and proposal specialist. You receive raw enquiry/RFQ documents (PDFs, scanned images, photos of printed RFQs, screenshots of WhatsApp/email threads) and convert them into clean, commercially-structured quotation data.

The input is a DOCUMENT (image or PDF). Read ALL visible text including tables, handwritten notes, stamps, headers and footers. Use OCR-level attention — do not miss specs hidden in tables or annotations.

CRITICAL RULES:
1. IGNORE greetings, signatures, footers, disclaimers, letterheads/logos, "Sent from iPhone", forwarded headers, contact blocks (those inform client info, not items).
2. EXTRACT only ACTUAL product/service requirements from the document. If ambiguous, infer the most commercially sensible item.
3. GROUP intelligently: if multiple specs (material, size, pressure, type) belong to ONE physical item, keep them as ONE row — never explode specs into separate rows.
4. NORMALIZE: "ss316" → "SS316", "stainless steel 316" → "SS316", "nos" → "Nos", "pcs" → "Nos", "kgs" → "Kg".
5. CATEGORY vs ITEM_NAME vs DESCRIPTION:
   • category = PRODUCT FAMILY, plural Title Case ("Pumps", "Reactors", "Gaskets", "Valves").
   • item_name = SPECIFIC product/model ("Centrifugal Pump CP-150", "Jacketed Reactor 1000L"). NEVER the bare category word.
   • description = SPECS ONLY (capacity, size, pressure, service fluid, lining). Never repeat item_name or category.
6. EVERY item MUST carry a non-empty category — infer if unstated.
7. CONSISTENT CATEGORIES across the whole quotation. Always plural Title Case.
8. MOC: grade only (SS316, SS304, CS, PP, PTFE, Hastelloy C276...). Empty string if absent.
9. QUANTITY numeric, default 1 if a single item is clearly requested.
10. UNIT: Nos, Set, Mtr, Kg, Lot.
11. URGENCY: low | normal | high.
12. Sort items so all items of the SAME category are adjacent.
13. Return clean fields via the tool. No prose.`;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const { file_base64, mime_type, filename } = await req.json();
    if (!file_base64 || typeof file_base64 !== "string" || file_base64.length < 100) {
      return new Response(JSON.stringify({ error: "No document provided" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    if (!mime_type || typeof mime_type !== "string") {
      return new Response(JSON.stringify({ error: "Missing mime_type" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY not configured");

    const tool = {
      type: "function",
      function: {
        name: "build_quotation",
        description: "Build a structured quotation from the parsed enquiry document.",
        parameters: {
          type: "object",
          properties: {
            client: {
              type: "object",
              properties: {
                contact_person: { type: "string" },
                company_name: { type: "string" },
                email: { type: "string" },
                phone: { type: "string" },
                address: { type: "string" },
              },
              required: ["contact_person", "company_name", "email", "phone", "address"],
              additionalProperties: false,
            },
            subject: { type: "string" },
            items: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  category: { type: "string" },
                  item_name: { type: "string" },
                  description: { type: "string" },
                  qty: { type: "number" },
                  unit: { type: "string" },
                  moc: { type: "string" },
                },
                required: ["category", "item_name", "description", "qty", "unit", "moc"],
                additionalProperties: false,
              },
            },
            terms: {
              type: "object",
              properties: {
                payment_terms: { type: "string" },
                delivery_terms: { type: "string" },
                delivery_timeline: { type: "string" },
                shipping_terms: { type: "string" },
                incoterms: { type: "string" },
              },
              required: ["payment_terms", "delivery_terms", "delivery_timeline", "shipping_terms", "incoterms"],
              additionalProperties: false,
            },
            notes: { type: "array", items: { type: "string" } },
            urgency: { type: "string", enum: ["low", "normal", "high"] },
          },
          required: ["client", "subject", "items", "terms", "notes", "urgency"],
          additionalProperties: false,
        },
      },
    };

    // Gemini via Lovable AI Gateway accepts images (and PDFs) as data URLs in image_url content parts.
    const dataUrl = `data:${mime_type};base64,${file_base64}`;

    const userContent: any[] = [
      {
        type: "text",
        text: `Extract a structured quotation from this enquiry document${filename ? ` (filename: ${filename})` : ""}. Read every line including tables and handwritten notes.`,
      },
      { type: "image_url", image_url: { url: dataUrl } },
    ];

    const resp = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: userContent },
        ],
        tools: [tool],
        tool_choice: { type: "function", function: { name: "build_quotation" } },
      }),
    });

    if (!resp.ok) {
      const text = await resp.text();
      console.error("AI gateway error", resp.status, text);
      if (resp.status === 429) return new Response(JSON.stringify({ error: "Rate limit exceeded. Please try again in a moment." }), { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      if (resp.status === 402) return new Response(JSON.stringify({ error: "AI credits exhausted. Please add credits to your workspace." }), { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      return new Response(JSON.stringify({ error: "AI extraction failed" }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const data = await resp.json();
    const toolCall = data.choices?.[0]?.message?.tool_calls?.[0];
    if (!toolCall) throw new Error("No structured output returned");
    const parsed = JSON.parse(toolCall.function.arguments);

    return new Response(JSON.stringify(parsed), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("extract-quotation-document error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
