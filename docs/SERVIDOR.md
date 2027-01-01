# Rotempo en el servidor de la empresa, con sincronización automática

Para quien administra el servidor. Con esto, los trabajos de los técnicos le llegan solos al líder. Mientras nadie lo active en su teléfono, Rotempo funciona igual que siempre.

## Qué es

Un solo programa de Node.js (`server/rotempo-server.mjs`), sin dependencias ni base de datos. Hace dos cosas:

- Entrega la app (la carpeta `dist/`).
- Guarda en una carpeta los trabajos que manda cada técnico, y se los da al líder.

Cada trabajo viaja completo, con sus horas, fotos, cliente y mediciones, cada vez que cambia algo, también si sigue abierto.

## Qué hace falta

- **Node.js 22 o superior** en Windows o Linux.
- **Una dirección https propia y definitiva**, por ejemplo `https://rotempo.empresa.com`, con un certificado que los celulares acepten sin avisos. Sin https la app no abre. No la compartan con otras páginas: podrían leer los datos de la app.
- **Que la app esté en la raíz** de esa dirección, no en una subcarpeta.
- Espacio en disco para las fotos. Se guarda la última versión de cada trabajo de cada técnico, y nada se borra solo.

## Instalarlo

1. Copia el paquete `rotempo-servidor` al servidor. Trae `dist/`, `server/` y esta guía. También se puede armar desde el código con `npm ci` y `npm run build`.
2. Elige dónde se guardan los datos, fuera de la carpeta de la app, y arranca:

   **Linux**
   ```bash
   export ROTEMPO_DATA=/var/lib/rotempo
   node server/rotempo-server.mjs
   ```
   **Windows (PowerShell)**
   ```powershell
   $env:ROTEMPO_DATA = "D:\rotempo-datos"
   node server\rotempo-server.mjs
   ```
3. Pon https de una de estas dos formas:
   - **Con el servidor web que ya tengan** (IIS, nginx, Apache): que reenvíe la dirección a `http://127.0.0.1:8080`. Tiene que dejar pasar archivos de hasta 200 MB (en nginx, `client_max_body_size 200m;`) y el encabezado `Authorization`.
   - **Directo:** variables `TLS_CERT` y `TLS_KEY` con las rutas del certificado y su llave, `HOST=0.0.0.0` y `PORT=443`.
4. Déjalo como servicio, para que arranque con el equipo: `systemd` en Linux, o el Programador de tareas en Windows. Con un usuario sin permisos de administrador, y que solo ese usuario pueda leer la carpeta de datos.

| Variable | Para qué | Si no se pone |
| --- | --- | --- |
| `ROTEMPO_DATA` | Carpeta de los datos | `server/data` |
| `ROTEMPO_APP` | Carpeta de la app | `dist` |
| `ROTEMPO_LANG` | Idioma de los comandos (`en`, `es` o `it`), para que no lo pregunten | lo pregunta; en un script, inglés |
| `PORT` y `HOST` | Dónde escucha | `8080` y `127.0.0.1` |
| `TLS_CERT` y `TLS_KEY` | https directo | http, para usarlo detrás de otro servidor |

## Un código por teléfono

Con la misma `ROTEMPO_DATA` que usa el servidor. Lo más fácil es el menú (1.66):

```
node server/rotempo-server.mjs menu
```

Primero pregunta el idioma (inglés, español o italiano) y luego qué hacer: agregar, ver la lista, cambiar un nombre, cambiar de equipo o quitar. Al agregar pide el puesto, el equipo y el nombre, y muestra el código. También se puede todo en una línea:

```bash
node server/rotempo-server.mjs agregar Marco tecnico
node server/rotempo-server.mjs agregar Kevin lider
node server/rotempo-server.mjs lista
node server/rotempo-server.mjs renombrar Marco Junior
node server/rotempo-server.mjs quitar Marco
```

`agregar` muestra el código una sola vez; el servidor solo guarda su huella. Un técnico solo puede mandar lo suyo, y solo un líder puede leer. **Si se pierde un teléfono o alguien se va, usa `quitar`:** deja de entrar en ese momento, y lo que ya mandó se conserva. `renombrar` cambia el nombre sin dar otro código, y el aparato lo toma solo (1.66).

### Varios equipos

Si hay más de un líder, cada uno con sus técnicos, pon el nombre del equipo al final:

