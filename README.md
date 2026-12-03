# Draft Rush

A 60-second scouting arcade game made for a hackathon booth. The top bar shows the five roles: the one to pick now is filled and bold, the rest are muted. Cards for five roles fall down three lanes, and cards you should leave alone are dimmed. When the role your team needs reaches the dashed zone, press its lane. Wrong picks cost two seconds. Finish a five-role team to score a bonus and speed the game up.

**Play:** open `index.html` through any static server (`npm start`), or visit the deployed page. Keys **A S D** or tap a lane. The menu has **1 Player** (A) and **2 Players** (D) buttons, **Esc** or the **‹ Menu** button goes back to the menu, and result screens offer Play again and Main menu. Works on desktop, tablets and phones.

## Booth behaviour

- Two players can share one screen: player 1 uses A S D, player 2 uses J K L, and the higher score wins.
- The top five scores are kept with three-letter initials, picked with the same three lane controls.
- One press starts a round (A for one player, D for two), and a finished round returns to the title after 20 idle seconds, so the next visitor starts fresh.
- The best score is kept on the screen it was played on.
- Everything is original: invented roles, player tags, art and sounds. No logos or characters from any game or team.

## How it is built

- `src/sim.js` holds every rule as plain functions, so the game can be tested without a screen.
- `src/main.js` draws the board on a canvas, reads keys and taps, and makes the sounds.
- `tests/sim.test.js` checks the rules (`npm test`).

No build step and no dependencies.

## Licence

MIT, see `LICENSE`.
