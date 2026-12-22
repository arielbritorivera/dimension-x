import Phaser from 'phaser';

/**
 * Último paso de imagen: resplandor de las zonas brillantes, onda expansiva,
 * separación de color al recibir daño y viñeta. Se calcula una vez por cuadro.
 */
const FRAGMENT = `
precision mediump float;
uniform sampler2D uMainSampler;
uniform vec2 uPx; uniform float uTime; uniform float uChroma; uniform float uBloom; uniform float uGlitch; uniform float uScan;
uniform vec4 uWave; uniform vec3 uTint;
varying vec2 outTexCoord;
vec3 bright(vec2 p) { vec3 c = texture2D(uMainSampler, p).rgb; float l = max(c.r, max(c.g, c.b)); return c * smoothstep(0.62, 1.0, l); }
void main() {
  vec2 uv = outTexCoord;
  vec2 d = (uv - uWave.xy) * vec2(1.7778, 1.0); float r = length(d), band = 1.0 - smoothstep(0.0, 0.07, abs(r - uWave.z));
  uv -= normalize(d + 0.0001) * band * uWave.w * 0.03;
  if (uGlitch > 0.0) { float row = floor(uv.y * 48.0); float n = fract(sin(row * 91.7 + floor(uTime * 18.0) * 7.3) * 43758.5); uv.x += step(1.0 - uGlitch * 0.5, n) * (n - 0.5) * 0.12 * uGlitch; }
  vec2 e = (uv - 0.5) * uChroma * 0.02;
  vec3 c = vec3(texture2D(uMainSampler, uv + e).r, texture2D(uMainSampler, uv).g, texture2D(uMainSampler, uv - e).b);
  vec3 b = vec3(0.0);
  b += bright(uv + uPx * vec2(2.0, 0.0)) + bright(uv - uPx * vec2(2.0, 0.0)) + bright(uv + uPx * vec2(0.0, 2.0)) + bright(uv - uPx * vec2(0.0, 2.0));
  b += 0.7 * (bright(uv + uPx * vec2(4.0, 4.0)) + bright(uv + uPx * vec2(-4.0, 4.0)) + bright(uv + uPx * vec2(4.0, -4.0)) + bright(uv + uPx * vec2(-4.0, -4.0)));
  b += 0.45 * (bright(uv + uPx * vec2(8.0, 0.0)) + bright(uv - uPx * vec2(8.0, 0.0)) + bright(uv + uPx * vec2(0.0, 8.0)) + bright(uv - uPx * vec2(0.0, 8.0)));
  c += b * uBloom * 0.105;
  vec2 v = uv - 0.5; c *= 1.0 - dot(v, v) * 0.62; c = mix(c, c * uTint, 0.35);
  c *= 1.0 - uScan * 0.13 * step(0.5, fract(uv.y / uPx.y * 0.5));
  gl_FragColor = vec4(c, 1.0);
}`;

export class FinalShader extends Phaser.Renderer.WebGL.Pipelines.PostFXPipeline {
  chroma = 0;
  bloom = 1;
  glitch = 0;
  scan = 0;
  tint: [number, number, number] = [1, 1, 1];
  wave = { x: 0.5, y: 0.5, r: 9, power: 0 };
  constructor(game: Phaser.Game) {
    super({ game, name: 'FinalShader', fragShader: FRAGMENT });
  }
  override onPreRender(): void {
    this.set2f('uPx', 1 / 640, 1 / 360);
    this.set1f('uTime', this.game.loop.time / 1000);
    this.set1f('uChroma', this.chroma);
    this.set1f('uBloom', this.bloom);
    this.set1f('uGlitch', this.glitch);
    this.set1f('uScan', this.scan);
    this.set4f('uWave', this.wave.x, this.wave.y, this.wave.r, this.wave.power);
    this.set3f('uTint', ...this.tint);
  }
}
