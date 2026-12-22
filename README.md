# DIMENSION X

**Beyond the Limits of Reality** · Dirección creativa: Ariel B.F · Gentleman Game Jam

Un run & gun de ciencia ficción para uno o dos jugadores. Diez dimensiones, diez jefes, un núcleo roto y un arquitecto convencido de que eres un error.

**[▶ Jugar ahora](https://arielbritorivera.github.io/dimension-x/)**

## Jugar en tu equipo

Necesitas [Node.js](https://nodejs.org) 22 o más nuevo.

```bash
npm install
npm run dev
```

Abre la dirección que aparece en la terminal. También funciona en teléfonos, con controles táctiles.

## Controles

| Acción         | 1 jugador      | Mando          | Coop J1 | Coop J2 |
| -------------- | -------------- | -------------- | ------- | ------- |
| Mover, apuntar | Flechas o WASD | Stick, cruceta | WASD    | Flechas |
| Disparar       | J o X          | X / RT         | F       | K       |
| Saltar         | Espacio, K o Z | A              | G       | L       |
| Habilidad      | L o C          | B / RB         | H       | Ñ       |
| Cambiar arma   | I, V o Q       | Y              | T       | O       |
| Fijar puntería | Shift          | LB / LT        | R       | I       |
| Pausa          | Esc o P        | Start          | Esc     | Esc     |

En cooperativo con un mando, el mando es del jugador 2. Con dos mandos, uno para cada uno.

## Héroes

- **AXEL**: su escudo absorbe disparos y los devuelve.
- **NOVA**: doble salto y un dash que atraviesa balas y enemigos.
- **TITAN**: resiste más, golpea más fuerte y borra las balas con su onda expansiva.

Hay secretos: esquirlas escondidas, una dimensión que no figura en el mapa y un código clásico que no regala vidas.

## Comandos

| Comando            | Para qué sirve                                         |
| ------------------ | ------------------------------------------------------ |
| `npm run dev`      | Jugar mientras editas; los cambios se ven al instante  |
| `npm test`         | Pruebas de reglas y un robot que juega toda la campaña |
| `npm run test:e2e` | Pruebas en un navegador real                           |
| `npm run check`    | Formato, tipos y pruebas rápidas                       |
| `npm run build`    | Versión final en `dist/`                               |

## Publicar en GitHub Pages

La web se sirve desde la rama `gh-pages`, que solo contiene la versión final. Para actualizarla:

1. Ejecuta `npm run check` y `npm run test:e2e`. Si algo falla, no publiques.
2. Ejecuta `npm run build`.
3. Sube el contenido de `dist/` a la rama `gh-pages`.

## Documentos

- [Diseño del juego](GAME_DESIGN.md)
- [Arquitectura y hoja de ruta](docs/ARCHITECTURE.md): cómo está hecho y por dónde empezar a tocarlo
- [Diario de desarrollo](docs/DEVLOG.md): decisiones, pruebas, herramientas y tiempo

## Tecnologías y créditos

Phaser 3, TypeScript estricto, Vite, Web Audio API, Vitest y Playwright. El código, el arte y la música se crearon con ayuda de una IA (Claude Code, de Anthropic) a partir de la visión de Ariel B.F. No hay imágenes ni audios descargados: todo se dibuja y se sintetiza con código. Las fuentes Orbitron y Chakra Petch tienen licencia SIL Open Font License.
