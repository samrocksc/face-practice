// js/components/InterviewQuestionPanel.js
import { QUESTION_CATEGORIES } from "../data/questions.js";

const CUSTOM_QUESTIONS_KEY = "interviewPractice.customQuestions.v1";
const SELECTION_KEY = "interviewPractice.selection.v1";
const RANDOM_MEMORY_SIZE = 5;

class InterviewQuestionPanel extends HTMLElement {
    constructor() {
        super();
        this.categories = this.mergeCustomQuestions(QUESTION_CATEGORIES, this.loadCustomQuestions());
        this.currentCategoryId = this.loadSavedCategoryId();
        this.currentQuestionIndex = this.loadSavedIndex();
        this.recentRandomIndexes = [];
    }

    connectedCallback() {
        this.render();
        this.setupEventListeners();
        // Post-render so listeners outside this element see final state.
        requestAnimationFrame(() => this.dispatchSelection());
    }

    // --- state helpers ---

    get currentCategory() {
        return this.categories.find((category) => category.id === this.currentCategoryId) || this.categories[0];
    }

    get questions() {
        return this.currentCategory.questions;
    }

    getCurrentSelection() {
        const category = this.currentCategory;
        return {
            categoryId: category.id,
            categoryLabel: category.label,
            question: category.questions[this.currentQuestionIndex] || "",
        };
    }

    dispatchSelection() {
        this.dispatchEvent(new CustomEvent("question-selected", {
            bubbles: true,
            detail: this.getCurrentSelection(),
        }));
    }

    // --- persistence ---

    loadCustomQuestions() {
        try {
            const raw = localStorage.getItem(CUSTOM_QUESTIONS_KEY);
            if (!raw) return {};
            const parsed = JSON.parse(raw);
            return parsed && typeof parsed === "object" ? parsed : {};
        } catch (error) {
            return {};
        }
    }

    saveCustomQuestions(customByCategory) {
        try {
            localStorage.setItem(CUSTOM_QUESTIONS_KEY, JSON.stringify(customByCategory));
            return true;
        } catch (error) {
            return false;
        }
    }

    loadSavedSelection() {
        try {
            const raw = localStorage.getItem(SELECTION_KEY);
            if (!raw) return null;
            const parsed = JSON.parse(raw);
            return parsed && typeof parsed === "object" ? parsed : null;
        } catch (error) {
            return null;
        }
    }

    loadSavedCategoryId() {
        const saved = this.loadSavedSelection();
        const exists = saved && this.categories.some((category) => category.id === saved.categoryId);
        return exists ? saved.categoryId : this.categories[0].id;
    }

    loadSavedIndex() {
        const saved = this.loadSavedSelection();
        const sameCategory = saved && saved.categoryId === this.currentCategoryId;
        const index = sameCategory ? Number(saved.index) : 0;
        const max = this.currentCategory.questions.length - 1;
        if (!Number.isInteger(index) || index < 0 || (max >= 0 && index > max)) return 0;
        return index;
    }

    saveSelection() {
        try {
            localStorage.setItem(SELECTION_KEY, JSON.stringify({
                categoryId: this.currentCategoryId,
                index: this.currentQuestionIndex,
            }));
        } catch (error) {
            // Selection is best-effort; stay silent.
        }
    }

    mergeCustomQuestions(categories, customByCategory) {
        return categories.map((category) => {
            const custom = Array.isArray(customByCategory[category.id]) ? customByCategory[category.id] : [];
            const existing = new Set(category.questions.map((question) => question.trim().toLowerCase()));
            const merged = [...category.questions];
            custom.forEach((question) => {
                const key = String(question).trim().toLowerCase();
                if (key && !existing.has(key)) {
                    merged.push(question);
                    existing.add(key);
                }
            });
            return { ...category, questions: merged };
        });
    }

    // --- rendering ---

