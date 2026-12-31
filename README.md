# Math Hero Quest

[Play in your browser](https://mattdrum.github.io/math-hero-quest/)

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
