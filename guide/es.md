# Shadebell en el patio

**[Abrir en español](https://eazyhood.github.io/shadebell/?lang=es)** · [Descargar el kit](https://github.com/EazyHood/shadebell/releases/download/v1.0.0/shadebell-field-kit.zip) · [Cálculos y límites, en inglés](method.md)

Una mesa de lectura sirve a dos grupos. ¿Conviene dejarla en el mismo sitio o moverla entre recreos? Shadebell compara las opciones con un plano, una fecha y dos horarios. Puedes usarlo sin cuenta. Para llevarlo sin conexión, descomprime el kit, abre `shadebell.html` en el navegador y pulsa **ES**. Guarda una copia de tu plano antes de cerrar o recargar.

## Una prueba de dos minutos

1. En Santa Marta pulsa **A** para dejar la mesa junto al mural todo el día. El primer grupo tiene una media del **75,7 %** de la superficie en sombra y el segundo del **0 %**. Los patios de ejemplo son ficticios.
2. Pulsa **Mejor lugar fijo**. El atrio B consigue un 37,3 % por la mañana y un 44,7 % por la tarde. El número grande, 37,3 %, es el menor de esos dos promedios.
3. Pulsa **Hasta un traslado**. Del mural A al café C hay 11,5 m. La media del primer grupo sube al 75,7 % y la del segundo al 88,8 %. El grupo con menos sombra gana 38,4 puntos porcentuales respecto al mejor lugar fijo.
4. Abre **Mesa** y pulsa **Menos sombra**. A las 09:59 queda un 39,9 % en sombra. Cada minuto representa una muestra a los 30 segundos. La media de todo el recreo puede ocultar un tramo de sol.
5. En **Ver planes** cambia **Traslado máximo** a 11,49 m. Gana A → B. Con 0 m gana B. Al volver a 11,50 m, vuelve a ganar A → C. Para decidir entre dos planes con el mismo mínimo, la aplicación prefiere la mejor media de los dos recreos, luego quedarse, la menor distancia y por último el orden de las letras.

## Preparar el lugar

En **Patios** elige **Crear un patio vacío**. También puedes abrir un ejemplo y pulsar **Editar patio**.

- En **Lugar y hora** introduce la fecha, los dos horarios y el desfase UTC que corresponda a esa fecha. La longitud al oeste es negativa. El rumbo de la parte superior del dibujo se mide en grados desde el norte real en sentido horario. Si arriba está el este, usa 90°.
- Usa metros. La esquina superior izquierda es el origen. X aumenta hacia la derecha e Y hacia abajo. En **Bloques** añade las paredes o edificios opacos y sus alturas. Cada rectángulo se mide desde su esquina superior izquierda. Puedes arrastrarlo o escribir las coordenadas.
- En **Mesa y traslado** ajusta ancho, fondo y altura de la mesa y el máximo de metros que se puede mover. En **Lugares** marca los centros de las posiciones autorizadas. Deja espacio para quienes la van a mover y comprueba la ruta en el sitio.
- Pulsa **Comparar recreos**. Se descartan los traslados en línea recta en los que la mesa roce un bloque. El cálculo mantiene la orientación de la mesa. No simula giros, rodeos ni el tiempo necesario. Si empata el resultado de quedarse y moverse, revisa ambas medias antes de decidir.
- La vista **Plano** muestra las sombras en el suelo. El rectángulo rayado junto al reloj representa la mesa desde arriba. **Mesa** oculta los edificios para mostrar el paso de su sombra. En equipos sin gráficos 3D puedes seguir con el plano y todos los cálculos.

El resultado principal reduce cada altura según el margen, sin bajar de cero. En **Ver planes** compara ese resultado con las alturas indicadas y las mayores. Si cambia el ganador, comprueba los datos del patio. El margen solo cubre la altura. Con el sol a menos de 5° sobre el horizonte en algún minuto de recreo se suspende la comparación.

## Contrastar la predicción

Abre **Ficha de campo**. Elige **Ficha sin red** para guardar una hoja estática o **Imprimir** para llevarla en papel. La hoja usa las alturas indicadas en los mapas y las predicciones de cada punto. Las medias y el minuto con menos sombra usan las alturas más bajas.

1. Comprueba el día, la hora local y la orientación. Coloca la mesa con el ancho paralelo a X. Para cada recreo la ficha da una hora de control y las coordenadas del centro de la mesa.
2. Los puntos 1 y 2 quedan arriba, el 3 en el centro y el 4 y el 5 abajo. Cada punto próximo a una esquina está a un 12 % del ancho y el fondo desde sus bordes respectivos. Si no estás seguro de un dato, déjalo sin marcar.
3. En la aplicación pulsa una casilla para indicar sombra, dos veces para indicar sol y una tercera para dejarla vacía. El asterisco avisa de que la previsión puede cambiar al variar la altura.
4. Un aviso conjunto indica que ninguna combinación de alturas dentro del margen explica todo el registro. Revisa la hora, las medidas y los obstáculos omitidos. Un resultado compatible tampoco demuestra la media del recreo.
5. Usa **Archivos → Guardar plano** para conservar el JSON editable. En otro equipo abre Shadebell y elige **Archivos → Abrir un plano guardado**. Usa **Exportar cada minuto** para llevar las fracciones a una hoja de cálculo. Los planos pueden contener coordenadas precisas. Usa nombres genéricos y revisa el contenido antes de compartirlo.

## Ejercicios del kit

Los archivos de la carpeta `examples` se abren desde **Archivos** si son JSON. Las fichas HTML se abren directamente.

| Archivo | Qué comprobar |
|---|---|
| `courtyard.json` | Patio inicial con las diez casillas en blanco. |
| `practice-marks.json` | Ejercicio ficticio con sombra en 1 y sol en 4. Cada marca es posible por separado. Cambia la cuarta a sombra y comprueba cómo cambia el aviso. |
| `wall.json` | El muro 5 corta cuatro de los nueve trayectos. B y B → C empatan en el mínimo. |
| `height-margin.json` | Al acercar B al edificio 30 cm, el ganador depende de las alturas. |
| `night.json` | El primer horario queda antes del amanecer y se suspende la comparación. |
| `library.json` | En Toronto los recreos duran 35 y 45 minutos. La mejor ubicación para ambos es la biblioteca. |
| `field-es.html` y `field-en.html` | Fichas de ejemplo en blanco en español e inglés. |
| `minutes.csv` | 120 muestras. Para repetir el cálculo, filtra la columna `break` por 1 y promedia `A_low_fraction`. Luego usa el recreo 2 y `C_low_fraction`. Multiplica las fracciones por cien. |

**Alcance.** Se estima la parte de una mesa horizontal que queda en sombra por los bloques dibujados. Quedan fuera las nubes, los árboles, las superficies inclinadas, los reflejos, la temperatura y la radiación UV. Comprueba las condiciones reales antes de usar el lugar.
