# Seven Playable Gifts — Progress Tracker

Branch: `feat/seven-playable-gifts` (local only — no deploy, no push, no production writes)

| # | Template Key | Demo Route | Files | Status | Last Tested Scene | Notes |
|---|---|---|---|---|---|---|
| 1 | `photopuzzle` | `/demo/photo-puzzle` | `src/templates/photopuzzle/PhotoPuzzleExperience.tsx`, `src/templates/photopuzzle/photopuzzle.css`, `tests/e2e/photo-puzzle.cjs` | Verified | Gate → Board → Win → Flip → Yes/No → Replay + Broken Image + Anonymous Recipient | Real `.mp4` recording + 8 screenshots; all 7 viewports pass |
| 2 | `bestieworld` | `/demo/bestie-world-friendship` | `src/templates/bestieworld/BestieWorldExperience.tsx`, `src/templates/bestieworld/bestieworld.css` | Verified | Ticket thread drag (miss + win) → Stubs → Stamp quiz → Jar lid/draw/unfold (no repeat) → Hug → Replay | Real `.mp4` recording + 4 screenshots |
| 3 | `museum3d` | `/demo/3d-museum` | `src/templates/museum3d/Museum3DExperience.tsx`, `src/templates/museum3d/museum3d.css` | Verified | Admission slip tear → Condensation wipe/Reveal → Curtain draw → Brass plaque → Dance Hall 2D fallback → Letter with stamps → Replay | Real `.mp4` recording + 4 screenshots |
| 4 | `ourlittleworld` | `/demo/our-little-world` | `src/templates/ourlittleworld/OurLittleWorldExperience.tsx`, `src/templates/ourlittleworld/ourlittleworld.css` | Verified | Cassette reel → Moments + pull-tab liner note → Chats (incremental + Show all) → Side B (secret + after hours) → Replay | Real `.mp4` recording + 4 screenshots |
| 5 | `dinner` | `/demo/sweet-proposal` | `src/components/games/NewWorlds.tsx` | Verified | Classic wax-seal iframe → 3 candles lit w/ warm pools → Rose petal placement → Single `onComplete()` note reveal | Real `.mp4` recording + 4 screenshots |
| 6 | `missionmanana` | `/demo/mission-manana-apology` | `src/templates/missionmanana/MissionMananaExperience.tsx`, `src/templates/missionmanana/missionmanana.css` | Verified | 3 knocks (latch + light) → Clouds swipe/tap → Optional coupon/detour → Promise strips + bookmark → Respectful forgive/space outcome → Replay | Real `.mp4` recording + 4 screenshots |
| 7 | `midnightbday` | `/demo/midnight-birthday-bash` | `src/templates/midnightbday/*`, `tests/e2e/midnight-birthday.cjs` | Verified | Touch + Mouse journeys passed (bow miss/hit, tree, cake, wishes, letter, wheel, video, replay) | Existing approved experience preserved |
