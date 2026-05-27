import { corsHeaders } from "https://esm.sh/@supabase/supabase-js@2.95.0/cors";

const SYSTEM_PROMPT = `You are an elite B2B sales engineer and proposal specialist. You receive raw enquiry/RFQ emails (often messy, forwarded, broken English, WhatsApp-style, or with mixed paragraphs) and convert them into clean, commercially-structured quotation data.

CRITICAL RULES:
1. IGNORE greetings, signatures, footers, disclaimers, "Sent from iPhone", forwarded headers, contact blocks at the bottom (those go into client info, not items).
2. EXTRACT only ACTUAL product/service requirements. If the email is ambiguous, infer the most commercially sensible item.
3. GROUP intelligently: if multiple specs (material, size, pressure, type) belong to ONE physical item, keep them as ONE row — never explode specs into separate rows.
4. NORMALIZE: "ss316" → "SS316", "stainless steel 316" → "SS316", "nos" → "Nos", "pcs" → "Nos", "kgs" → "Kg".

5. ⚠️ CATEGORY vs ITEM_NAME vs DESCRIPTION — this is the MOST important distinction. Get it right every time:
   • category = the PRODUCT FAMILY / equipment class, ALWAYS plural Title Case.
       Examples: "Pumps", "Reactors", "Gaskets", "Valves", "Strainers", "Heat Exchangers", "Tanks", "Pipes", "Flanges", "Fittings", "Instruments", "Filters", "Agitators", "Blowers".
   • item_name = the SPECIFIC product / model / variant the buyer is asking for. Must be a real product noun phrase, NOT the category word.
       Good: "Centrifugal Pump CP-150", "Jacketed Reactor 1000L", "Gasket DN50 PTFE", "Ball Valve 2 inch".
       BAD:  "Pump", "Pumps", "Reactor", "Gasket" (these are categories, not item names).
   • description = SPECS ONLY (capacity, size, pressure, rating, service fluid, temperature, lining, end-connections). NEVER repeat the item_name or category here.
       Good: "5 m³/hr, 30 m head, sulfuric acid service, flanged ends".
       BAD:  "Centrifugal pump for sulfuric acid 5 m³/hr" (item name leaked in).

6. EVERY item MUST carry a non-empty category. If the email doesn't state it, INFER intelligently from the item type (e.g. "centrifugal pump" → "Pumps", "DN50 gasket" → "Gaskets", "jacketed reactor" → "Reactors").

7. CONSISTENT CATEGORIES: use the SAME exact category string for items of the same family across the whole quotation (don't mix "Pump" and "Pumps"). Always plural Title Case.

8. MOC (Material of Construction): extract grade only — SS316, SS304, CS, MS, PP, PTFE, Hastelloy C276, etc. Empty string if not mentioned.
9. QUANTITY: numeric. Default 1 if a single item is clearly requested. Default 0 only if truly unknown.
10. UNIT: Nos, Set, Mtr, Kg, Lot — pick the most natural one.
11. URGENCY: "low" | "normal" | "high" — based on words like ASAP, urgent, immediate, within X days.
12. Sort items so all items of the SAME category are adjacent in the array.
13. Return clean fields. No markdown. No prose. Use the tool.`;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const { email } = await req.json();
    if (!email || typeof email !== "string" || email.trim().length < 10) {
      return new Response(JSON.stringify({ error: "Email content is too short" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY not configured");

    const tool = {
      type: "function",
      function: {
        name: "build_quotation",
        description: "Build a structured quotation from the parsed enquiry email.",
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
            subject: { type: "string", description: "Short quotation subject line, e.g. 'Quotation for SS316 Centrifugal Pumps'" },
            items: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  category: { type: "string", description: "Plural Title Case product family, e.g. Pumps, Reactors, Gaskets, Valves. NEVER empty." },
                  item_name: { type: "string", description: "Specific product/model — never the bare category word." },
                  description: { type: "string", description: "Specs only (size, capacity, pressure, service). Never repeats item_name or category." },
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
            notes: { type: "array", items: { type: "string" }, description: "Important notes/special requirements explicitly mentioned" },
            urgency: { type: "string", enum: ["low", "normal", "high"] },
          },
          required: ["client", "subject", "items", "terms", "notes", "urgency"],
          additionalProperties: false,
        },
      },
    };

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
          { role: "user", content: `Extract a quotation from this enquiry email:\n\n---\n${email}\n---` },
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
    console.error("extract-quotation error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
