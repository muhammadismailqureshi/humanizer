export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/api/humanize" && request.method === "POST") {
      let text;
      try {
        ({ text } = await request.json());
      } catch {
        return Response.json({ error: "Invalid JSON body." }, { status: 400 });
      }

      const cleanText = (text || "").trim();
      if (cleanText.length < 20) {
        return Response.json(
          { error: "Please provide at least 20 characters." },
          { status: 400 }
        );
      }

      // Roughly cap output length to ~1.5x input words, min 80 / max 1024
      const wordCount = cleanText.split(/\s+/).length;
      const maxTokens = Math.min(Math.max(Math.ceil(wordCount * 2.2), 80), 1024);

      try {
        const result = await env.AI.run("@cf/meta/llama-3.1-8b-instruct-fast", {
          messages: [
            {
              role: "system",
              content:
                "You are a text humanizer. Rewrite the user's text so it sounds natural and human-written. " +
                "STRICT RULES: " +
                "1. Preserve the original meaning and facts. " +
                "2. Keep roughly the same length as the input—do NOT expand into an essay. " +
                "3. Output ONLY the rewritten text. No preamble, no labels like 'REWRITTEN TEXT:', no explanations. " +
                "4. Never add citations, bracketed numbers like [1], [2], bullet lists, or extra paragraphs unless present in the input. " +
                "5. Vary sentence length naturally and avoid robotic/repetitive phrasing.",
            },
            {
              role: "user",
              content: cleanText,
            },
          ],
          max_tokens: maxTokens,
          temperature: 0.6,
        });

        let humanized =
          result.response ??
          result.output ??
          result.choices?.[0]?.message?.content ??
          "";

        // Clean common stray prefixes and hallucinated citations
        humanized = humanized
          .replace(/^\s*(REWRITTEN TEXT|HUMANIZED TEXT|OUTPUT)\s*:\s*/i, "")
          .replace(/\s*\[\d+\]/g, "")
          .trim();

        if (!humanized) {
          return Response.json(
            { error: "The model returned an unexpected response." },
            { status: 502 }
          );
        }

        return Response.json({ humanized });
      } catch (err) {
        return Response.json(
          { error: "AI request failed: " + err.message },
          { status: 502 }
        );
      }
    }

    return env.ASSETS.fetch(request);
  },
};