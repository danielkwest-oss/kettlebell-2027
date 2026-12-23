# Kettlebell 2027

A year of guided 20-minute kettlebell sessions with one 14 kg bell. Three sessions a week, a full-screen timer with voice cues and bleeps, animated demos, reps that adjust to how each session felt, streak badges and training-day reminders.

It is a plain web app with no build step and no server. It installs to a phone's home screen and works offline.

**Install on Android:** open the GitHub Pages address in Chrome, then tap Install on the Today screen, or use Chrome's menu and choose Add to home screen.

**Your data** stays on your phone. Nothing is sent anywhere and no training history is stored in this repository. Use Settings, Save a backup, to keep a copy or move to another phone.

| File | What it does |
| --- | --- |
| `index.html` | Page and styles |
| `engine.js` | The 52-week plan, exercises and progression |
| `figure.js` | The animated figure |
| `app.js` | Screens, timer, sound and saving |
| `sw.js` | Offline copy of the app, and reminders |
| `test/sim.js` | Simulates whole years of training: `node test/sim.js` |

After changing any file, run `node stamp.js` before you push so installed phones pick up the update.

Starting reps, rests and progression steps are estimates, not a tested protocol. This is general fitness guidance, not medical advice.
