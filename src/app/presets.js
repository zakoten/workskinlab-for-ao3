// Starter projects. All prose is original sample text written for this tool.
import basic from "../vendor-css/basic-formatting.css?raw";
import chat from "../presets/chat.css?raw";
import letter from "../presets/letter.css?raw";
import mistakes from "../presets/mistakes.css?raw";

const today = () => new Date().toLocaleDateString("en-CA");

export const defaultMeta = () => ({
  title: "The Lighthouse Ledger (Sample Work)",
  authors: "sample_writer",
  recipient: "",
  rating: "General Audiences",
  warnings: "No Archive Warnings Apply",
  category: "Gen",
  fandoms: "Original Work",
  relationships: "",
  characters: "Mara Quill, The Keeper",
  tags: "Sample Text, Fluff, Lighthouses",
  language: "English",
  published: today(),
  summary: "<p>Sample text. A keeper writes down every ship that passes, until one writes back.</p>",
  notes: "<p>These are sample beginning notes.</p>",
  endnotes: "<p>These are sample end notes. Thank you for reading!</p>",
  multiChapter: false,
  chapterNumber: 1,
  chapterTitle: "First Light",
  chapterSummary: "",
  chapterNotes: "",
  chapterEndnotes: "",
  seriesName: "",
  seriesPart: 1,
});

export const PRESETS = [
  {
    id: "basic",
    name: "Basic Formatting (AO3's own)",
    css: basic,
    content: `<p><em>Sample text.</em></p>

<p class="font-serif"><span class="dropcap">T</span>he ledger opened on a blank page, as it did every evening.</p>

<p class="indent">Sixth of March. One fishing boat, green hull. Waved twice.</p>

<p class="flashback">She remembered the first time the lamp had gone out.</p>

<p class="align-center caps">Interlude</p>

<hr class="third">

<p>The radio said <span class="font-monospace">STORM WARNING</span> and then <span class="spoiler">nothing at all</span>.</p>

<p class="align-right font-small font-reallydarkgray">— from the keeper's margin</p>`,
  },
  {
    id: "chat",
    name: "Text messages",
    css: chat,
    content: `<p><em>Sample text.</em> Mara's phone lit up before she reached the stairs.</p>

<div class="chat">
<p class="chat-name">The Keeper</p>
<p class="stamp">Today 6:42 PM</p>
<p class="msg them"><strong>Keeper:</strong> are you on the causeway</p>
<p class="msg me"><strong>Me:</strong> halfway. why</p>
<p class="msg them"><strong>Keeper:</strong> the tide table was wrong</p>
<p class="msg them"><strong>Keeper:</strong> walk faster</p>
<p class="msg me"><strong>Me:</strong> VERY reassuring, thank you</p>
</div>

She walked faster.`,
  },
  {
    id: "letter",
    name: "A letter",
    css: letter,
    content: `<p><em>Sample text.</em> The envelope had been under the door all night.</p>

<div class="letter">
<p class="letter-date">The third of November</p>
<p>Dear Keeper,</p>
<p>You will not know my name, but you have written down my boat <span class="struck">eleven</span> twelve times. I thought it was only fair to write something down about you.</p>
<p>Your lamp is the first thing I look for.</p>
<p class="signature">— the green hull</p>
<p class="postscript">P.S. Your left window needs cleaning.</p>
</div>`,
  },
  {
    id: "mistakes",
    name: "Common mistakes",
    css: mistakes,
    content: `<!-- Sample text with HTML that AO3 will change. -->
<div class="card" id="intro" style="color: red">
<h2 class="banner x">Sample banner</h2>
<p onclick="alert(1)">This paragraph has an <a href="javascript:alert(1)">unsafe link</a>.</p>
<img src="/images/sample.png" alt="A sample picture">
<font color="blue">Old-fashioned tag</font>
<script>alert("hello")</script>
</div>`,
  },
];
