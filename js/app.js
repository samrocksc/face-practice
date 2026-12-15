// import our web components
import InterviewQuestionPanel from "./components/InterviewQuestionPanel.js";
import RecordingControls from "./components/RecordingControls.js";
import AiFeedbackSettings from "./components/AiFeedbackSettings.js";

// Initialize the app when the DOM is loaded
document.addEventListener("DOMContentLoaded", () => {
  // The web components will initialize themselves when connected to the DOM
  const questionPanel = document.querySelector("interview-question-panel");
  const recordingControls = document.querySelector("recording-controls");

  // Reflect the selected question in the page title so prompts can be
  // bookmarked / shared per question.
  if (questionPanel) {
    questionPanel.addEventListener("question-selected", (event) => {
      const detail = event.detail || {};
      document.title = detail.question
        ? `${detail.question} - Interview Practice`
        : "Interview Practice";
    });
  }

  // Keyboard shortcuts: Space toggles recording, arrows navigate questions.
  document.addEventListener("keydown", (event) => {
    const target = event.target;
    const tag = (target.tagName || "").toLowerCase();
    const isInteractive =
      tag === "input" ||
      tag === "textarea" ||
      tag === "select" ||
      tag === "button" ||
      target.isContentEditable;
    const hasModifier = event.metaKey || event.ctrlKey || event.altKey;

    if (isInteractive || hasModifier) return;

    if (event.key === " " || event.code === "Space") {
      if (!recordingControls) return;
      event.preventDefault();
      recordingControls.toggleRecording();
    } else if (event.key === "ArrowLeft" && questionPanel) {
      event.preventDefault();
      questionPanel.previousQuestion();
    } else if (event.key === "ArrowRight" && questionPanel) {
      event.preventDefault();
      questionPanel.nextQuestion();
    }
  });
});
