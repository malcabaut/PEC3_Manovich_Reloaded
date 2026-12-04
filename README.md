# PEC3: Visionando el futuro con las gafas de Manovich

### Recurso de aprendizaje de Cultura Digital

**Autor:** Miguel Alcaide Bautista  
**Fecha:** Noviembre 2026

![Cultura Digital](https://miro.medium.com/max/1400/0*9PyyNvrO2PcD3KuU.png)

## Planteamiento

En este ensayo se analizan dos casos contemporáneos de **hibridación del software** (posteriores a *El software toma el mando*, 2013) desde la perspectiva de Lev Manovich, diferenciando la *remezcla profunda* frente a la simple suma multimedia o la remediación. Ambos casos muestran dos direcciones complementarias de cómo el software transforma técnicas gráficas tradicionales: hacia el soporte físico (Caso 1) y hacia el espacio paramétrico reactivo (Caso 2).

## Re-descubriendo la hibridación: Caso 1 — Grabado artístico asistido por láser (`BuriLáser` + `Beam Studio` + Tórculo)

- **Qué se hibrida:** Software de vectorización algorítmica desarrollado a medida (**BuriLáser**), software híbrido de control láser con visión por cámara (**Beam Studio**) sobre matrices de **metacrilato (PMMA 2–3 mm)**, corte láser y **estampación calcográfica manual en tórculo**.
- **Remediación frente a hibridación:** Si el flujo se limitara a enviar un SVG convencional con rellenos (`fill`), *Beam Studio* lo **remediaría** como un barrido ráster por puntos, igual que una impresora doméstica. La **hibridación profunda** (en el sentido de Manovich) se produce en la cadena de **transcodificación** completa: *BuriLáser* traduce la luz de una imagen en trayectos vectoriales puros (`fill="none"`) mediante algoritmos matemáticos (tramas adaptativas, geometría computacional y caos biomecánico parametrizado); *Beam Studio* interpreta esas funciones y las transforma en movimiento continuo X+Y y modulación de potencia sobre el metacrilato; y, finalmente, el **tórculo manual** devuelve la matriz a la materia mediante mezcla física de tintas (negro y ocre), presión variable, relieve tipográfico y vaciado del papel. El resultado no es ni impresión digital ni imitación pasiva de un buril tradicional, sino una especie gráfica híbrida donde código, máquina y gesto manual son inseparables.
- **Desarrollo práctico:** Producción de la estampa original *«M.E.M.O.R.I.A.»* para el certamen internacional *Miniprint 2027 MEMORIA* (que prohíbe expresamente la impresión digital). El proceso completo, el código y las matrices se documentan en [Miniprint 2027 MEMORIA (web)](https://malcabaut.github.io/PEC3_Manovich_Reloaded/Miniprint_2027_MEMORIA/).

## Re-descubriendo la hibridación: Caso 2 — Tipografía variable generativa y reactiva (`OpenType Variable Fonts` + CSS/JS)

- **Qué se hibrida:** Anatomía tipográfica editorial, interpolación paramétrica multidimensional propia del 3D (tablas `fvar`/`gvar`) y programación web reactiva en tiempo real (CSS/JavaScript).
- **Por qué es hibridación:** La letra deja de ser un contorno cerrado y estático para convertirse en un espacio matemático continuo cuya estructura geométrica muta en tiempo real al interactuar con el usuario o sensores del entorno.

### Referencias y Bibliografía

* Manovich, Lev. (2013). **El Software toma el mando**. Barcelona: Editorial UOC.
* Gea, M. **Herramientas y metodología crowdsourcing para la participación y creación colectiva de conocimiento abierto**.
* McMillan, R. (2012). **Lord of the Files**. Wired.
* Proyecto de investigación en grabado láser artístico (UMA): https://grabadolaser.uma.es/

----

Licencia: Material Creative Commons desarrollado bajo licencia CC BY-SA 4.0. Imágenes CC BY [Tubik studio](https://blog.tubikstudio.com/how-to-create-original-flat-illustrations-designers-tips/)
