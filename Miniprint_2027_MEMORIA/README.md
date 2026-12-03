# Caso Práctico — *Miniprint 2027 MEMORIA* (`M.E.M.O.R.I.A.`)

Documentación técnica del caso práctico de hibridación **Software + Láser CO₂ + Tórculo** desarrollado para la **24ª Trienal de Grenchen — Miniprint 2027 MEMORIA** (Suiza), en el marco del proyecto de investigación [grabadolaser.uma.es](https://grabadolaser.uma.es/).

---

## 1. Herramienta desarrollada: **[BuriLáser](BuriLaser/index.html)**
Para evitar que *Beam Studio* (Raspberry Pi 3) rasterizara las imágenes en barridos de puntos y poder trabajar como un buril calcográfico real, se desarrolló **BuriLáser** (aplicación offline 100 % vectorial incluida en [`BuriLaser/`](BuriLaser/index.html)):
- **Trazos puros `fill="none"`:** cero rellenos, cero opacidades y cero degradados, con 24 algoritmos vectoriales (talla modulada continua, *blue-noise*, calco fiel EDT para tórculo, punteado láser con 11 punzones, hilorama HD, malla Delaunay/Voronoi y curva de Hilbert adaptativa).
- **Motor de gesto humano y caos (`chaosEngine.js`):** post-procesador biomecánico en 5 dimensiones (irregularidad de espaciado, pulso/temblor, inicio/final impreciso, deriva angular y fatiga) que rompe la rigidez de la máquina y dialoga con el grabado manual.
- **Calibración de negros absolutos:** espaciado mínimo desbloqueado hasta `0,05–0,12 mm` y optimización de nodos RDP para la Raspberry Pi 3.

---

## 2. Obra física: *M.E.M.O.R.I.A.* (`150 × 225 mm` sobre A4 `210 × 297 mm`)
*(Movimiento · Estancia · Mutación · Olvido · Repetición · Instante · Ausencia)*

La pieza cruza un cerebro anatómico grabado sobre una retícula suiza con nombres fragmentados de teóricos de la memoria y la cultura digital (Manovich, Benjamin, Warburg, Derrida, Gerstner, Didi-Huberman, McLuhan, Flusser, Kittler, Müller-Brockmann, Emil Ruder, Paul Ricœur), cuyas letras se desprenden hacia el pie de la lámina.

### Separación de producción ([`matrices_posibleFinalV3/`](matrices_posibleFinalV3/README_posibleFinalV3.md), espejada para tórculo)
1. **Matriz de Negros ([`01_Matriz_Negros_BuriLaser.svg`](matrices_posibleFinalV3/01_Matriz_Negros_BuriLaser.svg)):** retícula suiza, tramas tonales intermedias, negros absolutos multidireccionales, contornos anatómicos y la mitad de las letras que caen (16 piezas) grabadas en tinta negra.
2. **Matriz de Ocre ([`02_Matriz_Ocre_BuriLaser.svg`](matrices_posibleFinalV3/02_Matriz_Ocre_BuriLaser.svg)):** halo concéntrico y rayos con gesto humano sutil, pensada para generar los distintos tonos mediante **mezcla física de Negro + Ocre** en el tórculo.
3. **El Hueco ([`03_Hueco_y_Gofrado_Torculo.svg`](matrices_posibleFinalV3/03_Hueco_y_Gofrado_Torculo.svg)):** ventanas rectangulares y vaciados orgánicos cortados a sangre sobre el papel ya estampado + marco de huella/gofrado.
4. **Letras en Relieve ([`04_Corte_Letras_Caen_Solo_Contorno.svg`](matrices_posibleFinalV3/04_Corte_Letras_Caen_Solo_Contorno.svg)):** la otra mitad de las letras que caen (15 piezas) cortadas en contorno puro para pegarlas sobre un soporte y estamparlas en relieve en el tórculo.
5. **Vista previa y diccionario:** [`00_Maestro_VistaPrevia_SinEspejar.svg`](matrices_posibleFinalV3/00_Maestro_VistaPrevia_SinEspejar.svg) y [`NOMBRES_COMPLETOS_Y_SIGNIFICADO.md`](matrices_posibleFinalV3/NOMBRES_COMPLETOS_Y_SIGNIFICADO.md).
