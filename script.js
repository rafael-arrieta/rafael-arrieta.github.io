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
    ".section__head, .card, .steps li, .mode, .about__photo, .about__text, .faq__list, .contact__text, .form"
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
