import { getRawSecrets } from "../db";

export interface LlmJsonResult<T> {
  data: T;
  provider: "gemini" | "openai";
  model: string;
}

export async function callLlmJson<T>(
  systemPrompt: string,
  userPrompt: string
): Promise<LlmJsonResult<T> | null> {
  const { geminiApiKey, openaiApiKey } = getRawSecrets();

  if (geminiApiKey) {
    try {
      const model = "gemini-2.5-flash";
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(
          geminiApiKey
        )}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemPrompt }] },
            contents: [{ role: "user", parts: [{ text: userPrompt }] }],
            generationConfig: {
              temperature: 0.4,
              responseMimeType: "application/json",
            },
          }),
          signal: AbortSignal.timeout(15000),
        }
      );

      if (response.ok) {
        const json = (await response.json()) as {
          candidates?: Array<{
            content?: { parts?: Array<{ text?: string }> };
          }>;
        };
        const text = json.candidates?.[0]?.content?.parts?.[0]?.text;
        if (text) {
          return {
            data: JSON.parse(text) as T,
            provider: "gemini",
            model,
          };
        }
      }
    } catch {
      // Fallback to OpenAI or deterministic expert rubric
    }
  }

  if (openaiApiKey) {
    try {
      const model = "gpt-4o-mini";
      const response = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${openaiApiKey}`,
        },
        body: JSON.stringify({
          model,
          temperature: 0.4,
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: userPrompt },
          ],
        }),
        signal: AbortSignal.timeout(15000),
      });

      if (response.ok) {
        const json = (await response.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        const text = json.choices?.[0]?.message?.content;
        if (text) {
          return {
            data: JSON.parse(text) as T,
            provider: "openai",
            model,
          };
        }
      }
    } catch {
      // Fallback to deterministic expert rubric
    }
  }

  return null;
}
