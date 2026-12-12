import { config } from "./config.js";
import { createApiServer } from "./api/server.js";
import { getAppContext } from "./services/app-context.js";

async function main() {
  await getAppContext();
  const app = await createApiServer();
  app.listen(config.port, () => {
    console.log(`Secure Knowledge Assistant listening on port ${config.port}`);
  });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});