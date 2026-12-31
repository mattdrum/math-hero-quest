// Bundle the same files used on the web into a single offline game.
const fs = require("node:fs");
const path = require("node:path");
const root = path.resolve(__dirname, "..");
const read = name => fs.readFileSync(path.join(root, name), "utf8");
const image = name => "data:image/webp;base64," +
  fs.readFileSync(path.join(root, name)).toString("base64");

const html = read("index.html")
  .replace('<link rel="stylesheet" href="css/style.css">', () =>
    "<style>" + read("css/style.css").replace("../meadow.webp", image("meadow.webp")) + "</style>")
  .replace(/<script src="([^"]+)"><\/script>/g, (_, src) => {
    const js = read(src).replace(/"([a-z]+\.webp)"/g, (_, name) => JSON.stringify(image(name)));
    return "<script>" + js + "</script>";
  });

fs.writeFileSync(path.join(root, "Play Math Hero.html"), html + "\n<!--\n" + read("LICENSE") + "\n-->\n");
