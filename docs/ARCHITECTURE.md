# Arquitectura y hoja de ruta

## La idea principal

El juego está partido en dos mitades:

- **La simulación** (`src/sim`) decide qué pasa. Es matemática pura: no conoce Phaser, ni la pantalla, ni el sonido.
- **La presentación** (`src/view`, `src/ui`, `src/audio`) muestra lo que pasó.

Piensa en un partido y su transmisión: el partido existe aunque nadie lo grabe. Por eso un robot puede jugar la campaña entera en segundos, sin abrir una ventana.

```text
teclado / mando / táctil
        │  botones
        ▼
   World.update()  ── 60 veces por segundo ──►  sucesos: "fire", "hurt", "boss"…
        │                                          │
        ▼                                          ▼
   GameScene dibuja posiciones            effects.ts, sfx.ts y Hud reaccionan
```

## Carpetas

| Carpeta       | Responsabilidad                                                |
| ------------- | -------------------------------------------------------------- |
| `src/content` | Datos: héroes, armas, niveles e historia. **Empieza por aquí** |
| `src/sim`     | Reglas: física, jugador, enemigos, objetos, jefes              |
| `src/art`     | La forja: dibuja personajes, jefes y escenarios píxel a píxel  |
| `src/view`    | Phaser: sprites, luces, partículas y sombreador final          |
| `src/audio`   | Sintetizador, partituras y efectos                             |
| `src/ui`      | Menús, marcador, historia y controles táctiles (HTML y CSS)    |
| `src/app`     | Director: flujo de la partida, entradas, guardado y logros     |
| `tests`       | Reglas, campaña con robot y navegador                          |

## Decisiones y su porqué

- **Paso fijo de 1/60 s.** El juego va a la misma velocidad en cualquier pantalla y con la misma semilla da el mismo resultado.
- **Sucesos en vez de llamadas.** La simulación anuncia «explotó algo aquí»; el dibujo y el sonido deciden qué hacer. Añadir un efecto no toca las reglas.
- **Niveles con un constructor.** `flat`, `gap`, `step`… avanzan como quien construye una pista. Una prueba verifica que se puedan cruzar.
- **Menús en HTML.** Texto nítido, accesible y navegable con mando. El juego se dibuja en WebGL debajo.
- **Todo el arte y la música en código.** El juego pesa poco, carga rápido y es original.

## Tu primer cambio

1. En `src/content/heroes.ts`, cambia `jump` de NOVA de `6.9` a `8`. Guarda y pruébalo.
2. En `src/audio/songs.ts`, cambia números en `lead`: son las notas.
3. En `src/content/campaign.ts`, busca `intro` y cambia lo que dice cada héroe.
4. En ese mismo archivo, añade un enemigo a un nivel. Luego ejecuta `npm test`: el robot te dirá si aún se puede terminar.

## Hoja de ruta

- [x] Porción vertical: nivel 1 completo con jefe, sonido y menús
- [x] Campaña: diez dimensiones, diez jefes y nivel oculto
- [x] Cooperativo, mandos y controles táctiles
- [x] Historia, logros, ranking y secretos
- [x] Pruebas automáticas y en navegador
- [x] Publicación en GitHub Pages
- [ ] Pruebas automáticas en GitHub con cada cambio
- [ ] Ajustar la dificultad con partidas reales de Ariel B.F y su padre
- [ ] Probar con mandos físicos de varias marcas
- [ ] Ideas futuras: modo contrarreloj, editor de niveles
