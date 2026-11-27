# UI/UX Review — Interview Practice App (face-practice)

Manual run: `make serve PORT=8090`, then browsed `index.html` + `styles.css`. Notes below are bugs, usability and UI/UX issues found.

## Visual / color issues
- Default button colour `#ffcc00` (`.nickelodeon-btn`) reads as harsh yellow on the amber `#f1da7d` body — low contrast and eye-fatiguing. Hover only shifts to `#ffd700`, barely perceptible. Suggest a calmer primary accent (e.g. indigo `#4f46e5`) or neutralise the yellow.
- Page background `bg-[#f1da7d]` plus white cards plus yellow buttons creates three competing warm tones; hierarchy is muddy.
- Green header `bg-green-600` clashes with the yellow body — no shared palette.
- `.recording-badge` also uses `#ffcc00`, so category badges visually scream on the recordings list.
- Black hard drop-shadows (`8px 8px 0 0 #000`) everywhere (sections, cards, buttons) make the layout feel heavy. Fine for retro style, but reduce to one consistent shadow token.

## Typography
- `font-family: Comic Sans MS, Chalkboard SE, Marker Felt` on both `body` and buttons — toyish, tanks perceived professionalism for an interview tool. Use a clean sans (Inter / system-ui), keep Comic Sans only as a deliberate accent.
- Title tag is the literal "http://localhost:8080" — should be "Interview Practice".
- Header subtitle "Just make it awkward" is cute but not informative.

## Layout / responsiveness
- `.video-container` is fixed `height: 400px` (300px mobile) with `object-fit: cover` — crops faces; for interview practice show the whole face (`object-fit: contain` or aspect-ratio box).
- Recording-card `video { height: 200px }` also crops.
- Section margins plus `p-4 md:p-8` plus card padding → double spacing on small widths.
- No max width on the video container; on very wide screens the camera preview becomes huge.
- Footer links are `inline-block` buttons — wrap awkwardly on mobile; no separation between "made by this guy" and "make it cooler".

## UX / usability
- Camera/mic permission not requested upfront; first action triggers a browser prompt, surprising. Add a permission primer.
- No recording timer / countdown; only a pulsing dot. Add elapsed-time counter.
- Page title does not reflect the selected question — hard to bookmark/share a prompt.
- Empty state for recordings is plain gray text; could guide next step ("Start your first recording above").
- Custom questions persist in localStorage but no export/import or delete affordance is discoverable.
- "Random" (avoids last 5) navigation logic is invisible to the user — tooltip/explanation.
- No keyboard shortcuts (Space = start/stop, arrows = prev/next) — high value for power users.
- No dark mode; mustard background is fatiguing at night.
- Accessibility: yellow `#ffcc00` on white badges and Comic Sans likely fail contrast; buttons have no `:focus-visible` outline; state conveyed by color alone (recording dot).
- Footer external link uses `target="_blank"` without `rel="noopener noreferrer"`.
- Tailwind loaded via CDN (`cdn.tailwindcss.com`) — dev convenience, not production; slows first paint and breaks offline. Bundle or drop.
- `make start` does not exist (only `serve`); Add a `start` alias.
- Default port 8080 collides with other dev servers (hit during review); default to 8090 or document clearly.

## Code / structure (bugs-ish)
- `index.html` title literally "http://localhost:8080" — wrong for screen readers/SEO.
- No favicon.
- Captions overlay `1.25rem` can overflow on long utterances (no max-width / wrap handling).
- Recordings not persisted across refresh despite README ambiguity; either persist in IndexedDB (already v2) or state clearly.

## Suggested priorities
1. Fix the yellow palette and Comic Sans typography (biggest perceived-quality win, lowest risk).
2. Add recording timer + keyboard shortcuts + focus outlines.
3. Add `start` make target and correct page title.
4. Persist recordings or correct the README.
