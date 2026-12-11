// Número de WhatsApp con código de país, sin + ni espacios
const WHATSAPP = "5491136379245";

// Menú en celular
const toggle = document.querySelector(".nav-toggle");
const nav = document.querySelector(".nav");

toggle.addEventListener("click", () => {
    const open = nav.classList.toggle("is-open");
    toggle.setAttribute("aria-expanded", open);
});

nav.querySelectorAll("a").forEach((link) =>
    link.addEventListener("click", () => {
        nav.classList.remove("is-open");
        toggle.setAttribute("aria-expanded", "false");
    })
);

// Borde del header al scrollear
const header = document.querySelector(".header");
window.addEventListener("scroll", () => {
    header.classList.toggle("is-scrolled", window.scrollY > 10);
});

// Aparición suave de las secciones
const revealables = document.querySelectorAll(
    ".section__head, .card, .demo, .apps li, .steps li, .mode, .about__photo, .about__text, .faq__list, .contact__text, .form"
);

if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver(
        (entries) => {
            entries.forEach((entry) => {
                if (entry.isIntersecting) {
                    entry.target.classList.add("is-visible");
                    observer.unobserve(entry.target);
                }
            });
        },
        { threshold: 0.15 }
    );

    revealables.forEach((el, i) => {
        el.classList.add("reveal");
        el.style.transitionDelay = `${(i % 3) * 90}ms`;
        observer.observe(el);
    });
}

// ---------- Demo de acordes ----------
// Trastes y dedos de la 6ª a la 1ª cuerda (-1 = no se toca, 0 = al aire).
const ACORDES_DEMO = {
    C: { nombre: "Do mayor", trastes: [-1, 3, 2, 0, 1, 0], dedos: [0, 3, 2, 0, 1, 0], pos: "Posición I" },
    G: { nombre: "Sol mayor", trastes: [3, 2, 0, 0, 0, 3], dedos: [2, 1, 0, 0, 0, 3], pos: "Posición II" },
    Am: { nombre: "La menor", trastes: [-1, 0, 2, 2, 1, 0], dedos: [0, 0, 2, 3, 1, 0], pos: "Posición I" },
    F: { nombre: "Fa mayor", trastes: [1, 3, 3, 2, 1, 1], dedos: [1, 3, 4, 2, 1, 1], pos: "Cejilla en el traste I", cejilla: true },
};
const CUERDAS = [40, 45, 50, 55, 59, 64]; // notas MIDI de Mi a mi

const demo = document.getElementById("demo");
let acordeDemo = "C";
let audio = null;

function diagramaDemo({ trastes, dedos, cejilla }) {
    const x = (i) => 44 + i * 34;
    const y = (f) => 40 + (f - 0.5) * 38;
    let s = "";
    for (let f = 0; f <= 4; f++) s += `<line class="${f ? "d-traste" : "d-cejuela"}" x1="${x(0)}" x2="${x(5)}" y1="${40 + f * 38}" y2="${40 + f * 38}"/>`;
    for (let i = 0; i < 6; i++) s += `<line class="d-cuerda" x1="${x(i)}" x2="${x(i)}" y1="40" y2="192"/>`;
    ["I", "II", "III", "IV"].forEach((r, k) => {
        s += `<text class="d-num${trastes.includes(k + 1) ? " is-usado" : ""}" x="24" y="${y(k + 1) + 5}" text-anchor="end">${r}</text>`;
    });
    if (cejilla) s += `<rect class="d-dedo" x="${x(0) - 14}" y="${y(1) - 14}" width="${5 * 34 + 28}" height="28" rx="14"/>`;
    const bajo = trastes.findIndex((f) => f >= 0);
    trastes.forEach((f, i) => {
        const b = i === bajo ? " es-bajo" : "";
        if (f < 0) s += `<text class="d-x" x="${x(i)}" y="27" text-anchor="middle">×</text>`;
        else if (f === 0) s += `<circle class="d-aire${b}" cx="${x(i)}" cy="21" r="8"/>`;
        else s += `<circle class="d-dedo${b}" cx="${x(i)}" cy="${y(f)}" r="14"/><text class="d-txt" x="${x(i)}" y="${y(f) + 4.5}" text-anchor="middle">${dedos[i]}</text>`;
    });
    return `<svg viewBox="0 0 236 200" aria-hidden="true">${s}</svg>`;
}

function mostrarDemo(clave) {
    acordeDemo = clave;
    const a = ACORDES_DEMO[clave];
    demo.querySelector(".demo__name").innerHTML = `<strong>${clave}</strong> ${a.nombre}`;
    demo.querySelector(".demo__diagram").innerHTML = diagramaDemo(a);
    demo.querySelector(".demo__pos").textContent = a.pos;
    demo.querySelectorAll(".demo__chords button").forEach((b) => b.setAttribute("aria-pressed", b.textContent === clave));
}

function sonarDemo() {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    if (!audio) {
        const ctx = new Audio();
        audio = { ctx, salida: null };
    }
    const { ctx } = audio;
    ctx.resume();
    const ahora = ctx.currentTime + 0.02;
    // Apaga el acorde anterior para que no se encimen.
    if (audio.salida) audio.salida.gain.setTargetAtTime(0, ahora, 0.03);
    const salida = (audio.salida = ctx.createGain());
    salida.connect(ctx.destination);
    let orden = 0;
    ACORDES_DEMO[acordeDemo].trastes.forEach((f, i) => {
        if (f < 0) return;
        const t = ahora + orden++ * 0.03;
        const o = ctx.createOscillator();
        const filtro = ctx.createBiquadFilter();
        const g = ctx.createGain();
        o.type = "sawtooth";
        o.frequency.value = 440 * Math.pow(2, (CUERDAS[i] + f - 69) / 12);
        filtro.type = "lowpass";
        filtro.frequency.setValueAtTime(3000, t);
        filtro.frequency.exponentialRampToValueAtTime(450, t + 1.8);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.06, t + 0.008);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 2);
        o.connect(filtro).connect(g).connect(salida);
        o.start(t);
        o.stop(t + 2.05);
    });
}

Object.keys(ACORDES_DEMO).forEach((clave) => {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = clave;
    b.setAttribute("aria-label", ACORDES_DEMO[clave].nombre);
    b.addEventListener("click", () => {
        mostrarDemo(clave);
        sonarDemo();
    });
    demo.querySelector(".demo__chords").append(b);
});
demo.querySelector(".demo__play").addEventListener("click", sonarDemo);
mostrarDemo(acordeDemo);

// Formulario → WhatsApp
document.getElementById("contact-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const data = new FormData(e.target);

    const instrumento = data.get("instrumento");
    let texto = `Hola! Soy ${data.get("nombre").trim()}. `;
    texto +=
        instrumento === "nose"
            ? "Quiero tomar clases pero todavía no sé de qué."
            : `Me interesan las clases de ${instrumento}.`;
    texto += `\nNivel: ${data.get("nivel")}.`;
    texto += `\nModalidad: ${data.get("modalidad")}.`;

    const mensaje = data.get("mensaje").trim();
    if (mensaje) texto += `\n\n${mensaje}`;

    window.open(`https://wa.me/${WHATSAPP}?text=${encodeURIComponent(texto)}`, "_blank");
});

document.getElementById("year").textContent = new Date().getFullYear();
