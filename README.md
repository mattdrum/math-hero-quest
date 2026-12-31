# Math Hero Quest

[Play in your browser](https://mattdrum.github.io/math-hero-quest/)

[Android APK](https://github.com/mattdrum/math-hero-quest/releases/download/v1.0.0/Math-Hero-Quest-1.0.0.apk) · [Windows x64 installer](https://github.com/mattdrum/math-hero-quest/releases/download/v1.0.0/Math-Hero-Quest-1.0.0-Windows-x64.msi) · [Release notes and checksums](https://github.com/mattdrum/math-hero-quest/releases/latest)

Jump through five worlds, solve puzzles and battle bosses in a math platformer for touchscreens and keyboards. Stomp the enemy carrying the correct answer to clear its whole group. Consecutive first-try answers build a streak.

In Crystal Caves, walk up to the switches and turn on weights that add up to the target. Step onto the gold lift and press **Ride**. If the counterweight is wrong, the lift slips and you lose a heart when it hits the ground.

## Controls

| Action | Keyboard | Touch |
| --- | --- | --- |
| Move | Left and Right arrows or A and D | Direction buttons |
| Jump or double jump | Space or Up arrow | Jump |
| Dash | Shift or X | Dash |
| Switch, lift or drop | Down arrow or S | Use, Ride or ▼ |
| Pause | Escape or P | Pause button |

Progress is saved locally in your browser. A new device or a different website starts with its own save.

## Installed game

The installed versions bundle the same game for offline play. Each keeps a separate local save. Browser progress does not transfer to the installed game.

- **Android** requires Android 8 or newer with an up-to-date Android System WebView. The signed APK supports portrait and landscape. The Back button pauses gameplay.
- **Windows** targets 64-bit Windows 10 and 11 with .NET Framework 4.8 and the [Microsoft Edge WebView2 Runtime](https://developer.microsoft.com/microsoft-edge/webview2/). The MSI installs for the current user and creates a Start menu shortcut. Press F11 for full screen. This release is unsigned, so Windows may show an unknown-publisher warning.

See [native build instructions](native/README.md) to compile the launchers and installers.

## Run locally

Extract the ZIP and open `index.html` in a browser. For local development, run the following from the project folder and open [localhost](http://localhost:8000/).

```sh
python -m http.server 8000 --bind 127.0.0.1
```

The site uses HTML, CSS, JavaScript, Canvas and Web Audio. No build or package installation is required. To make a standalone copy with the artwork and scripts inside one HTML file, run `node scripts/offline.cjs` and open `Play Math Hero.html`.

## Change the game

- Edit the world routes in `js/levels.js` and the adventure order in `js/adventure.js`.
- Adjust question generators in `js/math.js` and topic presets in `js/config.js`.
- Find lift physics and counterweight switches in `js/trails.js`, bridge puzzles in `js/switchbridge.js` and cave terrain in `js/cavern.js`.
- The artwork lives in the WebP files at the project root. Sound is generated in `js/audio.js`.

Run the checks with Node.js 18 or newer.

```sh
node --test tests/*.cjs
```

## License

The code and bundled game assets are available under the [MIT License](LICENSE).
