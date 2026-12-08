// AO3's stylesheets for the pages of the tool itself.
import "../vendor-css/site.css";
import "../styles/app.css";
import reversiCss from "../vendor-css/reversi.css?raw";

// A dark system theme gets AO3's own dark site skin.
const dark = document.createElement("style");
dark.media = "screen and (prefers-color-scheme: dark)";
dark.textContent = reversiCss;
document.head.append(dark);
