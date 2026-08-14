import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { encode } from "@toon-format/toon";
import { Glob } from "bun";

async function main() {
  const dataDir = join(import.meta.dir, "../data/question-banks");
  const glob = new Glob("**/*.json");

  let combinedOutput = "";

  for await (const file of glob.scan({ cwd: dataDir })) {
    console.log(`Processing ${file}...`);
    const filePath = join(dataDir, file);
    const content = await readFile(filePath, "utf-8");
    try {
      const json = JSON.parse(content);
      const toon = encode(json);
      combinedOutput += `--- ${file} ---\n${toon}\n\n`;
    } catch (e) {
      console.error(`Failed to process ${file}:`, e);
    }
  }

  const outPath = join(import.meta.dir, "../exports/combined.toon");
  await writeFile(outPath, combinedOutput.trim());
  console.log(
    `Successfully generated combined TOON file at exports/combined.toon`,
  );
}

main().catch(console.error);
