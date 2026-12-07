# Auditoria estatica de accesibilidad desde Cuba

## Conclusion

Esta auditoria es estatica. No demuestra que un dominio sea accesible desde Cuba ni reemplaza una prueba desde una red cubana real sin VPN.

El portal esta diseñado como Astro con salida statica. Neon no debe ser consultado por el navegador de los visitantes. El CMS de administracion tampoco debe ser necesario para abrir las paginas ya publicadas.

## Flujo de publicacion

1. El CMS modifica el contenido almacenado en la base.
2. Durante el build, Astro llama al endpoint publico del CMS.
3. Astro genera paginas HTML estaticas.
4. El hosting entrega esas paginas.
5. El navegador carga HTML, recursos locales y recursos externos.

Cambiar SQLite a PostgreSQL no cambia el flujo si el CMS sigue exponiendo los mismos datos por `/api/public/data` y Astro vuelve a compilar.

Cada cambio gestionado puede requerir un rebuild real del portal. No se considera funcional el webhook actual si solo devuelve éxito sin iniciar el build.

## Dominio del portal

El archivo Astro declara `https://lahabanera.com` como sitio canonico. La configuracion de hosting real debe confirmar el dominio publicado y los certificados HTTPS.

## Servicios externos encontrados

### Cloudinary

- Uso: carga y almacenamiento de imagenes gestionadas por el CMS; entrega de URLs en productos, galeria y slides.
- Imprescindible: la imagen puede ser imprescindible visualmente si se administra desde Cloudinary.
- Conexion directa del visitante: si el HTML contiene una URL `res.cloudinary.com`, el navegador la solicita directamente.
- Si no esta disponible: fallan o quedan vacias las imagenes de Cloudinary.
- Prueba requerida: desde una conexion cubana sin VPN, abrir la URL publica exacta de al menos una imagen de producto, una de galeria y un slide, comprobar HTTP, TLS, tipo de archivo y carga completa.

El CMS no almacena estos binarios en disco; guarda URLs. El subidor actual envia al navegador una imagen al endpoint de carga de Cloudinary y transforma la URL segura a una URL optimizada. No se modifica esta integracion.

### Google Fonts

- Dominios: fonts.googleapis.com y fonts.gstatic.com.
- Uso: fuentes Inter, Merriweather, Playfair Display y Lato.
- Imprescindible: no. El navegador tiene fuentes de respaldo como Georgia, Arial y sans-serif.
- Conexion directa del visitante: sí, para descargar CSS y archivos de fuente.
- Si no esta disponible: la pagina conserva estructura y contenido, pero cambia la tipografia.
- Prueba requerida: comprobar el dominio CSS y al menos un archivo de fuente desde Cuba sin VPN.

### Unsplash

- Uso: imagenes de ejemplo y fallback en historia, turismo, productos y demas secciones.
- Imprescindible: no para el contenido textual, sí para algunas visuales.
- Conexion directa del visitante: sí.
- Si no esta disponible: las imagenes remotas no cargan y puede haber un area vacia.
- Prueba requerida: probar cada URL remota realmente utilizada y registrar HTTP/TLS/latencia.

### iStock

- Uso: imagen fallback del carrusel.
- Imprescindible: no si hay slides activos; sí sirve como visual fallback.
- Conexion directa del visitante: sí.
- Si no esta disponible: no se muestra el fallback de iStock.
- Prueba requerida: comprobar la URL exacta de fallback desde Cuba sin VPN.

### DuckDuckGo y Bing

- Uso: una imagen de ejemplo en la pagina de galeria se carga mediante un proxy DuckDuckGo cuyo destino codificado es una imagen Bing.
- Imprescindible: no para los datos textuales, sí para esa visual concreta.
- Conexion directa del visitante: sí, mediante external-content.duckduckgo.com.
- Si no esta disponible: no se muestra esa imagen.
- Prueba requerida: comprobar la URL final codificada y su respuesta desde Cuba sin VPN.

