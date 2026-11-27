# OpenCode Prompt: Categorised Interview Question Bank

You are working in `/home/sam/shared/personal-data/face-practice`, a small vanilla-JavaScript interview practice app. Read this file first, then read `README.md`, `index.html`, `js/app.js`, `js/components/InterviewQuestionPanel.js`, `js/components/RecordingControls.js`, `js/utils/RecordingDatabase.js`, and `styles.css` before changing anything.

## Goal

Turn the single hardcoded question list into a categorised question bank. The user should be able to:

1. Pick a category from a dropdown.
2. Step through the questions in that category.
3. Pick a random question in that category.
4. Add a custom question to the current category.
5. Start recording and have the recording saved with both the question and the category.
6. See the category on each saved recording.

The app should stay simple: vanilla JavaScript, Web Components, no React, no Svelte, no build step, no new framework, no npm dependency.

## Current codebase

- `index.html` loads Tailwind from a CDN, `styles.css`, and `js/app.js` as a module.
- `js/app.js` imports the two web components.
- `js/components/InterviewQuestionPanel.js` owns a hardcoded `questions` array, previous/next, and a prompt-based "Add Question".
- `js/components/RecordingControls.js` owns camera, MediaRecorder, Web Speech API captions, IndexedDB save/load, and rendering recording cards.
- `js/utils/RecordingDatabase.js` stores recordings in IndexedDB (`InterviewPracticeDB`, version 1) with `question`, `transcript`, `videoData`, `videoType`, and `timestamp`.
- `styles.css` holds the Nickelodeon-style buttons, borders, shadows, and responsive layout. Preserve that look.

Known issues you may fix while you are in here:

- `RecordingControls.js` has a typo: it queries `#captitions-display` instead of `#captions-display`, so live captions never update.
- The camera `<select>` lives outside `<recording-controls>` in `index.html`, but `RecordingControls.js` queries it with `this.querySelector`, so the change listener never finds it. Fix the query or move the selector inside the component. Do not break the camera feature.
- `playRecording()` is still an alert placeholder. Leave it alone unless the category work requires touching it.

## What to build

### 1. New data file

Create `js/data/questions.js`.

Export one named constant:

```js
export const QUESTION_CATEGORIES = [
  {
    id: "screening",
    label: "Screening and Motivation",
    questions: [
      "Tell me about yourself.",
      // ...
    ],
  },
  // ...
];
```

Rules:

- Each category has a stable lowercase kebab-case `id`.
- Each category has a human-readable `label`.
- `questions` is a plain array of strings.
- Keep the data file free of DOM code.
- The question bank below is the starting content. You may copy it as-is.

### 2. Category selector and question navigation

Update `InterviewQuestionPanel` to:

- Import `QUESTION_CATEGORIES`.
- Render a category `<select>` above the question display.
- Render the current question inside the existing `.question-display`.
- Render a small counter, for example `Question 3 of 14`.
- Keep Previous and Next buttons. Disable Previous at the first question and Next at the last question.
- Add a Random button that selects a different question in the current category when the category has at least two questions.
- Keep Add Question, but add the new question to the current category, not one global list.
- When the category changes, reset the question index to 0 and update the display.
- Use the existing Nickelodeon button classes for controls.
- Add a `category-select` class or reuse the `#camera-select` styling. Keep it consistent with the current look.

Add a method on the component:

```js
getCurrentSelection() {
  return {
    categoryId: this.currentCategory.id,
    categoryLabel: this.currentCategory.label,
    question: this.currentCategory.questions[this.currentQuestionIndex],
  };
}
```

Also dispatch a custom event whenever the selection changes:

```js
this.dispatchEvent(new CustomEvent("question-selected", {
  bubbles: true,
  detail: this.getCurrentSelection(),
}));
```

The event should fire on initial render, category change, previous, next, random, and add.

### 3. Recording metadata

Update `RecordingControls` so a recording stores:

```js
{
  question,
  categoryId,
  categoryLabel,
  transcript,
  videoBlob,
  timestamp,
}
```

