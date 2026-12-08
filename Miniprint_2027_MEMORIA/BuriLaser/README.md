# BuriLáser v7 — 3 Niveles Progresivos + Mobile-First

Aplicación web 100 % offline de vectorización calcográfica pura (`fill="none"`) para grabado láser artístico (*Beam Studio* / Raspberry Pi 3) y estampación en tórculo, desarrollada por **Miguel Alcaide** en el marco de [grabadolaser.uma.es](https://grabadolaser.uma.es).

## Novedades de la versión v7

### 1. Tres niveles progresivos en la misma web (cambio en caliente sin perder tu trabajo)
- **🌱 Básico (Principiante):** Flujo guiado en 3 pasos (*1. Tu imagen → 2. Galería visual de 12 tarjetas SVG + 10 estilos extra → 3. Ajuste rápido con 2 macro-sliders inteligentes, gesto humano, tamaño y descarga SVG*).
- **⚙️ Medio (Intermedio):** 5 vistas, pincel rápido de luces/sombras + Auto-Fondo, capas simplificadas (estilo, espaciado, ángulo, pasadas), tricromía, tono esencial y gesto humano.
- **🔬 Avanzado:** Laboratorio completo de `BuriLáser v6` (7 vistas, 10 herramientas de zonas A/B/C y varita mágica, 24 algoritmos con todos sus parámetros internos, caos biomecánico 5D, histograma, RDP y recetas JSON).
- Persistencia automática en `localStorage` y selección directa por URL (`?level=beginner`, `?level=intermediate`, `?level=advanced`).

### 2. Diseño Mobile-First (smartphones y tablets)
- **Bottom-Sheet táctil de 3 alturas** (`Compacto`, `Normal`, `Expandido`) manejable con un toque o arrastre sobre el tirador superior.
- **Gestos nativos en el tapiz:** 1 dedo para mover/cortina, **2 dedos pinch-to-zoom** y **doble toque** para alternar zoom `100 % ↔ 250 %`.
- Controles y *sliders* adaptados para pantallas táctiles (`@media (pointer: coarse)`).

## Uso rápido
Abre `index.html` directamente en cualquier navegador moderno (escritorio o móvil). Todos los SVG exportados son 100 % trazos vectoriales puros (`fill="none"`).
