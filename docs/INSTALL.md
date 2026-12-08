# Instalación y publicación de Rotempo

Guía para alguien que no es experto. Todo se hace una sola vez, salvo las actualizaciones.

## Antes de empezar: qué se publica y qué no

- Para instalar la app en un celular, el navegador exige que venga de una dirección **HTTPS**. Por eso, para usarla en el teléfono, hay que publicar la app en un servicio de hosting.
- **Solo se publican los archivos de la app**: el código, los íconos y las traducciones (la carpeta `dist/`). **Tus datos nunca se suben.** Trabajos, tiempos, fotos y firmas viven solo en la base de datos del navegador de cada dispositivo.
- La app no hace peticiones a internet mientras la usas. Una política de seguridad (CSP) bloquea cualquier conexión externa.
- `index.html` lleva la metaetiqueta `noindex` y `robots.txt` contiene `Disallow: /`, así que los buscadores no la listan. Aun así, **cualquiera que tenga la dirección podría abrirla** (vacía, sin tus datos) si no restringes el acceso. Abajo se explica cómo restringirlo.

## Opciones para publicar (comparación)

Precios y límites revisados el 8 de diciembre de 2026. Confírmalos antes de elegir, porque cambian.

| | Cloudflare Pages | Netlify | Vercel | Servidor local (tu PC) |
|---|---|---|---|---|
| Costo | Gratis | Gratis (plan Free) | Gratis (plan Hobby) | Gratis |
| Repositorio privado de GitHub | Sí | Sí | Sí | No hace falta |
| Límites relevantes | 500 compilaciones al mes, 20 000 archivos, 25 MiB por archivo | 300 créditos al mes como tope: cada publicación cuesta 15 y cada GB de tráfico 20. Si se acaban, el sitio se pausa hasta el mes siguiente | 100 publicaciones al día, 100 GB de tráfico al mes. Si se pasa, se pausa unos 30 días | Ninguno |
| Restringir quién entra | **Cloudflare Access** (Zero Trust), gratis hasta 50 usuarios. Pide un código enviado a tu correo antes de mostrar la app | La contraseña es función del plan Pro, de pago | "Vercel Authentication": solo entran cuentas de Vercel de tu equipo. La contraseña cuesta 20 USD al mes en Pro | Solo entra quien esté en tu PC (o tu red, si la abres) |
| Instalar en celular | Sí | Sí | Sí | No (sin HTTPS) |

**Recomendación: Cloudflare Pages con Cloudflare Access.** Es gratis, acepta un repositorio privado, sus límites sobran para esta app (cada actualización es una sola compilación) y Access te deja limitar la entrada a tu correo.

Rotempo es una herramienta de uso personal, no un servicio. Si algún día la empresa la adopta oficialmente, revisen con IT las condiciones de uso comercial de cada plan gratuito.