The simplest approach:

- Listen for `question-selected` on `document` or on the panel.
- Keep `this.currentQuestion`, `this.currentCategoryId`, and `this.currentCategoryLabel`.
- In `saveRecording`, use those values. Fall back to the existing `#current-question` text and `uncategorised` if no event has fired yet.

Update `RecordingDatabase`:

- Bump the database version from 1 to 2.
- In `onupgradeneeded`, keep the existing `recordings` store and add a `categoryId` index if it does not exist.
- Do not wipe existing recordings.
- Store `categoryId` and `categoryLabel` on new recordings.
- Old recordings without a category must still load. Display them as `Uncategorised`.

Update the recording card UI:

- Show the category as a small badge or label above or beside the question.
- Keep the question, timestamp, transcript, Play, and Delete controls.
- Do not break the existing delete flow.

### 4. Custom questions

Persist custom questions in `localStorage` so they survive a refresh.

Suggested key:

```text
interviewPractice.customQuestions.v1
```

Shape:

```json
{
  "screening": ["A custom question"],
  "behavioural": ["Another custom question"]
}
```

On load, merge the custom questions into the matching category. On Add Question, save the updated list. If `localStorage` is unavailable, keep the question in memory and do not crash.

### 5. README

Update `README.md` with:

- The new category picker.
- The new `js/data/questions.js` file.
- The recording metadata change.
- A short note that custom questions are stored in `localStorage`.
- A short note that old recordings show as `Uncategorised`.

## Question bank

Use these categories and questions as the initial seed. Keep the wording. You can add a few more only if they fit the category.

### Category: Screening and Motivation

```text
Tell me about yourself.
Walk me through your resume.
Why do you want to work here?
Why did you apply to this role?
Why are you leaving your current role?
What are you looking for in your next role?
What do you know about the company?
What are your strengths?
What are your weaknesses?
Why should we hire you?
Where do you see yourself in five years?
What motivates you?
What kind of team do you work best in?
What are your salary expectations?
When can you start?
Are you open to relocation or hybrid work?
What questions do you have for us?
What are two reasons not to hire you?
What triggers you as a person?
Tell me about the last feedback you received from a supervisor.
Tell me about a time you misread your audience.
```

### Category: Behavioural and Culture Fit

```text
Tell me about a time you pushed beyond your comfort zone.
Tell me about a decision that went wrong and cost money or time.
Tell me about a gap you spotted and took initiative on.
Tell me about a colleague who kept disagreeing with you, and how you kept trust.
How do you handle someone challenging your work on a call?
Tell me about a time you kept a team calm under pressure.
Tell me about a time you had to deliver bad news.
Tell me about a time you disagreed with your manager.
Tell me about a time you had to influence without authority.
Tell me about a time you failed.
Tell me about a time you received difficult feedback.
Tell me about a time you had to make a decision with incomplete information.
Tell me about a time you had to prioritise competing demands.
Tell me about a time you mentored someone.
Tell me about a time you had to say no.
Tell me about a time you changed your mind.
Tell me about a time you worked with a difficult stakeholder.
Tell me about a time you improved a process.
Tell me about a time you had to manage up.
Tell me about a time you had to handle ambiguity.
Tell me about a time you had to make a trade-off.
Tell me about a time you led without a title.
Tell me about a time you delivered under a tight deadline.
Tell me about a time you had to protect your team.
```

### Category: EM Leadership

