// Menú hamburguesa del portal (solo se ve en pantallas angostas; en compu queda la barra de siempre).
(() => {
    const nav = document.querySelector(".portal-nav");
    const acciones = document.querySelector(".portal-actions");
    if (!nav || !acciones) return;

    const DESCRIPCION = {
        "index.html": "Clases, cuota, tareas y material",
        "acordes.html": "Acordes al azar para practicar",
        "lectura.html": "Lectura de partitura",
        "tablatura.html": "Lectura de tablatura",
        "afinador.html": "Afinador cromático",
    };
    document.body.classList.add("con-menu");
    nav.id = nav.id || "portal-nav";
    nav.querySelectorAll("a").forEach((a) => {
        const desc = DESCRIPCION[a.getAttribute("href")];
        if (!desc || a.querySelector("small")) return;
        const titulo = document.createElement("span");
        titulo.textContent = a.textContent;
        const sub = document.createElement("small");
        sub.textContent = desc;
        a.replaceChildren(titulo, sub);
    });

    // "Salir" también adentro del menú
    const salir = document.getElementById("btn-salir");
    if (salir) {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "portal-nav__salir";
        b.textContent = "Salir del portal";
        b.addEventListener("click", () => salir.click());
        nav.append(b);
    }

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "menu-btn";
    btn.setAttribute("aria-controls", nav.id);
    btn.innerHTML = "<span></span><span></span><span></span>";
    acciones.append(btn);

    const poner = (abierto) => {
        document.body.classList.toggle("menu-abierto", abierto);
        btn.setAttribute("aria-expanded", String(abierto));
        btn.setAttribute("aria-label", abierto ? "Cerrar menú" : "Abrir menú");
    };
    poner(false);
    btn.addEventListener("click", (e) => {
        e.stopPropagation();
        poner(!document.body.classList.contains("menu-abierto"));
    });
    document.addEventListener("click", (e) => {
        if (!e.target.closest(".portal-nav")) poner(false);
    });
    document.addEventListener("keydown", (e) => e.key === "Escape" && poner(false));
    nav.addEventListener("click", (e) => e.target.closest("a") && poner(false));
})();
