// js/components/RecordingControls.js
import recordingDB from "../utils/RecordingDatabase.js";
import {
  loadFeedbackConfig,
  isFeedbackConfigured,
} from "../utils/FeedbackConfig.js";
import { requestFeedback } from "../utils/AiFeedbackClient.js";

class RecordingControls extends HTMLElement {
  constructor() {
    super();
    this.mediaRecorder = null;
    this.recordedChunks = [];
    this.recordingStartTime = null;
    this.recordingInterval = null;
    this.stream = null;
    this.speechRecognition = null;
    this.isRecording = false;
    this.selectedCameraId = null;
    this.cameras = [];
    this.transcript = ""; // Store speech recognition transcript
    // Finals accumulated across speech-recognition restarts (see onend)
    this.transcriptFinals = "";
    this.transcriptCarryPending = false;
    // Current question metadata, kept in sync with the question panel
    this.currentQuestion = "";
    this.currentCategoryId = "uncategorised";
    this.currentCategoryLabel = "Uncategorised";
    // Countdown timer: duration in seconds, chosen before each answer
    this.countdownDuration = 120;
    this.countdownEndTime = null;
    this.countdownInterval = null;
  }

  handleQuestionSelected(event) {
    const detail = event.detail || {};
    if (detail.question) this.currentQuestion = detail.question;
    if (detail.categoryId) this.currentCategoryId = detail.categoryId;
    if (detail.categoryLabel) this.currentCategoryLabel = detail.categoryLabel;
  }

  connectedCallback() {
    this.render();
    this.setupEventListeners();
    this.initializeSpeechRecognition();

    // Stay in sync with the question panel's current selection
    document.addEventListener("question-selected", (event) =>
      this.handleQuestionSelected(event),
    );
    // Pick up an initial selection if it has already been dispatched
    this.addEventListener("question-selected", (event) =>
      this.handleQuestionSelected(event),
    );

    // Load existing recordings from IndexedDB after a short delay to ensure DOM is ready
    setTimeout(() => {
      this.loadRecordingsFromDB();
    }, 100);
  }

  render() {
    this.innerHTML = /* html */ `
            <section class="panel" aria-label="Recording controls">
            <div class="camera-picker mb-4">
                <label for="camera-select" class="field-label"
                  >Select Camera:</label
                >
                <select
                  id="camera-select"
                  class="camera-select"
                  aria-label="Camera selection"
                ></select>
                <button id="refresh-cameras" class="nickelodeon-btn">
                  Refresh Cameras
                </button>
            </div>

            <div id="permission-primer" class="permission-primer">
                <p>
                  This app needs your <strong>camera and microphone</strong> to
                  record practice answers. Video never leaves your browser -
                  recordings stay in your browser's local database.
                </p>
                <button id="grant-permissions" class="nickelodeon-btn nickelodeon-btn-green">
                  Enable Camera &amp; Mic
                </button>
                <p id="permission-error" class="permission-error hidden" role="alert"></p>
            </div>

            <div class="video-container">
                <video id="video-preview" autoplay muted playsinline></video>
                <div id="captions-display" class="captions-overlay">Speak to see captions here...</div>
                <div id="countdown-display" class="countdown-overlay hidden" aria-live="off">2:00</div>
            </div>

            <div class="recording-controls">
                <button id="start-recording" class="nickelodeon-btn nickelodeon-btn-red" title="Keyboard shortcut: Space">Start Recording</button>
                <button id="stop-recording" class="nickelodeon-btn nickelodeon-btn-blue" title="Keyboard shortcut: Space" disabled>Stop Recording</button>
                <button id="playback" class="nickelodeon-btn nickelodeon-btn-green" disabled>Play Recording</button>
                <div class="countdown-picker">
                    <label for="countdown-select" class="field-label">Max answer length:</label>
                    <select id="countdown-select" class="camera-select" aria-label="Countdown duration">
                        <option value="60">1:00</option>
                        <option value="90">1:30</option>
                        <option value="120" selected>2:00</option>
                        <option value="180">3:00</option>
                        <option value="300">5:00</option>
                    </select>
                </div>
            </div>

            <div class="recording-status">
                <span id="recording-indicator" class="recording-dot hidden" aria-hidden="true"></span>
                <span id="recording-status-text" class="recording-status-text">Not recording</span>
                <span id="recording-time" class="recording-timer">00:00</span>
            </div>
            </section>
        `;
  }

