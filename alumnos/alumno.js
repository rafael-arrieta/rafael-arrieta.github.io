const app = document.getElementById("app");
const acciones = document.getElementById("acciones");
const SESION = "portal-alumno";

// Si vino desde una herramienta (ej: acordes.html), vuelve ahí después de entrar.
const DESTINOS = ["acordes.html", "lectura.html", "tablatura.html", "afinador.html"];
const volver = new URLSearchParams(location.search).get("volver");
function irAlDestino() {
    if (DESTINOS.includes(volver)) {
        location.replace(volver);
        return true;
    }
    return false;
}

document.getElementById("btn-salir").addEventListener("click", () => {
    sessionStorage.removeItem(SESION);
    mostrarLogin();
});

async function iniciar() {
    if (!configurado) {
        mostrarLogin();
        app.querySelector(".login__card").prepend(avisoSinConfigurar());
        return;
    }
    // Si recarga la página en la misma pestaña, no le pedimos la contraseña de nuevo.
    const guardada = JSON.parse(sessionStorage.getItem(SESION) || "null");
    if (guardada) {
        app.replaceChildren(el("p", { class: "loading" }, "Cargando…"));
        const datos = await entrar(guardada.usuario, guardada.clave).catch(() => null);
        if (datos) return irAlDestino() || mostrarPanel(datos, guardada.id);
    }
    mostrarLogin();
}

// Busca el archivo del alumno y lo descifra con su contraseña.
async function entrar(usuario, clave) {
    const id = await idDeUsuario(usuario);
    const sobre = await leerJSON(`alumnos/${id}.json`);
    if (!sobre) return null;
    try {
        return { ...(await descifrar(sobre, clave)), id };
    } catch {
        return null;
    }
}

// ---------- Ingreso ----------
function mostrarLogin() {
    acciones.hidden = true;
    app.replaceChildren(document.getElementById("tpl-login").content.cloneNode(true));

    const form = document.getElementById("form-login");
    const error = document.getElementById("login-error");

    form.addEventListener("submit", async (e) => {
        e.preventDefault();
        if (!configurado) return;
        const datos = new FormData(form);
        const usuario = datos.get("usuario").trim().toLowerCase();
        const clave = datos.get("clave");
        const boton = form.querySelector("button");
        boton.disabled = true;
        boton.textContent = "Entrando…";
        error.hidden = true;

        let alumno = null;
        try {
            alumno = await entrar(usuario, clave);
            if (!alumno) error.textContent = "Usuario o contraseña incorrectos.";
        } catch {
            error.textContent = "No se pudo conectar. Revisá tu internet y probá de nuevo.";
        }

        if (!alumno) {
            error.hidden = false;
            boton.disabled = false;
            boton.textContent = "Entrar";
            return;
        }
        sessionStorage.setItem(SESION, JSON.stringify({ usuario, clave, id: alumno.id }));
        if (irAlDestino()) return;
        mostrarPanel(alumno, alumno.id);
    });
}

// ---------- Panel del alumno ----------
function mostrarPanel(a, id) {
    acciones.hidden = false;

    if (!a.activo) {
        app.replaceChildren(
            el("div", { class: "notice" }, "Tu cuenta está en pausa. Si querés retomar las clases, escribime por WhatsApp.")
        );
        return;
    }

    const ahora = new Date();
    const clases = (a.clases || [])
        .filter((c) => new Date(c.fecha) >= ahora)
        .sort((x, y) => x.fecha.localeCompare(y.fecha))
        .slice(0, 5);
    const nombre = (a.nombre || a.usuario).split(" ")[0];

    app.replaceChildren(
        el(
            "section",
            { class: "dash-head" },
            el("p", { class: "eyebrow" }, "Portal de alumnos"),
            el("h1", {}, `Hola, ${nombre}.`),
            el(
                "p",
                { class: "dash-head__meta" },
                [a.instrumento, a.dia_horario].filter(Boolean).join(" · ") || "Bienvenido a tu espacio."
            )
        ),
        el(
            "div",
            { class: "dash" },
            cajaClases(clases),
            cajaCuota(a.cuotas || []),
            cajaTareas(a.tareas || [], id),
            cajaMaterial(a.materiales || [], a.general || []),
            cajaNotas(a.notas || [])
        ),
        a.actualizado &&
            el("p", { class: "updated" }, `Actualizado el ${fmtDia.format(new Date(a.actualizado))}`)
    );
}

function caja(titulo, ...contenido) {
    return el("section", { class: "box" }, el("h2", { class: "box__title" }, titulo), ...contenido);
}