```text
How many direct reports have you had?
Tell me about managing an underperformer.
Tell me about a hire you fought for, or a rejection you held.
How do you handle a promotion request you do not think is ready?
Tell me about a restructuring or change you led.
How do you run one-on-ones?
How do you set goals and measure performance?
How do you handle conflict between two engineers?
How do you handle a senior engineer who disagrees with you?
How do you build trust in a new team?
How do you handle a team that is missing deadlines?
How do you handle burnout on your team?
How do you handle layoffs or redundancies?
How do you hire?
How do you handle a termination?
How do you build a career framework?
How do you set technical direction?
How do you balance hands-on work and management?
What is your leadership style?
What is your organizational style?
Tell me about a time your leadership style was not setting the right standard.
Tell me about a time you had to push back on management.
Tell me about a time you had to make a people decision without perfect information.
Why should we hire you as an EM rather than a tech lead?
What would you do in your first ninety days?
How do you measure engineering productivity?
How do you handle a high performer who is disruptive?
How do you handle a low performer who is well liked?
Tell me about a time you grew someone into a bigger role.
Tell me about a time you had to say no to a stakeholder.
```

### Category: System Design

```text
Design a URL shortener.
Design a rate limiter.
Design a notification fan-out system.
Design an event pipeline at four million messages per day.
Design a multi-tenant identity service.
Design a payment provider integration with webhooks and reconciliation.
Design an audit log for regulated access.
Design a search and booking system for fifty million patients and five hundred thousand practitioners.
Design a CSV ingestion pipeline with flaky enrichment and a rate limit of twenty messages per ten seconds.
Design a job scheduler.
Design a file upload service.
Design a feature flag service.
Design a metrics and monitoring pipeline.
Design a multi-tenant SaaS API.
Design a CI/CD pipeline for Auth0 Actions.
Design an MCP server with authentication and tool permissions.
Design an agent orchestration system.
Design a RAG pipeline.
Design an evaluation harness for LLM output.
Design a document OCR pipeline.
Design an idempotency strategy for payments.
Design a cache invalidation strategy.
Design a read-heavy search system with stale data tolerance.
Design a write-heavy booking system with strong consistency.
Design a multi-country policy engine.
Design an observability strategy with logs, metrics, traces, and SLOs.
Design a retry and backoff strategy for a flaky downstream.
Design a dead-letter and replay strategy.
Design a tenant isolation model.
Design a secrets management approach.
Design an incident response runbook.
```

### Category: Technical Deep Dives

```text
Explain event-driven architecture and when not to use it.
How do you handle at-least-once versus exactly-once delivery?
How do you design idempotency?
How do you handle backpressure?
How do you debug a distributed system?
How do you design APIs?
REST versus GraphQL versus gRPC.
How do you handle database migrations?
SQL versus NoSQL.
How do you model multi-tenancy?
How do you secure an API?
Walk me through OAuth 2.1 and OIDC.
How do you secure MCP agents?
How do you evaluate LLM output?
How do you prevent prompt injection?
How do you handle tool permissions for agents?
How do you design agent memory?
How do you handle context windows and compaction?
How do you test AI-generated code?
How do you monitor an LLM feature?
How do you handle hallucinations?
How do you choose embeddings and a vector store?
How do you handle PII in logs?
How do you design a secure CI/CD pipeline?
How do you handle secrets in CI?
How do you handle supply chain security?
How do you threat model a service?
How do you handle incident response?
How do you do a code review?
```

### Category: AI and Agentic Engineering

```text
Explain how an MCP server works.
How does authentication work for an MCP server?
How do you authorise a tool call?
How do you design an agent harness?
How do you keep an agent from taking an unsafe action?
How do you evaluate an agent workflow?
How do you test an agent workflow?
How do you observe an agent in production?
How do you handle retries and failure recovery in an agent?
How do you handle structured output?
How do you validate model output before it hits a user?
How do you prevent a prompt injection from reaching a tool?
How do you design memory for a long-running agent?
How do you handle context compaction?
How do you decide between one agent and multiple agents?
How do you coordinate multiple agents?
How do you measure the cost of an agent?
How do you measure the latency of an agent?
How do you stop an agent from looping?
How do you audit what an agent did?
How do you handle secrets and credentials for agents?
How do you keep human approval in the loop?
```

### Category: Code Review and Debugging

