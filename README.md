# PEC3: Visionando el futuro con las gafas de Manovich

### Recurso de aprendizaje de Cultura Digital

**Autor:** Miguel Alcaide Bautista  
**Fecha:** Noviembre – Diciembre 2026

<p align="center">
  <img src="Miniprint_2027_MEMORIA/matricesV5/00_Maestro_VistaPrevia_SinEspejar.svg" alt="M.E.M.O.R.I.A. — Vista previa vectorial final (matricesV5)" width="420" />
</p>

## Índice

- [Planteamiento](#planteamiento)
- [La hibridación según Lev Manovich](#la-hibridación-según-lev-manovich)
- [De la remediación a la hibridación](#de-la-remediación-a-la-hibridación)
- [Multimedia frente a remezclabilidad profunda](#multimedia-frente-a-remezclabilidad-profunda)
- [Caso 1 — Grabado artístico asistido por láser](#re-descubriendo-la-hibridación-caso-1--grabado-artístico-asistido-por-láser-buriláser--beam-studio--tórculo) · *[Documentación y matrices](https://malcabaut.github.io/PEC3_Manovich_Reloaded/Miniprint_2027_MEMORIA/)*
- [Caso 2 — Tipografía variable generativa y reactiva](#re-descubriendo-la-hibridación-caso-2--tipografía-variable-generativa-y-reactiva-opentype-variable-fonts--cssjs) · *[Ensayo extendido](https://malcabaut.github.io/PEC3_Manovich_Reloaded/Caso2_Tipografia_Variable/)* · *[Laboratorio interactivo](https://malcabaut.github.io/PEC3_Manovich_Reloaded/Caso2_Tipografia_Variable/laboratorio/)*
- [Conclusiones y reflexión crítica](#conclusiones-y-reflexión-crítica)
- [Declaración de Uso de Inteligencia Artificial](#declaración-de-uso-de-inteligencia-artificial)
- [Referencias y Bibliografía](#referencias-y-bibliografía-estilo-chicago-17ª-edición)

## Planteamiento

En la [PEC2 (*De la Emulsión al Algoritmo*)](https://github.com/malcabaut/PEC2-Cultura-Digital) analicé cómo la fotografía digital y las bases de datos **remedian** la fricción física del carrete de 35 mm y el cuarto oscuro. En esta PEC3 doy el paso siguiente: estudiar qué ocurre cuando el software deja de limitarse a absorber o imitar un medio anterior y se convierte en un espacio de **hibridación** donde distintos lenguajes, técnicas y soportes intercambian sus propiedades.

Para comprobarlo analizo dos casos complementarios con desarrollo práctico propio: el primero lleva el algoritmo de vuelta a la materia mediante grabado láser y tórculo tradicional (**BuriLáser + Beam Studio + Tórculo**, aplicado a la estampa *«M.E.M.O.R.I.A.»*); el segundo realiza el viaje inverso —de la caja de plomo de la imprenta al espacio matemático continuo— explorando la mutación paramétrica del signo escrito en tiempo real (**OpenType Variable Fonts `fvar`/`gvar` + CSS/JS**, validado en un laboratorio interactivo con fuentes propias fija y variable).

## La hibridación según Lev Manovich

Para Manovich (*El lenguaje de los nuevos medios*, 2005; *El software toma el mando*, 2013), el rasgo decisivo del software no es replicar medios previos, sino su **programabilidad** y la **transcodificación**: al convertirse en datos computables, técnicas que antes pertenecían a disciplinas separadas pueden descomponerse, recombinarse y generar especies expresivas nuevas.

Desde esta perspectiva, la hibridación no es una suma estética superficial ni un simple añadido, sino una fusión operativa —dentro de la tríada *apropiación, remediación e hibridación* que sintetiza Jordi Alberich-Pascual (2018)—: el software actúa como el **metamedio** anticipado por Alan Kay y Adele Goldberg (1977), donde el código, la imagen, la máquina o la interacción comparten procedimientos internos.

## De la remediación a la hibridación

Ajustar «las gafas de Manovich» respecto a la PEC anterior implica dejar de fijarse únicamente en qué medio antiguo sobrevive en uno nuevo (Bolter y Grusin, 1999) y observar qué operaciones informáticas permiten que varios medios trabajen juntos como un único sistema:

| Remediación (PEC2) | Hibridación (PEC3) |
| :--- | :--- |
| Un medio nuevo absorbe y reconfigura uno anterior. | Varios medios combinan e intercambian sus procedimientos. |
| Relación lineal entre soporte previo y digital (carrete → smartphone; tipo de plomo → fuente `.ttf` fija). | Relación reticular dentro del software (algoritmo + láser + tórculo; tipografía + interpolación 3D `fvar`/`gvar` + JS reactivo). |
| Transforma rituales y metáforas existentes (álbum → base de datos). | Crea modalidades nuevas de producción e interacción. |

Ambos fenómenos coexisten en un mismo flujo: un mismo software puede **remediar** una herramienta clásica si se usa de forma pasiva, o **hibridar** cuando sus algoritmos alteran estructuralmente el medio físico o digital.

## Multimedia frente a remezclabilidad profunda

Conviene distinguir la **multimedia** de la **remezclabilidad profunda** (*deep remixability*) que describe Manovich. Reunir texto, fotografía y audio en una misma página web es multimedia: cada elemento conserva su lógica intacta y simplemente convive junto a los demás.

En la **hibridación profunda**, en cambio, las técnicas y operaciones de cada medio se entrelazan hasta volverse inseparables: tanto al traducir luminancia en trayectos vectoriales puros (`fill="none"`), modular un láser con visión por cámara y estampar en tórculo (Caso 1), como al deformar los vértices de un glifo mediante vectores *delta* (`gvar`) conectados al puntero, al tiempo o al micrófono en el navegador (Caso 2), no se yuxtaponen medios sino que se reescriben sus reglas internas.

## Re-descubriendo la hibridación: Caso 1 — Grabado artístico asistido por láser (`BuriLáser` + `Beam Studio` + Tórculo)

- **Qué se hibrida:** Este caso articula una cadena de tres entornos que cruzan el **metamedio** digital con la gráfica calcográfica material: en primer lugar, un software de vectorización algorítmica desarrollado a medida (**BuriLáser**); en segundo lugar, un software híbrido de control láser con visión por cámara (**Beam Studio**) ejecutado sobre matrices de **metacrilato (PMMA 2–3 mm)** y corte sobre papel; y, por último, la **estampación calcográfica manual en tórculo**.
- **Remediación frente a hibridación profunda:** Desde la perspectiva de Bolter y Grusin (*Remediation*, 1999), si el flujo se limitara a exportar un gráfico convencional con rellenos sólidos (`fill`), *Beam Studio* lo **remediaría** como un barrido ráster por puntos, reproduciendo la lógica de una impresora doméstica y anulando el sentido del buril. La **hibridación profunda** descrita por Lev Manovich (*El software toma el mando*, 2013) emerge cuando las técnicas de medios distintos se fusionan estructuralmente mediante procesos de **transcodificación** y **variabilidad**. En *BuriLáser*, los valores luminosos de una imagen dejan de ser píxeles estáticos para transcodificarse en trayectos vectoriales puros (`fill="none"`) generados por algoritmos matemáticos —talla modulada continua, *blue-noise*, mallas de Delaunay/Voronoi, curvas de Hilbert adaptativas o eje medial— junto a un módulo de **caos biomecánico parametrizado** (`chaosEngine.js`) que reintroduce la deriva espacial, el pulso de muñeca y la fatiga del grabador.
- **El puente software-máquina-materia:** *Beam Studio* actúa como **interfaz híbrida** donde la imagen real de la cámara sobre la cama de corte se superpone al espacio vectorial para traducir esas funciones matemáticas en movimiento continuo X+Y y modulación de potencia sobre el metacrilato. Sin embargo, el código y el láser no cierran la obra: al pasar la matriz por el **tórculo manual**, el proceso regresa al cuerpo y a la materia mediante la mezcla física de tintas (negro y ocre), la limpieza selectiva con tarlatana, la presión variable, el gofrado en seco de letras recortadas en relieve y el vaciado físico del papel. Ninguna fase imita pasivamente a un medio anterior ni funciona aislada: surge una especie gráfica híbrida donde algoritmo, máquina y gesto manual son inseparables.
- **Desarrollo práctico en curso (`M.E.M.O.R.I.A.` — Miniprint 2027):** Este sistema se encuentra actualmente en desarrollo con el objetivo de producir y presentar la estampa original completa *«M.E.M.O.R.I.A.»* (`150 × 225 mm` sobre A4), realizada mediante grabado láser en matriz de metacrilato y estampación calcográfica en hueco en el tórculo para el certamen internacional *[Miniprint 2027 MEMORIA](https://triennale.ch/aplicacion/)* (cuyas bases prohíben expresamente la impresión digital). Las primeras pruebas físicas —combinando corte/quemado láser directo sobre papel de algodón y gofrado en tórculo de la tipografía desprendida— están permitiendo calibrar tamaño, relieve y legibilidad antes de la edición final. El código, las matrices y los avances se documentan en [Miniprint 2027 MEMORIA (web)](https://malcabaut.github.io/PEC3_Manovich_Reloaded/Miniprint_2027_MEMORIA/).

<p align="center">
  <img src="Miniprint_2027_MEMORIA/pruebas/prueba_01_gofrado_y_tamano.jpg" alt="Primera prueba física de taller: cerebro cortado/grabado con láser sobre papel de algodón y gofrado de tipografía en tórculo" width="480" />
  <br />
  <em>Primera prueba física de taller: calibración láser sobre papel de algodón y gofrado en seco en tórculo (150 × 225 mm sobre A4).</em>
</p>

## Re-descubriendo la hibridación: Caso 2 — Tipografía variable generativa y reactiva (`OpenType Variable Fonts` + CSS/JS)

- **Qué se hibrida:** Este segundo caso cruza tres disciplinas que históricamente operaban en compartimentos estancos: la **anatomía tipográfica editorial** (proporciones, contraste, remates y cuerpo heredados de la imprenta), la **interpolación paramétrica multidimensional propia del 3D y la animación** (implementada en las tablas `fvar` y `gvar` de la especificación OpenType 1.8 mediante vértices y vectores *delta*, equivalentes a *morph targets*) y la **programación web reactiva en tiempo real** (`CSS font-variation-settings`, eventos de puntero/tacto, funciones temporales y `Web Audio API`).
- **De la imprenta de Gutenberg a la fuente digital estática (remediación):** Desde la imprenta de tipos móviles del siglo XV hasta el siglo XX, cada carácter tipográfico era un bloque físico de plomo rígido e inmutable; cambiar de peso, cuerpo o inclinación obligaba a fundir punzones y matrices independientes en el chibalete. Cuando la tipografía dio el salto al ordenador en los años ochenta (PostScript, TrueType y OpenType clásico), el software se limitó a **remediar** esa lógica material: aunque las letras pasaron a ser curvas vectoriales digitales, siguieron empaquetándose en archivos cerrados y discretos (`Regular.ttf`, `Bold.ttf`, `Italic.ttf`). Entre un peso `400` y un `700` no existía ningún espacio intermedio real; el ordenador imitaba los cajetines del cajista.
- **El espacio paramétrico reactivo (hibridación profunda):** La **hibridación profunda** (Manovich, 2013) surge cuando el glifo deja de ser un contorno cerrado para transcodificarse en una **función matemática continua**. En una fuente variable, un único archivo almacena un contorno máster y un conjunto de desplazamientos vectoriales (`gvar`) a lo largo de múltiples ejes (`wght`, `wdth`, `opsz`, `slnt`, `SOFT`, `WONK`). Al exponer esos ejes al navegador mediante CSS y JavaScript, la letra abandona definitivamente la metáfora del papel: puede recalcular su propia geometría a 60 fotogramas por segundo en respuesta al cursor, a una función sinusoidal `f(t)` o al volumen de la voz captado por el micrófono. No es remediación —el papel impreso no puede mutar mientras se lee— ni simple multimedia —no se pega un sonido junto a un texto pasivo—, sino **remezclabilidad profunda** actuando sobre la anatomía interna del signo.
- **Laboratorio práctico interactivo (`Fuente Fija` vs. `Fuente Variable`):** Para demostrar empíricamente este salto, se ha desarrollado una web interactiva que enfrenta la **caja de imprenta fija** (fuentes clásicas discretas y una fuente estática compilada sin tablas paramétricas, `ManovichFija-Regular.ttf`, de `7,6 KB`) frente al **espacio paramétrico reactivo** (*Fraunces*, *Roboto Flex* y una micro-fuente variable propia compilada en Python con `fontTools`, `ManovichVar.ttf`, de `17,7 KB`, con tablas reales `fvar` + `gvar` + `STAT` y 94 glifos en español), junto a un visualizador en vivo de vectores *delta*. Puede consultarse el [ensayo extendido del Caso 2 (web)](https://malcabaut.github.io/PEC3_Manovich_Reloaded/Caso2_Tipografia_Variable/) y probar el [Laboratorio Caso 2 — Tipografía Variable (web)](https://malcabaut.github.io/PEC3_Manovich_Reloaded/Caso2_Tipografia_Variable/laboratorio/).

| Estadio histórico | Soporte / formato | Lógica mediática | Ejemplo en el laboratorio |
| :--- | :--- | :--- | :--- |
| **1450 · Imprenta de Gutenberg** | Tipo móvil de plomo | Materia rígida e inmutable | Referente histórico (*IM Fell English*) |
| **1984 · Fuente digital estática** | `.ttf` / `.otf` cerrado | **Remediación** (archivos separados) | `ManovichFija-Regular.ttf` (`7,6 KB`, sin `fvar`/`gvar`) |
| **2016+ · Tipografía variable reactiva** | OpenType 1.8 + CSS/JS | **Hibridación profunda** (espacio continuo) | `ManovichVar.ttf` (`17,7 KB`, `fvar`+`gvar`+`STAT`), *Fraunces*, *Roboto Flex* |

## Conclusiones y reflexión crítica

Analizar estos dos casos bajo «las gafas de Manovich» confirma que la hibridación contemporánea no avanza en una única dirección. Mientras el **Caso 1** demuestra que el software puede abandonar la pantalla para transformar la materia física sin anular el gesto manual del taller calcográfico, el **Caso 2** muestra el movimiento complementario: cómo el signo más antiguo de la cultura impresa —el tipo móvil— se libera del molde cerrado para convertirse en una geometría matemática viva que dialoga en tiempo real con el lector.

En ambos proyectos, la diferencia entre **remediación** e **hibridación profunda** no reside en la tecnología aislada, sino en las operaciones informáticas que se activan sobre ella (el salto del ráster al trayecto `fill="none"` en el láser, o del archivo fijo a los vectores *delta* `gvar` en la tipografía). Por último, documentar el ensayo, las matrices y el código en un repositorio abierto de GitHub con licencias libres prolonga la cultura de colaboración y *crowdsourcing* (Gea; McMillan, 2012), convirtiendo el propio documento académico en un artefacto digital verificable, reproducible y abierto a la comunidad.

### Declaración de Uso de Inteligencia Artificial

De conformidad con las directrices académicas de la Universitat Oberta de Catalunya, el enunciado de la PEC3 y la *Guía: ¿Cómo citar la IA en los trabajos?* de la Biblioteca de la UOC, se declara de manera explícita y transparente el uso instrumental de herramientas de Inteligencia Artificial Generativa en esta actividad:

1. **Herramienta y entorno:** Modelo de lenguaje **Gemini** (Google DeepMind) integrado en el entorno de desarrollo **Antigravity**.
2. **Propósito y ámbito de uso:**
   - *Apoyo técnico y de programación:* asistencia en la depuración de código de `BuriLáser` (algoritmos vectoriales `fill="none"` y adaptabilidad móvil), la construcción del laboratorio web interactivo del Caso 2 (`HTML/CSS/JS`, `Web Audio API`) y el script en Python (`fontTools`) para compilar las fuentes de demostración `ManovichFija-Regular.ttf` y `ManovichVar.ttf`.
   - *Revisión de estilo y citación:* supervisión ortográfica, gramatical, consistencia de enlaces en Markdown y verificación del formato bibliográfico según el estilo Chicago (17.ª edición).
3. **Control y Autoría Intelectual:** En el plano textual, la IA se ha utilizado únicamente como asistente para la revisión sintáctica y la corrección de redacción, sin generar en ningún caso el texto del ensayo. La selección de casos, el marco teórico y el análisis crítico son autoría exclusiva y original.

### Referencias y Bibliografía (Estilo Chicago 17.ª Edición)

* Alberich-Pascual, Jordi. «Elementos de la creatividad multimedia: apropiación, remediación, hibridación». *Mosaic*, n.º 156 (2018). [https://doi.org/10.7238/m.n156.1803](https://doi.org/10.7238/m.n156.1803).
* Bolter, Jay David, y Richard Grusin. *Remediation: Understanding New Media*. Cambridge, MA: MIT Press, 2000 [orig. 1999].
* Gea, Miguel. *Herramientas y metodología crowdsourcing para la participación y creación colectiva de conocimiento abierto*. Barcelona: Universitat Oberta de Catalunya (UOC).
* Google DeepMind. *Gemini* (integrado en Antigravity). Modelo de lenguaje grande. Consultado en noviembre–diciembre de 2026. [https://deepmind.google/technologies/gemini/](https://deepmind.google/technologies/gemini/).
* Kay, Alan, y Adele Goldberg. «Personal Dynamic Media». *Computer* 10, n.º 3 (1977): 31–41.
* Manovich, Lev. *El lenguaje de los nuevos medios de comunicación: la imagen en la era digital*. Traducido por Óscar Fontrodona. Barcelona: Paidós, 2005 [orig. 2001].
* Manovich, Lev. *El software toma el mando*. Traducido por Ferran Adell. Barcelona: Editorial UOC, 2013.
* McMillan, Robert. «Lord of the Files». *Wired*, 2012.
* Microsoft Typography. *[OpenType Font Variations Overview (OpenType 1.8)](https://learn.microsoft.com/en-us/typography/opentype/spec/otvaroverview)*. Microsoft Learn, 2016.
* Trienal de Grenchen. *[24ª Trienal de Grenchen — Miniprint 2027 MEMORIA](https://triennale.ch/aplicacion/)*. Grenchen (Suiza), 2026.
* Universidad de Málaga (UMA). *[Proyecto de investigación en grabado láser artístico](https://grabadolaser.uma.es/)*.
* Universitat Oberta de Catalunya (Biblioteca de la UOC). *[Guía: ¿Cómo citar la IA en los trabajos?](https://openaccess.uoc.edu/server/api/core/bitstreams/b57876b8-5167-4629-bb37-f0f66768a31d/content)*. Barcelona: UOC, 2024.

----

**Licencia Dual (Ensayo, Software y Obra):**
- **Ensayo y documentación:** [Creative Commons Atribución-CompartirIgual 4.0 Internacional (CC BY-SA 4.0)](https://creativecommons.org/licenses/by-sa/4.0/deed.es).
- **Software y fuentes de demostración (`BuriLáser`, laboratorio web y generador `build_demo_fonts.py`):** Licencia abierta [**MIT**](https://opensource.org/licenses/MIT) (libre uso, estudio y modificación manteniendo atribución al autor).
- **Obra artística y matrices (`M.E.M.O.R.I.A.`):** [Creative Commons Atribución-NoComercial-CompartirIgual 4.0 (CC BY-NC-SA 4.0)](https://creativecommons.org/licenses/by-nc-sa/4.0/deed.es) *(derechos de autor reservados para la edición física del certamen Miniprint 2027)*.
