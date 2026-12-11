const raiz = document.getElementById("admin");
const acciones = document.getElementById("acciones");
const btnPublicar = document.getElementById("btn-publicar");
const estado = document.getElementById("estado");
const TOKEN_GUARDADO = "portal-admin-token";
// El token también va al repo de datos, cifrado con la contraseña del profe,
// para poder entrar desde cualquier dispositivo solo con la contraseña.
const ACCESO = "acceso.json";

let token = null;
let maestra = null; // contraseña del profe
let db = null; // { alumnos: [], general: [], publicados: [] }
let sucio = false;
let seleccion = null; // id de alumno, "todos", "nuevo"
const llaves = new Map(); // cache de llaves derivadas (el cálculo es lento a propósito)

// ---------- Utilidades ----------
let toastTimer;
function aviso(texto, error = false) {
    const t = document.getElementById("toast");
    t.textContent = texto;
    t.classList.toggle("toast--error", error);
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => (t.hidden = true), error ? 6000 : 3500);
}

function campo(etiqueta, input) {
    return el("label", {}, etiqueta, input);
}

function bloque(titulo, ...contenido) {
    return el("section", { class: "box" }, el("h2", { class: "box__title" }, titulo), ...contenido);
}

function botonBorrar(alConfirmar, pregunta = "¿Borrar esto?") {
    return el(
        "button",
        {
            type: "button",
            class: "icon-btn",
            title: "Borrar",
            "aria-label": "Borrar",
            onclick: () => {
                if (confirm(pregunta)) alConfirmar();
            },
        },
        "✕"
    );
}

async function copiar(texto, mensaje = "Copiado") {
    try {
        await navigator.clipboard.writeText(texto);
        aviso(mensaje);
    } catch {
        prompt("Copiá el texto:", texto);
    }
}

// Dirección de la carpeta del portal, sin importar si se entró como admin, admin.html o con parámetros.
function urlPortal() {
    return new URL("./", location.href).href;
}

// Cada cambio queda en memoria hasta que tocás "Publicar cambios".
function cambio(texto) {
    sucio = true;
    actualizarEstado();
    render();
    if (texto) aviso(texto);
}

function actualizarEstado() {
    btnPublicar.disabled = !sucio;
    estado.textContent = sucio ? "Cambios sin publicar" : "Todo publicado";
    estado.classList.toggle("is-dirty", sucio);
}

window.addEventListener("beforeunload", (e) => {
    if (sucio) e.preventDefault();
});

// ---------- Ingreso del profe ----------
function iniciar() {
    if (!configurado) {
        raiz.replaceChildren(avisoSinConfigurar());
        return;
    }
    mostrarIngreso();
}

async function mostrarIngreso(conToken = false) {
    acciones.hidden = true;
    raiz.classList.remove("admin");
    // Primero la copia del repo (siempre la más nueva); si no se puede leer, la de este dispositivo.
    let guardado = null;
    let delRepo = false;
    if (!conToken) {
        raiz.replaceChildren(el("p", { class: "loading" }, "Cargando…"));
        try {
            guardado = await leerJSON(ACCESO);
            delRepo = !!guardado;
        } catch {
            guardado = null;
        }
        if (!guardado) {
            const local = localStorage.getItem(TOKEN_GUARDADO);
            if (local) guardado = JSON.parse(local);
        }
    }
    const inToken = el("input", { type: "password", name: "token", required: true, autocomplete: "off" });
    const inClave = el("input", { type: "password", name: "clave", required: true, autocomplete: "current-password" });
    const inRepetir = el("input", { type: "password", name: "repetir", required: true, autocomplete: "new-password" });
    const error = el("p", { class: "form-error", hidden: true });

    const form = el(
        "form",
        {
            class: "form form--plain",
            onsubmit: async (e) => {
                e.preventDefault();
                const boton = form.querySelector("button[type=submit]");
                boton.disabled = true;
                boton.textContent = "Entrando…";
                error.hidden = true;
                try {
                    await ingresar(guardado, delRepo, inToken.value.trim(), inClave.value, inRepetir.value);
                } catch (err) {
                    error.textContent = err.message;
                    error.hidden = false;
                    boton.disabled = false;
                    boton.textContent = "Entrar";
                }
            },
        },
        !guardado &&
            el(
                "div",
                { class: "notice" },
                "Pegá tu token de GitHub. Se guarda cifrado con tu contraseña: después entrás desde cualquier dispositivo solo con la contraseña."
            ),
        !guardado && campo("Token de GitHub", inToken),
        campo("Contraseña del profe", inClave),
        !guardado && campo("Repetila", inRepetir),
        error,
        el("button", { class: "btn btn--full", type: "submit" }, "Entrar"),
        guardado &&
            el(
                "button",
                {
                    type: "button",
                    class: "link-btn",
                    onclick: () => mostrarIngreso(true),
                },
                "Cargar un token nuevo (por ejemplo, si venció)"
            )
    );

    raiz.replaceChildren(
        el(
            "section",
            { class: "login" },
            el(
                "div",
                { class: "login__card" },
                el("p", { class: "eyebrow" }, "Panel del profe"),
                el("h1", {}, "Hola, Rafael."),
                form
            )
        )
    );
}

