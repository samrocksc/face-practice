# Voice practice when you need to not sound so annoying

A long long time ago, I worked for an asshole named [@monteslu](https://github.com/monteslu). He was a real piece of work, but we were building this cool system
called pagenodes at the time(which may still be around <https://pagenodes.com>). Basically it was a bit of a rewrite of [node-red](https://nodered.org/) but with a focus on web pages as the output medium instead of IoT devices. Over time as a beginning engineer I learned how to love the web apis built into chrome. One of my first modules I built for it was a speech to text module using the web speech api. I thought it was super cool at the time, and I still do. So I built this little app to help people practice interviews using that same api.

I've had the CSS for this laying around for a while, pre LLM for sure, but it wasn't great. I fed it into goose, and had it extend it, and it looks a lot better now.

So recently I stopped working for a job, and decided to start interviewing again. That said I went ahead and built this little app to help me practice answering interview questions. It's pretty simplistic, and I have Features I would
like to add. The goal is to not really use any react or any of that fancy bullshit. Just vanilla JS and webcomponents. If you want to contribute, then please do.

I used goose for a bunch of this, because I didn't want to fiddle with the CSS as much. So shout out to the block [goose](https://block.github.io/goose/) for making my life easier.

Can I do this better in react or svelte or whatever? Probably, but I don't want to, so meh.

## Shit you can do

Try it out at [https://look.imwithstupid.fun](https://look.imwithstupid.fun)

- Record yourself answering common interview questions
- **Categorised question bank**: pick a category (Screening, Behavioural, EM Leadership, System Design, Technical Deep Dives, AI/Agentic, Code Review, Past Interviews) from the dropdown in the question panel
- Previous / Next / Random navigation within the selected category (Random avoids your five most recent picks)
- Add custom questions to the current category; they persist in `localStorage` (`interviewPractice.customQuestions.v1`) and survive a refresh. Your selected category and question also survive a refresh (`interviewPractice.selection.v1`)
- Recordings persist across refreshes (stored in IndexedDB v2, including category metadata: legacy recordings show a muted `Uncategorised` badge, new recordings show their category)
- Real-time speech-to-text captions
- **AI feedback**: point the AI Feedback panel at a local or Tailscale Ollama server (OpenAI-compatible /v1 base), then hit "Get AI Feedback" on a saved take to get structured critique (Structure, Length, Content, Terminology, Relevance) that persists with the recording. No API keys: cloud providers like ollama.com cannot be called from a browser at all, so they are deliberately out of scope
- Camera/mic permission primer (permissions are requested when you opt in, not on page load)
- Keyboard shortcuts: Space toggles recording; Left/Right arrow keys navigate questions
- Recording timer and REC status text while recording
- Whole-face video preview (no cropping) and a favicon
- Video and audio recording
- Playback of your recordings
- Multiple camera support with easy switching (the camera picker now lives inside the recording component)
- Responsive design that works on desktop and mobile

## Shit you **can't** do(yet)

- [ ]track your face
- (write markdown)
- [ ] Download your answers
- [ ] Save your videos(may never happen, i don't want to pay for this)

## How to Use

1. Open `index.html` in a modern web browser (Chrome, Firefox, Edge recommended)
2. Allow camera and microphone permissions when prompted
3. Select your preferred camera from the dropdown (if you have multiple cameras)
4. Select an interview question or add your own
5. Click "Start Recording" to begin practicing
6. Your speech will be transcribed in real-time as captions
7. Click "Stop Recording" when finished
8. Your recording will be saved and displayed in the recordings section
9. Play back your recordings to review your performance

## Browser Requirements

- Modern browser with WebRTC support (Chrome, Firefox, Edge)
- Camera and microphone access
- Speech Recognition API support (Chrome recommended for best results)

## Technical Details

This application is built with:

- Vanilla JavaScript (no frameworks)
- Web Components for modular architecture
- MediaRecorder API for recording
- Web Speech API for real-time captions
- Hand-written CSS (no utility frameworks, works offline)
- Comic Sans display face for headings/buttons (body copy stays system sans)
- CSS Grid and Flexbox for responsive layout

## File Structure

- `index.html` - Main HTML file
- `js/app.js` - Main JavaScript application file
- `js/data/questions.js` - Seed question bank (categories + questions, plain data)
- `js/components/InterviewQuestionPanel.js` - Interview question web component (category picker, navigation, custom questions)
- `js/components/RecordingControls.js` - Recording controls web component (camera picker lives in here now)
- `js/components/AiFeedbackSettings.js` - AI feedback endpoint settings web component (base URL, model picker, temperature, custom instructions)
- `js/utils/RecordingDatabase.js` - IndexedDB helper (version 2, with a `categoryId` index)
- `js/utils/FeedbackConfig.js` - localStorage-backed AI feedback config helper
- `js/utils/AiFeedbackClient.js` - OpenAI-compatible chat endpoint client with structured output parsing
- `styles.css` - Custom styling for the application
- `Makefile` - Build and run scripts

## Notes

- Only local or Tailscale Ollama servers are supported. Cloud providers like ollama.com cannot be called from a browser (they refuse CORS preflights), and no API key wiring exists by design. An Ollama server must allow the app's origin or the browser will block model loading and feedback with a CORS error: ollama allows `localhost` origins by default; for a server on another machine, set `OLLAMA_ORIGINS` to include the page origin, e.g. `OLLAMA_ORIGINS="*"`, and restart before loading models.

- Custom questions are stored in `localStorage` under `interviewPractice.customQuestions.v1`, keyed by category id. If `localStorage` is unavailable, they stay in memory for the session only.
- Old recordings that predate categories are loaded as-is and displayed with a muted `Uncategorised` badge; they are never rewritten or backfilled.
- AI feedback settings are stored in `localStorage` under `aiFeedbackConfig` and are only ever sent to the base URL you configure. No API keys are stored or sent. Feedback results are stored on the recording records in IndexedDB; no schema version bump was needed.

## Limitations

- Speech recognition works best in Chrome
- Recordings are stored per-browser in IndexedDB; they survive a refresh but are not available in other browsers or devices
- For best results, use in a quiet environment
- Browsers may not show all camera options until camera permissions are granted. If you don't see all your cameras in the dropdown, click "Refresh Cameras" after allowing camera access.

## Development

To run locally with Makefile (recommended):

1. Run `make serve` (or the alias `make start`) to start the server on port 8080
2. Open `http://localhost:8080` in your browser
3. To use a different port: `make serve PORT=8081`

To run locally manually:

1. Serve the files using the bundled cache-busting server:

   ```bash
   python3 serve.py 8080
   ```

   This is the same as `python3 -m http.server`, but it sends
   `Cache-Control: no-store`, so a normal refresh always picks up the latest
   JS and CSS (stale cached CSS against fresh JavaScript breaks the layout).

2. Open `http://localhost:8080` in your browser

To stop the server:

- Press Ctrl+C in the terminal where the server is running
- Or run `make clean` to kill any running Python HTTP servers
