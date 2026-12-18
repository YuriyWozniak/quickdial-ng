# Spanish

## Summary

```
Marcación rápida para la pestaña nueva, hecha con tus propios marcadores. Capturas, iconos de sitios o tus imágenes, carpetas, temas. La hice para mí porque quería que Quick Dial arrancara más rápido. No se recopila nada.
```

## Description

```markdown
Esta es la página de pestaña nueva que uso todos los días. Una cuadrícula de mosaicos, nada más, y cada mosaico es uno de mis marcadores.

Antes usaba [Quick Dial](https://addons.mozilla.org/firefox/addon/quick-dial/), de MatMoul, y me gustaba. Luego se me fueron juntando mosaicos y Firefox empezó a arrancar más despacio. Con eso me bastó para hacer un fork y rehacer la forma de guardar las imágenes. En mi propio perfil, 10,5 MB de imágenes se quedaron en 1,5 MB más o menos, y Firefox arranca más rápido. Tendría que haber parado ahí. No lo hice, así que ahora hay temas, iconos de sitios y una marcación rápida que sabe hacerse pasar por el escritorio de un ordenador.

**Cómo funciona**

Hay una carpeta de marcadores llamada «Quick Dial». Todo lo que pongas en ella aparece como un mosaico. Una subcarpeta se convierte en un mosaico de carpeta. Son marcadores normales, así que Firefox Sync los lleva solo a tus otros ordenadores (solo las imágenes se quedan donde se hicieron). Y sí, puedes añadir, editar, arrastrar y eliminar mosaicos en la propia página, sin abrir el gestor de marcadores.

**Imágenes**

Un mosaico puede mostrar una captura del sitio tal y como lo ves tú, con la sesión iniciada y todo. ¿No te gustan las capturas? Usa el icono del propio sitio. Si no tiene icono, sale una letra. También hay tres conjuntos de iconos libres, que se descargan solo si lo pides. O pega, arrastra o sube cualquier imagen que tengas.

**Aspecto**

Se puede cambiar casi todo. Filas y columnas, forma de los mosaicos, márgenes, títulos, el fondo. También las líneas de la cuadrícula, si quieres ver las celdas, siempre o solo mientras arrastras un mosaico. Si eso te suena a trabajo, elige un tema y listo. Clásico se parece al Quick Dial original. Anori y Atardecer tienen mosaicos de cristal. Ciruela es para una cuadrícula grande con los sitios en grupos. Escritorio, PC retro y Retro mono hacen que todo parezca un escritorio con iconos. ¿Te ha quedado un aspecto que te gusta? Guárdalo como tu propio tema, o expórtalo a un archivo .json y dáselo a alguien.

**Lo que no hay**

Ni cuenta. Ni nube. Ni anuncios, ni servicios de favicons. No se recopila nada ni se envía nada a ninguna parte, tus ajustes e imágenes se quedan en tu perfil de Firefox. Si los necesitas en otro PC, «Exportar copia de seguridad» lo mete todo en un archivo. ¿Vienes de Quick Dial? Haz clic derecho en la página, elige «Importar desde Quick Dial…» y tus mosaicos llegan tal como estaban.

**Una cosa que conviene saber**

Quick Dial NG también se pone como página de inicio, para que veas los mosaicos en cuanto arranca Firefox. Firefox te preguntará una vez si te parece bien. ¿Has cambiado de idea después? Ajustes de Firefox › Inicio.

**Permisos**

Pide unos cuantos, y esto es para lo que sirve cada uno.

- Marcadores. Los mosaicos son marcadores.
- Acceso a todos los sitios web. Hace falta para capturar la imagen de un sitio, leer su título y obtener su icono. Los conjuntos de iconos salen de las versiones publicadas de este proyecto en GitHub, y solo cuando descargas uno.
- Pestañas. Una captura abre el sitio en una pestaña en segundo plano y luego la cierra. El botón de la barra de herramientas también abre la marcación rápida o los ajustes.
- Menús. Los menús del clic derecho en la página y en el botón de la barra de herramientas.
- Almacenamiento. Los ajustes, los temas y las imágenes tienen que vivir en algún sitio.

Funciona en Firefox 140 o posterior, solo en ordenador. Habla 12 idiomas, entre ellos ucraniano, croata, alemán y polaco, y sigue el idioma de Firefox salvo que elijas otro en los ajustes.

Esto lo hago yo solo. Es de código abierto (MPL 2.0). Si algo falla o falta, dímelo en [GitHub](https://github.com/YuriyWozniak/quickdial-ng/issues). Lo leo todo.
```

## Screenshots

| File | Caption |
|---|---|
| `dial-desktop.png` | La marcación rápida como un escritorio: iconos con su nombre sobre tu fondo, en columnas a los lados, con carpetas. |
| `dial-zones.png` | Una cuadrícula grande con tus sitios agrupados en las esquinas y espacio entre los grupos. |
| `dial-categories.png` | Ordenado por categorías: en cada grupo, los favoritos son mosaicos y el resto está en carpetas. |
| `dial-folder.png` | Una carpeta abierta, con el mosaico Atrás. |
| `dial-anori.png` | La marcación rápida de siempre con el tema integrado Anori: mosaicos de cristal y títulos sobre las imágenes. |
| `settings.png` | Ajustes › Temas: previsualiza un tema, aplícalo, o guarda, exporta e importa el tuyo. Los ajustes siguen el modo claro u oscuro de Firefox. |
| `properties.png` | Propiedades del marcador: el mosaico tal como se ve, con la imagen de la página, el icono del sitio, un icono de un conjunto o tu propia imagen. |
