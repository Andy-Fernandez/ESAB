# ESAB App

**[Abrir ESAB App](https://esab-taller.vercel.app/)** · [Código QR para el celular](docs/ESAB-QR.png)

Aplicación instalable para crear órdenes de trabajo del taller ESAB desde el celular o la computadora. Calcula los importes en bolivianos y genera una copia para el cliente y otra para el taller. Funciona sin cuenta.

![Panel de órdenes de ejemplo en ESAB App](docs/ordenes.png)

[Inicio en el celular](docs/movil.png) · [Edición de trabajos](docs/trabajos.png)

## Primera orden

1. En **Órdenes**, abre el Suzuki Swift de ejemplo para practicar. Para un trabajo real pulsa **Nueva orden** y comprueba el número y la fecha de ingreso. Puedes conservar varios borradores y volver a encontrarlos por placa.
2. En **Recepción**, registra el cliente, la placa y el vehículo. Deja sin marcar los elementos del inventario que todavía no revisaste. El cliente verá las observaciones en su PDF.
3. En **Trabajos**, agrega servicios y repuestos o escribe un concepto libre. El precio que cambies en la orden se aplica solo a ese trabajo. En **Servicios** puedes cambiar los precios base del catálogo para las próximas selecciones.
4. En **Cobro**, anota el descuento y el anticipo en Bs. Revisa el saldo. Al registrar la **Fecha de entrega**, la orden pasa a **Entregadas**.
5. Pulsa **Exportar → PDF para cliente**. Revisa la vista previa y descarga o comparte el documento. Si faltan datos, la app indica qué completar.

**Reserva el PDF interno, el Excel y el CSV para el taller.** Incluyen costos, diagnóstico y notas privadas. Usa Excel o CSV para continuar editando, incluso si la orden está incompleta. El PDF es para lectura e impresión.

Compara el [PDF para el cliente](ejemplos/ESAB-cliente.pdf) con la [copia del taller](ejemplos/ESAB-interna.pdf) de la misma orden de prueba. El catálogo inicial contiene 28 conceptos con importes ficticios. Personalízalos en **Servicios**. La acción **Quitar ejemplos** conserva los archivos importados y las órdenes que hayas renumerado.

## Plantillas

En **Plantillas** descarga un archivo vacío o utiliza estos ejemplos. Cada archivo corresponde a una orden de hasta 500 conceptos y 2 MB.

| Formato | Plantilla vacía | Orden incompleta de ejemplo |
| --- | --- | --- |
| Excel | [Descargar XLSX](ejemplos/ESAB-plantilla.xlsx) | [Toyota Yaris](ejemplos/ESAB-parcial.xlsx) |
| CSV | [Descargar CSV](ejemplos/ESAB-plantilla.csv) | [Toyota Yaris](ejemplos/ESAB-parcial.csv) |

- En **Excel**, rellena las celdas amarillas de la columna C en **Orden**. En **Trabajos** usa las columnas B a F desde la fila 7, con un concepto por fila. Conserva los encabezados y las fórmulas. También se puede importar la hoja **Interna** del modelo anterior del taller.
- En **CSV**, guarda el archivo en UTF-8 y conserva la cabecera. Escribe los datos comunes en la primera fila de datos y un concepto en cada fila. Usa fechas como `2026-05-24` y precios como `45.50`, sin símbolo de moneda ni separador de miles.

Usa **Reparaciones**, **Rectificadora** o **Repuestos** como categoría. Deja vacíos los datos pendientes. Para dictar una orden con ChatGPT, adjunta la plantilla vacía y usa [estas instrucciones](ejemplos/instrucciones-chatgpt.txt). Pide que devuelva el archivo editable con el mismo formato, hojas y encabezados. Revisa el resultado en **Importar** antes de confirmar. El dictado es opcional y se hace fuera de ESAB.

## Continuar por WhatsApp

1. En el primer teléfono elige **Exportar → Excel editable → Compartir → WhatsApp**. Si falta la opción de compartir, descarga el archivo y adjúntalo al chat como documento.
2. En el otro teléfono guarda el archivo en **Archivos** o **Descargas**. Abre ESAB y pulsa **Importar**. También puedes elegir **Compartir → ESAB** si el sistema ofrece esa opción.
3. Comprueba la placa, el número y el total parcial. Si ya existe una orden con ese número, elige **Importar como copia** para conservar ambas o confirma el reemplazo si quieres descartar la versión local.

Cada teléfono conserva una copia independiente. Para devolver los cambios, vuelve a enviar el archivo actualizado. Al cliente envíale únicamente **PDF para cliente**.

## Privacidad y uso sin conexión

La dirección y los teléfonos del taller forman parte de los datos públicos de ESAB. Las órdenes, el catálogo editado y el contador se guardan en IndexedDB en el navegador de ese dispositivo. La aplicación procesa los archivos localmente. Quien tenga acceso al mismo perfil del navegador puede abrir las órdenes. Al compartir archivos por WhatsApp o dictar datos a ChatGPT estás entregando esa información a otro servicio.

En Android, abre ESAB en Chrome, pulsa **Instalar app** y confirma en el navegador. En iPhone y iPad, pulsa **Cómo instalar** para ver los pasos en Safari. La aplicación guarda sus recursos en caché tras la primera carga completa. Antes de trabajar sin internet, abre la app con conexión y comprueba que puedes volver a abrirla en modo avión. El envío por WhatsApp requiere conexión.

**Haz una copia de cada orden importante en Excel o CSV.** Borrar los datos del sitio, perder el teléfono o usar navegación privada puede dejarte sin los borradores. Cada exportación contiene una orden. El catálogo completo permanece en el dispositivo. Si usas varios teléfonos, acuerda prefijos para los números de orden y evita duplicados.

## Desarrollo local

Se necesita Node.js 24 y npm. La aplicación usa React, TypeScript y Vite.

```sh
npm ci
npm run dev
```

Para probar el funcionamiento sin conexión, genera la versión de producción y abre la dirección local que imprime Vite.

```sh
npm run build
npm run preview
```

El `service worker` se genera en `dist/sw.js` durante el build y solo se registra en producción. Usa `preview` para comprobar la caché, la reapertura sin red y la exportación de PDF y Excel. Repite el build tras modificar el código.

Con `npm run plantillas` puedes regenerar los PDF de muestra y las plantillas de `ejemplos/`. El script comprueba la reimportación de cada Excel y CSV.

## Verificación

```sh
npm test
npm run build
npx playwright install chromium webkit
npm run test:e2e
```

Vitest comprueba cálculos, archivos y separación entre copias del PDF. Playwright usa la compilación de `dist/` y levanta una vista previa en el puerto 4184. Para comprobar el menú nativo de WhatsApp, usa dos teléfonos y una orden de ejemplo.

## Publicación en Vercel

El sitio principal es [esab-taller.vercel.app](https://esab-taller.vercel.app/). El proyecto `esab-taller` recibe únicamente la carpeta compilada `dist/`. El despliegue es manual e independiente de los cambios en GitHub. Para actualizarlo, ejecuta las pruebas y la compilación, y publica el contenido de `dist/` en el mismo proyecto de Vercel.

Usa siempre la misma dirección para recuperar tus órdenes. Para trasladar un borrador desde otra dirección, expórtalo en Excel e impórtalo en el sitio principal.

## Publicación alternativa en GitHub Pages

El repositorio `Andy-Fernandez/ESAB` usa **GitHub Actions** como origen de Pages. Vite usa una base relativa (`./`) para que los archivos, el manifiesto y el `service worker` se resuelvan dentro de `/ESAB/`.

Para actualizar el sitio, sube los cambios a `main`, abre [Publicar ESAB en GitHub Pages](https://github.com/Andy-Fernandez/ESAB/actions/workflows/pages.yml) y selecciona **Run workflow** con la rama `main`. El [flujo](.github/workflows/pages.yml) ejecuta las pruebas, compila la aplicación y publica únicamente `dist/`. La publicación requiere ese paso manual después del push.

Antes de publicar revisa los datos de contacto del taller y los ejemplos. Después de publicar comprueba desde `/ESAB/` la instalación, el logo del PDF y el uso sin conexión. Consulta también el [plan y los criterios de aceptación](PLAN-ESAB.md).
