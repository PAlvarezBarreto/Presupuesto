// Genera las dos versiones de la app a partir de src/:
//   index.html         → versión para GitHub (datos en el celular, instalable, con bloqueo)
//   dist/claude.html   → versión para el artefacto de Claude (datos en tu cuenta)
// Uso: npm run build
const fs = require("fs"), path = require("path");
const read = f => fs.readFileSync(path.join(__dirname, "src", f), "utf8");
const tpl = read("template.html"), css = read("styles.css"), calc = read("calc.js"), app = read("app.js");
const HEAD = {
  github: [
    '<meta name="theme-color" content="#F4F7F2" media="(prefers-color-scheme: light)"><meta name="theme-color" content="#131F24" media="(prefers-color-scheme: dark)">',
    '<meta name="apple-mobile-web-app-capable" content="yes"><meta name="mobile-web-app-capable" content="yes">',
    '<meta name="apple-mobile-web-app-title" content="Presupuesto"><meta name="apple-mobile-web-app-status-bar-style" content="default">',
    '<link rel="manifest" href="manifest.webmanifest"><link rel="apple-touch-icon" href="apple-touch-icon.png"><link rel="icon" href="icon-192.png">'
  ].join("\n"),
  claude: ""
};
const build = target => tpl
  .replace("{{HEAD}}", () => HEAD[target])
  .replace("{{CSS}}", () => css.trim())
  .replace("{{TARGET}}", () => target)
  .replace("{{CALC}}", () => calc.trim())
  .replace("{{APP}}", () => app.trim());
fs.mkdirSync(path.join(__dirname, "dist"), { recursive: true });
fs.writeFileSync(path.join(__dirname, "index.html"), build("github"));
fs.writeFileSync(path.join(__dirname, "dist", "claude.html"), build("claude"));
console.log("Listo: index.html (GitHub) y dist/claude.html (Claude)");
