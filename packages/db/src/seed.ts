import { ensureDbReady } from "./bootstrap";

async function main() {
  await ensureDbReady();
  console.log("METRA database bootstrapped and seeded.");
  process.exit(0);
}

main().catch((err) => {
  console.error("Failed to bootstrap METRA database:", err);
  process.exit(1);
});
