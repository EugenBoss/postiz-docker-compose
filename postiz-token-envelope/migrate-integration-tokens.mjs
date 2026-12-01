import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { PrismaClient } = require('/app/node_modules/@prisma/client');
const { createIntegrationTokenEnvelope } = require('./integration-token-envelope.js');
const { planIntegrationTokenRow, planIntegrationTokenRowDown, applyMigrationPlanCas } = require('./migration-plan.js');

const apply = process.argv.includes('--apply');
// --down = columns-only rollback: decrypt every envelope back to plaintext (same apply gate).
const down = process.argv.includes('--down');
const plan = down ? planIntegrationTokenRowDown : planIntegrationTokenRow;
if (apply && process.env.POSTIZ_INTEGRATION_TOKEN_MIGRATION_APPLY !== 'YES') {
  throw new Error('integration_token_migration_apply_not_authorized');
}

const envelope = createIntegrationTokenEnvelope({
  env: { ...process.env, POSTIZ_INTEGRATION_TOKEN_LEGACY_MODE: 'allow-read' },
});
const prisma = new PrismaClient();
try {
  const rows = await prisma.integration.findMany({ select: { id: true, token: true, refreshToken: true } });
  let plaintextFields = 0;
  let encryptedFields = 0;
  let rewrapFields = 0;
  let pendingRows = 0;
  let updatedRows = 0;
  // Plan every row before the first write: an undecryptable envelope aborts with zero rows changed.
  const plans = rows.map((row) => [row, plan(row, envelope)]);
  for (const [row, rowPlan] of plans) {
    plaintextFields += rowPlan.plaintextFields;
    encryptedFields += rowPlan.encryptedFields;
    rewrapFields += rowPlan.rewrapFields;
    if (!rowPlan.changes) continue;
    pendingRows += 1;
    if (!apply) continue;
    await applyMigrationPlanCas(prisma, row, rowPlan);
    updatedRows += 1;
  }
  process.stdout.write(`${JSON.stringify({ direction: down ? 'down' : 'up', mode: apply ? 'apply' : 'dry-run', rows: rows.length, plaintextFields, encryptedFields, rewrapFields, pendingRows, updatedRows })}\n`);
} finally {
  await prisma.$disconnect();
}
