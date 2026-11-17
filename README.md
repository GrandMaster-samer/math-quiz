<p align="center"><img src="docs/social-preview.png" alt="Math Quiz" width="100%"></p>

# Math Quiz

<p>
<img src="https://img.shields.io/badge/JavaScript-0B1F3A?style=flat-square&logo=javascript&logoColor=F59E0B" alt="JavaScript">
<img src="https://img.shields.io/badge/HTML5-0B1F3A?style=flat-square&logo=html5&logoColor=F59E0B" alt="HTML5">
<img src="https://img.shields.io/badge/topic-education-14B8A6?style=flat-square&labelColor=0B1F3A" alt="topic: education">
<img src="https://img.shields.io/badge/license-MIT-F59E0B?style=flat-square&labelColor=0B1F3A" alt="license: MIT">
</p>

A practice quiz that generates random math questions. Pick a topic, a level and the number of questions, answer them one by one, and see your score with a review of your mistakes. I built it from 15+ years of teaching math. It is a single `index.html` file with no libraries, and it works offline.

**[▶ Try the live demo](https://grandmaster-samer.github.io/math-quiz/)**

## Screenshots

| Choose a quiz | Answer questions |
| :---: | :---: |
| <img src="docs/screenshot-setup.png" width="400" alt="Quiz setup screen"> | <img src="docs/screenshot-question.png" width="400" alt="A quiz question"> |

<!-- Optional: add docs/screenshot-results.png showing the score and review screen -->

## Features

- 8 topics: addition, subtraction, multiplication, division, percentages, solving for x, squares/cubes/roots, and mixed review
- 3 levels (easy, medium, hard) and 5, 10, 15 or 20 questions per quiz
- The correct answer is shown after every question
- Final score, time taken, and a list of the questions you missed
- Accepts Arabic-Indic digits (٠-٩) as well as 0-9
- Works on phones and computers, and can be used with the keyboard only

## How to use

1. Open `index.html` in any browser, or visit the live page (see below).
2. Choose a topic, level and number of questions, then press **Start quiz**.
3. Type your answer and press Enter to check it. Press Enter again for the next question.


## How it works

Each topic has a generator function in `index.html` that builds a question and its answer using random numbers. Division and percentage questions are built from the answer backwards, so every answer is a whole number. To add a new topic, write a new function in the `GEN` object, add it to `TOPIC_NAMES`, and add an option to the topic menu.

## Live demo and GitHub Pages

**Live demo:** https://grandmaster-samer.github.io/math-quiz/

To publish it yourself:

1. Open the repository on GitHub and go to **Settings → Pages**.
2. Under **Build and deployment**, set **Source** to **Deploy from a branch**.
3. Choose the `main` branch and the `/ (root)` folder, then click **Save**.
4. After about a minute the site is live at `https://grandmaster-samer.github.io/math-quiz/`.
5. Copy that address into the repository's **About → Website** field so it shows at the top of the repo.

## What I learned

- Generating questions backwards from the answer, so every division and percentage question has a whole-number answer.
- Accessible forms: keyboard-only use and clear focus states.
- Accepting Arabic-Indic digits (٠-٩) for students who type in Arabic.

## License

MIT. See [`LICENSE`](LICENSE).

---

Built by [Samer Monzer](https://github.com/GrandMaster-samer) · [LinkedIn](https://www.linkedin.com/in/samer-monzer-51266727a)
