// js/utils/AiFeedbackClient.js
// Talks to an OpenAI-compatible chat completions endpoint (Ollama, OpenAI,
// LM Studio, ...) and returns structured interview feedback.

import {
  loadFeedbackConfig,
  isFeedbackConfigured,
} from "./FeedbackConfig.js";

const SECTION_KEYS = ["structure", "length", "content", "terminology", "relevance"];

const SECTION_LABELS = {
  structure: "Structure",
  length: "Length",
  content: "Content",
  terminology: "Terminology",
  relevance: "Relevance",
};

function normalizeBaseUrl(url) {
  return String(url || "").trim().replace(/\/+$/, "");
}

function requestHeaders(apiKey) {
  const base = { "Content-Type": "application/json" };
  if (apiKey) base.Authorization = `Bearer ${apiKey}`;
  return base;
}

// Browsers surface CORS/network failures as a bare TypeError from fetch;
// translate that into something actionable (Ollama's OLLAMA_ORIGINS is the
// common culprit when the app origin differs from the endpoint origin).
function wrapNetworkError(error, action) {
  if (error instanceof TypeError) {
    throw new Error(
      `${action} could not reach the endpoint (network or CORS error). ` +
        "If this is Ollama on another host or port, start it with " +
        'OLLAMA_ORIGINS set to include this page\'s origin, e.g. OLLAMA_ORIGINS="*".',
    );
  }
  throw error;
}

// List model ids from GET /v1/models so the user can pick instead of typing.
export async function fetchModels(baseUrl, apiKey) {
  const response = await fetch(`${normalizeBaseUrl(baseUrl)}/models`, {
    headers: requestHeaders(apiKey),
  }).catch((error) => wrapNetworkError(error, "Loading models"));
  if (!response.ok) {
    throw new Error(
      `Could not load models (HTTP ${response.status}). Check the base URL.`,
    );
  }
  const data = await response.json();
  const ids = (data.data || [])
    .map((model) => model && model.id)
    .filter(Boolean);
  return [...new Set(ids)].sort();
}

function buildSystemPrompt(customInstructions) {
  const lines = [
    "You are a strict but constructive interview coach. The user is practising",
    "answering an interview question out loud. You receive the question and a",
    "transcript of their spoken answer (raw speech-to-text, so it may be a bit",
    "rough).",
    "",
    "Critique the answer on exactly five dimensions:",
    "- structure: signposting, rambling, did the core answer come first",
    "- length: concision and pacing for a spoken answer",
    "- content: specificity, metrics, weak or generic claims",
    "- terminology: use of proper industry terms vs vague filler",
    "- relevance: did it actually answer the question, strength of the closing",
    "",
    "Every piece of feedback must reference something concrete from the",
    "transcript. Be honest; do not inflate scores.",
    "",
    'Respond with ONLY a JSON object (no markdown fences) shaped like:',
    '{"summary": "1-2 sentences", "structure": {"score": 0, "feedback": "...",',
    '"fix": "one concrete thing to change next take"}, "length": {...},',
    '"content": {...}, "terminology": {...}, "relevance": {...}}',
    "Scores are integers 0-10.",
  ];
  if (customInstructions && customInstructions.trim()) {
    lines.push(
      "",
      `Extra coaching focus requested by the user: ${customInstructions.trim()}`,
    );
  }
  return lines.join("\n");
}

function buildUserPrompt(question, transcript, wordCount, targetSeconds) {
  return [
    `Interview question: ${question}`,
    "",
    `Spoken answer transcript (${wordCount} words; target answer length was about ${targetSeconds} seconds):`,
    transcript.trim(),
  ].join("\n");
}

function parseFeedback(rawContent) {
  let text = String(rawContent || "").trim();
  // Some models wrap JSON in fences even when told not to.
  text = text.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start === -1 || end <= start) {
    throw new Error("The endpoint did not return structured feedback.");
  }
  const parsed = JSON.parse(text.slice(start, end + 1));
  return {
    summary: typeof parsed.summary === "string" ? parsed.summary : "",
    sections: SECTION_KEYS.map((key) => {
      const section = parsed[key] || {};
      return {
        key,
        label: SECTION_LABELS[key],
        score: typeof section.score === "number" ? section.score : null,
        feedback: typeof section.feedback === "string" ? section.feedback : "",
        fix: typeof section.fix === "string" ? section.fix : "",
      };
    }),
  };
}

// Sends the question + transcript and returns a normalized feedback object:
// { summary, sections: [{key, label, score, feedback, fix}], model, createdAt }
export async function requestFeedback(options) {
  const { question, transcript, wordCount, targetSeconds } = options || {};
  const config = loadFeedbackConfig();
  if (!isFeedbackConfigured(config)) {
    throw new Error(
      "AI feedback is not configured yet. Set the endpoint and model in the AI Feedback panel.",
    );
  }

  const response = await fetch(
    `${normalizeBaseUrl(config.baseUrl)}/chat/completions`,
    {
      method: "POST",
      headers: requestHeaders(config.apiKey),
      body: JSON.stringify({
        model: config.model,
        temperature: config.temperature,
        stream: false,
        messages: [
          { role: "system", content: buildSystemPrompt(config.customInstructions) },
          {
            role: "user",
            content: buildUserPrompt(question, transcript, wordCount, targetSeconds),
          },
        ],
      }),
    },
  ).catch((error) => wrapNetworkError(error, "Getting feedback"));

  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new Error(
      `Feedback request failed (HTTP ${response.status}): ${detail.slice(0, 200)}`,
    );
  }

  const data = await response.json();
  const content =
    data && data.choices && data.choices[0] && data.choices[0].message
      ? data.choices[0].message.content
      : null;
  if (!content) {
    throw new Error("The endpoint returned no feedback content.");
  }

  const parsed = parseFeedback(content);
  return {
    ...parsed,
    model: config.model,
    createdAt: new Date().toISOString(),
  };
}
