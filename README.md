# PEC3: Visionando el futuro con las gafas de Manovich

### Recurso de aprendizaje de Cultura Digital

**Autor:** Miguel Alcaide Bautista  
**Fecha:** Noviembre 2026

<p align="center">
  <img src="Miniprint_2027_MEMORIA/matricesV5/00_Maestro_VistaPrevia_SinEspejar.svg" alt="M.E.M.O.R.I.A. — Vista previa vectorial final (matricesV5)" width="420" />
</p>

## Planteamiento

En este ensayo se analizan dos casos contemporáneos de **hibridación del software** (posteriores a *El software toma el mando*, 2013) desde la perspectiva de Lev Manovich, diferenciando la *remezcla profunda* frente a la simple suma multimedia o la remediación. Ambos casos muestran dos direcciones complementarias de cómo el software transforma técnicas gráficas tradicionales: hacia el soporte físico (Caso 1) y hacia el espacio paramétrico reactivo (Caso 2).

## Re-descubriendo la hibridación: Caso 1 — Grabado artístico asistido por láser (`BuriLáser` + `Beam Studio` + Tórculo)

- **Qué se hibrida:** Este caso articula una cadena de tres entornos que cruzan el **metamedio** digital con la gráfica calcográfica material: en primer lugar, un software de vectorización algorítmica desarrollado a medida (**BuriLáser**); en segundo lugar, un software híbrido de control láser con visión por cámara (**Beam Studio**) ejecutado sobre matrices de **metacrilato (PMMA 2–3 mm)** y corte sobre papel; y, por último, la **estampación calcográfica manual en tórculo**.
- **Remediación frente a hibridación profunda:** Desde la perspectiva de Bolter y Grusin (*Remediation*, 1999), si el flujo se limitara a exportar un gráfico convencional con rellenos sólidos (`fill`), *Beam Studio* lo **remediaría** como un barrido ráster por puntos, reproduciendo la lógica de una impresora doméstica y anulando el sentido del buril. La **hibridación profunda** descrita por Lev Manovich (*El software toma el mando*, 2013) emerge cuando las técnicas de medios distintos se fusionan estructuralmente mediante procesos de **transcodificación** y **variabilidad**. En *BuriLáser*, los valores luminosos de una imagen dejan de ser píxeles estáticos para transcodificarse en trayectos vectoriales puros (`fill="none"`) generados por algoritmos matemáticos —talla modulada continua, *blue-noise*, mallas de Delaunay/Voronoi, curvas de Hilbert adaptativas o eje medial— junto a un módulo de **caos biomecánico parametrizado** (`chaosEngine.js`) que reintroduce la deriva espacial, el pulso de muñeca y la fatiga del grabador.
- **El puente software-máquina-materia:** *Beam Studio* actúa como **interfaz híbrida** donde la imagen real de la cámara sobre la cama de corte se superpone al espacio vectorial para traducir esas funciones matemáticas en movimiento continuo X+Y y modulación de potencia sobre el metacrilato. Sin embargo, el código y el láser no cierran la obra: al pasar la matriz por el **tórculo manual**, el proceso regresa al cuerpo y a la materia mediante la mezcla física de tintas (negro y ocre), la limpieza selectiva con tarlatana, la presión variable, el gofrado en seco de letras recortadas en relieve y el vaciado físico del papel. Ninguna fase imita pasivamente a un medio anterior ni funciona aislada: surge una especie gráfica híbrida donde algoritmo, máquina y gesto manual son inseparables.
- **Desarrollo práctico en curso (`M.E.M.O.R.I.A.` — Miniprint 2027):** Este sistema se encuentra actualmente en desarrollo con el objetivo de producir y presentar la estampa original completa *«M.E.M.O.R.I.A.»* (`150 × 225 mm` sobre A4), realizada mediante grabado láser en matriz de metacrilato y estampación calcográfica en hueco en el tórculo para el certamen internacional *Miniprint 2027 MEMORIA* (cuyas bases prohíben expresamente la impresión digital). Las primeras pruebas físicas —combinando corte/quemado láser directo sobre papel de algodón y gofrado en tórculo de la tipografía desprendida— están permitiendo calibrar tamaño, relieve y legibilidad antes de la edición final. El código, las matrices y los avances se documentan en [Miniprint 2027 MEMORIA (web)](https://malcabaut.github.io/PEC3_Manovich_Reloaded/Miniprint_2027_MEMORIA/).

## Re-descubriendo la hibridación: Caso 2 — Tipografía variable generativa y reactiva (`OpenType Variable Fonts` + CSS/JS)

- **Qué se hibrida:** Anatomía tipográfica editorial, interpolación paramétrica multidimensional propia del 3D (tablas `fvar`/`gvar`) y programación web reactiva en tiempo real (CSS/JavaScript).
- **Por qué es hibridación:** La letra deja de ser un contorno cerrado y estático para convertirse en un espacio matemático continuo cuya estructura geométrica muta en tiempo real al interactuar con el usuario o sensores del entorno.

### Referencias y Bibliografía

* Manovich, Lev. (2013). **El Software toma el mando**. Barcelona: Editorial UOC.
* Gea, M. **Herramientas y metodología crowdsourcing para la participación y creación colectiva de conocimiento abierto**.
* McMillan, R. (2012). **Lord of the Files**. Wired.
* Proyecto de investigación en grabado láser artístico (UMA): https://grabadolaser.uma.es/

----

**Licencia Dual (Ensayo, Software y Obra):**
- **Ensayo y documentación:** [Creative Commons Atribución-CompartirIgual 4.0 Internacional (CC BY-SA 4.0)](https://creativecommons.org/licenses/by-sa/4.0/deed.es).
- **Software (`BuriLáser`):** Licencia abierta [**MIT**](https://opensource.org/licenses/MIT) (libre uso, estudio y modificación manteniendo atribución al autor).
- **Obra artística y matrices (`M.E.M.O.R.I.A.`):** [Creative Commons Atribución-NoComercial-CompartirIgual 4.0 (CC BY-NC-SA 4.0)](https://creativecommons.org/licenses/by-nc-sa/4.0/deed.es) *(derechos de autor reservados para la edición física del certamen Miniprint 2027)*.
