# Diario de desarrollo

## Tiempo

Una sesión de trabajo el 21 de diciembre de 2026, de 20:33 a 21:28 (hora del equipo). Es tiempo de desarrollo asistido por IA; no incluye las partidas de prueba de Ariel B.F y su padre, que están pendientes.

## Herramientas

- **Claude Code (Anthropic, modelo Opus 5.6)**: escribió el código, el arte generado, la música y las pruebas a partir del encargo guardado en [BRIEF.md](BRIEF.md).
- **Phaser 3.90, TypeScript estricto, Vite**: motor, lenguaje y empaquetado.
- **Vitest y Playwright**: pruebas de reglas y de navegador. **Prettier**: formato.
- **GitHub Pages**: publicación desde la rama `gh-pages`. Las pruebas se ejecutan antes de publicar, en el equipo de desarrollo.

## Decisiones

| Decisión                                         | Por qué                                                                |
| ------------------------------------------------ | ---------------------------------------------------------------------- |
| Separar la simulación del dibujo                 | Un robot puede jugar la campaña entera en segundos y encontrar errores |
| Dibujar todo con código                          | Es original, pesa poco y permite iluminar cada pieza                   |
| Menús en HTML sobre el lienzo                    | Texto nítido, y se manejan con teclado, mando y dedo                   |
| El código clásico libera a un héroe, no da vidas | Una sorpresa propia vale más que un truco copiado                      |
| Quien se retrasa reaparece con su compañero      | En cooperativo nadie debe quedarse solo fuera de pantalla              |
| Los avisos van arriba, nunca en el centro        | Las primeras capturas mostraron que tapaban al héroe                   |

## Errores que enseñan

- **Jugadores dentro de las paredes.** Solo pasaba en cooperativo: el borde de la pantalla empujaba al rezagado sin mirar si había un muro. Lo descubrieron dos robots jugando juntos (52 casos en 88 partidas). Ahora hay una prueba que lo vigila.
- **El foso injusto.** Una partida real mostró a AXEL atrapado entre un bloque y un muro con dos enemigos encima, y casi invisible por el parpadeo del daño. Los robots no lo notaron porque recuperan la vida. Se ensanchó el foso, el rapaz se aparta después de morder y el héroe ya no se vuelve transparente.
- **Siempre contestaba AXEL.** El guion tenía los personajes fijos, sin mirar a quién habías elegido. Lo notó una persona jugando. Ahora cada nivel tiene un turno de respuesta con cuatro versiones (`src/content/story.ts`).
- **El villano invisible.** Ariel B.F notó que en el prólogo solo salía la cabeza del dinosaurio. Al revisarlo apareció otro fallo: la escena de The Architect pedía una pieza que no existía y el código callaba. Ahora las escenas usan el cuerpo completo del combate y un nombre equivocado da error.
- **Menú sordo.** Tras la escena secreta, el teclado dejaba de responder porque el juego creía seguir en la historia. Lo mostró un recorrido automático por los menús.
- **Hielo que quemaba.** El resplandor convertía el nivel 6 en una mancha blanca. Se oscureció el fondo y se redujo el efecto solo allí.
- **iPhone sin sonido.** Venía de un proyecto anterior: Safari obedece al interruptor de silencio salvo que se declare una sesión de reproducción. Aquí se resolvió desde el principio.

## Pruebas y resultados

- **102 pruebas rápidas**: movimiento, héroes, armas, vidas, puntos de control, guardado, ranking, logros, código secreto y partituras. Incluyen a los cuatro héroes cruzando los 11 niveles con tres semillas, y a dos jugadores haciendo lo mismo. El robot recupera la vida: demuestra que el recorrido se puede terminar, no que la dificultad sea justa.
- **11 pruebas en Chrome**: partida nueva, pausa, jefe vencido, final con tres fases, nivel secreto, guardar y continuar, cooperativo, mando simulado, código secreto, fin de partida y pantalla táctil.
- **Rendimiento**: 60 FPS en los 11 niveles en un portátil con gráfica Intel Iris Xe. Con el procesador frenado cuatro veces, cooperativo y jefe en pantalla, el cuadro típico siguió en 16,7 ms.

## Lo que falta comprobar con personas

- Dificultad y diversión reales, jugando de principio a fin.
- Mandos físicos y sonido en un iPhone real.
- La música, escuchada con calma: se verificó su estructura, no su gusto.
