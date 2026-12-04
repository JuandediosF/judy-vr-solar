# JuDy Simulator

Plataforma web PHP para capacitación en seguridad industrial con realidad virtual (NOM-009 / NOM-029). Incluye registro con aprobación por correo, roles `empleado` / `gerencia`, panel de avances VR y formulario de contacto.

## Estructura

- `*.php` — páginas públicas, panel y procesadores de formularios.
- `config.php` — credenciales reales (ignorado por Git; **no subir**).
- `config.sample.php` — plantilla sin secretos para crear `config.php`.
- `JuDyb.sql` — esquema MySQL (sin `CREATE DATABASE` ni `USE`; se importa igual en alwaysdata e InfinityFree).
- `sql/migracion_api_tokens.sql` — tablas de la API móvil.
- `assets/` — CSS, imágenes y PHPMailer.
- `GEMINI.md` — reglas obligatorias de producción.
- `.gemini/commands/` — comandos de auditoría y adaptación a InfinityFree.
- `asistente.php` / `asistente_api.php` — asistente virtual con Gemini (clave solo en `config.php`; sin acceso a datos personales).

## Desarrollo local

1. Importa `JuDyb.sql` en tu MySQL local (WAMP/XAMPP).
2. Copia `config.sample.php` a `config.php` y ajusta `DB_*` y `APP_URL`.
3. Verifica sintaxis con PHP 8.1 o superior:

   ```sh
   php -l *.php
   ```

> Guarda todos los `.php` en **UTF-8 sin BOM**. Un BOM antes de `<?php` envía salida antes de las cabeceras y rompe `header('Location: ...')` y `session_start()`.

## Despliegue

El sitio se publica desde `master` con GitHub Actions en dos hostings. Resumen y comparación en **[DESPLIEGUE.md](DESPLIEGUE.md)**.

- **alwaysdata (principal):** `https://CUENTA.alwaysdata.net` — sitio + API para la app móvil. Workflow `deploy-alwaysdata.yml`, guía paso a paso en [DESPLIEGUE_ALWAYSDATA.md](DESPLIEGUE_ALWAYSDATA.md).
- **InfinityFree (respaldo):** https://judysimulator.wuaze.com — solo web en navegador (su desafío anti-bots bloquea la app). Workflow `deploy.yml`, guía en [DESPLIEGUE_INFINITYFREE.md](DESPLIEGUE_INFINITYFREE.md).

En ambos: importa `JuDyb.sql` y `sql/migracion_api_tokens.sql`, crea `config.php` a mano en el servidor a partir de `config.sample.php` (nunca se sube a Git ni por FTP) y carga los secrets FTP en GitHub. La rama con la versión actual es `master`.

## FocaAssistant

FocaAssistant ofrece consejos contextuales en las páginas públicas y de seguimiento mediante `data-foca-tip`. El script está en `assets/js/foca-assistant.js` y los estilos en `assets/css/styles.css`; se incluye en `index.php`, `acerca.php`, `avances.php`, `contacto.php`, `registro.php` y `seguimiento.php`.

La mascota respeta `prefers-reduced-motion`, admite teclado y expone sus mensajes mediante una región `aria-live="polite"`. En pantallas estrechas el panel usa el ancho disponible y permanece dentro del viewport.

Interacción y voz:

- El contenedor es `pointer-events: none`; solo el SVG de la foca y el panel reciben el cursor, por lo que la foca no huye ni se sale del viewport (el desplazamiento se limita con `Math.max`/`Math.min` contra `window.innerWidth`/`innerHeight`).
- El globo usa un debounce de 150 ms y limpia el mensaje anterior antes de mostrar uno nuevo, evitando parpadeos por eventos encadenados entre hijos. La detección del contenedor usa `closest('[data-foca-tip]')` (con fallback para navegadores antiguos).
- Al acariciar (hover sostenido) o hacer clic sobre la foca, saluda con una animación alegre; se puede arrastrar a otra esquina con el mouse y su posición queda limitada a la pantalla.
- Los consejos se leen en voz alta con Web Speech API (`es-MX`). Antes de cada frase se ejecuta `speechSynthesis.cancel()` para evitar colas de audio. El botón 🔊/🔇 junto a *Dormir* y *Minimizar* silencia o reactiva la voz.

## Sitio seguro (HTTPS)

`.htaccess` fuerza HTTPS y el host canónico, envía HSTS (1 año) y cabeceras de seguridad, y bloquea el acceso HTTP a `config.php`, `.env`, `*.sql` y copias. `seguridad.php` configura las cookies de sesión `Secure`/`HttpOnly`/`SameSite=Lax` antes de `session_start()` en todas las páginas. El certificado cubre `*.wuaze.com`; TLS 1.2/1.3 están habilitados y TLS 1.0/1.1 rechazados. Detalles y comandos de verificación en [DESPLIEGUE_INFINITYFREE.md](DESPLIEGUE_INFINITYFREE.md).

Para validar el script y la interacción:

```sh
node --check assets/js/foca-assistant.js
node --test tests/foca-assistant.test.js
node --test tests/security.test.js
```

## Seguridad aplicada

- Contraseñas con `password_hash()` / `password_verify()`.
- Consultas preparadas y `$conexion` centralizada con `utf8mb4`.
- Aprobación por token con expiración de 7 días; el rol se elige mediante `POST`.
- Panel de gerencia con token CSRF y aprobación solo de usuarios pendientes.
- Validación de correo y límite de envíos en el formulario de contacto.
- Errores PHP ocultos y registrados en `error_log`.

## Antes de publicar

- Rota cualquier contraseña de Gmail que haya aparecido en chats o historiales y usa solo una contraseña de aplicación en `config.php`.
- Revisa los datos de prueba de `JuDyb.sql` (correos y teléfonos de ejemplo).

## App móvil y API REST

- [`mobile/`](mobile/README.md): app Flutter (Android/iOS) con login, registro, progreso VR, panel de gerencia, asistente, normas STPS y contacto. Incluye **modo demo** sin servidor.
- [`api/`](api/README.md): API REST JSON con tokens Bearer para la app. Requiere ejecutar una vez `sql/migracion_api_tokens.sql`.
- La app usa la API publicada en **alwaysdata** (`SITE_URL`); InfinityFree gratuito responde a las apps nativas con un desafío JavaScript anti-bots. Detalles en [`mobile/README.md`](mobile/README.md).
- APK: se descarga desde `descargar.php`; se compila y publica en GitHub Releases con el workflow `build-apk.yml` al crear un tag `mobile-vX.Y.Z` ([guía](mobile/store/DISTRIBUCION_APK.md)).
- Privacidad y eliminación de cuenta: `privacidad.php`, `eliminar_cuenta.php` y `api/eliminar_cuenta.php`.
