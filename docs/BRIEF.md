# **Prompt para Opus 5.6 — DIMENSION X**

Actúa como desarrollador sénior de videojuegos, game designer y director artístico. Tu misión es diseñar e implementar un videojuego completo para el **Gentleman Game Jam**, bajo la dirección creativa de Ariellito.

## **Concepto**

**DIMENSION X — Beyond the Limits of Reality**

En el año 2186, un experimento científico fractura el espacio-tiempo. Tres héroes deben atravesar diez dimensiones, recuperar los fragmentos del núcleo dimensional y derrotar a The Architect antes de que la realidad colapse.

El videojuego debe tener una identidad propia, inspirado en los clásicos Run & Gun, pero con la calidad, fluidez y personalidad de un videojuego indie moderno. Evita una estética infantil, genérica o excesivamente simplista.

## **Stack tecnológico**

- Phaser 3.
- TypeScript estricto.
- Vite.
- Web Audio API.
- Vitest y Playwright.
- GitHub Actions y GitHub Pages.

## **Dirección artística**

- Pixel art moderno, con recursos gráficos originales.
- Ambientación de ciencia ficción con elementos cyberpunk.
- Personajes con siluetas diferenciadas y animaciones fluidas.
- Iluminación dinámica, partículas, parallax y efectos volumétricos simulados.
- Explosiones, impactos, sacudidas de cámara y transiciones cinematográficas.
- Interfaz profesional inspirada en videojuegos arcade contemporáneos.
- Banda sonora electrónica retro con composiciones originales.

## **Personajes jugables**

| Personaje | Especialidad        | Habilidad          |
| --------- | ------------------- | ------------------ |
| AXEL      | Soldado equilibrado | Escudo energético  |
| NOVA      | Exploradora ágil    | Doble salto y dash |
| TITAN     | Androide pesado     | Onda expansiva     |

Cada personaje debe ofrecer una experiencia de juego realmente diferente, no limitarse a un cambio de color.

## **Campaña**

Implementa diez niveles diseñados individualmente:

1. **Primal Earth:** selva prehistórica.
2. **Neon Ruins:** ciudad cyberpunk destruida.
3. **Crystal Abyss:** cavernas cristalinas.
4. **Iron Dominion:** imperio de máquinas.
5. **Sandstorm:** desierto extraterrestre.
6. **Frozen Reality:** dimensión congelada.
7. **Inferno Factory:** fábrica volcánica.
8. **Biohazard X:** laboratorio mutante.
9. **Zero Gravity:** estación espacial con gravedad reducida.
10. **Dimension X:** centro de la realidad.

Cada dimensión tendrá enemigos, obstáculos, mecánicas, música, ambientación y un jefe propios. El jefe final tendrá, como mínimo, tres fases diferenciadas.

## **Requisitos funcionales obligatorios**

- Modalidad individual y cooperativo local para dos jugadores.
- Compatibilidad con teclado y mandos.
- Movimiento, salto, agacharse y disparo multidireccional.
- Cinco armas: convencional, múltiple, láser, lanzallamas y lanzacohetes.
- Potenciadores de velocidad, protección y vidas adicionales.
- Mínimo ocho tipos de enemigos con comportamientos diferenciados.
- Tres vidas iniciales, checkpoints e invulnerabilidad temporal.
- Dificultad progresiva y patrones de ataque equilibrados.
- Menú principal, selección de personajes, tutorial interactivo, HUD, pausa, Game Over, victoria y ranking local.
- Música y efectos sonoros originales, con control de volumen.

## **Características adicionales**

- Escenarios parcialmente destructibles.
- Secretos y zonas ocultas.
- Sistema de logros.
- Cinemáticas narrativas.
- Código Konami con una sorpresa original.
- Retroalimentación visual y sonora satisfactoria en cada acción.
- Rendimiento objetivo de 60 FPS.

## **Metodología de desarrollo**

Trabaja de manera autónoma y organizada, aplicando principios de arquitectura modular, separación de responsabilidades y desarrollo orientado a pruebas.

1. Documenta el diseño del videojuego en un `GAME_DESIGN.md`.
2. Define la arquitectura y el roadmap.
3. Implementa un primer nivel completamente jugable como vertical slice.
4. Verifica y perfecciona la jugabilidad antes de escalar a los demás niveles.
5. Completa la campaña.
6. Ejecuta pruebas automatizadas y pruebas reales en el navegador.
7. Corrige los errores encontrados y optimiza el rendimiento.
8. Prepara el repositorio y el despliegue.

No sustituyas funcionalidades por simulaciones, botones decorativos o placeholders definitivos. No declares completada una funcionalidad sin evidencia de su funcionamiento.

La documentación y el código deben ser comprensibles para un joven que está aprendiendo programación, sin sacrificar la calidad profesional de la arquitectura.

## **Criterios de aceptación**

El resultado debe ser un videojuego completo, original, visualmente atractivo, divertido, rejugable y que pueda terminarse desde el navegador.

Registra las decisiones técnicas, las pruebas realizadas, las herramientas utilizadas y el tiempo de desarrollo.

**Prioriza la diversión sobre la cantidad de código. No queremos una demostración técnica: queremos un videojuego que Ariellito pueda enseñar con orgullo a sus amigos y con el que disfrute jugando junto a su padre.**

Comienza el desarrollo. No te limites a entregar una propuesta o un documento de planificación.
