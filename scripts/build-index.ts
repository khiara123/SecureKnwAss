import { buildIndex } from "../src/ingest/indexer.js";
import { config } from "../src/config.js";

async function main() {
  console.log(`Building index (mode=${config.chunkMode})...`);
  const idx = await buildIndex(config.chunkMode);
  console.log(`Indexed ${idx.chunks.length} chunks at ${idx.builtAt}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});