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

      if (!text || text.trim().length < 20) {
        return Response.json(
          { error: "Please provide at least 20 characters." },
          { status: 400 }
        );
      }

      const prompt = `Rewrite the following text so it reads like a human wrote it.
Preserve the meaning, facts, and approximate length.
Vary sentence length. Use natural, conversational phrasing.
Remove robotic patterns and repetitive structures.
Return only the rewritten text—no commentary, no explanations.

TEXT:
${text}`;

      try {
        const result = await env.AI.run("@cf/meta/llama-3.1-8b-instruct-fast", {
          prompt,
          max_tokens: 1024,
        });

        const humanized =
          result.response ??
          result.output ??
          result.choices?.[0]?.message?.content ??
          null;

        if (!humanized) {
          return Response.json(
            { error: "The model returned an unexpected response shape." },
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

    // Serve static assets from public/ for all other routes
    return env.ASSETS.fetch(request);
  },
};