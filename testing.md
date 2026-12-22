# StrikeZone Test Report

## Test Environment

- **Application:** StrikeZone bowling game
- **Execution date:** December 22, 2026
- **Browser test build:** Vite-served build at `http://127.0.0.1:5173/`
- **Production-style server check:** `http://localhost:3000/`
- **Note:** No public deployment URL is configured in the repository. The browser test cases below were executed against the available Vite-served build. The production-style server check is included separately because `server.js` currently expects `public/index.html`, which is not present.

## Test Cases

| ID | Item under test | Steps | Expected result | Actual result |
|---|---|---|---|---|
| SZ-001 | Application load | 1. Open the deployed browser build. 2. Wait for the start screen to render. | The StrikeZone start screen loads with the game title and main menu. | **Pass:** The StrikeZone title and main menu rendered successfully. |
| SZ-002 | Initial scorecard | 1. Load the game. 2. Inspect the bowling scorecard. | Ten frames are shown and the total starts at 0. | **Pass:** Frames 1–10 were visible and the total displayed 0. |
| SZ-003 | Main menu navigation | 1. Load the start screen. 2. Select **Settings**. | The settings menu content appears. | **Pass:** The settings prompt and **Open settings** button appeared. |
| SZ-004 | Settings panel | 1. Select **Settings**. 2. Select **Open settings**. | The settings panel opens with lane settings and an Exit control. | **Pass:** The settings panel displayed lane options and an **Exit** button. |
| SZ-005 | Lane settings options | 1. Open the settings panel. 2. Inspect the lane options. | The available lane options include House Shot and Retro Atomic Bowling Pattern. | **Pass:** Both expected lane options were displayed and selected. |
| SZ-006 | Settings exit control | 1. Open the settings panel. 2. Select **Exit**. | The settings panel closes and the main menu returns. | **Pass:** The main menu returned with Play, Settings, and Pro-shop controls. |
| SZ-007 | Pro-shop navigation | 1. Select **Pro-shop** from the main menu. | The pro-shop page appears with its current availability message. | **Pass:** The page displayed “Premium balls, custom lanes, and more are coming soon” and “Coming soon.” |
| SZ-008 | Play entry point | 1. Return to the main menu. 2. Select **Play**. | The lane setup choices appear. | **Pass:** **Single lane** and **Lane pair** choices appeared. |
| SZ-009 | Single-lane game start | 1. Select **Play**. 2. Select **Single lane**. | The game view opens with the bowling lane and scorecard. | **Pass:** The game view loaded and the scorecard remained visible with a 0 total. |
| SZ-010 | Lane-pair game start | 1. Reload the browser build. 2. Select **Play**. 3. Select **Lane pair**. | The lane-pair game view opens without an application error. | **Pass:** The lane-pair view loaded and the scorecard remained visible. |
| SZ-011 | Ball settings controls | 1. Start a game. 2. Open the ball settings control. 3. Inspect the controls. | Ball Speed, Rev Rate, and Axis Rotation controls are available with current values. | **Pass:** The controls appeared with 18 MPH, 300 RPM, and 45° values. |
| SZ-012 | Browser reload/reset | 1. Start a game. 2. Reload the browser page. | The application reloads to a clean start screen with an empty scorecard. | **Pass:** The start screen returned and the scorecard reset to blank frames with total 0. |
| SZ-013 | Production-style server route | 1. Start the root `server.js` process. 2. Open `http://localhost:3000/`. | The application homepage is served successfully. | **Fail:** The server returned `ENOENT` because `public/index.html` is missing. The Vite build remains available at `http://127.0.0.1:5173/`. |

