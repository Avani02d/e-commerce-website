// Checks the syntax of every JavaScript file of the API, so that a new file is never forgotten.
import { execFile } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("../../", import.meta.url));
const SKIPPED = new Set(["node_modules", "uploads"]);

function scripts(folder) {
  return fs.readdirSync(path.join(ROOT, folder), { withFileTypes: true }).flatMap((entry) => {
    const name = `${folder}/${entry.name}`;
    if (entry.isDirectory()) return SKIPPED.has(entry.name) ? [] : scripts(name);
    return entry.name.endsWith(".js") ? [name] : [];
  });
}

const files = ["api", "server"].flatMap(scripts);
const waiting = [...files];
let broken = 0;

async function work() {
  for (let file = waiting.shift(); file; file = waiting.shift()) {
    const message = await new Promise((resolve) => {
      execFile(process.execPath, ["--check", path.join(ROOT, file)], (error, _out, stderr) => resolve(error ? stderr || error.message : ""));
    });
    if (message) {
      broken += 1;
      console.error(`${file}\n${message}`);
    }
  }
}

await Promise.all(Array.from({ length: Math.min(4, os.availableParallelism()) }, work));
console.log(`Syntax checked: ${files.length} files, ${broken} with errors`);
if (broken || !files.length) process.exitCode = 1;