function cajaClases(clases) {
    if (!clases.length) return caja("Próximas clases", vacio("Todavía no hay clases agendadas."));
    const [primera, ...resto] = clases;
    return caja(
        "Próximas clases",
        el(
            "div",
            { class: "next" },
            el("span", { class: "next__label" }, "La próxima"),
            el("strong", { class: "next__date" }, mayuscula(fmtFecha.format(new Date(primera.fecha)))),
            primera.nota && el("p", { class: "next__note" }, primera.nota)
        ),
        resto.length > 0 &&
            el(
                "ul",
                { class: "list" },
                resto.map((c) =>
                    el("li", {}, el("span", {}, mayuscula(fmtFecha.format(new Date(c.fecha))), c.nota && el("small", {}, c.nota)))
                )
            )
    );
}

function cajaCuota(cuotas) {
    const actual = periodoActual();
    const ordenadas = [...cuotas].sort((x, y) => y.periodo.localeCompare(x.periodo));
    const delMes = ordenadas.find((c) => c.periodo === actual);
    const estado = delMes ? (delMes.pagado ? "ok" : "debe") : "sin";
    const textos = { ok: "Al día", debe: "Pendiente", sin: "Sin cargar" };
    const anteriores = ordenadas.filter((c) => c.periodo !== actual).slice(0, 5);

    return caja(
        "Cuota",
        el(
            "div",
            { class: "cuota-actual" },
            el("span", {}, nombreMes(actual)),
            el("strong", { class: `status status--${estado}` }, textos[estado])
        ),
        anteriores.length > 0 &&
            el(
                "ul",
                { class: "list list--compact" },
                anteriores.map((c) =>
                    el(
                        "li",
                        {},
                        el("span", {}, nombreMes(c.periodo)),
                        el("span", { class: `status status--${c.pagado ? "ok" : "debe"}` }, c.pagado ? "Pagado" : "Pendiente")
                    )
                )
            )
    );
}

// Las tareas que tilda el alumno se guardan en su dispositivo.
function cajaTareas(tareas, id) {
    if (!tareas.length) return caja("Para practicar", vacio("Por ahora no hay tareas. ¡A tocar lo que quieras!"));
    const clave = `tareas-hechas:${id}`;
    const hechas = new Set(JSON.parse(localStorage.getItem(clave) || "[]"));

    return caja(
        "Para practicar",
        el(
            "ul",
            { class: "checklist" },
            tareas.map((t) => {
                const hecha = t.hecha || hechas.has(t.id);
                const li = el(
                    "li",
                    { class: hecha ? "is-done" : "" },
                    el(
                        "label",
                        {},
                        el("input", {
                            type: "checkbox",
                            checked: hecha,
                            disabled: t.hecha,
                            onchange: (e) => {
                                if (e.target.checked) hechas.add(t.id);
                                else hechas.delete(t.id);
                                localStorage.setItem(clave, JSON.stringify([...hechas]));
                                li.classList.toggle("is-done", e.target.checked);
                            },
                        }),
                        el("span", {}, t.texto)
                    )
                );
                return li;
            })
        )
    );
}

function cajaMaterial(propios, general) {
    const todos = [
        ...propios.map((m) => ({ ...m, para: "Para vos" })),
        ...general.map((m) => ({ ...m, para: "Para todos" })),
    ];
    if (!todos.length) return caja("Material", vacio("Acá va a aparecer el material que te comparta."));
    return caja(
        "Material",
        el(
            "ul",
            { class: "files" },
            todos.map((m) =>
                el(
                    "li",
                    {},
                    el("span", { class: "file-icon file-icon--link" }, "↗"),
                    el("div", {}, el("strong", {}, m.titulo), el("small", {}, m.para)),
                    el(
                        "a",
                        {
                            class: "btn btn--small btn--ghost",
                            href: /^https?:\/\//i.test(m.url) ? m.url : "#",
                            target: "_blank",
                            rel: "noopener",
                        },
                        "Abrir"
                    )
                )
            )
        )
    );
}

function cajaNotas(notas) {
    if (!notas.length) return caja("Notas de la clase", vacio("Todavía no hay notas."));
    const ordenadas = [...notas].sort((x, y) => y.creado.localeCompare(x.creado)).slice(0, 5);
    return caja(
        "Notas de la clase",
        el(
            "ul",
            { class: "notes" },
            ordenadas.map((n) => el("li", {}, el("small", {}, fmtDia.format(new Date(n.creado))), el("p", {}, n.texto)))
        )
    );
}

iniciar();
