# Caso 2 — De la caja de plomo al espacio paramétrico: Tipografía variable generativa y reactiva

*Ensayo de cultura digital (PEC3 · UOC) — Análisis de hibridación del software (`OpenType Variable Fonts` + CSS/JS)*

---

## 1. De Gutenberg a la fuente digital estática: la persistencia del molde (Remediación)

Desde que Johannes Gutenberg consolidó la imprenta de tipos móviles en el siglo XV hasta bien entrado el siglo XX, la tipografía estuvo gobernada por la rigidez de la materia. Cada carácter era un bloque físico de plomo fundido a partir de un punzón y una matriz únicos: si el impresor necesitaba una letra más gruesa, más estrecha o inclinada, debía acudir a otro cajetín del chibalete y componer con un juego distinto de piezas inmutables.

Cuando la composición dio el salto al ordenador en los años ochenta (PostScript, TrueType y OpenType clásico), el cambio de soporte no alteró esa lógica heredada. Según Bolter y Grusin (*Remediation*, 1999), la fuente digital tradicional funcionó como una **remediación** de la caja del cajista: los glifos pasaron a curvas de Bézier, pero siguieron empaquetándose en archivos cerrados e independientes (`Regular.ttf`, `Bold.ttf`, `Italic.ttf`). Entre un peso `400` y un `700` no existía ningún estado intermedio real; el software imitaba los compartimentos rígidos del plomo.

## 2. Anatomía, geometría 3D y código reactivo: la hibridación profunda

La ruptura decisiva llega en 2016 con la especificación **OpenType 1.8 (*Font Variations*)** y su integración en los estándares web modernos. Aquí emerge lo que Lev Manovich (*El software toma el mando*, 2013) define como **hibridación profunda**: la fusión estructural de técnicas procedentes de medios que históricamente operaban en dominios separados.

En una tipografía variable generativa y reactiva convergen tres capas operativas inseparables:
1. **Anatomía tipográfica editorial**, que aporta el lenguaje de proporciones, contraste, remates y legibilidad heredado de cinco siglos de imprenta.
2. **Interpolación paramétrica multidimensional propia del 3D y la animación**, implementada en las tablas binarias `fvar` (ejes continuos como peso `wght`, anchura `wdth`, inclinación `slnt` o suavidad `SOFT`) y `gvar` (vectores *delta* que desplazan cada vértice del glifo desde un contorno máster, siguiendo exactamente la lógica de los *morph targets* o *blendshapes* tridimensionales).
3. **Programación web reactiva en tiempo real**, donde `CSS` (`font-variation-settings`) y `JavaScript` (eventos de puntero, funciones temporales `f(t)` o la `Web Audio API`) recalculan la geometría del signo a sesenta fotogramas por segundo.

## 3. Por qué no es remediación ni simple multimedia

Mirar este fenómeno con «las gafas de Manovich» exige superar la apariencia superficial y atender a la operación informática. No estamos ante una **remediación**, porque el papel impreso o un PDF estático no pueden recalcular sus astas ante el gesto del lector o la intensidad de una voz. Tampoco es **multimedia** convencional, pues no yuxtapone audio o vídeo junto a un texto pasivo. Aquí opera la **remezclabilidad profunda** (*deep remixability*): el código y la interpolación actúan *dentro* de la anatomía del glifo, transcodificando la letra de objeto cerrado a función matemática viva.

## 4. Demostración empírica y laboratorio interactivo

Para verificar esta transición a nivel binario y visual, se ha desarrollado el **[Laboratorio Interactivo del Caso 2](laboratorio/index.html)** junto a dos fuentes compiladas en Python (`fontTools`, en [`laboratorio/fonts/build_demo_fonts.py`](laboratorio/fonts/build_demo_fonts.py)) con soporte completo en español (`A–Z`, `Ñ`, `ÁÉÍÓÚ`, `Ü`, dígitos y puntuación `¿?¡!`) a partir de la misma geometría base:

- **[`ManovichFija-Regular.ttf`](laboratorio/fonts/ManovichFija-Regular.ttf)** (`7,6 KB`): fuente TrueType estática sin tablas `fvar` ni `gvar`, atrapada en una única instancia rígida (remediación).
- **[`ManovichVar.ttf`](laboratorio/fonts/ManovichVar.ttf)** (`17,7 KB`): *OpenType Variable Font* real con tablas `fvar`, `gvar` y `STAT`, interpolable de forma continua en peso (`wght 100–900`) y anchura (`wdth 75–150`) sobre 94 glifos con mayúsculas, minúsculas y tildes (hibridación).

En el laboratorio web, ambas conviven con fuentes editoriales clásicas (*EB Garamond*, *IM Fell English*) y variables (*Fraunces*, *Roboto Flex*), junto a un visualizador en vivo de vectores *delta* `gvar`.

---

[&larr; Volver al ensayo principal (PEC3)](../) · [Abrir Laboratorio Interactivo](laboratorio/index.html)