async function ingresar(guardado, delRepo, tokenNuevo, clave, repetir) {
    if (guardado) {
        try {
            token = (await descifrar(guardado, clave)).token;
        } catch {
            throw new Error("Contraseña incorrecta.");
        }
    } else {
        if (clave !== repetir) throw new Error("Las contraseñas no coinciden.");
        if (clave.length < 8) throw new Error("Usá una contraseña de al menos 8 caracteres.");
        try {
            await verificarToken(tokenNuevo);
        } catch (e) {
            throw new Error(
                e.status === 401 ? "El token no es válido." : e.status === 404 ? "No encuentro el repo de datos con ese token." : e.message
            );
        }
        token = tokenNuevo;
    }

    let sobre;
    try {
        sobre = await leerJSON("admin.json", token);
    } catch (e) {
        token = null;
        if (/401/.test(e.message)) throw new Error("El token de GitHub venció o fue borrado. Tocá «Cargar un token nuevo».");
        throw e;
    }
    if (sobre) {
        try {
            db = await descifrar(sobre, clave);
        } catch {
            token = null;
            throw new Error("Esa contraseña no abre tus datos. Usá la misma que la primera vez.");
        }
    } else {
        db = { alumnos: [], general: [], publicados: [] };
    }

    const sobreToken = guardado || (await cifrar({ token }, clave));
    localStorage.setItem(TOKEN_GUARDADO, JSON.stringify(sobreToken));
    // Copia en el repo para los otros dispositivos (si falta o si cargaste un token nuevo).
    try {
        if (!delRepo) {
            await commitArchivos(token, { [ACCESO]: JSON.stringify(sobreToken) }, "Acceso del profe (token cifrado)");
        }
    } catch (e) {
        console.warn("No se pudo guardar el acceso para otros dispositivos", e);
    }
    maestra = clave;
    acciones.hidden = false;
    sucio = false;
    actualizarEstado();
    render();
}

document.getElementById("btn-salir").addEventListener("click", () => {
    if (sucio && !confirm("Hay cambios sin publicar. ¿Salir igual?")) return;
    token = maestra = db = null;
    sucio = false;
    llaves.clear();
    mostrarIngreso();
});

// ---------- Publicar ----------
async function llaveDe(id, clave) {
    const c = llaves.get(id);
    if (c && c.clave === clave) return c;
    const sal = bytesAlAzar(16);
    const nueva = { clave, sal, llave: await derivarLlave(clave, sal) };
    llaves.set(id, nueva);
    return nueva;
}

btnPublicar.addEventListener("click", publicar);

