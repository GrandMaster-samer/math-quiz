<p align="center"><img src="docs/social-preview.png" alt="Math Quiz" width="100%"></p>

# Math Quiz

<p>
<img src="https://img.shields.io/badge/JavaScript-0B1F3A?style=flat-square&logo=javascript&logoColor=F59E0B" alt="JavaScript">
<img src="https://img.shields.io/badge/HTML5-0B1F3A?style=flat-square&logo=html5&logoColor=F59E0B" alt="HTML5">
<img src="https://img.shields.io/badge/topic-education-14B8A6?style=flat-square&labelColor=0B1F3A" alt="topic: education">
<img src="https://img.shields.io/badge/license-MIT-F59E0B?style=flat-square&labelColor=0B1F3A" alt="license: MIT">
</p>

A practice quiz that generates math questions for Grades 1 to 10. Pick a grade, a topic and a level, answer the questions one by one, and see a step-by-step solution after each one. It works in English, French and Arabic. I built it from 15+ years of teaching math. It uses plain HTML, CSS and JavaScript with no libraries and no build step, and it installs on a phone and works offline.

**[▶ Try the live demo](https://grandmaster-samer.github.io/math-quiz/)**

## Screenshots

| Choose a quiz | Step-by-step solution | Arabic, multiple choice |
| :---: | :---: | :---: |
| <img src="docs/screenshot-setup.png" width="270" alt="Quiz setup screen"> | <img src="docs/screenshot-question.png" width="270" alt="A Pythagoras question with its figure and solution"> | <img src="docs/screenshot-arabic.png" width="270" alt="A fractions question in Arabic, right to left"> |

## Topics

| Topic | Grades |
| --- | --- |
| Addition, subtraction | 1–4 |
| Multiplication, division | 3–5 |
| Fractions (simplify, add, multiply, compare) | 4–7 |
| Order of operations | 5–7 |
| Percentages, integers and negatives | 6–7 |
| Squares, cubes and roots; solve for x | 7–8 |
| Pythagoras, with a figure | 8–9 |
| Quadratic equations | 10 |

Grades with two or more topics also have a mixed review.

## Features

- 3 levels and 5, 10, 15 or 20 questions per quiz, never the same question twice in one quiz
- Typed answers, or multiple choice with wrong options that come from common mistakes
- An optional hint before answering, and a step-by-step solution after
- Fractions are compared as exact values, so `2/4` equals `1/2`. Mixed numbers such as `1 1/2` work too
- "Simplest form" and "round to 1 decimal place" questions let the student correct the form of the answer without losing the mark
- English, French and Arabic (right to left). The decimal comma works in French
- Accepts Arabic-Indic digits (٠-٩) as well as 0-9
- Installs on a phone, works offline, and can be used with the keyboard only

## How to use

Open the [live page](https://grandmaster-samer.github.io/math-quiz/). To install it, choose **Add to Home screen** or **Install** in the browser menu.

To run it on your computer, start a small web server in this folder (opening `index.html` directly does not work, because browsers block JavaScript modules on `file://`):

```
python -m http.server 8000
```

Then open `http://localhost:8000`.

## How it works

| File | What it does |
| --- | --- |
| `js/topics.js` | One generator per topic: question, answer, common mistakes, hint and solution steps |
| `js/quiz.js` | Grades, levels, and building a quiz from a seed |
| `js/number.js` | Exact fractions and reading typed answers |
| `js/i18n.js` | All text in the three languages |
| `js/render.js`, `js/app.js` | The screens |
| `sw.js` | Offline support |

Every question is built backwards from a clean answer. Random numbers come from a seed, so the same seed always gives the same quiz.

To add a topic, write a generator in `js/topics.js`, add it to `TOPICS` with its grades, and add its texts to the three languages in `js/i18n.js`.

## Tests

```
npm test
```

Needs Node.js 20 or newer, with nothing to install. The tests build thousands of quizzes, solve every question again without using the generator's answer, and check every line of every solution. They also check that no quiz repeats a question and that the three languages are complete.

After changing any app file, the test prints a new `VERSION` to put in `sw.js`. Without it, installed phones would keep the old version.

## Live demo and GitHub Pages

**Live demo:** https://grandmaster-samer.github.io/math-quiz/

To publish it yourself:

1. Open the repository on GitHub and go to **Settings → Pages**.
2. Under **Build and deployment**, set **Source** to **Deploy from a branch**.
3. Choose the `main` branch and the `/ (root)` folder, then click **Save**.
4. After about a minute the site is live at `https://grandmaster-samer.github.io/math-quiz/`.
5. Copy that address into the repository's **About → Website** field so it shows at the top of the repo.

## What I learned

- Generating questions backwards from the answer, so every question has a clean answer.
- Testing a random generator by solving its questions a second, independent way.
- Accessible forms: keyboard-only use and clear focus states.
- Accepting Arabic-Indic digits (٠-٩) for students who type in Arabic.

## License

MIT. See [`LICENSE`](LICENSE).

---

Built by [Samer Monzer](https://github.com/GrandMaster-samer) · [LinkedIn](https://www.linkedin.com/in/samer-monzer-51266727a)
