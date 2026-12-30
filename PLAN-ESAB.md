# ESAB App · Plan de la primera versión

**Objetivo.** Al recibir un vehículo, el taller puede empezar una orden desde el teléfono, continuarla otro día o pasarla a otro equipo. Al entregar el vehículo, el cliente recibe un PDF con los trabajos y el saldo. El taller conserva una copia con sus costos y notas.

## Decisiones del taller

- **Nombre y contacto públicos.** Usar ESAB en la aplicación y los informes. La dirección y los teléfonos proceden del Excel del taller y serán visibles cuando se publique la app. Se mantienen en [src/model.ts](src/model.ts), dentro de `shop`.
- **Varios borradores por dispositivo.** Buscar por placa para retomar una orden. Sugerir un número local editable de seis cifras. Si se usan varios teléfonos, acordar un prefijo por equipo para evitar coincidencias.
- **Una orden por archivo.** Aceptar órdenes completas y parciales en Excel o CSV. El taller puede enviarlas como documentos por WhatsApp y terminarlas en otro teléfono.
- **Dictado opcional.** Adjuntar la plantilla vacía a ChatGPT y pedir un archivo con idéntica estructura. Revisar e importar el resultado en ESAB. Este proceso lo inicia la persona que usa la app y requiere compartir los datos dictados con ChatGPT.
- **Acceso sin cuenta.** Los datos de las órdenes y los cambios del catálogo permanecen en el navegador de cada dispositivo. La publicación de la aplicación en GitHub Pages se hará de forma manual cuando el taller lo decida.

## Flujo de una orden

| Momento | Tarea | Criterio de aceptación |
| --- | --- | --- |
| Recepción | Anotar ingreso, cliente, celular, placa, vehículo, color, kilometraje, próximo mantenimiento, solicitud y observaciones. | Permitir que la persona vuelva a una orden aun si faltan datos. |
| Inventario | Comprobar los 16 elementos del Excel y detallar «Otros». | Una orden nueva empieza con todo sin revisar. Cada elemento admite «Sí», «No», «Daño» o «N/A». |
| Trabajos | Buscar reparaciones, trabajos de rectificadora y repuestos. Añadir conceptos libres cuando haga falta. | Al seleccionar un concepto, copiar el precio base y el costo. Cambiar el precio de una línea afecta solo a esa orden. |
| Cobro y entrega | Anotar descuento, anticipo, forma de pago, recepción, autorización, fechas de entrega, garantía y recomendación. | Recalcular los importes al editar y separar los campos exclusivos del taller. |
| Exportación | Comprobar el número, la placa, el detalle y el saldo. Revisar el PDF antes de compartirlo. | Para emitir el PDF del cliente se requieren número, cliente, placa, al menos un concepto completo e importes válidos. El taller puede conservar el avance en archivos editables. |

El catálogo local permite crear, modificar y eliminar conceptos. Las órdenes anteriores conservan el precio y costo que tenían al editarlas.

## Documentos y privacidad

| Información | PDF para cliente | PDF, Excel y CSV del taller |
| --- | --- | --- |
| Identificación del taller, orden, cliente y vehículo | Sí | Sí |
| Inventario, solicitud y observaciones compartidas | Sí | Sí |
| Cantidades, precios de venta, importes y cobro | Sí | Sí |
| Entrega, garantía y recomendaciones | Sí | Sí |
| Costo unitario, mecánico, diagnóstico, control final y notas privadas | Nunca | Sí |

Los PDF A4 incluyen el logo, la numeración de páginas y las firmas del taller y del propietario. La copia del taller lleva **Uso interno** en todas las páginas y se marca **Borrador** si está incompleta. Las órdenes de demostración se identifican como **Ejemplo**.

El navegador guarda las órdenes, el catálogo editado y el contador en IndexedDB. Quien tenga acceso al mismo perfil del navegador puede ver esos datos. Una exportación en Excel o CSV permite recuperar una orden si cambia el dispositivo o se eliminan los datos del sitio. El catálogo completo requiere conservar el almacenamiento local.

## Intercambio de archivos