async function publicar() {
    btnPublicar.disabled = true;
    btnPublicar.textContent = "Publicando…";
    const anteriores = db.publicados || [];
    try {
        const archivos = {};
        const ids = [];
        const ahora = new Date().toISOString();

        for (const a of db.alumnos) {
            const archivoId = await idDeUsuario(a.usuario);
            ids.push(archivoId);
            const { clave, ...resto } = a;
            const datos = { ...resto, general: db.general, actualizado: ahora };
            const k = await llaveDe(a.id, clave);
            archivos[`alumnos/${archivoId}.json`] = JSON.stringify(await cifrarConLlave(datos, k.llave, k.sal));
        }
        for (const viejo of anteriores) {
            if (!ids.includes(viejo)) archivos[`alumnos/${viejo}.json`] = null;
        }

        db.publicados = ids;
        const km = await llaveDe("__profe", maestra);
        archivos["admin.json"] = JSON.stringify(await cifrarConLlave(db, km.llave, km.sal));

        await commitArchivos(token, archivos, `Portal: actualización ${new Date().toLocaleString("es-AR")}`);
        sucio = false;
        aviso("Publicado. Los alumnos ya lo pueden ver.");
    } catch (e) {
        db.publicados = anteriores;
        console.error(e);
        aviso("No se pudo publicar: " + e.message, true);
    }
    btnPublicar.textContent = "Publicar cambios";
    actualizarEstado();
}

// ---------- Pantalla principal ----------
function render() {
    raiz.classList.add("admin");
    raiz.replaceChildren(el("aside", { class: "admin__side" }, menu()), el("div", { class: "admin__main" }, detalle()));
}

function menu() {
    const item = (id, titulo, sub, extra = "") =>
        el(
            "button",
            {
                type: "button",
                class: `side-item ${seleccion === id ? "is-active" : ""} ${extra}`,
                onclick: () => {
                    seleccion = id;
                    render();
                },
            },
            el("strong", {}, titulo),
            sub && el("small", {}, sub)
        );

    const ordenados = [...db.alumnos].sort((x, y) => (x.nombre || x.usuario).localeCompare(y.nombre || y.usuario));
    return [
        el("p", { class: "eyebrow" }, `Alumnos (${db.alumnos.length})`),
        ordenados.length
            ? ordenados.map((a) =>
                  item(
                      a.id,
                      a.nombre || a.usuario,
                      [a.instrumento, a.activo ? "" : "en pausa"].filter(Boolean).join(" · "),
                      a.activo ? "" : "is-paused"
                  )
              )
            : vacio("Todavía no hay alumnos."),
        el("hr"),
        item("nuevo", "+ Nuevo alumno", "Crear usuario y contraseña"),
        item("todos", "Material para todos", "Lo ven todos los alumnos"),
    ];
}

function detalle() {
    if (seleccion === "nuevo") return formNuevo();
    if (seleccion === "todos") return bloqueMaterial(db.general, "Material para todos los alumnos");
    const a = db.alumnos.find((x) => x.id === seleccion);
    if (!a) {
        return el(
            "div",
            { class: "admin__empty" },
            el("h1", {}, db.alumnos.length ? "Elegí un alumno" : "Empecemos"),
            el(
                "p",
                {},
                db.alumnos.length
                    ? "A la izquierda están todos. Cuando termines de cargar cosas, tocá «Publicar cambios»."
                    : "Creá tu primer alumno con «+ Nuevo alumno»."
            )
        );
    }
    return el(
        "div",
        {},
        el(
            "div",
            { class: "dash-head" },
            el("p", { class: "eyebrow" }, "Alumno"),
            el("h1", {}, a.nombre || a.usuario),
            el("p", { class: "dash-head__meta" }, `Usuario: ${a.usuario}`)
        ),
        el(
            "div",
            { class: "dash" },
            bloqueDatos(a),
            bloqueAcceso(a),
            bloqueCuotas(a),
            bloqueClases(a),
            bloqueTareas(a),
            bloqueNotas(a),
            bloqueMaterial(a.materiales, "Material")
        )
    );
}