  setupEventListeners() {
    this.querySelector("#start-recording").addEventListener("click", () =>
      this.startRecording(),
    );
    this.querySelector("#stop-recording").addEventListener("click", () =>
      this.stopRecording(),
    );
    this.querySelector("#playback").addEventListener("click", () =>
      this.playRecording(),
    );

    // Countdown duration picker
    const countdownSelect = this.querySelector("#countdown-select");
    if (countdownSelect) {
      countdownSelect.addEventListener("change", (e) => {
        this.countdownDuration = parseInt(e.target.value, 10);
      });
    }

    // Camera selection
    const cameraSelect = this.querySelector("#camera-select");
    if (cameraSelect) {
      cameraSelect.addEventListener("change", (e) => {
        this.selectedCameraId = e.target.value;
        this.initializeCamera();
      });
    }

    // Refresh cameras button
    const refreshButton = this.querySelector("#refresh-cameras");
    if (refreshButton) {
      refreshButton.addEventListener("click", () =>
        this.requestPermissions(),
      );
    }

    // Permission primer button (also reused by "Refresh Cameras" to retry)
    const grantButton = this.querySelector("#grant-permissions");
    if (grantButton) {
      grantButton.addEventListener("click", () => this.requestPermissions());
    }
  }

  // Ask for camera/mic access once, from the primer, instead of surprising the
  // user with an instant browser prompt on page load.
  async requestPermissions() {
    try {
      await this.initializeCamera();
      // After initializing camera, enumerate all available cameras
      await this.enumerateCameras();

      // Success: hide the primer and show the video preview
      const primer = this.querySelector("#permission-primer");
      if (primer) primer.classList.add("hidden");
    } catch (error) {
      // initializeCamera already surfaced the error message in the primer
      console.error("Permission request failed:", error);
    }
  }

  async initializeCamera() {
    const errorDisplay = this.querySelector("#permission-error");
    try {
      // Stop existing stream if any
      if (this.stream) {
        this.stream.getTracks().forEach((track) => track.stop());
      }

      const constraints = {
        video: {
          deviceId: this.selectedCameraId
            ? { exact: this.selectedCameraId }
            : undefined,
        },
        audio: true,
      };

      this.stream = await navigator.mediaDevices.getUserMedia(constraints);
      const video = this.querySelector("#video-preview");
      if (video) {
        video.srcObject = this.stream;
      }
      if (errorDisplay) {
        errorDisplay.textContent = "";
        errorDisplay.classList.add("hidden");
      }
    } catch (error) {
      console.error("Error accessing camera:", error);
      // Surface the failure in the primer instead of an alert()
      if (errorDisplay) {
        errorDisplay.textContent =
          error && error.name === "NotAllowedError"
            ? "Camera/mic access was denied. Allow it in your browser's site settings, then try again."
            : "Could not access the camera. Please check that it is connected and try again.";
        errorDisplay.classList.remove("hidden");
      }
      throw error;
    }
  }

  // Space-bar shortcut entry point
  toggleRecording() {
    if (this.isRecording) {
      this.stopRecording();
    } else {
      this.startRecording();
    }
  }

