import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const CompleteInput = z.object({
  before: z.string().max(4000),
  kind: z.enum(["note", "page"]),
  context: z.string().max(3000).optional(),
});

/**
 * Short inline continuation used for the ghost-text autocomplete in the editor.
 */
export const completeText = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => CompleteInput.parse(input))
  .handler(async ({ data }) => {
    const key = process.env['LOVABLE_API_KEY'];
    if (!key) return { suggestion: "" };

    const trimmed = data.before.trimEnd();
    if (trimmed.length < 12) return { suggestion: "" };

    const { createLovableAiGatewayProvider, GEMINI_MODEL } = await import("./ai-gateway.server");
    const { generateText } = await import("ai");

    try {
      const { text } = await generateText({
        model: createLovableAiGatewayProvider(key)(GEMINI_MODEL),
        system:
          "You continue the user's writing inline. Reply with ONLY one or two complete sentences " +
          "of 12–45 words total. NEVER answer with just one word or a short phrase. Complete the " +
          "current thought and add useful forward motion, with specific, dynamic wording that matches " +
          "the writer's tone and direction. No quotes, no explanation, no repeating what was written. " +
          "If no sensible continuation exists, reply with an empty string.",
        maxOutputTokens: 140,
        prompt:
          (data.kind === "note" ? "A short note.\n\n" : "A long-form document.\n\n") +
          (data.context ? `Background the writer pinned (use it for accurate, specific wording):\n${data.context}\n\n` : "") +
          "Continue this text:\n\n" +
          data.before.slice(-1200),
      });
      const suggestion = text.replace(/^["'\s]+|["']+$/g, "").slice(0, 600);
      return { suggestion };
    } catch (error) {
      console.error("autocomplete error", error);
      return { suggestion: "" };
    }
  });

function aiError(e: unknown) {
  const m = String((e as Error)?.message ?? e).toLowerCase();
  if (m.includes("402") || m.includes("credit")) return "AI credits are used up. Top up in Lovable to keep using Gemini.";
  if (m.includes("429") || m.includes("rate")) return "Gemini is busy — try again in a few seconds.";
  return "Gemini couldn't do that right now. Try again.";
}

const PromptInput = z.object({ prompt: z.string().min(1).max(2000), context: z.string().max(6000).optional() });

/** Markdown table generated from a plain-language request. */
export const generateTable = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => PromptInput.parse(input))
  .handler(async ({ data }) => {
    const key = process.env['LOVABLE_API_KEY'];
    if (!key) return { markdown: "", error: "AI is not configured." };
    const { createLovableAiGatewayProvider, GEMINI_MODEL } = await import("./ai-gateway.server");
    const { generateText } = await import("ai");
    try {
      const { text } = await generateText({
        model: createLovableAiGatewayProvider(key)(GEMINI_MODEL),
        system:
          "Output ONLY a single GitHub-flavoured Markdown table that fulfils the request. " +
          "A header row, then data rows. No title, no code fences, no notes. Keep cells short. Max 12 rows, 6 columns.",
        prompt: (data.context ? `Document context:\n${data.context}\n\n` : "") + `Request: ${data.prompt}`,
      });
      const md = text.replace(/```[a-z]*\n?|```/g, "").trim();
      return { markdown: md, error: md.includes("|") ? undefined : "Couldn't build a table from that." };
    } catch (e) {
      console.error("table error", e);
      return { markdown: "", error: aiError(e) };
    }
  });

/** Chart spec (rendered client-side to a PNG). */
export const generateChart = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => PromptInput.parse(input))
  .handler(async ({ data }) => {
    const key = process.env['LOVABLE_API_KEY'];
    if (!key) return { error: "AI is not configured." };
    const { createLovableAiGatewayProvider, GEMINI_MODEL } = await import("./ai-gateway.server");
    const { generateText } = await import("ai");
    try {
      const { text } = await generateText({
        model: createLovableAiGatewayProvider(key)(GEMINI_MODEL),
        system:
          'Output ONLY minified JSON: {"title":string,"type":"bar"|"line"|"pie","labels":string[],"values":number[]}. ' +
          "Pick the best chart type unless the user names one. Max 12 points. Use real, accurate figures when the request is factual; otherwise sensible example data.",
        prompt: (data.context ? `Document context:\n${data.context}\n\n` : "") + `Request: ${data.prompt}`,
      });
      const json = text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1);
      const spec = z
        .object({
          title: z.string(),
          type: z.enum(["bar", "line", "pie"]),
          labels: z.array(z.string()),
          values: z.array(z.number()),
        })
        .parse(JSON.parse(json));
      return { spec };
    } catch (e) {
      console.error("chart error", e);
      return { error: aiError(e) };
    }
  });

