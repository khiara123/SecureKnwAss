import { TEAMS, type Team } from "../src/config.js";
import {
  addKey,
  generateApiKey,
  loadKeyStore,
  saveKeyStore,
} from "../src/security/keys.js";

const team = process.argv[2] as Team | undefined;
const label = process.argv[3];

if (!team || !TEAMS.includes(team)) {
  console.error("Usage: npm run keys:create -- <hr|finance|general> [label]");
  process.exit(1);
}

const store = loadKeyStore();
const raw = generateApiKey();
addKey(store, team, raw, label);
saveKeyStore(store);
console.log(`Created ${team} API key (save it now; it will not be shown again):`);
console.log(raw);