// ---------- Alta ----------
function formNuevo() {
    const usuario = el("input", { type: "text", required: true, placeholder: "juanperez", autocapitalize: "none" });
    const nombre = el("input", { type: "text", required: true, placeholder: "Juan Pérez" });
    const instrumento = el("input", { type: "text", placeholder: "Guitarra, piano…" });
    const clave = el("input", { type: "text", required: true, value: generarClave() });

    return bloque(
        "Nuevo alumno",
        el(
            "form",
            {
                class: "form form--plain",
                onsubmit: (e) => {
                    e.preventDefault();
                    const u = usuario.value.trim().toLowerCase();
                    if (!/^[a-z0-9._-]{3,30}$/.test(u)) {
                        return aviso("El usuario va en minúsculas, sin espacios ni acentos (3 a 30 caracteres).", true);
                    }
                    if (db.alumnos.some((x) => x.usuario === u)) return aviso("Ya existe un alumno con ese usuario.", true);
                    if (clave.value.length < 8) return aviso("La contraseña tiene que tener al menos 8 caracteres.", true);

                    const id = nuevoId();
                    db.alumnos.push({
                        id,
                        usuario: u,
                        clave: clave.value,
                        nombre: nombre.value.trim(),
                        instrumento: instrumento.value.trim(),
                        dia_horario: "",
                        activo: true,
                        clases: [],
                        tareas: [],
                        notas: [],
                        materiales: [],
                        cuotas: [],
                    });
                    seleccion = id;
                    cambio("Alumno creado. Acordate de publicar.");
                },
            },
            el("div", { class: "row" }, campo("Usuario (para entrar)", usuario), campo("Nombre y apellido", nombre)),
            el("div", { class: "row" }, campo("Instrumento", instrumento), campo("Contraseña", clave)),
            el(
                "div",
                { class: "form-actions" },
                el("button", { class: "btn btn--small" }, "Crear alumno"),
                el(
                    "button",
                    { type: "button", class: "btn btn--small btn--ghost", onclick: () => (clave.value = generarClave()) },
                    "Otra contraseña"
                )
            )
        ),
        el(
            "p",
            { class: "help-text" },
            "El usuario no se puede cambiar después. La contraseña sí, desde la ficha del alumno."
        )
    );
}

// ---------- Datos ----------
function bloqueDatos(a) {
    const nombre = el("input", { type: "text", value: a.nombre || "" });
    const instrumento = el("input", { type: "text", value: a.instrumento || "", placeholder: "Guitarra, piano…" });
    const horario = el("input", { type: "text", value: a.dia_horario || "", placeholder: "Martes 19 h" });
    const activo = el("input", { type: "checkbox", checked: a.activo });

    return bloque(
        "Datos",
        el(
            "form",
            {
                class: "form form--plain",
                onsubmit: (e) => {
                    e.preventDefault();
                    Object.assign(a, {
                        nombre: nombre.value.trim(),
                        instrumento: instrumento.value.trim(),
                        dia_horario: horario.value.trim(),
                        activo: activo.checked,
                    });
                    cambio("Datos guardados");
                },
            },
            campo("Nombre y apellido", nombre),
            el("div", { class: "row" }, campo("Instrumento", instrumento), campo("Día y horario", horario)),
            el("label", { class: "check" }, activo, el("span", {}, "Cuenta activa")),
            el("button", { class: "btn btn--small" }, "Guardar")
        )
    );
}

// ---------- Acceso ----------
function bloqueAcceso(a) {
    const mensaje = () =>
        `Hola ${(a.nombre || "").split(" ")[0]}! Ya tenés acceso al portal de alumnos:\n${urlPortal()}\n\nUsuario: ${a.usuario}\nContraseña: ${a.clave}`;

    return bloque(
        "Acceso",
        el(
            "dl",
            { class: "access" },
            el("dt", {}, "Usuario"),
            el("dd", {}, el("code", {}, a.usuario)),
            el("dt", {}, "Contraseña"),
            el("dd", {}, el("code", {}, a.clave))
        ),
        el(
            "div",
            { class: "form-actions form-actions--wrap" },
            el("button", { type: "button", class: "btn btn--small", onclick: () => copiar(mensaje(), "Mensaje copiado. Pegalo en WhatsApp.") }, "Copiar mensaje para WhatsApp"),
            el(
                "button",
                {
                    type: "button",
                    class: "btn btn--small btn--ghost",
                    onclick: () => {
                        if (!confirm("¿Generar una contraseña nueva? La anterior deja de funcionar cuando publiques.")) return;
                        a.clave = generarClave();
                        cambio("Contraseña nueva generada");
                    },
                },
                "Nueva contraseña"
            )
        ),
        el(
            "button",
            {
                type: "button",
                class: "link-btn link-btn--danger",
                onclick: () => {
                    if (!confirm(`¿Borrar a ${a.nombre || a.usuario} y todos sus datos? No se puede deshacer.`)) return;
                    db.alumnos = db.alumnos.filter((x) => x.id !== a.id);
                    seleccion = null;
                    cambio("Alumno borrado");
                },
            },
            "Borrar alumno"
        )
    );
}