    render() {
        const category = this.currentCategory;
        const counter = this.questions.length > 0
            ? `Question ${this.currentQuestionIndex + 1} of ${this.questions.length}`
            : "No questions in this category";

        this.innerHTML = /* html */ `
            <h2 class="panel-title">Interview Questions</h2>
            <div class="category-picker mb-4">
                <label for="category-select" class="field-label">Category:</label>
                <select id="category-select" class="category-select">
                    ${this.categories.map((c) => `
                        <option value="${c.id}" ${c.id === category.id ? "selected" : ""}>${c.label}</option>
                    `).join("")}
                </select>
            </div>
            <div class="question-display">
                <p id="current-question">${category.questions[this.currentQuestionIndex] || "Nothing to practice here yet."}</p>
            </div>
            <p id="question-counter" class="muted-note">${counter}</p>
            <div class="question-controls">
                <button id="prev-question" class="nickelodeon-btn" title="Keyboard shortcut: Left arrow" ${this.currentQuestionIndex === 0 ? "disabled" : ""}>Previous</button>
                <button id="next-question" class="nickelodeon-btn" title="Keyboard shortcut: Right arrow" ${this.currentQuestionIndex >= this.questions.length - 1 ? "disabled" : ""}>Next</button>
                <button id="random-question" class="nickelodeon-btn" title="Random picks a question from this category, avoiding your 5 most recent picks" ${this.questions.length < 2 ? "disabled" : ""}>Random</button>
                <button id="add-question" class="nickelodeon-btn nickelodeon-btn-green">Add Question</button>
            </div>
        `;
    }

    setupEventListeners() {
        this.querySelector("#category-select").addEventListener("change", (event) => {
            this.currentCategoryId = event.target.value;
            this.currentQuestionIndex = 0;
            this.recentRandomIndexes = [];
            this.render();
            this.setupEventListeners();
            this.dispatchSelection();
            this.saveSelection();
        });
        this.querySelector("#prev-question").addEventListener("click", () => this.previousQuestion());
        this.querySelector("#next-question").addEventListener("click", () => this.nextQuestion());
        this.querySelector("#random-question").addEventListener("click", () => this.randomQuestion());
        this.querySelector("#add-question").addEventListener("click", () => this.addQuestion());
    }

    rerender() {
        this.render();
        this.setupEventListeners();
        this.dispatchSelection();
    }

    // --- actions ---

    previousQuestion() {
        if (this.currentQuestionIndex === 0) return;
        this.currentQuestionIndex--;
        this.rerender();
        this.saveSelection();
    }

    nextQuestion() {
        if (this.currentQuestionIndex >= this.questions.length - 1) return;
        this.currentQuestionIndex++;
        this.rerender();
        this.saveSelection();
    }

    randomQuestion() {
        const total = this.questions.length;
        if (total < 2) return;

        // Avoid the last N questions this session; fall back to "anything but current".
        let candidates = [];
        for (let i = 0; i < total; i++) {
            if (!this.recentRandomIndexes.includes(i)) candidates.push(i);
        }
        if (candidates.length === 0) {
            for (let i = 0; i < total; i++) {
                if (i !== this.currentQuestionIndex) candidates.push(i);
            }
        }

        const pick = candidates[Math.floor(Math.random() * candidates.length)];
        this.currentQuestionIndex = pick;

        this.recentRandomIndexes = [...this.recentRandomIndexes, pick].slice(-RANDOM_MEMORY_SIZE);
        this.rerender();
        this.saveSelection();
    }

    addQuestion() {
        const input = prompt("Enter a new interview question:");
        if (!input || input.trim() === "") return;

        const question = input.trim();
        const key = question.toLowerCase();
        const isDuplicate = this.questions.some((existing) => existing.trim().toLowerCase() === key);
        if (isDuplicate) return; // silently ignore exact duplicates

        const customByCategory = this.loadCustomQuestions();
        const categoryCustom = Array.isArray(customByCategory[this.currentCategoryId])
            ? customByCategory[this.currentCategoryId]
            : [];
        customByCategory[this.currentCategoryId] = [...categoryCustom, question];

        const saved = this.saveCustomQuestions(customByCategory);
        if (saved) {
            this.categories = this.mergeCustomQuestions(QUESTION_CATEGORIES, customByCategory);
        } else {
            // localStorage unavailable: keep it in memory for this session.
            this.currentCategory.questions.push(question);
        }

        // Jump straight to the new question.
        this.currentQuestionIndex = this.questions.indexOf(question);
        this.currentQuestionIndex = this.currentQuestionIndex === -1 ? 0 : this.currentQuestionIndex;
        this.recentRandomIndexes = [];
        this.rerender();
        this.saveSelection();
    }
}

customElements.define('interview-question-panel', InterviewQuestionPanel);

export default InterviewQuestionPanel;
