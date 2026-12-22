// Depuración: node tools/trace.mjs <héroe> <nivel> <segundo>  -> dibuja en texto lo que rodea al jugador.
import { createServer } from 'vite';
const s = await createServer({
  server: { middlewareMode: true, hmr: false, ws: false },
  appType: 'custom',
  logLevel: 'error',
  optimizeDeps: { noDiscovery: true },
});
const [hero, id, sec, seed = '1'] = process.argv.slice(2);
const { playLevel } = await s.ssrLoadModule('/tests/unit/bot.ts');
const r = playLevel(+id, hero, +seed, +sec / 60),
  w = r.world,
  p = r.player,
  c0 = Math.floor(w.cam.x / 16) - 3,
  r0 = Math.floor(w.cam.y / 16) - 2;
const g = [];
for (let y = 0; y < 27; y++) {
  g.push([]);
  for (let x = 0; x < 48; x++) g[y].push('.#-^%~><s'[w.map.at(c0 + x, r0 + y)]);
}
const put = (x, y, ch) => {
  const a = Math.floor(y / 16) - r0,
    b = Math.floor(x / 16) - c0;
  if (g[a]?.[b]) g[a][b] = ch;
};
for (const q of w.level.path) put(q.x, q.y - 1, '*');
for (const q of w.props) put(q.x, q.y - 1, q.kind[0].toUpperCase());
for (const e of w.enemies) put(e.x, e.y - 1, 'E');
put(p.x, p.y - 1, '@');
console.log(g.map((l) => l.join('')).join('\n'));
console.log(r.target, 'grav', p.grav, 'x', p.x | 0, 'y', p.y | 0, 'ground', p.ground);
console.log(
  w.enemies
    .filter((e) => e.awake)
    .map((e) => [e.type, e.x | 0, e.y | 0, e.state, e.ambush, e.hp | 0].join(' '))
    .join('\n'),
);
await s.close();
process.exit(0);