1. **Preparar.** Descargar la plantilla de [Excel](ejemplos/ESAB-plantilla.xlsx) o [CSV](ejemplos/ESAB-plantilla.csv). Completar lo conocido y dejar vacíos los datos pendientes. Se admiten hasta 500 conceptos y archivos de hasta 2 MB. También se reconoce la hoja «Interna» del Excel original.
2. **Completar.** En Excel usar las hojas «Orden» y «Trabajos». En CSV conservar la cabecera, una fila por concepto y los datos generales en la primera fila de datos. Para el dictado se ofrecen [instrucciones para ChatGPT](ejemplos/instrucciones-chatgpt.txt).
3. **Trasladar.** Enviar el archivo editable por WhatsApp solo a personal del taller. Usar «Compartir → ESAB» cuando esté disponible o guardar el documento y elegir «Importar» en la app.
4. **Confirmar.** Revisar la vista previa y el total parcial. Si el número se repite, importar una copia o confirmar expresamente el reemplazo. Cada teléfono conserva su propia versión. Para devolver cambios hay que enviar otro archivo.

La [guía de uso y desarrollo](README.md) contiene los pasos detallados. Las plantillas son de órdenes. La edición del catálogo se hace desde la aplicación.

## Datos de prueba y resultados esperados

Los nombres y precios de los ejemplos son ficticios. La primera apertura carga tres órdenes editables. El cuarto ejemplo es un archivo parcial para practicar la importación.

| Orden | Detalle | Resultado esperado |
| --- | --- | --- |
| DEMO-01 · Toyota Corolla | Cambio de aceite, filtro y 4 litros de aceite | Total y saldo de Bs 315 |
| DEMO-02 · Suzuki Swift | Cambio de pastillas, 2 discos rectificados y un juego de pastillas. Descuento de Bs 20 y anticipo de Bs 200 | Bruto de Bs 520, total de Bs 500 y saldo de Bs 300 |
| DEMO-03 · Nissan March | Diagnóstico ajustado a Bs 85 y anticipo de Bs 85 | Saldo de Bs 0. El catálogo conserva el precio base de Bs 100 |
| DEMO-04 · Toyota Yaris | [Excel parcial](ejemplos/ESAB-parcial.xlsx) o [CSV parcial](ejemplos/ESAB-parcial.csv) con cambio de aceite y revisión pendiente | Total parcial de Bs 50. Completar cantidad y precio de la revisión antes de emitir el PDF para cliente |

Cada importe se redondea a dos decimales al multiplicar cantidad por precio de venta. La suma de los tres grupos da el bruto. El total descuenta la rebaja y el saldo descuenta el anticipo. Un costo interno nunca cambia lo que paga el cliente.

## Diseño, ejecución y verificación

La prioridad es el celular. Se busca una columna legible, etiquetas visibles, controles táctiles amplios y un resumen fácil de consultar. En computadora se aprovecha el ancho adicional para el resumen. El emblema de ESAB se usa en la app y los documentos.

| Área | Comprobación prevista |
| --- | --- |
| Experiencia e interfaz | Completar DEMO-02 desde un teléfono, abrir el teclado y verificar que los campos sigan visibles. Repetir en computadora. |
| Cálculos y almacenamiento | Modificar cantidad, precio, descuento y anticipo. Cerrar y reabrir la orden, buscarla por placa y comprobar sus importes. |
| Plantillas e intercambio | Reimportar archivos con tildes, ceros iniciales, inventario y datos pendientes. Probar conflictos de número y enviar una copia entre dos teléfonos. |
| PDF | Comprobar logo, saldo, firmas, saltos de página y ausencia de costos y datos privados en la copia del cliente. |
| PWA | Generar la versión de producción y abrirla con la vista previa. Tras completar la carga, probar reapertura, edición y exportación sin conexión. |
| Publicación futura | Verificar la base relativa de Vite en la ruta de proyecto `/ESAB/`. Ejecutar [pages.yml](.github/workflows/pages.yml) manualmente cuando se decida publicar. |

## Para después

En una rama de pruebas se podrá explorar la captura de fotos, su compresión y la selección de imágenes para el informe. Para otras iteraciones quedan el historial compartido, los respaldos en Google Drive, el acceso con cuenta, la base de datos central, la numeración sincronizada y el intercambio del catálogo completo.
