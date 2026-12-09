// What to photograph. One entry per image on the website and in the READMEs.
//
//   app     which frontend (apps/<app>)
//   name    file name without theme suffix, e.g. "jayq" -> jayq-light.png, jayq-dark.png
//   file    demo file to open (tools/screenshots/demo)
//   width   window width in CSS pixels (images are taken at 2x); height likewise
//   views   optional: use another kit theme for a theme, e.g. { dark: "fjord" }
//   steps   what to do after the file is open:
//             { split: true }                  open the split view (Jayq, Xaq)
//             { filter: "<jq filter>" }        type it into the editor and run it
//             { stylesheet: "<xsl>" }          same for Xaq (runs in the browser's XSLTProcessor)
//             { click: "#selector" }           click an element
//             { key: "ArrowRight" }            press a key (a keydown on the document)
//             { wait: 200 }                    wait (ms)
//   ready   optional: a CSS selector that is there once the document is shown
//           (default: #doc shown with text in it)
//   jq      jq filters that appear in steps, run with the real engine ahead of time

import { THEMES as KIT } from "@bespex/themes";

// light and dark are the kit's light and dark theme; every kit theme can be named itself.
export const THEMES = {
  light: "paper",
  dark: "graphite",
  ...Object.fromEntries(KIT.map((t) => [t.id, t.id])),
};

/** Every theme of the kit, for --theme all. */
export const KIT_THEMES = KIT.map((t) => t.id);

/** Whether a kit theme is a dark one. */
export const isDark = (id) => KIT.find((t) => t.id === id)?.scheme === "dark";

// The themes every image is taken in unless --theme says otherwise.
export const DEFAULT_THEMES = ["light", "dark"];

const VIEWER = { width: 860, height: 620 };
const SPLIT = { width: 1440, height: 620 };

export const SHOTS = [
  {
    app: "marq", name: "marq", file: "Trail-Notes.md", ...VIEWER, views: { dark: "fjord" },
    steps: [],
  },
  {
    app: "xaq", name: "xaq", file: "orders.xml", ...VIEWER, views: { dark: "fjord" },
    steps: [],
  },
  {
    app: "xaq", name: "xaq-split", file: "orders.xml", ...SPLIT, views: { dark: "fjord" },
    steps: [
      { split: true },
      {
        stylesheet: `<?xml version="1.0" encoding="UTF-8"?>
<!-- Open orders with their totals -->
<xsl:stylesheet version="1.0" xmlns:xsl="http://www.w3.org/1999/XSL/Transform">
  <xsl:output method="xml" indent="yes"/>

  <xsl:template match="/orders">
    <open week="{@week}">
      <xsl:apply-templates
          select="order[@status='open']"/>
    </open>
  </xsl:template>

  <xsl:template match="order">
    <order id="{@id}" city="{customer/city}">
      <customer>
        <xsl:value-of select="customer/name"/>
      </customer>
      <total>
        <xsl:value-of select="format-number(
            sum(items/item/@price), '0.00')"/>
      </total>
    </order>
  </xsl:template>
</xsl:stylesheet>
`,
      },
    ],
  },
  {
    app: "jayq", name: "jayq", file: "stations.json", ...VIEWER, views: { dark: "fjord" },
    steps: [],
  },
  {
    app: "jayq", name: "jayq-split", file: "stations.json", ...SPLIT, views: { dark: "fjord" },
    steps: [
      { split: true },
      {
        filter: `# Online stations with their gusts, strongest first
.stations
| map(select(.online))
| map({name, temp, gust: .wind.gust})
| sort_by(-.gust)
`,
      },
    ],
  },
];

// Not for the website: one image per app, to check every app in every theme (--review --theme all).
// Hyqe and Trisq are missing: what they show runs in a frame their backend serves.
export const REVIEW = [
  { app: "marq", name: "review-marq", file: "Trail-Notes.md", ...VIEWER, steps: [] },
  { app: "marq", name: "review-menu", file: "Trail-Notes.md", ...VIEWER, steps: [{ click: "#menu-btn", wait: 300 }] },
  { app: "xaq", name: "review-xaq", file: "orders.xml", ...VIEWER, steps: [] },
  { app: "jayq", name: "review-jayq", file: "stations.json", ...VIEWER, steps: [] },
  { app: "cusq", name: "review-cusq", file: "stations.csv", ...VIEWER, ready: "#grid tbody tr", steps: [] },
  { app: "dirq", name: "review-dirq", file: "trail-notes.diff", ...SPLIT, steps: [] },
  { app: "maiqe", name: "review-maiqe", file: "trail.mmd", ...VIEWER, ready: "svg", steps: [{ wait: 800 }] },
  { app: "shoqe", name: "review-shoqe", file: "release.shoqe.md", ...VIEWER, ready: "#deck .slide", steps: [{ wait: 600 }] },
  // The slides follow the viewer's theme, all of them in the side panel; then the same deck naming
  // theme: fjord line (the viewer's theme stays around it); then the menu "Slide Design".
  { app: "shoqe", name: "review-shoqe-slides", file: "look.shoqe.md", ...SPLIT, ready: "#deck .slide", steps: [{ click: "#thumbs-btn", wait: 1200 }] },
  { app: "shoqe", name: "review-shoqe-fjord", file: "look-fjord.shoqe.md", ...SPLIT, ready: "#deck .slide", steps: [{ click: "#thumbs-btn", wait: 1200 }] },
  { app: "shoqe", name: "review-shoqe-menu", file: "look.shoqe.md", ...VIEWER, ready: "#deck .slide", steps: [{ click: "#look-btn", wait: 400 }] },
];
