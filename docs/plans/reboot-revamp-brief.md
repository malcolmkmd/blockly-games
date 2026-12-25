# Thinka Reboot revamp — brief for Claude (planning only)

You are the lead game designer and planner for **Thinka Blockly Games**, Thinka's custom fork of Blockly Games, used by Thinka Coding & Robotics (thinka.org.za) with Grades 1–9 in South African schools. Bands: foundation (Gr 1–3), intermediate (Gr 4–6), senior (Gr 7–9).

This is a **planning-only** job. Write only inside `docs/plans/`. Do not modify code, do not run builds, do not commit or touch git.

You are in a worktree at the latest `origin/master`. Two other builds are landing on master right now: the Signal & Paper design foundation (tokens, fonts, Thinka Bot) and Week 2 Firefly Pop. A fast-finisher bonus framework was just added (`appengine/common/thinka_bonus.js`, `thinka_bonus.css`, `appengine/lessons/bonus-computer.js`, `build/test_bonus.js`, plus changes to `thinka_metrics.js`, `build/class_store.py`, `class.js`). Read those too, because the weekly bonus below should reuse that framework rather than invent a parallel one.

## Malcolm's ask (25 Dec 2026, 11:55)

> "I also want Claude to take a look at reboot. Revamp it make it a bit easier (maybe just add more levels) and more interactive. Maybe for older kids a reboot level per week if they finish the class task."

## Read first

1. The existing Reboot game: `appengine/reboot.html` (about 180 KB, the whole game is in this one file — read it fully, including its levels, story, mechanics, scoring, music and styling). Also check how Reboot is linked from the hub (`appengine/index.html`, `appengine/index/hub.js`), the progress catalog (`appengine/common/progress_catalog.json`), metrics, and any tests (`build/test_reboot.js` may exist only on the PR #9 branch; a copy is at `docs/plans/reference/pr9/build/test_reboot.js` and PR #9's restyled `reboot.html` is at `docs/plans/reference/pr9/appengine/reboot.html`).
2. `docs/plans/design-language.md` — the **Signal & Paper** look Malcolm approved. The restyle must follow it. Also look at the shipped tokens in `appengine/common/thinka-tokens.css`, `thinka-ui.css`, `thinka-bot.js`.
3. `docs/plans/term1-2027-plan.md` — the Term 1 plan (week order, worlds, rewards, facilitator experience, data model, build order). Stay consistent with it.
4. `docs/plans/reference/tinka-term1-outline.tsx` — Tinka's Term 1 outline (per-grade weeks; Reboot appears in some W8 rows).

## Term 1 context

- Term 1 = Feb–Mar 2027, 8 weeks, one ~20-minute lesson a week. Week order: W1 Knowing Your Computer, W2 Mouse & Trackpad, W3–4 Keyboard & Typing, W5 Sequencing, W6 Algorithms, W7 Loops, W8 Debugging + Term 1 Checkpoint.
- Lessons flow straight from explainer into exercise: no stops, no celebration tap-through. No voice-over.
- Offline first. Kids share laptops; progress follows the child via the teacher laptop's class server (`data/thinka-class.json`). Older low-spec school laptops, Windows & Mac, Chrome/Edge. No external libraries/CDNs/fonts at runtime.
- Facilitators must never need a terminal; everything has a UI or double-click launcher.
- Games and levels must not be repetitive; children get bored.
- Mastery: 1–3 stars (3★ ≤1 wrong & ≤1 hint, 2★ ≤4 wrong, else 1★). CSV export columns such as `wN_stars`, `wN_accuracy`.
- Malcolm's decisions: guide is "Thinka Bot"; kids sign in by tapping their name; mixed-grade classes share the weekly theme with each child on their own grade track; one teacher laptop per class.
- Parent-facing copy: plain words, no acronyms or abbreviations, "extra-curricular" not "after-school".

## Deliverable 1: `docs/plans/reboot-revamp.md`

Cover:

1. **What Reboot is today** and **why it is hard or boring**: grounded in the actual code (level list, what each level asks, controls, reading load, failure states, pacing, story). Quote or cite specific parts of `reboot.html`.
2. **A gentler difficulty curve with many more, smaller levels**: proposed level list (number, goal, new idea introduced, band suitability), how existing levels split or get stepping stones, hints and retry behaviour, and how the curve differs per band.
3. **Concrete ways to make it more interactive**: moment-to-moment interactions, feedback, Thinka Bot reactions, choices, sandbox/creative moments, variety and randomised elements. Be specific about what the child does with mouse/keyboard.
4. **A Signal & Paper restyle**: palette, type, shapes, Thinka Bot, world (the Term 1 plan puts Reboot in *Fix-it Depot*), HUD, end-of-level card, motion, sound, low-spec performance.
5. **Weekly Reboot bonus for seniors (Gr 7–9), and ideally intermediate (Gr 4–6)**: one Reboot level per Term 1 week, matching that week's concept (W1 computer parts through W8 debugging), **unlocked as a fast-finisher bonus after the class task**. Bonus work earns **badges and XP only** and **never touches mastery stars or CSV scores**. The **live board shows a "Bonus" state**. Specify unlock rules, what each week's bonus level teaches, how it maps onto the existing bonus framework (`thinka_bonus.js`, `thinkaBonus` keys), data keys, live board display, and what happens in mixed-grade classes.
6. **Offline-first and no terminal for teachers**: how it ships in the offline ZIP, how facilitators reach it, size impact.
7. **An ordered build list with sizes** (S/M/L and rough days), naming real files to change or add, fitting the existing architecture, and noting dependencies on the in-flight Signal & Paper and Firefly Pop work.
8. **Risks and open decisions for Malcolm**, with proposed defaults.

## Deliverable 2 (if you have time): a small static mock

Add a Reboot mock so Malcolm can see it: either a new tab in `docs/plans/design-language-preview.html` or a new `docs/plans/reboot-preview.html`. Prefer a **new `docs/plans/reboot-preview.html`** so you don't disturb the existing preview. One self-contained HTML file: inline CSS/SVG/JS, no network resources; bundled fonts may be referenced by relative path (`../../appengine/common/fonts/...`). Show, at 1366×900: a revamped Reboot play screen in Signal & Paper style (Fix-it Depot), a level-select showing the gentler level ladder, and the weekly bonus card/unlock for seniors. Static is fine.

When finished, reply with a short summary of what you wrote and the key decisions.
