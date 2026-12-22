# IronLog

The files in this folder are ready to host as they are. No build step is needed.

## Put it on your phone
1. Upload the whole folder to any HTTPS static host (GitHub Pages, Netlify, Cloudflare Pages).
2. Open the address in Chrome on your Android phone, once, while online.
3. Chrome menu (three dots), then "Add to Home screen" or "Install app".
4. To check it: turn on airplane mode and open IronLog from the home screen.

To move data from the preview: Settings, Export backup (JSON), then Import backup in the installed app.

## Changing the app
Edit files in src/, then run `npm install` and `npm run build`, and upload again.
Close the installed app completely and reopen it to get the new version.

| File | What is in it |
| --- | --- |
| src/program.js | "main workout 2month" |
| src/constants.js | exercise library, starter routines, default settings |
| src/lib.js | calculations, import checks, CSV |
| src/platform.js | storage, file export, sound, back button |
| src/workout.jsx | workout logger, rest timer, program card |
| src/editor.jsx, progress.jsx | program editor, progress tab |
| src/plates.jsx, fonts/ | plate calculator, bundled fonts |
| src/exercises.jsx, history.jsx, settings.jsx | the other tabs |
