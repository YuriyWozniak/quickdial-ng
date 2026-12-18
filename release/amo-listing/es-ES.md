# Spanish

## Summary

```
Tus marcadores en mosaicos en cada pestaña nueva, con capturas, iconos o tus propias imágenes, carpetas y temas. Lo hice para mí, porque quería que Quick Dial arrancara más rápido. No recopila ningún dato.
```

## Description

```markdown
Hice esta página de pestaña nueva para mí y la uso a diario. Es una simple cuadrícula de mosaicos, y cada uno lleva a uno de mis marcadores.

Antes tenía instalado [Quick Dial](https://addons.mozilla.org/firefox/addon/quick-dial/), de MatMoul, y estaba contento con él. Pero cuantos más mosaicos añadía, más tardaba Firefox en arrancar. Al final hice un fork y cambié la forma de guardar las imágenes. En mi perfil ocupaban 10,5 MB y ahora rondan 1,5 MB, y Firefox arranca más rápido. Podría haberlo dejado ahí, pero me fui animando. Así llegaron los temas, los iconos de los sitios y hasta un diseño que imita el escritorio del ordenador.

**Cómo funciona**

Todos los mosaicos están en una carpeta de marcadores normal y corriente llamada «Quick Dial». Cada marcador que guardas en ella se convierte en un mosaico, y cada subcarpeta también. Firefox Sync los sincroniza con tus otros ordenadores, igual que el resto de tus marcadores. Lo único que no se sincroniza son las imágenes, que se quedan en el equipo donde se crearon. No hace falta abrir el gestor de marcadores, porque puedes añadir, editar, mover y eliminar mosaicos desde la propia página.

**Imágenes**

Un mosaico puede mostrar una captura del sitio tal como lo ves tú, incluso con la sesión iniciada. Si no te convencen las capturas, elige el icono del sitio (si no tiene, aparecerá una letra en su lugar). También hay tres conjuntos de iconos con licencia libre, que solo se descargan si tú lo pides. Y, por supuesto, puedes pegar, arrastrar o subir cualquier imagen.

**Aspecto**

Se puede personalizar casi todo, desde el número de filas y columnas hasta la forma de los mosaicos, los márgenes, los títulos y el fondo. También puedes mostrar las líneas de la cuadrícula, siempre o solo mientras mueves un mosaico. ¿No te apetece ajustar nada? Elige uno de los temas incluidos. Clásico recuerda al Quick Dial original, Anori y Atardecer tienen efecto de cristal, y Ciruela va muy bien para una cuadrícula grande con los sitios agrupados. Con Escritorio, PC retro y Retro mono, la página parece un escritorio lleno de iconos. Si das con un diseño que te gusta, guárdalo como tema propio o expórtalo a un archivo .json para compartirlo.

**Privacidad**

No hay que crear ninguna cuenta, y no hay nube, anuncios ni servicios externos de iconos. La extensión no recopila ni envía datos, y tanto los ajustes como las imágenes se quedan en tu perfil de Firefox. Para llevártelos a otro ordenador, elige «Exportar copia de seguridad» y se guardará todo en un solo archivo. Si vienes de Quick Dial, haz clic derecho en la página y elige «Importar desde Quick Dial…». Tus mosaicos se conservarán tal como estaban.

**Ten en cuenta**

Quick Dial NG pasa a ser también la página de inicio, así que verás tus mosaicos nada más abrir Firefox. El navegador te pedirá confirmación una sola vez. Puedes cambiarla cuando quieras en Ajustes de Firefox › Inicio.

**Permisos**

Esto es para lo que sirve cada uno.

- Marcadores. Son los que forman los mosaicos.
- Acceso a todos los sitios web. Permite hacer las capturas y obtener el título y el icono de cada sitio. Los conjuntos de iconos proceden de la página del proyecto en GitHub, y solo si los descargas.
- Pestañas. Para hacer una captura, la extensión abre el sitio en una pestaña en segundo plano y luego la cierra. El botón de la barra de herramientas también abre una pestaña con los mosaicos o los ajustes.
- Menús. Para las opciones del menú contextual de la página y del botón de la barra de herramientas.
- Almacenamiento. Aquí se guardan los ajustes, los temas y las imágenes.

Necesitas Firefox 140 o una versión posterior, solo en ordenador. La interfaz está traducida a 12 idiomas, entre ellos el ucraniano, el croata, el alemán y el polaco. Se muestra en el idioma de Firefox, aunque puedes elegir otro en los ajustes.

Desarrollo la extensión yo solo y el código es abierto (MPL 2.0). Si algo no funciona o echas algo en falta, escríbeme en [GitHub](https://github.com/YuriyWozniak/quickdial-ng/issues). Leo todos los mensajes.
```

## Screenshots

| File | Caption |
|---|---|
| `dial-desktop.png` | Con aspecto de escritorio: iconos con su nombre y carpetas sobre tu fondo de pantalla, alineados a los lados. |
| `dial-zones.png` | Una cuadrícula grande con los sitios agrupados en las esquinas. |
| `dial-categories.png` | Sitios por categorías: tus favoritos siempre a mano y el resto en carpetas. |
| `dial-folder.png` | Una carpeta abierta. El mosaico Atrás te lleva al nivel anterior. |
| `dial-anori.png` | Los mosaicos de siempre con el tema Anori, incluido en la extensión: efecto de cristal y títulos sobre las imágenes. |
| `settings.png` | Ajustes › Temas: prueba y aplica un tema, o guarda, exporta e importa los tuyos. Aspecto claro u oscuro, según Firefox. |
| `properties.png` | Propiedades del marcador, con una vista previa del mosaico. La imagen puede ser la de la página, el icono del sitio, un icono de un conjunto o una tuya. |
