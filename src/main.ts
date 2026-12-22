import '@fontsource/orbitron/latin-700.css';
import '@fontsource/orbitron/latin-900.css';
import '@fontsource/chakra-petch/latin-500.css';
import '@fontsource/chakra-petch/latin-700.css';
import Phaser from 'phaser';
import './style.css';
import { Game } from './app/game';
import { SaveFile, browserStore } from './app/save';
import { VIEW_H, VIEW_W } from './sim/types';
import { FinalShader } from './view/final-shader';
import { GameScene } from './view/game-scene';
import { buildHeroes, buildShared } from './view/textures';

const byId = (id: string): HTMLElement => {
  const e = document.getElementById(id);
  if (!e) throw new Error(`Falta #${id}`);
  return e;
};
const webgl = (): boolean => {
  try {
    return !!document.createElement('canvas').getContext('webgl');
  } catch {
    return false;
  }
};
if (!webgl()) {
  byId('boot').textContent =
    'Este navegador no tiene WebGL activo. Prueba con Chrome, Edge, Firefox o Safari actualizados.';
  throw new Error('WebGL no disponible');
}
const game = new Game(new SaveFile(browserStore()), byId('stage'), byId('shell')),
  scene = new GameScene();
game.scene = scene;

const phaser = new Phaser.Game({
  type: Phaser.WEBGL,
  parent: 'view',
  width: VIEW_W,
  height: VIEW_H,
  pixelArt: true,
  roundPixels: true,
  backgroundColor: '#05030d',
  banner: false,
  audio: { noAudio: true },
  input: { keyboard: false, mouse: false, touch: false, gamepad: false },
  scale: { mode: Phaser.Scale.NONE },
  fps: { target: 60, smoothStep: false },
  render: { powerPreference: 'high-performance' },
  pipeline: { FinalShader } as never,
});
phaser.events.once('ready', async () => {
  // Las fuentes deben estar listas antes de que Phaser escriba el primer texto.
  await Promise.all([
    document.fonts.load('700 11px Orbitron'),
    document.fonts.load('500 14px "Chakra Petch"'),
  ]).catch(() => {});
  buildShared(phaser.textures);
  buildHeroes(phaser.textures);
  phaser.scene.add('game', scene, true, { host: game });
  if (scene.sys.isActive()) game.title();
  else scene.events.once('create', () => game.title());
  byId('boot').remove();
});
// Acceso para las pruebas de navegador (y para curiosos con la consola abierta).
Object.assign(window, { dimensionX: game, phaser });
