// Cosas compartidas entre el portal del alumno y el panel del profe.
const CFG = window.PORTAL_CONFIG;

const configurado = CFG && !CFG.DATA_OWNER.includes("TU-USUARIO");

// Crea elementos sin usar innerHTML con datos (evita inyección de HTML).
function el(tag, attrs = {}, ...hijos) {
    const nodo = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
        if (v === undefined || v === null || v === false) continue;
        if (k === "class") nodo.className = v;
        else if (k.startsWith("on")) nodo.addEventListener(k.slice(2), v);
        else if (k in nodo && typeof v !== "string") nodo[k] = v;
        else nodo.setAttribute(k, v === true ? "" : v);
    }
    for (const h of hijos.flat(Infinity)) {
        if (h === null || h === undefined || h === false) continue;
        nodo.append(h instanceof Node ? h : document.createTextNode(String(h)));
    }
    return nodo;
}

const fmtFecha = new Intl.DateTimeFormat("es-AR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
});

const fmtDia = new Intl.DateTimeFormat("es-AR", { day: "numeric", month: "short", year: "numeric" });

const fmtMes = new Intl.DateTimeFormat("es-AR", { month: "long", year: "numeric", timeZone: "UTC" });

function mayuscula(s) {
    return s.charAt(0).toUpperCase() + s.slice(1);
}

// "2026-12-01" → "Diciembre de 2026"
function nombreMes(periodo) {
    return mayuscula(fmtMes.format(new Date(periodo + "T00:00:00Z")));
}

function periodoActual() {
    const h = new Date();
    return `${h.getFullYear()}-${String(h.getMonth() + 1).padStart(2, "0")}-01`;
}

function vacio(texto) {
    return el("p", { class: "empty" }, texto);
}

function avisoSinConfigurar() {
    return el(
        "div",
        { class: "notice" },
        el("strong", {}, "Falta configurar el repo de datos."),
        " Completá tu usuario de GitHub en alumnos/config.js."
    );
}

function nuevoId() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}
