/**
 * Cleanup script: soft-delete categories that look like test artifacts
 * so they no longer appear on the customer-facing Shop/home (ACTIVE filter).
 *
 * Run: cd services/product-service && npx ts-node src/scripts/cleanup-test-categories.ts
 * (or compile+node). Review output before running in any shared env.
 */
import pool from '../config/database';

const TEST_PATTERNS: RegExp[] = [
  /^Category\s+\d{10,}$/i,
  /^Test Category/i,
  /^Integration\s+/i,
  /^Electronics\s+[0-9a-f]{8}$/i,
  /^Mobiles\s+[0-9a-f]{8}$/i,
  /^Smartphones\s+[0-9a-f]{8}$/i,
];

async function main(): Promise<void> {
  const [rows] = await pool.execute(
    `SELECT id, name, slug, status FROM categories ORDER BY created_at ASC`,
  ) as any[];

  const toRemove = (rows as any[]).filter((r: any) =>
    TEST_PATTERNS.some((p) => p.test(String(r.name || '').trim())),
  );

  if (toRemove.length === 0) {
    console.log('No matching test categories found.');
    await pool.end();
    return;
  }

  console.log(`Found ${toRemove.length} test-like categories:`);
  for (const c of toRemove) {
    console.log(`  - [${c.status}] ${c.name} (id=${c.id}, slug=${c.slug})`);
  }

  // Soft delete (set INACTIVE) so existing relations/history stay intact.
  const ids = toRemove.map((c: any) => c.id);
  const placeholders = ids.map(() => '?').join(', ');
  await pool.execute(
    `UPDATE categories SET status = 'INACTIVE', updated_at = CURRENT_TIMESTAMP WHERE id IN (${placeholders})`,
    ids,
  );

  console.log(`Soft-deleted (set INACTIVE) ${ids.length} categories.`);
  await pool.end();
}

main().catch((err) => {
  console.error('cleanup-test-categories failed:', err);
  process.exitCode = 1;
});