```text
Walk me through this code.
Why did you choose this data structure?
What would you change if traffic grew ten times?
How would you test this?
What happens if this downstream fails?
How would you debug this in production?
What did you reject from the AI-generated code?
How do you validate AI-generated code?
How do you review a pull request?
How do you handle a flaky test?
How do you handle a production incident?
How do you handle a performance regression?
How do you handle a security vulnerability?
How do you handle a dependency upgrade?
How do you handle a legacy codebase?
How do you handle a migration?
How do you handle a rollback?
How do you run a postmortem?
What is the first thing you check when a service is slow?
```

### Category: Past Interviews

```text
Why did you apply to this company?
What red flags and green flags do you look for when hiring?
What was the last feedback you got from your supervisor, and what was the hardest part?
What triggers you as a person?
Tell me about a moment your leadership style was not setting the right standard.
What are two reasons not to hire you?
Tell me about a time you pushed beyond your comfort zone.
Tell me about a decision that went wrong and cost money or time.
Tell me about a gap you spotted and took initiative on.
Tell me about a colleague who kept disagreeing with you, and how you kept trust.
How do you handle someone challenging your work on a call?
Design a payment provider integration. How would you build confidence before shipping?
How would you handle scope when the interviewer asks you to narrow?
How would you design security into a multi-tenant system?
Tell me about your personal role in a key technical decision.
Design a distributed calendar for fifty million patients and five hundred thousand practitioners.
How do you separate search from booking?
How do you prevent double-booking?
How do you handle country-specific rules?
Design a CSV ingestion pipeline with flaky enrichment and a rate-limited analytics service.
How do you handle partial failure and observability?
How do you normalize messy input?
Explain an agentic workflow concretely.
Explain an MCP workflow concretely.
How do you secure tools and authentication for agents?
Tell me about a time you managed an underperformer.
Tell me about a time you led a team through a restructuring.
Tell me about a time you delivered a high-stakes feature under pressure.
What is your leadership style?
What is your organizational style?
Why should we hire you?
```

## Acceptance criteria

The work is done when:

1. The app loads with a category dropdown.
2. Changing category updates the question.
3. Previous and Next stay inside the selected category.
4. Random picks a different question in the selected category.
5. Add Question adds to the selected category and survives a refresh.
6. Starting a recording saves the current question, `categoryId`, and `categoryLabel` to IndexedDB.
7. The recording card shows the category.
8. Existing recordings still load and show `Uncategorised` when they have no category.
9. The camera selector still works.
10. Live captions still work, and the `#captitions-display` typo is fixed.
11. `README.md` describes the new structure.
12. There are no console errors on load or during a recording.

## Manual test plan

Run `make serve` and open `http://localhost:8080`.

1. Open DevTools and confirm there are no errors.
2. Switch between at least three categories.
3. Use Previous, Next, and Random in one category.
4. Add a custom question, refresh the page, and confirm it is still there.
5. Record a short answer.
6. Confirm the recording card shows the question and category.
7. Delete the recording and confirm it disappears from IndexedDB.
8. Refresh the page and confirm the remaining recordings still load.
9. Confirm an old recording without a category shows `Uncategorised`.
10. Confirm camera switching still works.

## Out of scope

- No React, Svelte, Vue, or other framework.
- No build step.
- No backend.
- No authentication.
- No video upload.
- No AI answer assessment.
- No cloud storage.
- No redesign of the Nickelodeon style.

## Style rules

- Keep the existing visual language: black borders, chunky shadows, bright buttons, Comic Sans stack.
- Prefer small pure functions and plain objects.
- Keep the data file separate from the UI.
- Use `textContent` rather than injecting user-entered question text into HTML.
- Do not log secrets or recordings.
- Keep the app usable on mobile.

## Deliverables

- `js/data/questions.js`
- Updated `js/components/InterviewQuestionPanel.js`
- Updated `js/components/RecordingControls.js`
- Updated `js/utils/RecordingDatabase.js`
- Updated `styles.css` if needed
- Updated `README.md`

When you are done, summarise the files changed, the category data shape, the IndexedDB migration, and the manual test results.