```bash
node server/rotempo-server.mjs agregar Kevin lider Norte
node server/rotempo-server.mjs agregar Ana tecnico Norte
node server/rotempo-server.mjs equipo Marco Norte
```

- Cada líder recibe solo lo de su equipo, y el servidor no le entrega lo de los demás. Un equipo puede tener más de un líder.
- `equipo` cambia a alguien que ya tenía código, sin darle otro. Lo que un técnico mandó antes se queda con el equipo anterior; lo que cambie desde ese momento va al nuevo.
- Los que no tienen equipo forman uno entre ellos, así que sin equipos todo sigue igual. Con `-` en lugar del nombre, alguien vuelve a quedar sin equipo.
- Para el gerente: `agregar Sara gerente`. Recibe lo de todos los equipos, y ve sus **Trabajos** divididos por equipo, con un botón para ver solo uno (1.67). Arriba salen los líderes, y al tocar uno, sus técnicos. Lo que cambie o borre ahí no les llega a los líderes.
- Cada aparato muestra su equipo en el botón **Actualizar**, y el nombre que le da el servidor en **Ajustes > Modo de trabajo** (1.66). Un cambio se ve al abrir la app o al tocar **Actualizar**.
- Un técnico puede ayudar a otro equipo (1.67): en su teléfono, **Mi tiempo > Ayudar a otro equipo**. Salen los equipos que hay aquí, con su líder. Ese trabajo les llega a los dos líderes y al gerente, señalado como ayuda. Si después lo marca para otro equipo, el que ya lo había recibido se queda con su copia.
- `lista` avisa si un equipo se quedó sin líder.

## Activarlo en cada teléfono

1. Abre Rotempo en la dirección nueva e instálala.
2. Si ese teléfono ya usaba Rotempo en otra dirección, sus datos no se pasan solos. Crea un respaldo **con fotos** en la app vieja e impórtalo en la nueva con **Reemplazar todo**.
3. En un aparato nuevo, los pasos iniciales preguntan cómo va a trabajar: elige **Sincronizado** y escribe su código. El nombre, el puesto y el equipo salen del servidor (1.66). Si ya usaba Rotempo ahí, ve a **Ajustes > Modo de trabajo**.

En el modo Sincronizado, quien usa el aparato no puede cambiar su nombre, puesto, equipo ni personal, ni borrar todo. Para cambiar el modo o el código hay que escribir el código que tiene ese aparato: guárdalo. Si se pierde, usa `quitar` y el aparato deja poner uno nuevo.

Conviene activar primero al líder, luego a un técnico, y probar con un trabajo antes de seguir con los demás.

## Cómo se comporta

- Manda y recibe con la app abierta. Cada cambio sale unos 15 a 30 segundos después, o en cuanto el técnico guarda el teléfono o cambia de app; el líder revisa cada 20 segundos y al abrir la app. El botón flotante **Actualizar** lo hace al momento.
- Mientras un técnico tiene la entrada marcada, el líder ve desde qué hora. Las horas se suman cuando marca salida o cambia algo.
- Si un técnico borra un trabajo que ya se había mandado, al líder le sale un aviso en **Trabajos**. Lo abre, elige **Conservar** o **Borrar**, y confirma. Si el técnico lo restaura, el aviso se quita solo.
- Sin conexión, el trabajo se queda en **Falta enviar** y sale cuando vuelve.
- Si alguien corrige un trabajo ya enviado, se manda otra vez y se une al mismo, sin repetir horas.
- Si llegan dos personas con el mismo nombre, el líder tiene que decir si son la misma. Hasta entonces ese trabajo no entra.
- Es de los técnicos al líder. Lo que cambia el líder no regresa solo: para eso sigue **Enviar avance al equipo**.
- **Sin internet**, en el mismo lugar, regresa a los archivos de siempre. Enviar e importar archivos sigue funcionando con la sincronización encendida.

## Cuidarlo

- **Respaldo:** copia la carpeta `ROTEMPO_DATA` todos los días y prueba que se pueda recuperar. Los trabajos se guardan ahí sin cifrar: usa un disco cifrado y limita quién entra.
- **Si el líder cambia de teléfono:** crea otro código de líder. El teléfono nuevo recibe otra vez lo que hay en el servidor, con sus fotos, también después de importar un respaldo sin fotos. Lo que el líder había hecho a mano viene de su respaldo.
- **Actualizar Rotempo:** cambia `dist/` y `server/` por los de la versión nueva y reinicia. Los teléfonos avisan que hay actualización. No hace falta tocar los datos.
