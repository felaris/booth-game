# AI showcase: how Draft Rush was built

Draft Rush is a 60-second scouting arcade game for the Event Mini Game category. Press the lane that matches the role lit in the top bar when its card reaches the dashed zone. It is plain JavaScript and an HTML5 canvas, with no build step.

I built it with Claude Code as the coding assistant and WebStorm as my editor. I did not use Junie or JetBrains Air, so this write-up is about that pairing only.

## How the work was split

- **Claude Code** wrote and changed the code from my plain-language requests: the game rules, the drawing and input code, the two-player mode, the top-5 board with initials, the main menu and the tests.
- **WebStorm** was where I opened the project, read and reviewed what Claude Code had written, ran the game locally and ran the tests from the built-in terminal. The project's `.idea` folder is committed so the setup travels with the repo.
- **Me** decided what the game should feel like, played every build and sent the notes that changed it.

## What the structure made easy

The rules live in `src/sim.js` as pure functions with no drawing code in them, and `src/main.js` handles drawing, input and sound. That split meant I could read the rules in WebStorm on their own, and the 8 tests in `tests/` check the rules without opening a browser. After each change, `npm test` was the quick check that I had not broken scoring or timing.

## Changes that came from my play-testing

- **No way back to the menu.** I asked for a main menu with 1 Player and 2 Players buttons, a Menu button during play and the Esc key to go back. Claude Code added them and checked each path in a headless Chrome run on desktop and phone sizes.
- **Hard to see what to press.** I asked for the top role bar to mute every role except the current one, with the current one bold and filled in its colour.
- **Too easy.** My first version also dimmed the other lanes and cards, which gave the answer away. I asked to mute only the top bar, and the lanes and cards went back to normal.

## Where AI did not decide

I chose the game idea, the 60-second round, the scoring feel and the final look. Claude Code did not play the game for me, so every difficulty and fairness call came from my own play-testing.

## Links

- Play it: https://draft-rush-felaris-projects.vercel.app
- Code: https://github.com/felaris/booth-game