// ---------- Cuotas ----------
function bloqueCuotas(a) {
    const mes = el("input", { type: "month", value: periodoActual().slice(0, 7), required: true });
    const monto = el("input", { type: "number", min: "0", step: "1", placeholder: "Opcional" });
    const pagado = el("input", { type: "checkbox", checked: true });
    const cuotas = [...a.cuotas].sort((x, y) => y.periodo.localeCompare(x.periodo)).slice(0, 12);

    return bloque(
        "Cuotas",
        el(
            "form",
            {
                class: "form form--plain",
                onsubmit: (e) => {
                    e.preventDefault();
                    const periodo = mes.value + "-01";
                    a.cuotas = a.cuotas.filter((c) => c.periodo !== periodo);
                    a.cuotas.push({ periodo, pagado: pagado.checked, monto: monto.value === "" ? null : Number(monto.value) });
                    cambio("Cuota guardada");
                },
            },
            el("div", { class: "row" }, campo("Mes", mes), campo("Monto", monto)),
            el(
                "div",
                { class: "form-actions" },
                el("label", { class: "check" }, pagado, el("span", {}, "Pagado")),
                el("button", { class: "btn btn--small" }, "Guardar")
            )
        ),
        el(
            "ul",
            { class: "list" },
            cuotas.length
                ? cuotas.map((c) =>
                      el(
                          "li",
                          {},
                          el(
                              "span",
                              {},
                              nombreMes(c.periodo),
                              c.monto != null && el("small", {}, `$ ${Number(c.monto).toLocaleString("es-AR")}`)
                          ),
                          el(
                              "button",
                              {
                                  type: "button",
                                  class: `status status--${c.pagado ? "ok" : "debe"} status--btn`,
                                  title: "Cambiar estado",
                                  onclick: () => {
                                      c.pagado = !c.pagado;
                                      cambio();
                                  },
                              },
                              c.pagado ? "Pagado" : "Pendiente"
                          ),
                          botonBorrar(() => {
                              a.cuotas = a.cuotas.filter((x) => x !== c);
                              cambio();
                          })
                      )
                  )
                : vacio("Sin cuotas cargadas.")
        )
    );
}

// ---------- Clases ----------
function bloqueClases(a) {
    const fecha = el("input", { type: "datetime-local", required: true });
    const nota = el("input", { type: "text", placeholder: "Opcional: ej. traé la eléctrica" });
    const repetir = el("input", { type: "checkbox" });
    const desde = Date.now() - 14 * 864e5;
    const ahora = new Date();
    const clases = a.clases.filter((c) => new Date(c.fecha) >= desde).sort((x, y) => x.fecha.localeCompare(y.fecha));

    return bloque(
        "Clases",
        el(
            "form",
            {
                class: "form form--plain",
                onsubmit: (e) => {
                    e.preventDefault();
                    const base = new Date(fecha.value);
                    const veces = repetir.checked ? 4 : 1;
                    for (let i = 0; i < veces; i++) {
                        const f = new Date(base);
                        f.setDate(f.getDate() + 7 * i);
                        a.clases.push({ id: nuevoId(), fecha: f.toISOString(), nota: nota.value.trim() || null });
                    }
                    cambio(veces > 1 ? "4 clases agendadas" : "Clase agendada");
                },
            },
            el("div", { class: "row" }, campo("Día y hora", fecha), campo("Nota", nota)),
            el(
                "div",
                { class: "form-actions" },
                el("label", { class: "check" }, repetir, el("span", {}, "Repetir 4 semanas")),
                el("button", { class: "btn btn--small" }, "Agendar")
            )
        ),
        el(
            "ul",
            { class: "list" },
            clases.length
                ? clases.map((c) =>
                      el(
                          "li",
                          { class: new Date(c.fecha) < ahora ? "is-past" : "" },
                          el("span", {}, mayuscula(fmtFecha.format(new Date(c.fecha))), c.nota && el("small", {}, c.nota)),
                          botonBorrar(() => {
                              a.clases = a.clases.filter((x) => x.id !== c.id);
                              cambio();
                          })
                      )
                  )
                : vacio("No hay clases agendadas.")
        )
    );
}