Fuentes: [límites de Cloudflare Pages](https://developers.cloudflare.com/pages/platform/limits/), [planes de Cloudflare Zero Trust](https://www.cloudflare.com/plans/sase-zero-trust/), [plan Free de Netlify](https://netli.fyi/blog/netlify-free-plan-limits-2026), [precios de Netlify](https://www.netlify.com/pricing/), [plan Hobby de Vercel](https://vercel.com/docs/plans/hobby).

---

## 1. Instalar los requisitos en Windows

1. Instala **Node.js** (versión LTS, 22 o superior) desde <https://nodejs.org/>. Acepta las opciones predeterminadas.
2. Instala **Git** desde <https://git-scm.com/download/win>. Acepta las opciones predeterminadas.
3. Abre **PowerShell** (menú Inicio, escribe "PowerShell") y verifica:
   ```powershell
   node --version
   git --version
   ```
   Si ambos muestran un número de versión, todo está listo.

## 2. Ejecutarla en tu PC (sin publicar nada)

1. Descomprime el zip de Rotempo, por ejemplo en `C:\Users\<tu usuario>\Desktop\Proyectos\TIMES\rotempo`. Si usas el repositorio privado, clónalo con `git clone <dirección del repo>`.
2. En PowerShell, entra a la carpeta e instala las dependencias (solo la primera vez):
   ```powershell
   cd C:\Users\<tu usuario>\Desktop\Proyectos\TIMES\rotempo
   npm install
   ```
3. Para usarla igual que la versión publicada:
   ```powershell
   npm run build
   npx vite preview
   ```
   Abre <http://localhost:4173> en Edge o Chrome. Desde ahí también puedes instalarla en Windows (paso 4), porque `localhost` cuenta como seguro.
4. Para dejar de usarla, cierra PowerShell. Tus datos quedan guardados en el navegador.

> Mientras pruebas cambios en el código puedes usar `npm run dev` (dirección <http://localhost:5173>).

## 3. Publicarla (Cloudflare Pages)

1. Sube el código a tu repositorio **privado** de GitHub (por ejemplo `rotempo`):
   ```powershell
   git remote add origin https://github.com/<tu usuario>/rotempo.git
   git push -u origin main
   ```
2. Crea una cuenta gratuita en <https://dash.cloudflare.com/sign-up>.
3. En el panel ve a **Workers & Pages > Create > Pages > Connect to Git**. Autoriza GitHub y elige solo el repositorio `rotempo`.
4. Configuración de compilación:
   - Framework preset: **None** (o Vite)
   - Build command: `npm run build`
   - Build output directory: `dist`
   - Variable de entorno: `NODE_VERSION` = `22`
5. Pulsa **Save and Deploy**. En uno o dos minutos tendrás una dirección del tipo `https://rotempo-xxx.pages.dev`.
6. **Restringe el acceso** (recomendado): en el panel de Cloudflare abre **Zero Trust** (la primera vez elige el plan Free, gratis hasta 50 usuarios). Luego ve a **Access > Applications > Add an application > Self-hosted** y escribe el dominio `rotempo-xxx.pages.dev`. Crea una regla **Allow** con **Emails** igual a tu correo. Desde entonces, para abrir la app se pide un código que llega a tu correo. La sesión dura lo que configures (por ejemplo, 30 días).
   - Haz esto antes de instalarla en el teléfono, y abre la app una vez con conexión para pasar el inicio de sesión.
   - Como la app funciona sin internet, la instalada sigue abriendo aunque la sesión de Access haya vencido. Access solo se vuelve a pedir al buscar actualizaciones.

**Netlify o Vercel:** el proceso es parecido ("Add new site / Import project", comando `npm run build`, carpeta `dist`).

## 4. Instalarla en Windows (Edge o Chrome)

1. Abre la dirección publicada (o <http://localhost:4173>).
2. Pulsa el botón **Instalar app** de Rotempo, o el ícono de instalar en la barra de direcciones (⊕ o monitor con flecha).
3. Confirma. Rotempo queda en el menú Inicio y puede anclarse a la barra de tareas. Se abre en su propia ventana y funciona sin internet.

## 5. Instalarla en Android (Chrome)

1. Abre la dirección publicada en **Chrome**.
2. Toca **Instalar app** en el aviso de Rotempo, o el menú ⋮ y luego **Instalar app** (o **Agregar a la pantalla principal**).
3. Mantén presionado el ícono para ver los accesos directos **Nuevo trabajo** y **Trabajo actual**.

## 6. Instalarla en iPhone o iPad (Safari)

1. Abre la dirección publicada en **Safari**. En iPhone, otros navegadores no instalan apps web.
2. Toca **Compartir** (cuadro con flecha hacia arriba).
3. Toca **Agregar a inicio** y luego **Agregar**.
4. Abre Rotempo desde el ícono de la pantalla de inicio. En iPhone, los datos de la app instalada están separados de los de Safari.

> iOS puede borrar los datos de una app web que no se abre en varias semanas. Haz respaldos (paso 9) y en **Ajustes > Almacenamiento** pulsa "Solicitar almacenamiento persistente".

## 7. Configurar y cambiar el PIN

- La primera vez, el asistente te pide un PIN de 4 a 8 dígitos (dos veces).
- Para cambiarlo: **Administración > Ajustes > PIN y bloqueo > Cambiar PIN**. Pide el PIN actual.
- En la misma sección puedes:
  - elegir el tiempo de bloqueo por inactividad;
  - pedir el PIN al entrar a la vista administrativa;
  - activar huella o Face ID como atajo.
- Después de 3 intentos fallidos la app hace esperar: 30 s, y el tiempo se duplica hasta 15 min.
- Si olvidas el PIN: en la pantalla de bloqueo, **Olvidé mi PIN**. Esto **borra los datos** del dispositivo; después puedes restaurar un respaldo.

## 8. Actualizarla

1. Cuando haya una versión nueva del código, en tu PC ejecuta:
   ```powershell
   git pull        # o descomprime el zip nuevo encima
   npm install
   npm run build
   git push        # si publicas con Cloudflare/Netlify/Vercel, esto vuelve a publicar
   ```
2. En cada dispositivo, la próxima vez que abras Rotempo con internet aparecerá **"Hay una actualización disponible."** Pulsa **Actualizar**.
3. Tus datos no se pierden al actualizar. Si una versión cambia la base de datos, la migración solo agrega información y nunca borra. Aun así, haz un respaldo antes de actualizar.

## 9. Hacer y restaurar un respaldo

- **Crear:** **Administración > Ajustes > Respaldo > Crear respaldo**.
  1. Escribe una contraseña (mínimo 8 caracteres) dos veces.
  2. Se descarga un archivo `.rtbk` cifrado con AES-GCM 256 que incluye datos, fotos y adjuntos. El PIN no va incluido.
  3. Guarda el archivo fuera del dispositivo (USB, tu correo personal o tu nube personal).
  4. **Sin la contraseña no se puede abrir.**
- **Restaurar:** **Ajustes > Respaldo > Importar respaldo**, elige el archivo, escribe la contraseña y escoge:
  - **Reemplazar todo:** deja el dispositivo idéntico al respaldo.
  - **Combinar:** agrega lo que falte sin duplicar y, si un registro está en ambos lados, conserva la versión más reciente.
- La app te recuerda hacer respaldo según los días que elijas.

## 10. Pasar tus datos a otro dispositivo

1. En el dispositivo de origen, crea un respaldo (paso 9).
2. Pasa el archivo `.rtbk` al nuevo dispositivo (USB, cable, AirDrop o tu correo).
3. Instala Rotempo en el nuevo dispositivo (pasos 4 a 6) y crea un PIN, que puede ser distinto.
4. **Importar respaldo**, elige **Reemplazar todo** y escribe la contraseña del respaldo.

No hay sincronización automática; ver [FUTURE.md](FUTURE.md).

## 11. Solución de problemas comunes

| Problema | Qué hacer |
|---|---|
| No aparece "Instalar app" | Usa Edge o Chrome en Windows/Android, o Safari en iPhone (paso 6). La dirección debe ser HTTPS o `localhost`. Si ya está instalada, el botón no aparece. |
| `npm` no se reconoce | Cierra y vuelve a abrir PowerShell después de instalar Node.js. Si sigue, reinstala Node.js marcando "Add to PATH". |
| `npm install` muestra avisos de vulnerabilidad | Ver la nota sobre SheetJS en el README. No afectan el uso normal. |
| No veo la versión nueva | Abre la app con internet y pulsa **Actualizar** en el aviso. Si no aparece, cierra todas las ventanas de Rotempo y ábrela de nuevo. |
| "Contraseña incorrecta o archivo dañado" | La contraseña del respaldo distingue mayúsculas. Prueba de nuevo; si el archivo se descargó incompleto, crea otro respaldo. |
| Olvidé la contraseña del respaldo | No se puede recuperar. Crea un respaldo nuevo desde el dispositivo que tiene los datos. |
| El cronómetro siguió corriendo toda la noche | En **Trabajo**, el aviso de fin de jornada permite cortar la sesión a la hora de salida. También puedes editar la sesión en el detalle del trabajo. |
| "Almacenamiento persistente no concedido" | Instala la app y pulsa "Solicitar almacenamiento persistente" en Ajustes. Chrome suele concederlo a apps instaladas. |
| Queda poco espacio | En **Ajustes > Fotos**, baja el tamaño máximo o desactiva "Conservar también la foto original". Haz un respaldo y borra trabajos viejos que ya no necesites. |
| El dictado no aparece | Solo funciona si el navegador reconoce la voz dentro del dispositivo. Usa el micrófono del teclado del teléfono. |
| Access me pide iniciar sesión cada vez | En Cloudflare Zero Trust, sube la duración de la sesión de la aplicación. |