  async enumerateCameras() {
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      this.cameras = devices.filter((device) => device.kind === "videoinput");

      const cameraSelect = this.querySelector("#camera-select");
      if (cameraSelect) {
        cameraSelect.innerHTML = "";
        this.cameras.forEach((camera, index) => {
          const option = document.createElement("option");
          option.value = camera.deviceId;
          option.textContent = camera.label || `Camera ${index + 1}`;
          cameraSelect.appendChild(option);
        });
      }
    } catch (error) {
      console.error("Error enumerating cameras:", error);
    }
  }

  initializeSpeechRecognition() {
    // Check if SpeechRecognition is available
    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;

    if (SpeechRecognition) {
      this.speechRecognition = new SpeechRecognition();
      this.speechRecognition.continuous = true;
      this.speechRecognition.interimResults = true;

      this.speechRecognition.onresult = (event) => {
        // Rebuild from ALL results, not just event.resultIndex onwards: the
        // results list carries every final + interim so far, while
        // resultIndex only marks what is new in this event. The old handler
        // started from resultIndex and overwrote the transcript, which
        // dropped everything except the newest sentence chunk.
        let finals = "";
        let interim = "";

        for (let i = 0; i < event.results.length; i++) {
          const result = event.results[i];
          if (result.isFinal) {
            finals += result[0].transcript + " ";
          } else {
            interim += result[0].transcript;
          }
        }

        if (this.transcriptCarryPending) {
          // Recognition restarted (see onend): event.results only covers the
          // new session, so prefix the finals captured before the restart.
          finals = this.transcriptFinals + finals;
          this.transcriptCarryPending = false;
        }
        this.transcriptFinals = finals;

        // Update the transcript property
        this.transcript = finals + interim;

        // Update captions display
        const captionsDisplay = this.querySelector("#captions-display");
        if (captionsDisplay) {
          captionsDisplay.textContent =
            this.transcript || "Speak to see captions here...";
        }
      };

      this.speechRecognition.onerror = (event) => {
        console.error("Speech recognition error:", event.error);
      };

      // Chrome periodically stops continuous recognition (silence timeouts,
      // engine hiccups). Restart while still recording and carry the finals
      // so the answer transcript stays complete end to end.
      this.speechRecognition.onend = () => {
        if (this.isRecording && this.speechRecognition) {
          this.transcriptCarryPending = true;
          try {
            this.speechRecognition.start();
          } catch (error) {
            console.error("Speech recognition restart failed:", error);
          }
        }
      };
    } else {
      console.log("Speech recognition not supported in this browser");

      // Update captions display to show that speech recognition is not available
      const captionsDisplay = this.querySelector("#captions-display");
      if (captionsDisplay) {
        captionsDisplay.textContent =
          "Speech recognition not available in this browser";
      }
    }
  }

  async startRecording() {
    if (!this.stream) {
      // No permission yet: show the primer instead of an interruptive alert
      const primer = this.querySelector("#permission-primer");
      const errorDisplay = this.querySelector("#permission-error");
      if (primer) primer.classList.remove("hidden");
      if (errorDisplay) {
        errorDisplay.textContent =
          "Enable your camera and microphone first, then start recording.";
        errorDisplay.classList.remove("hidden");
      }
      return;
    }

    this.recordedChunks = [];
    this.transcript = ""; // Reset transcript
    this.transcriptFinals = "";
    this.transcriptCarryPending = false;

    // Clear captions display
    const captionsDisplay = this.querySelector("#captions-display");
    if (captionsDisplay) {
      captionsDisplay.textContent = "Recording... Speak now!";
    }

    try {
      this.mediaRecorder = new MediaRecorder(this.stream, {
        mimeType: "video/webm",
      });

      this.mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          this.recordedChunks.push(event.data);
        }
      };

      this.mediaRecorder.onstop = () => {
        this.saveRecording();
      };

      this.mediaRecorder.start();
      this.isRecording = true;

      // Start speech recognition if available
      if (this.speechRecognition) {
        this.speechRecognition.start();
      }

      // Update UI
      this.querySelector("#start-recording").disabled = true;
      this.querySelector("#stop-recording").disabled = false;
      this.querySelector("#playback").disabled = true;

      const recordingIndicator = this.querySelector("#recording-indicator");
      recordingIndicator.classList.remove("hidden");
      const statusText = this.querySelector("#recording-status-text");
      if (statusText) statusText.textContent = "REC";

      // Start recording timer
      this.recordingStartTime = Date.now();
      this.updateRecordingTime();
      this.recordingInterval = setInterval(
        () => this.updateRecordingTime(),
        1000,
      );

      // Start answer countdown
      this.startCountdown();
    } catch (error) {
      console.error("Error starting recording:", error);
      alert("Error starting recording: " + error.message);
    }
  }

  stopRecording() {
    if (this.mediaRecorder && this.isRecording) {
      this.mediaRecorder.stop();
      this.isRecording = false;

      // Stop speech recognition if available
      if (this.speechRecognition) {
        this.speechRecognition.stop();
      }

      // Update UI
      this.querySelector("#start-recording").disabled = false;
      this.querySelector("#stop-recording").disabled = true;
      this.querySelector("#playback").disabled = false;

      const recordingIndicator = this.querySelector("#recording-indicator");
      recordingIndicator.classList.add("hidden");
      const statusText = this.querySelector("#recording-status-text");
      if (statusText) statusText.textContent = "Not recording";

      // Stop recording timer
      clearInterval(this.recordingInterval);
      this.querySelector("#recording-time").textContent = "00:00";

      // Stop and reset the countdown overlay
      this.stopCountdown();
    }
  }

  // Countdown that runs while recording; glows red in the last 30 seconds
  // and auto-stops the recording when it hits zero.
  startCountdown() {
    this.countdownEndTime = Date.now() + this.countdownDuration * 1000;
    const display = this.querySelector("#countdown-display");
    if (display) {
      display.classList.remove("hidden", "countdown-warning");
    }
    this.updateCountdown();
    this.countdownInterval = setInterval(() => this.updateCountdown(), 250);
  }

  stopCountdown() {
    clearInterval(this.countdownInterval);
    this.countdownInterval = null;
    this.countdownEndTime = null;
    const display = this.querySelector("#countdown-display");
    if (display) {
      display.classList.add("hidden");
      display.classList.remove("countdown-warning");
    }
  }

  updateCountdown() {
    const display = this.querySelector("#countdown-display");
    if (!display || this.countdownEndTime === null) return;

    const remainingMs = Math.max(0, this.countdownEndTime - Date.now());
    const remainingSeconds = Math.ceil(remainingMs / 1000);
    const minutes = Math.floor(remainingSeconds / 60).toString();
    const seconds = (remainingSeconds % 60).toString().padStart(2, "0");
    display.textContent = `${minutes}:${seconds}`;

    if (remainingSeconds <= 30) {
      display.classList.add("countdown-warning");
    }

    if (remainingSeconds <= 0) {
      this.stopCountdown();
      // Force the wrap-up: stop the recording automatically
      this.stopRecording();
    }
  }

  updateRecordingTime() {
    if (this.recordingStartTime) {
      const elapsed = Date.now() - this.recordingStartTime;
      const totalSeconds = Math.floor(elapsed / 1000);
      const minutes = Math.floor(totalSeconds / 60)
        .toString()
        .padStart(2, "0");
      const seconds = (totalSeconds % 60).toString().padStart(2, "0");
      this.querySelector("#recording-time").textContent =
        `${minutes}:${seconds}`;
    }
  }

  async saveRecording() {
    const blob = new Blob(this.recordedChunks, { type: "video/webm" });

    // Current question metadata from the panel; fall back to the displayed question
    const questionDisplay = document.querySelector("#current-question");
    const question = this.currentQuestion
      || (questionDisplay ? questionDisplay.textContent : "Interview Practice");
    const categoryId = this.currentCategoryId || "uncategorised";
    const categoryLabel = this.currentCategoryLabel || "Uncategorised";

    // Save to IndexedDB
    try {
      const recordingId = await recordingDB.addRecording({
        question: question,
        categoryId: categoryId,
        categoryLabel: categoryLabel,
        transcript: this.transcript,
        videoBlob: blob,
        timestamp: new Date().toISOString(),
      });

      console.log("Recording saved to IndexedDB with ID:", recordingId);

      // The recording card renders from the DB reload below; rendering here
      // as well would append the new take twice.
      this.loadRecordingsFromDB();
    } catch (error) {
      console.error("Error saving recording to IndexedDB:", error);
      alert(
        "Failed to save recording to database. Recording will only be available in this session.",
      );

      // Still display in UI even if DB save fails
      this.displayRecordingInUI(
        blob,
        question,
        this.transcript,
        null,
        categoryId,
        categoryLabel,
      );
    }
  }

  // Build one recording card using textContent so user-entered text is never injected as HTML.
  buildRecordingCard(options) {
    const { blob, question, recordedLabel, transcript, recordingId, categoryId, categoryLabel, feedback } = options;

    const recordingsList = document.querySelector("#recordings-list");
    if (!recordingsList) return null;

    // Remove the empty-state note only. The old check
    // (recordingsList.querySelector("p")) also matched the <p> elements
    // inside recording cards and wiped every saved take.
    const emptyState = document.querySelector("#recordings-empty");
    if (emptyState) emptyState.remove();

    const recordingItem = document.createElement("div");
    recordingItem.className = "recording-item";
    if (recordingId) {
      recordingItem.dataset.recordingId = recordingId; // Use DB ID
    }

    const video = document.createElement("video");
    video.controls = true;
    video.src = URL.createObjectURL(blob);

    const info = document.createElement("div");
    info.className = "recording-info";

    const showMuted = !categoryId || categoryId === "uncategorised";
    const badge = document.createElement("span");
    badge.className = showMuted
      ? "recording-badge recording-badge-muted"
      : "recording-badge";
    badge.textContent = showMuted ? "Uncategorised" : categoryLabel;

    const title = document.createElement("h3");
    title.className = "recording-title";
    title.textContent = question;

    const recorded = document.createElement("p");
    recorded.className = "recording-meta";
    recorded.textContent = `Recorded: ${recordedLabel}`;

    info.appendChild(badge);
    info.appendChild(title);
    info.appendChild(recorded);

    if (transcript) {
      const transcriptLine = document.createElement("p");
      transcriptLine.className = "recording-transcript";
      const strong = document.createElement("strong");
      strong.textContent = "Transcript: ";
      const transcriptText = document.createElement("span");
      transcriptText.textContent = transcript;
      transcriptLine.appendChild(strong);
      transcriptLine.appendChild(transcriptText);
      info.appendChild(transcriptLine);
    }

    const actions = document.createElement("div");
    actions.className = "recording-actions";

    const playButton = document.createElement("button");
    playButton.className = "play-recording nickelodeon-btn nickelodeon-btn-blue";
    playButton.textContent = "Play";
    playButton.addEventListener("click", () => video.play());

    const deleteButton = document.createElement("button");
    deleteButton.className = "delete-recording nickelodeon-btn nickelodeon-btn-red";
    deleteButton.textContent = "Delete";
    deleteButton.addEventListener("click", async () => {
      recordingItem.remove();

      // Delete from IndexedDB if it has an ID
      if (recordingId) {
        try {
          await recordingDB.deleteRecording(recordingId);
          console.log("Recording deleted from IndexedDB");
        } catch (error) {
          console.error("Error deleting recording from IndexedDB:", error);
        }
      }

      // Show message if no recordings left
      if (recordingsList.children.length === 0) {
        const emptyNote = document.createElement("p");
        emptyNote.id = "recordings-empty";
        emptyNote.className = "muted-note empty-state";
        emptyNote.textContent =
          "No recordings yet - enable your camera above and make your first recording.";
        recordingsList.appendChild(emptyNote);
      }
    });

    actions.appendChild(playButton);
    actions.appendChild(deleteButton);

    // AI feedback: explicit button, only meaningful for takes that were
    // saved to the database and have a transcript.
    const feedbackButton = document.createElement("button");
    feedbackButton.className = "feedback-recording nickelodeon-btn nickelodeon-btn-green";
    feedbackButton.textContent = "Get AI Feedback";
    if (!recordingId) {
      feedbackButton.title = "This take is not saved, so feedback cannot be stored.";
    } else if (!transcript) {
      feedbackButton.title = "No transcript was captured for this take.";
    }
    feedbackButton.disabled = !recordingId || !transcript;

    const feedbackBox = document.createElement("div");
    feedbackBox.className = "feedback-box hidden";
    if (feedback) {
      this.renderFeedback(feedbackBox, feedback);
    }
    feedbackButton.addEventListener("click", () =>
      this.runFeedback(feedbackButton, feedbackBox, recordingId, question, transcript),
    );

    actions.appendChild(feedbackButton);
    info.appendChild(actions);
    info.appendChild(feedbackBox);

    recordingItem.appendChild(video);
    recordingItem.appendChild(info);
    recordingsList.appendChild(recordingItem);
    return recordingItem;
  }

  displayRecordingInUI(
    blob,
    question,
    transcript,
    recordingId = null,
    categoryId = "uncategorised",
    categoryLabel = "Uncategorised",
  ) {
    const recordingsList = document.querySelector("#recordings-list");
    if (recordingsList) {
      this.buildRecordingCard({
        blob,
        question,
        recordedLabel: new Date().toLocaleString(),
        transcript,
        recordingId,
        categoryId,
        categoryLabel,
      });
    }
  }

  // Ask the configured endpoint for feedback and persist it on the recording.
  async runFeedback(button, box, recordingId, question, transcript) {
    const config = loadFeedbackConfig();
    if (!config.enabled) {
      this.showFeedbackError(box, "AI feedback is disabled - enable it in the AI Feedback panel.");
      return;
    }
    if (!isFeedbackConfigured(config)) {
      this.showFeedbackError(box, "Pick an endpoint and model in the AI Feedback panel first.");
      return;
    }

    button.disabled = true;
    box.classList.remove("hidden");
    box.innerHTML = "";
    const status = document.createElement("p");
    status.className = "feedback-status";
    status.textContent = "Generating feedback...";
    box.appendChild(status);

    try {
      const feedback = await requestFeedback({
        question,
        transcript,
        wordCount: transcript.trim().split(/\s+/).filter(Boolean).length,
        targetSeconds: this.countdownDuration,
      });
      await recordingDB.saveFeedback(recordingId, feedback);
      this.renderFeedback(box, feedback);
    } catch (error) {
      console.error("AI feedback failed:", error);
      this.showFeedbackError(box, error.message || "Could not get feedback from the endpoint.");
    } finally {
      button.disabled = false;
    }
  }

  // Render a saved feedback object using textContent everywhere so endpoint
  // output is never injected as HTML.
  renderFeedback(container, feedback) {
    container.classList.remove("hidden");
    container.innerHTML = "";

    if (feedback.summary) {
      const summary = document.createElement("p");
      summary.className = "feedback-summary";
      summary.textContent = feedback.summary;
      container.appendChild(summary);
    }

    const grid = document.createElement("div");
    grid.className = "feedback-sections";
    (feedback.sections || []).forEach((section) => {
      const card = document.createElement("div");
      card.className = "feedback-section";

      const head = document.createElement("h4");
      head.className = "feedback-section-title";
      head.textContent = section.label;
      card.appendChild(head);

      if (typeof section.score === "number") {
        const score = document.createElement("span");
        score.className =
          "feedback-score" +
          (section.score >= 7
            ? " feedback-score-good"
            : section.score <= 4
              ? " feedback-score-low"
              : "");
        score.textContent = `${section.score}/10`;
        head.appendChild(score);
      }

      if (section.feedback) {
        const text = document.createElement("p");
        text.className = "feedback-text";
        text.textContent = section.feedback;
        card.appendChild(text);
      }

      if (section.fix) {
        const fix = document.createElement("p");
        fix.className = "feedback-fix";
        fix.textContent = `Next take: ${section.fix}`;
        card.appendChild(fix);
      }

      grid.appendChild(card);
    });
    container.appendChild(grid);

    if (feedback.model) {
      const meta = document.createElement("p");
      meta.className = "feedback-meta muted-note";
      meta.textContent = `${feedback.model} - ${new Date(feedback.createdAt).toLocaleString()}`;
      container.appendChild(meta);
    }
  }

  showFeedbackError(container, message) {
    container.classList.remove("hidden");
    container.innerHTML = "";
    const note = document.createElement("p");
    note.className = "feedback-error";
    note.setAttribute("role", "alert");
    note.textContent = message;
    container.appendChild(note);
  }

  async loadRecordingsFromDB() {
    try {
      const recordings = await recordingDB.getAllRecordings();
      console.log("Loaded recordings from DB:", recordings);

      const recordingsList = document.querySelector("#recordings-list");
      if (recordingsList && recordings.length > 0) {
        // Remove the empty-state note if it is still present (see
        // buildRecordingCard: never wipe the whole grid, cards contain <p>s)
        const emptyState = document.querySelector("#recordings-empty");
        if (emptyState) emptyState.remove();

        // Display each recording in chronological order (oldest first)
        // We use appendChild to add them in the correct order
        for (let i = 0; i < recordings.length; i++) {
          const recording = recordings[i];
          this.buildRecordingCard({
            blob: recording.videoBlob,
            question: recording.question,
            recordedLabel: new Date(recording.timestamp).toLocaleString(),
            transcript: recording.transcript,
            recordingId: recording.id,
            categoryId: recording.categoryId || "uncategorised",
            categoryLabel: recording.categoryLabel || "Uncategorised",
            feedback: recording.feedback || null,
          });
        }
      }
    } catch (error) {
      console.error("Error loading recordings from IndexedDB:", error);
    }
  }

  playRecording() {
    // This would play the last recorded video
    // In a more complete implementation, you might have a selected recording to play
    alert("Playing last recording");
  }
}

customElements.define("recording-controls", RecordingControls);

export default RecordingControls;