/** AI image, returned as a base64 PNG data URL. */
export const generateImage = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => PromptInput.parse(input))
  .handler(async ({ data }) => {
    const key = process.env['LOVABLE_API_KEY'];
    if (!key) return { error: "AI is not configured." };
    try {
      const res = await fetch("https://ai.gateway.lovable.dev/v1/images/generations", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Lovable-API-Key": key,
          "X-Lovable-AIG-SDK": "fetch",
        },
        body: JSON.stringify({ model: "openai/gpt-image-2.5-sunburst", prompt: data.prompt, size: "1024x1024", quality: "low" }),
      });
      if (!res.ok) {
        const body = await res.text();
        console.error("image error", res.status, body.slice(0, 300));
        return { error: aiError(`${res.status}`) };
      }
      const json = (await res.json()) as { data?: { b64_json?: string }[] };
      const b64 = json.data?.[0]?.b64_json;
      if (!b64) return { error: "No image came back. Try a different description." };
      return { dataUrl: `data:image/png;base64,${b64}` };
    } catch (e) {
      console.error("image error", e);
      return { error: aiError(e) };
    }
  });

/** Writes text for the document at the cursor (used by /ai). Returns Markdown. */
export const writeForDoc = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => PromptInput.parse(input))
  .handler(async ({ data }) => {
    const key = process.env['LOVABLE_API_KEY'];
    if (!key) return { markdown: "", error: "AI is not configured." };
    const { createLovableAiGatewayProvider, GEMINI_MODEL } = await import("./ai-gateway.server");
    const { generateText } = await import("ai");
    try {
      const { text } = await generateText({
        model: createLovableAiGatewayProvider(key)(GEMINI_MODEL),
        system:
          "You write directly into the user's document. Output ONLY the content to insert, in Markdown " +
          "(headings, lists, tables allowed). No preamble, no explanation, no quotes. Be concise.",
        prompt: (data.context ? `Document so far:\n${data.context}\n\n` : "") + `Request: ${data.prompt}`,
      });
      return { markdown: text.trim() };
    } catch (e) {
      return { markdown: "", error: aiError(e) };
    }
  });

const ContextInput = z.object({ topics: z.string().min(1).max(500), title: z.string().max(300), text: z.string().max(8000) });

/** "Gemini Context": a compact research brief on the pinned topics, used to sharpen autocomplete and Ask Gemini. */
export const researchContext = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => ContextInput.parse(input))
  .handler(async ({ data }) => {
    const key = process.env['LOVABLE_API_KEY'];
    if (!key) return { brief: "", error: "AI is not configured." };
    const { createLovableAiGatewayProvider, GEMINI_MODEL } = await import("./ai-gateway.server");
    const { generateText } = await import("ai");
    try {
      const { text } = await generateText({
        model: createLovableAiGatewayProvider(key)(GEMINI_MODEL),
        system: "You prepare a dense background brief for a writer. Plain text, no markdown headings. Max 180 words: what the document is about, key facts, names, dates, terminology and likely next points on the given topics.",
        prompt: `Topics: ${data.topics}\n\nDocument "${data.title || "Untitled"}":\n${data.text.slice(-6000)}`,
      });
      return { brief: text.trim().slice(0, 2400) };
    } catch (e) {
      return { brief: "", error: aiError(e) };
    }
  });

const PageContextInput = z.object({ title: z.string().max(300), text: z.string().max(12000) });

/** Infers useful topics and a short brief from the open page for the "Context?" chat command. */
export const inferPageContext = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => PageContextInput.parse(input))
  .handler(async ({ data }) => {
    const key = process.env['LOVABLE_API_KEY'];
    if (!key) return { topics: "", brief: "", error: "AI is not configured." };
    const { createLovableAiGatewayProvider, GEMINI_MODEL } = await import("./ai-gateway.server");
    const { generateText } = await import("ai");
    try {
      const { text } = await generateText({
        model: createLovableAiGatewayProvider(key)(GEMINI_MODEL),
        system:
          "Read the writer's page. Output exactly two sections: first 'TOPICS: ' followed by " +
          "3–7 concise comma-separated subjects found in the page, then a new line and 'BRIEF: ' " +
          "followed by at most 100 words of useful background and research on those subjects. " +
          "No other headings or preamble.",
        prompt: `Page "${data.title || "Untitled"}":\n${data.text.slice(-10000) || "(empty page)"}`,
      });
      const topics = /TOPICS:\s*(.*)/i.exec(text)?.[1]?.trim() ?? "Page topics";
      const brief = text.split(/BRIEF:\s*/i)[1]?.trim() ?? text.trim();
      return { topics: topics.slice(0, 500), brief: brief.slice(0, 1800) };
    } catch (e) {
      return { topics: "", brief: "", error: aiError(e) };
    }
  });
