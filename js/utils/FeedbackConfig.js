// js/utils/FeedbackConfig.js
// localStorage-backed settings for the OpenAI-compatible feedback endpoint.
// Everything (including the API key) lives in this browser and is only ever
// sent to the base URL the user configured.

const STORAGE_KEY = "aiFeedbackConfig";

const DEFAULT_CONFIG = {
  enabled: false,
  baseUrl: "",
  apiKey: "",
  model: "",
  temperature: 0.3,
  customInstructions: "",
};

export function loadFeedbackConfig() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_CONFIG };
    return { ...DEFAULT_CONFIG, ...JSON.parse(raw) };
  } catch (error) {
    console.error("Error loading AI feedback config:", error);
    return { ...DEFAULT_CONFIG };
  }
}

export function saveFeedbackConfig(config) {
  const merged = { ...DEFAULT_CONFIG, ...config };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
  } catch (error) {
    console.error("Error saving AI feedback config:", error);
  }
  return merged;
}

// Feedback can only run with an endpoint and a model picked.
export function isFeedbackConfigured(config) {
  return Boolean(config && config.baseUrl && config.model);
}
