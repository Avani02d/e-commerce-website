/** Builds manifest.json, PROMPTS-PILOT.md and the PROMPTS-BATCH files from briefs.mjs and the catalog. */
import { readFileSync, writeFileSync } from "node:fs";
import { CATALOG } from "../../server/data/catalog.js";
import { BRIEFS, PILOT, BATCHES } from "./briefs.mjs";

const here = (name) => new URL(name, import.meta.url);
const check = process.argv.includes("--check");
const VIEWS = ["studio", "detail", "lifestyle"];
export const RULES = { masterMin: 1024, aspect: "1:1", widths: [480, 800, 1024], incoming: ["png", "jpg", "jpeg", "webp"], output: "webp" };

const STUDIO = "Seamless warm off-white studio background, close to #F1F0EC, that runs from wall to floor without a line. The background is a neutral, very light grey-white with no pink or yellow tint, the same in every studio picture. One large soft light from the upper left and a gentle fill from the right. One soft natural shadow falling to the lower right.";
const FRAMING = "The product, with every part of it, takes up about 70 to 75 percent of the picture along its longer side (the width for a wide product, the height for a tall one) and sits in the centre. Generous empty background on all four sides.";
const HOME = "Real, tidy place in calm neutral colours: off-white, pale oak, stone and linen. Soft directional light from the left with natural shadows. Same colour grading as the studio pictures: neutral white balance, moderate contrast, slightly muted colours, realistic shadows.";
const NEVER = "The product is a fictional, unbranded design. No logos, brand names, letters, numbers, labels, tags or watermarks anywhere. No text overlay, frame, props that are not mentioned, glow, coloured light or floating objects. Do not imitate a real brand's design.";

const fresh = CATALOG.filter((p) => !p.existing);
const problems = [
  ...fresh.filter((p) => !BRIEFS[p.key]).map((p) => `No brief for ${p.key}`),
  ...Object.keys(BRIEFS).filter((k) => !fresh.some((p) => p.key === k)).map((k) => `Brief without a product: ${k}`),
  ...fresh.filter((p) => [PILOT, ...BATCHES].flat().filter((k) => k === p.key).length !== 1).map((p) => `${p.key} must be in the pilot or in exactly one batch`),
  ...[PILOT, ...BATCHES].flat().filter((k) => !BRIEFS[k]).map((k) => `Unknown product in a batch: ${k}`)
];
if (problems.length) throw new Error(problems.join("\n"));

const images = fresh.flatMap((product) => {
  const brief = BRIEFS[product.key];
  return brief.shots.map((shot, i) => {
    const view = VIEWS[i];
    const prompt = [
      i === 0
        ? "Photorealistic commercial product photograph, square 1:1, at least 1024 × 1024 pixels."
        : "Photorealistic commercial product photograph, square 1:1, at least 1024 × 1024 pixels. Show exactly the same product as in the first picture of this chat: same shape, proportions, parts, materials and colours. Only the view and the surroundings change.",
      `Product: ${brief.design}`,
      `Materials: ${brief.materials}.`,
      `Colours: ${brief.colours.join("; ")}.`,
      `Picture: ${shot.view}`,
      `Camera: ${shot.camera}.`,
      ...(view === "studio" ? [`Framing: ${FRAMING}`] : []),
      `Light and background: ${view === "lifestyle" ? HOME : STUDIO}`,
      NEVER
    ].join("\n");
    return {
      file: `${product.key}-${i + 1}`, productKey: product.key, productName: product.name, view, pilot: PILOT.includes(product.key),
      camera: shot.camera, materials: brief.materials, colours: brief.colours,
      lighting: view === "lifestyle" ? HOME : STUDIO, minWidth: RULES.masterMin, minHeight: RULES.masterMin, aspect: RULES.aspect, alt: shot.alt, prompt
    };
  });
});

const section = (key) => {
  const product = fresh.find((p) => p.key === key);
  const rows = images.filter((image) => image.productKey === key);
  return [
    `## ${product.name}`, "",
    ...rows.flatMap((image, i) => [
      `### ${i + 1}. ${["Studio picture", "Second view", "Lifestyle picture"][i]}`, "",
      `Save as \`${image.file}.png\``, "", "```text", image.prompt, "```", ""
    ]),
    "**Before you accept them, check:**", "", ...BRIEFS[key].check.map((c) => `- ${c}`), ""
  ].join("\n");
};

const intro = (title, count) => `# ${title}

${count} products, ${count * 3} pictures. This file is built from \`briefs.mjs\`; edit that file, not this one.

## How to use it

1. Open a **new chat for each product**.
2. Paste prompt 1. If you do not like the design, ask for changes now, before going on.
3. Paste prompts 2 and 3 in the **same chat**, so the product stays the same.
4. Compare the three pictures with the check list. If a part is different, ask: "Keep the product exactly as in the first picture and correct ...".
5. Download each picture in full size and save it with the given name in \`assets/product-images/incoming/\`. PNG, JPG and WebP all work.
6. Run \`npm run images:import\`. It only reports. \`npm run images:import -- --apply\` creates the shop's files.

`;

const manifest = { note: "Built from briefs.mjs by build-prompts.mjs. All pictures are AI-generated illustrations of fictional products.", rules: RULES, products: fresh.length, images };
const files = {
  "manifest.json": `${JSON.stringify(manifest, null, 2)}\n`,
  "PROMPTS-PILOT.md": intro("Image prompts: the three pilot products", PILOT.length) + PILOT.map(section).join("\n"),
  ...Object.fromEntries(BATCHES.map((keys, i) => [
    `PROMPTS-BATCH-${i + 1}.md`,
    intro(`Image prompts: batch ${i + 1} of ${BATCHES.length}`, keys.length) + `Products: ${keys.map((k) => fresh.find((p) => p.key === k).name).join(", ")}.\n\n` + keys.map(section).join("\n")
  ]))
};
for (const [name, text] of Object.entries(files)) {
  if (check) {
    if (readFileSync(here(name), "utf8").replaceAll("\r\n", "\n") !== text) throw new Error(`${name} is out of date. Run npm run images:prompts`);
  } else writeFileSync(here(name), text);
}
console.log(`${check ? "Up to date" : "Written"}: ${fresh.length} products, ${images.length} images, ${images.filter((i) => i.pilot).length} in the pilot`);
