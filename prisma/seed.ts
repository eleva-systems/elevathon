import { ensureSeeded } from "../src/services/dataRepository/ensureSeeded";
import { prisma } from "../src/lib/prisma";

async function main() {
  await ensureSeeded();
}

main()
  .catch((err) => {
    console.error("Erro no seed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
