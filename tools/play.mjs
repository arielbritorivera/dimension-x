import { createServer } from 'vite';
const s = await createServer({
  server: { middlewareMode: true, hmr: false, ws: false },
  appType: 'custom',
  logLevel: 'error',
  optimizeDeps: { noDiscovery: true },
});
const { playLevel } = await s.ssrLoadModule('/tests/unit/bot.ts');
const [hero, ids, seeds = '1', min = '5'] = process.argv.slice(2);
for (const id of ids.split(','))
  for (const seed of seeds.split(',')) {
    const t = Date.now(),
      r = playLevel(+id, hero, +seed, +min);
    console.log(
      id,
      hero,
      's' + seed,
      r.world.done || 'FALLA',
      r.seconds + 's',
      'bajas',
      r.world.stats.kills,
      'golpes',
      r.world.stats.hurt,
      Date.now() - t + 'ms',
      r.world.done ? '' : r.target,
    );
  }
await s.close();
process.exit(0);