// ---------- Tareas ----------
function bloqueTareas(a) {
    const texto = el("input", { type: "text", required: true, placeholder: "Ej: escala de La menor a 80 bpm" });

    return bloque(
        "Para practicar",
        el(
            "form",
            {
                class: "form form--plain form--inline",
                onsubmit: (e) => {
                    e.preventDefault();
                    a.tareas.unshift({ id: nuevoId(), texto: texto.value.trim(), hecha: false });
                    cambio("Tarea agregada");
                },
            },
            campo("Nueva tarea", texto),
            el("button", { class: "btn btn--small" }, "Agregar")
        ),
        el(
            "ul",
            { class: "checklist" },
            a.tareas.length
                ? a.tareas.map((t) =>
                      el(
                          "li",
                          { class: t.hecha ? "is-done" : "" },
                          el(
                              "label",
                              {},
                              el("input", {
                                  type: "checkbox",
                                  checked: t.hecha,
                                  onchange: (e) => {
                                      t.hecha = e.target.checked;
                                      cambio();
                                  },
                              }),
                              el("span", {}, t.texto)
                          ),
                          botonBorrar(() => {
                              a.tareas = a.tareas.filter((x) => x.id !== t.id);
                              cambio();
                          })
                      )
                  )
                : vacio("Sin tareas.")
        )
    );
}

// ---------- Notas ----------
function bloqueNotas(a) {
    const texto = el("textarea", { rows: 3, required: true, placeholder: "Cómo viene, qué trabajamos hoy, qué sigue…" });
    const notas = [...a.notas].sort((x, y) => y.creado.localeCompare(x.creado));

    return bloque(
        "Notas de la clase",
        el(
            "form",
            {
                class: "form form--plain",
                onsubmit: (e) => {
                    e.preventDefault();
                    a.notas.push({ id: nuevoId(), texto: texto.value.trim(), creado: new Date().toISOString() });
                    cambio("Nota guardada");
                },
            },
            campo("Nueva nota (el alumno la ve)", texto),
            el("button", { class: "btn btn--small" }, "Guardar nota")
        ),
        el(
            "ul",
            { class: "notes" },
            notas.length
                ? notas.map((n) =>
                      el(
                          "li",
                          {},
                          el(
                              "div",
                              { class: "notes__head" },
                              el("small", {}, fmtDia.format(new Date(n.creado))),
                              botonBorrar(() => {
                                  a.notas = a.notas.filter((x) => x.id !== n.id);
                                  cambio();
                              })
                          ),
                          el("p", {}, n.texto)
                      )
                  )
                : vacio("Sin notas.")
        )
    );
}

// ---------- Material (links) ----------
function bloqueMaterial(lista, titulo) {
    const nombre = el("input", { type: "text", required: true, placeholder: "Ej: Zamba de mi esperanza (cifrado)" });
    const url = el("input", { type: "url", required: true, placeholder: "https://drive.google.com/…" });

    return bloque(
        titulo,
        el(
            "form",
            {
                class: "form form--plain",
                onsubmit: (e) => {
                    e.preventDefault();
                    if (!/^https?:\/\//i.test(url.value.trim())) return aviso("El link tiene que empezar con https://", true);
                    lista.unshift({ id: nuevoId(), titulo: nombre.value.trim(), url: url.value.trim() });
                    cambio("Material agregado");
                },
            },
            el("div", { class: "row" }, campo("Título", nombre), campo("Link", url)),
            el("button", { class: "btn btn--small" }, "Agregar material")
        ),
        el(
            "p",
            { class: "help-text" },
            "Subí el archivo a Google Drive (o YouTube), compartilo como «Cualquier persona con el enlace» y pegá el link acá."
        ),
        el(
            "ul",
            { class: "files" },
            lista.length
                ? lista.map((m) =>
                      el(
                          "li",
                          {},
                          el("span", { class: "file-icon file-icon--link" }, "↗"),
                          el("div", {}, el("strong", {}, m.titulo), el("small", {}, m.url)),
                          botonBorrar(() => {
                              const i = lista.indexOf(m);
                              if (i >= 0) lista.splice(i, 1);
                              cambio();
                          }, `¿Borrar "${m.titulo}"?`)
                      )
                  )
                : vacio("Sin material.")
        )
    );
}

iniciar();
