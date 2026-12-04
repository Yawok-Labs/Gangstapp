# Prompt para Claude Code — Landing web de Gangstapp (diseño aprobado)

## Pasos previos
1. Guardar el diseño en el repo: `docs/design/reference/landing-desktop.png`.
2. Abrir Claude Code en la raíz del repo.
3. (Opcional) Activar plan mode (Shift+Tab) para revisar el plan antes de que escriba código.
4. Pegar el prompt 1. Cuando lleguen los assets del diseñador, ponerlos en `apps/web/public/art/` y pegar el prompt 2.

## Prompt 1 — Construir la landing con placeholders

```
Tarea: construir la landing pública de Gangstapp en apps/web (Next.js App Router + TypeScript), replicando el diseño aprobado del diseñador.

CONTEXTO
- Lee CLAUDE.md antes de empezar. Las §14 y §20 dicen "no hacer diseño visual final todavía": eso queda superado SOLO para esta vista, porque la landing ya tiene diseño aprobado. El resto de vistas sigue igual.
- Revisa el estado del repo. Si apps/web no existe, crea solo lo mínimo del monorepo para la web (pnpm workspace + Next.js + TypeScript). No toques services/ ni apps/mobile. Antes de crear archivos, dime brevemente qué vas a crear.
- No hagas commits ni push.

REFERENCIA VISUAL
- Abre y estudia docs/design/reference/landing-desktop.png (1672×941). En cualquier pantalla 16:9 de escritorio debe verse igual: composición, proporciones, colores, tipografía, bordes y espaciados.

LAYOUT
- Desktop (ancho ≥1024px y alto ≥640px): una sola vista que llena la pantalla, height 100dvh, sin scroll. Escala con clamp()/vw/vh para que todo entre en 1280×720, 1440×900, 1920×1080 y 2560×1440 sin cortar paneles. Si la pantalla es más ancha que 16:9, el escenario se extiende y el contenido queda centrado con max-width. Si es más alta (16:10), se recorta el cielo, nunca los paneles ni el texto.
- Mobile/tablet: scroll vertical en este orden: nav con menú hamburguesa → hero (chip, título, párrafo, botones) → escena del gorila → Racing Room → Agent Collection (carrusel horizontal o grilla de 2) → ticker.

COMPONENTES (todos en código, cada uno en su componente)
1. Navbar: logo (sombrero + "GANGSTAPP" en fuente pixel naranja), links Collection · Racing Room (activo, subrayado naranja) · Reports · Developers, chip TESTNET con borde azul, botón Connect Wallet naranja con sombra sólida inferior. Línea divisoria azul con adornos pixel en los extremos.
2. Hero: chip "THE FAMILY FOR AGENTS ◆ HORSES ◆ NFTs ◆ HIGHER STAKES"; título "Place your picks." en blanco y "Join the Agents." en naranja, con subrayado tipo pincelada bajo "Agents"; párrafo con "GANGSTAPP" en negrita naranja; botones "Buy an Agent Card" (naranja, ícono de carta) y "Enter the Racing Room" (fondo azul oscuro con borde, ícono de banderas a cuadros).
3. Panel Racing Room: título, "RACE #108 • NIGHT MILE • 1,200m", cuenta regresiva "STARTS IN" funcional (mm:ss), 4 filas con número en caja de color, cabeza de caballo, nombre, tendencia (▲ verde / — / ▼ rosa) y odds en caja con borde naranja; filas seleccionables; fichas 10/25/50/100 seleccionables; botón "Pick #N – odds" que cambia según el caballo elegido; pie "PLAY ON HEDERA TESTNET • AGENT NFT BONUSES • FAIR & TRANSPARENT".
4. Panel The Agent Collection: "See all 8 →" y 3 cards (The Don, The Accountant, The Broker) con retrato sobre color de fondo propio, nombre, "ROL • rating" y botón "[ PRICE ] Ⓗ".
5. Ticker inferior: badge LIVE rojo y marquee infinito con los textos del diseño separados por rombos naranja. Respeta prefers-reduced-motion.

ESCENARIO DE FONDO (en código, CSS/SVG, sin imágenes)
- Cielo nocturno con degradado navy → púrpura, estrellas que titilan, nubes pixeladas y luna.
- Skyline pixelado en 2–3 capas con ventanas encendidas al azar (semilla fija para que no cambie en cada render).
- Pista: cerca blanca, tierra y césped con una perspectiva similar al diseño.
- Zeppelin sencillo con "G" y haz de luz, flotando lento.
- Estética pixel: bordes duros (SVG con shape-rendering="crispEdges", image-rendering: pixelated). Nada de degradados suaves en lo "dibujado".

PERSONAJES E ILUSTRACIONES → PLACEHOLDERS
El diseñador entregará estas piezas como PNG con transparencia. Por ahora crea un slot por cada una, con la posición y el tamaño del diseño, mostrando un recuadro punteado con el nombre del archivo. Centraliza las rutas en apps/web/src/config/art.ts. Si el archivo existe en public/, se muestra la imagen; si no, el placeholder.
- art/hero/boss-desk.png (gorila, sillón, escritorio, laptop, lámpara, caballito dorado)
- art/scene/racetrack-building.png (hipódromo con público y letrero)
- art/scene/horse-1.png, art/scene/horse-3.png, art/scene/horse-4.png (caballos con jinete; deja preparada animación por sprite)
- art/agents/the-don.png, art/agents/the-accountant.png, art/agents/the-broker.png
- art/brand/logo-hat.png (mientras tanto, versión SVG simple)

SISTEMA VISUAL
- Tokens como CSS variables (o tema de Tailwind) sacando los colores del PNG de referencia: navy de fondo, púrpura del cielo, naranja de marca, azul de bordes, verde ▲, rosa ▼, dorado de marcos. Documenta los hex en docs/design/tokens.md.
- Fuentes provisionales con next/font hasta que el diseñador confirme: Pixelify Sans (títulos), Silkscreen (etiquetas y chips), Inter (UI y números). Deja un TODO para cambiarlas.
- Botones con sombra sólida inferior, radios 4–6px, estados hover/focus/active visibles y navegables con teclado. Contraste accesible.

DATOS
- Todo el contenido (carrera, caballos, odds, agentes, textos del ticker) va en apps/web/src/mocks/landing.ts, tipado y marcado como datos de ejemplo.
- Las carreras son simulación gratuita en testnet (CLAUDE.md §4.2): las fichas son puntos de demo sin valor. Agrega un texto pequeño "Simulated · no real money" junto a las fichas.
- Connect Wallet y los CTA todavía no hacen nada real: botones con TODO.
- UI en inglés, con los textos en un diccionario para i18n (nada de strings sueltos en JSX).

VERIFICACIÓN
- Usa Playwright (instálalo como devDependency si falta) para sacar capturas en 1672×941, 1280×720, 1440×900, 1920×1080 y 390×844 (página completa en mobile).
- Compara la de 1672×941 con la referencia, enumera las diferencias y corrígelas. Repite hasta que sean mínimas.
- Confirma que en desktop no hay scroll y nada se corta. Corre lint y build.

AL TERMINAR: archivos creados, comando para levantarlo, rutas de las capturas, diferencias que quedan respecto al diseño y qué depende de los assets del diseñador.
```

## Prompt 2 — Cuando lleguen los assets

```
Ya están los assets del diseñador en apps/web/public/art/ (y las fuentes en apps/web/public/fonts/ si las entregó). Reemplaza los placeholders usando apps/web/src/config/art.ts y cambia las fuentes provisionales por las definitivas. Ajusta posición, tamaño y z-index para que coincida con docs/design/reference/landing-desktop.png. Si el arte ya cubre partes del escenario hecho en código, quita esas partes duplicadas. Si los caballos o el zeppelin vienen como sprites separados, anímalos suavemente (respetando prefers-reduced-motion). Vuelve a sacar las capturas en todas las resoluciones, compara con la referencia y corrige.
```