### YouTube y Vimeo

- Uso: slides de video cuando el CMS entrega una URL de YouTube o Vimeo.
- Imprescindible: no para HTML ni textos; sí para ese tipo de slide.
- Conexion directa del visitante: sí, mediante iframe.
- Si no esta disponible: el iframe no carga o queda bloqueado.
- Prueba requerida: probar embed domains, scripts y politicas iframe desde Cuba sin VPN.

### WhatsApp

- Dominios: wa.me y whatsapp.com.
- Uso: enlaces y botones de consulta.
- Imprescindible: no para leer el sitio; sí para iniciar una conversacion desde esos enlaces.
- Conexion directa del visitante: sí al abrir el enlace.
- Si no esta disponible: el usuario no puede continuar a WhatsApp desde el boton.
- Prueba requerida: abrir un enlace `wa.me` desde Cuba sin VPN y verificar el destino.

### CMS

- Uso: obtiene datos durante el build y puede recibir formularios de contacto/reserva en el navegador.
- Imprescindible para lectura publicada: no una vez generado el HTML estatico. Debe estar disponible durante el build.
- Conexion directa del visitante: no para productos, galeria, slides ni contenido incluido en el HTML; sí para enviar los formularios de contacto y turismo si se mantienen como estan.
- Si no esta disponible durante el build: el portal puede generar datos vacios/default por el manejo actual de errores.
- Si no esta disponible para formularios: esas peticiones fallan.
- Prueba requerida: comprobar el hosting del CMS y el dominio publico de API por separado, y verificar el envio posterior al despliegue.

### Neon

- Uso: base de datos del CMS.
- Imprescindible para el navegador del visitante: no.
- Conexion directa del visitante: no.
- Si no esta disponible desde Cuba: no debe afectar el HTML ya publicado. Puede impedir administracion y actualizacion de contenido si la CMS no puede llegar a Neon.
- Prueba requerida: no verificar desde el navegador publico; comprobar conectividad del CMS desde su hosting y del administrador desde Cuba segun el proveedor.

### Instagram y Facebook

- Uso: enlaces de configuracion si existen en el CMS.
- Imprescindible: no para leer el portal.
- Conexion directa del visitante: solo al hacer clic.
- Si no esta disponible: falla el enlace externo.
- Prueba requerida: comprobar las URLs configuradas desde Cuba sin VPN.

## APIs externas y scripts

No se encontraron scripts externos generales aparte de los recursos anteriores y los enlaces externos. Los formularios usan `fetch` a la API del CMS. No se identifico un SDK externo cargado por el navegador en el portal.

## Riesgos de carga

- Las URLs de contenido pueden ser Cloudinary, Unsplash u otros servicios segun la base.
- Las fuentes externas pueden retrasar el renderizado.
- Slides de YouTube/Vimeo pueden cargar scripts y cookies externas.
- El host del portal debe usar CDN/HTTPS y no depender de Neon en tiempo de solicitud.

## Prueba pendiente desde Cuba

No se realizaron pruebas reales. Las pruebas futuras deben hacerse desde una red cubana sin VPN y registrar:

1. Resolucion DNS y TLS del dominio del portal.
2. Carga completa del HTML en las paginas principales.
3. Carga de al menos una imagen Cloudinary de producto.
4. Carga de al menos una imagen Cloudinary de galeria.
5. Carga de al menos un slide activo.
6. Carga de fuentes Google o uso confirmado de fallback.
7. Carga de imagenes Unsplash y fallback.
8. Apertura de botones WhatsApp.
9. Envio de una reserva de prueba y visualizacion posterior despues de rebuild.
10. Envio de un mensaje de prueba y visualizacion posterior despues de rebuild.

Estas pruebas requieren una fase posterior y una conexion real. No se afirma que ningun dominio este disponible o bloqueado en Cuba.
