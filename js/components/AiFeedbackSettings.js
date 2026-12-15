// js/components/AiFeedbackSettings.js
// On-page configuration for the OpenAI-compatible feedback endpoint.
// Fields auto-save to localStorage; the key never leaves the browser except
// to the configured endpoint itself.

import {
  loadFeedbackConfig,
  saveFeedbackConfig,
} from "../utils/FeedbackConfig.js";
import { fetchModels } from "../utils/AiFeedbackClient.js";

class AiFeedbackSettings extends HTMLElement {
  constructor() {
    super();
    this.config = loadFeedbackConfig();
  }

  connectedCallback() {
    this.render();
    this.populateValues();
    this.setupEventListeners();
    // Pre-fill the picker quietly if feedback is on and the endpoint is usable.
    if (this.config.enabled && this.config.baseUrl) {
      this.loadModels(true);
    }
  }

  render() {
    this.innerHTML = /* html */ `
      <h2 class="panel-title feedback-settings-title">AI Feedback</h2>
      <label class="feedback-toggle" for="feedback-enabled">
        <input type="checkbox" id="feedback-enabled" aria-describedby="feedback-enabled-hint" />
        <span>Enable AI feedback</span>
      </label>
      <p id="feedback-enabled-hint" class="feedback-hint hidden">
        Runs against any OpenAI-compatible chat endpoint (Ollama, OpenAI, LM
        Studio...). Text only: the saved transcript and question are sent to
        the endpoint you configure below.
      </p>

      <div class="feedback-fields hidden">
        <div class="feedback-field">
          <label class="field-label" for="feedback-base-url">Endpoint base URL</label>
          <input
            id="feedback-base-url"
            class="feedback-input"
            type="url"
            placeholder="http://localhost:11434/v1"
            autocomplete="off"
            spellcheck="false"
          />
          <p class="feedback-hint">Base only - /chat/completions and /models are appended for you.</p>
        </div>

        <div class="feedback-field">
          <label class="field-label" for="feedback-api-key">API key (optional)</label>
          <input
            id="feedback-api-key"
            class="feedback-input"
            type="password"
            placeholder="Leave empty for local Ollama"
            autocomplete="off"
          />
          <p class="feedback-hint">Stored in this browser only, sent only to the base URL above.</p>
        </div>

        <div class="feedback-field">
          <label class="field-label" for="feedback-model">Model</label>
          <div class="feedback-model-row">
            <select id="feedback-model" class="camera-select">
              <option value="">Load models first</option>
            </select>
            <button id="feedback-load-models" class="nickelodeon-btn">Load Models</button>
          </div>
          <p id="feedback-model-error" class="feedback-error hidden" role="alert"></p>
        </div>

        <div class="feedback-field">
          <label class="field-label" for="feedback-temperature">Temperature</label>
          <input
            id="feedback-temperature"
            class="feedback-input feedback-temperature"
            type="number"
            min="0"
            max="1"
            step="0.1"
          />
          <p class="feedback-hint">Keep it low for consistent critiques.</p>
        </div>

        <div class="feedback-field feedback-field-wide">
          <label class="field-label" for="feedback-custom">Custom coaching instructions (optional)</label>
          <textarea
            id="feedback-custom"
            class="feedback-input"
            rows="2"
            placeholder="e.g. I am interviewing for Staff Engineering Manager roles in fintech."
          ></textarea>
        </div>
      </div>
      <p id="feedback-settings-status" class="feedback-hint" role="status"></p>
    `;
  }

  populateValues() {
    const { config } = this;
    this.querySelector("#feedback-enabled").checked = Boolean(config.enabled);
    this.querySelector("#feedback-base-url").value = config.baseUrl || "";
    this.querySelector("#feedback-api-key").value = config.apiKey || "";
    this.querySelector("#feedback-temperature").value = config.temperature ?? 0.3;
    this.querySelector("#feedback-custom").value = config.customInstructions || "";
    this.populateModelSelect(config.model || "");
    this.updateFieldsVisibility();
  }

  // Collapsed by default: only the toggle shows until it is switched on.
  updateFieldsVisibility() {
    const checkbox = this.querySelector("#feedback-enabled");
    const show = Boolean(checkbox && checkbox.checked);

    const hint = this.querySelector("#feedback-enabled-hint");
    if (hint) hint.classList.toggle("hidden", !show);

    const fields = this.querySelector(".feedback-fields");
    if (fields) fields.classList.toggle("hidden", !show);

    // Stale inline errors should not linger while collapsed.
    if (!show) {
      const modelError = this.querySelector("#feedback-model-error");
      if (modelError) modelError.classList.add("hidden");
    }
  }

