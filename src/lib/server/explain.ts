import { createServerFn } from "@tanstack/react-start";

export const explainSetup = createServerFn({ method: "POST" })
  .validator((d: { facts: string }) => d)
  .handler(async ({ data }) => {
    const apiKey = process.env.XAI_API_KEY;
    if (!apiKey) {
      return { ok: false as const, error: "AI explanation is unavailable in this environment." };
    }
    const res = await fetch("https://api.x.ai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: "grok-4.5",
        max_tokens: 420,
        temperature: 0.2,
        messages: [
          {
            role: "system",
            content:
              "You explain already-computed intraday analysis for Indian cash-market stocks. Never invent prices, probabilities, news, or performance. Never tell the user to buy or sell. Use only the numbers provided. Plain language. Short paragraphs.",
          },
          {
            role: "user",
            content: `Explain this setup in simple language. Do not add numbers that are not here.\n\n${data.facts}`,
          },
        ],
      }),
    });
    if (!res.ok) return { ok: false as const, error: `xAI API error ${res.status}` };
    const body = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
    return { ok: true as const, text: body.choices?.[0]?.message?.content ?? "" };
  });
