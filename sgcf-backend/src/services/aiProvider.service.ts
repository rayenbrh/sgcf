import { config } from "../config/env";
import { AppError } from "../utils/errors";

export interface LLMResponse {
  text: string;
  tokensUsed: number;
  provider: string;
  model: string;
}

const SYSTEM_PROMPT = `You are an expert LaTeX document generator for a Tunisian accounting firm. Your task is to generate complete, valid, compilable LaTeX documents based on the user's description.

CRITICAL RULES:
1. Return ONLY the raw LaTeX code. No explanations.
2. No markdown code fences (no \`\`\`latex or \`\`\`).
3. Start directly with \\documentclass{}.
4. Use the 'article' or 'report' document class.
5. Include all necessary packages in the preamble.
6. Use UTF-8 encoding: \\usepackage[utf8]{inputenc}
7. Support French text: \\usepackage[french]{babel}
8. For financial tables use the 'tabular' environment.
9. Currency amounts in DT (Dinar Tunisien).
10. The document must compile without errors with pdflatex.`;

interface AnthropicMessageContent {
  type: string;
  text: string;
}

interface AnthropicMessagesResponse {
  content: AnthropicMessageContent[];
  usage: {
    input_tokens: number;
    output_tokens: number;
  };
}

interface OpenAIChoiceMessage {
  content: string;
}

interface OpenAIChatResponse {
  choices: Array<{ message: OpenAIChoiceMessage }>;
  usage: {
    total_tokens: number;
  };
}

async function readErrorBody(res: Response): Promise<string> {
  try {
    const t = await res.text();
    return t.slice(0, 500);
  } catch {
    return "";
  }
}

async function callAnthropic(prompt: string): Promise<LLMResponse> {
  const model = config.ai.modelAnthropic;
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "x-api-key": config.ai.anthropicKey,
      "anthropic-version": "2023-06-01",
      "content-type": "application/json"
    },
    body: JSON.stringify({
      model,
      max_tokens: config.ai.maxTokens,
      system: SYSTEM_PROMPT,
      messages: [{ role: "user", content: prompt }]
    })
  });

  const errorBody = await readErrorBody(res);
  if (!res.ok) {
    throw new AppError(`Anthropic API error: ${res.status} ${errorBody}`, 502);
  }

  const data = (await res.json()) as AnthropicMessagesResponse;
  const text = data.content[0]?.text;
  if (text === undefined || text === "") {
    throw new AppError("Anthropic API returned empty content", 502);
  }
  const tokensUsed = (data.usage?.input_tokens ?? 0) + (data.usage?.output_tokens ?? 0);

  return {
    text,
    tokensUsed,
    provider: "anthropic",
    model
  };
}

async function callOpenAI(prompt: string): Promise<LLMResponse> {
  const model = config.ai.modelOpenai;
  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.ai.openaiKey}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model,
      max_tokens: config.ai.maxTokens,
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: prompt }
      ]
    })
  });

  const errorBody = await readErrorBody(res);
  if (!res.ok) {
    throw new AppError(`OpenAI API error: ${res.status} ${errorBody}`, 502);
  }

  const data = (await res.json()) as OpenAIChatResponse;
  const text = data.choices[0]?.message?.content;
  if (text === undefined || text === "") {
    throw new AppError("OpenAI API returned empty content", 502);
  }

  return {
    text,
    tokensUsed: data.usage?.total_tokens ?? 0,
    provider: "openai",
    model
  };
}

async function callOpenRouter(prompt: string): Promise<LLMResponse> {
  const model = config.ai.modelOpenrouter;
  const body = JSON.stringify({
    model,
    max_tokens: config.ai.maxTokens,
    messages: [
      { role: "system", content: SYSTEM_PROMPT },
      { role: "user", content: prompt }
    ]
  });

  const MAX_RETRIES = 3;
  const RETRY_DELAY_MS = 5000;

  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.ai.openrouterKey}`,
        "Content-Type": "application/json",
        "HTTP-Referer": "https://sgcf.app",
        "X-Title": "SGCF AI Studio"
      },
      body
    });

    if (res.status === 429 && attempt < MAX_RETRIES) {
      const retryAfter = Number(res.headers.get("Retry-After") ?? 0);
      const delay = retryAfter > 0 ? retryAfter * 1000 : RETRY_DELAY_MS * attempt;
      await new Promise((resolve) => setTimeout(resolve, delay));
      continue;
    }

    if (!res.ok) {
      const errorBody = await readErrorBody(res);
      throw new AppError(`OpenRouter API error: ${res.status} ${errorBody}`, 502);
    }

    const data = (await res.json()) as OpenAIChatResponse;
    const text = data.choices[0]?.message?.content;
    if (text === undefined || text === "") {
      throw new AppError("OpenRouter API returned empty content", 502);
    }

    return {
      text,
      tokensUsed: data.usage?.total_tokens ?? 0,
      provider: "openrouter",
      model
    };
  }

  throw new AppError("OpenRouter API unavailable after retries", 502);
}

async function callMistral(prompt: string): Promise<LLMResponse> {
  const model = config.ai.modelMistral;
  const res = await fetch("https://api.mistral.ai/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.ai.mistralKey}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model,
      max_tokens: config.ai.maxTokens,
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: prompt }
      ]
    })
  });

  const errorBody = await readErrorBody(res);
  if (!res.ok) {
    throw new AppError(`Mistral API error: ${res.status} ${errorBody}`, 502);
  }

  const data = (await res.json()) as OpenAIChatResponse;
  const text = data.choices[0]?.message?.content;
  if (text === undefined || text === "") {
    throw new AppError("Mistral API returned empty content", 502);
  }

  return {
    text,
    tokensUsed: data.usage?.total_tokens ?? 0,
    provider: "mistral",
    model
  };
}

export async function generateLatex(prompt: string): Promise<LLMResponse> {
  try {
    const p = config.ai.provider;
    if (p === "anthropic") {
      return await callAnthropic(prompt);
    }
    if (p === "openai") {
      return await callOpenAI(prompt);
    }
    if (p === "mistral") {
      return await callMistral(prompt);
    }
    if (p === "openrouter") {
      return await callOpenRouter(prompt);
    }
    throw new AppError(`Unknown AI provider: ${p}`, 500);
  } catch (err: unknown) {
    if (err instanceof AppError) {
      throw err;
    }
    const message = err instanceof Error ? err.message : String(err);
    throw new AppError(`AI provider unavailable: ${message}`, 502);
  }
}

export function getProviderInfo(): { provider: string; model: string } {
  const p = config.ai.provider;
  if (p === "anthropic") {
    return { provider: p, model: config.ai.modelAnthropic };
  }
  if (p === "openai") {
    return { provider: p, model: config.ai.modelOpenai };
  }
  if (p === "mistral") {
    return { provider: p, model: config.ai.modelMistral };
  }
  if (p === "openrouter") {
    return { provider: p, model: config.ai.modelOpenrouter };
  }
  return { provider: p, model: "" };
}