  populateModelSelect(selectedModel, models) {
    const select = this.querySelector("#feedback-model");
    if (!select) return;

    const previous = selectedModel ?? this.config.model ?? "";
    select.innerHTML = "";

    if (models && models.length > 0) {
      models.forEach((id) => {
        const option = document.createElement("option");
        option.value = id;
        option.textContent = id;
        select.appendChild(option);
      });
    } else {
      const option = document.createElement("option");
      option.value = "";
      option.textContent = previous ? previous : "Load models first";
      select.appendChild(option);
    }

    if (previous && models && models.includes(previous)) {
      select.value = previous;
    } else if (previous && (!models || !models.includes(previous))) {
      // Model saved earlier is not in the list (endpoint changed); still show it.
      const option = document.createElement("option");
      option.value = previous;
      option.textContent = `${previous} (saved)`;
      select.appendChild(option);
      select.value = previous;
    } else if (models && models.length > 0) {
      // No model chosen yet. A rebuilt select silently displays its first
      // option without firing a change event, which used to leave
      // config.model empty while the dropdown looked configured. Preselect
      // the first model and persist it so what you see is what is saved.
      select.value = models[0];
      this.updateConfig("model", models[0]);
    }
  }

  updateConfig(field, value) {
    this.config = saveFeedbackConfig({
      ...this.config,
      [field]: value,
    });
    const status = this.querySelector("#feedback-settings-status");
    if (status) {
      status.textContent = "Settings saved.";
      clearTimeout(this.statusTimer);
      this.statusTimer = setTimeout(() => {
        status.textContent = "";
      }, 2000);
    }
  }

  setupEventListeners() {
    const enabled = this.querySelector("#feedback-enabled");
    if (enabled) {
      enabled.addEventListener("change", () => {
        this.updateConfig("enabled", enabled.checked);
        this.updateFieldsVisibility();
        // First-time enable: quietly fetch the model list if we can.
        if (enabled.checked && this.config.baseUrl) {
          this.loadModels(true);
        }
      });
    }

    const baseUrl = this.querySelector("#feedback-base-url");
    if (baseUrl) {
      baseUrl.addEventListener("change", () => {
        this.updateConfig("baseUrl", baseUrl.value.trim());
        this.populateModelSelect("");
      });
    }

    const apiKey = this.querySelector("#feedback-api-key");
    if (apiKey) {
      apiKey.addEventListener("change", () =>
        this.updateConfig("apiKey", apiKey.value.trim()),
      );
    }

    const modelSelect = this.querySelector("#feedback-model");
    if (modelSelect) {
      modelSelect.addEventListener("change", () =>
        this.updateConfig("model", modelSelect.value),
      );
    }

    const loadButton = this.querySelector("#feedback-load-models");
    if (loadButton) {
      loadButton.addEventListener("click", () => this.loadModels(false));
    }

    const temperature = this.querySelector("#feedback-temperature");
    if (temperature) {
      temperature.addEventListener("change", () => {
        const parsed = parseFloat(temperature.value);
        const safe = Number.isFinite(parsed)
          ? Math.min(1, Math.max(0, parsed))
          : 0.3;
        temperature.value = safe;
        this.updateConfig("temperature", safe);
      });
    }

    const custom = this.querySelector("#feedback-custom");
    if (custom) {
      custom.addEventListener("change", () =>
        this.updateConfig("customInstructions", custom.value.trim()),
      );
    }
  }

  // Load the model list from /v1/models. Quiet errors only on the silent
  // autoload; explicit button presses get the inline error treatment.
  async loadModels(silent) {
    const errorDisplay = this.querySelector("#feedback-model-error");
    const loadButton = this.querySelector("#feedback-load-models");
    const baseUrl = this.config.baseUrl;

    if (!baseUrl) {
      if (!silent && errorDisplay) {
        errorDisplay.textContent = "Enter an endpoint base URL first.";
        errorDisplay.classList.remove("hidden");
      }
      return;
    }

    if (loadButton) loadButton.disabled = true;
    try {
      const models = await fetchModels(baseUrl, this.config.apiKey);
      this.populateModelSelect(this.config.model, models);
      if (errorDisplay) errorDisplay.classList.add("hidden");
      if (!models.length && !silent) {
        if (errorDisplay) {
          errorDisplay.textContent =
            "The endpoint returned an empty model list.";
          errorDisplay.classList.remove("hidden");
        }
      }
    } catch (error) {
      if (errorDisplay) {
        errorDisplay.textContent = error.message;
        errorDisplay.classList.remove("hidden");
      }
      if (!silent) console.error("Loading models failed:", error);
    } finally {
      if (loadButton) loadButton.disabled = false;
    }
  }
}

customElements.define("ai-feedback-settings", AiFeedbackSettings);

export default AiFeedbackSettings;
