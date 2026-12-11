# Portal de alumnos: puesta en marcha (gratis, con GitHub)

Son dos repositorios:

- **El sitio** (la web + el portal), publicado con GitHub Pages.
- **Los datos** (`clases-datos`): archivos JSON **cifrados**. Cada alumno tiene el suyo, que solo se abre con su contraseña. Tus datos de profe (`admin.json`) solo se abren con tu contraseña de profe.

## 1. Repo de datos

1. En GitHub: **New repository** → nombre `clases-datos` → **Public** → tildá **Add a README file** → Create.
   (Tiene que ser público para que los alumnos lo lean sin cuenta. Está todo cifrado.)

## 2. Token para que el panel pueda guardar

1. GitHub → tu foto → **Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token**.
2. Nombre: `portal-clases`. Expiración: la más larga que te deje (después lo renovás).
3. **Repository access → Only select repositories → `clases-datos`**.
4. **Permissions → Repository permissions → Contents → Read and write**. Nada más.
5. Generalo y copialo (empieza con `github_pat_`). Solo se muestra una vez.

## 3. Configurar

En `alumnos/config.js` poné tu usuario de GitHub en `DATA_OWNER`.

## 4. Publicar el sitio

1. **New repository** → por ejemplo `clases-musica` → **Public** → Create.
2. **Add file → Upload files** y arrastrá: `index.html`, `styles.css`, `script.js`, `profile.jpg` y la carpeta `alumnos`.
   **No subas `skills.md`**: tiene datos personales y quedaría público.
3. **Settings → Pages → Branch: main / (root) → Save**. En un par de minutos queda en
   `https://TU-USUARIO.github.io/clases-musica/`.

Si el repo se llama `TU-USUARIO.github.io`, la web queda directo en `https://TU-USUARIO.github.io/`.

## 5. Primer ingreso al panel

1. Entrá a `.../alumnos/admin.html`.
2. Pegá el token y elegí tu **contraseña de profe** (dos veces).
   **Guardala bien**: si la perdés, los datos no se pueden recuperar (están cifrados con ella).
3. En cualquier otro dispositivo (el celu, por ejemplo) entrás solo con la contraseña: el token queda guardado en el repo de datos (`acceso.json`), cifrado con ella. Por eso conviene que sea larga (12 caracteres o más).

## 6. Uso diario

- **+ Nuevo alumno** → usuario, nombre, contraseña (se genera sola) → Crear.
- Cargá clases, tareas, notas, cuotas y material (links de Drive o YouTube).
- Todo queda en borrador hasta que tocás **Publicar cambios**. Ahí se guarda en GitHub en un solo commit.
- **Copiar mensaje para WhatsApp** arma el mensaje con el link, el usuario y la contraseña para mandárselo al alumno.

## Cosas a tener en cuenta

- El material va como **link** (Drive con "Cualquier persona con el enlace", YouTube, etc.). No se suben archivos al repo.
- Cuando el alumno tilda una tarea, se guarda en su dispositivo. Vos no lo ves.
- Las contraseñas generadas (tipo `tambor-ceibo-lima-482`) son fuertes. Si ponés una a mano, que no sea corta.
- Cuando venza el token: generá uno nuevo y en el panel tocá "Cargar un token nuevo". Los demás dispositivos lo toman solos.

## Conectar el dominio musicarecoleta.ar

NIC Argentina registra el dominio, pero no maneja los registros DNS: hace falta un servicio de DNS (Cloudflare tiene plan gratis).

1. En Cloudflare: **agregar sitio** → `musicarecoleta.ar` → plan **Free**. Te da dos servidores de nombres.
2. En NIC Argentina (Trámites a Distancia / nic.ar): entrá al dominio → **Delegar** → cargá esos dos servidores.
3. En Cloudflare → **DNS**, con la nube en gris («Solo DNS»):
   - Cuatro registros **A** con nombre `@`: `185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153`.
   - Un registro **CNAME** con nombre `www` hacia `rafael-arrieta.github.io`.
4. Recién cuando eso responda: GitHub → repo del sitio → **Settings → Pages → Custom domain** → `musicarecoleta.ar` → Save, y después tildá **Enforce HTTPS**.

No cargues el dominio en GitHub antes del paso 3: la dirección vieja redirige a la nueva y la web quedaría sin abrir.

## Créditos

- Las digitaciones de guitarra y ukelele de la herramienta de acordes (`acordes-db.js`) salen de [chords-db](https://github.com/tombatossals/chords-db), con licencia MIT (la licencia va incluida al principio del archivo). La app las valida contra las notas de cada acorde y suma las formas de cejilla clásicas (forma de Mi y de La); cuando falta alguna (por ejemplo, ciertas inversiones), la calcula y le asigna los dedos.
