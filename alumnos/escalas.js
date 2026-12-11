// Escalas compartidas por Lectura y Tablatura: notas bien escritas y armadura de clave.

const ESC_LETRAS = ["C", "D", "E", "F", "G", "A", "B"];
const ESC_LATINO = ["Do", "Re", "Mi", "Fa", "Sol", "La", "Si"];
const ESC_PC = [0, 2, 4, 5, 7, 9, 11];

const ESCALAS = {
    todas: { nombre: "Todas las notas (cromático)" },
    mayor: { nombre: "Mayor", base: "mayor", grados: [0, 1, 2, 3, 4, 5, 6], st: [0, 2, 4, 5, 7, 9, 11] },
    menor: { nombre: "Menor natural", base: "menor", grados: [0, 1, 2, 3, 4, 5, 6], st: [0, 2, 3, 5, 7, 8, 10] },
    armonica: { nombre: "Menor armónica", base: "menor", grados: [0, 1, 2, 3, 4, 5, 6], st: [0, 2, 3, 5, 7, 8, 11] },
    pentaMayor: { nombre: "Pentatónica mayor", base: "mayor", grados: [0, 1, 2, 4, 5], st: [0, 2, 4, 7, 9] },
    pentaMenor: { nombre: "Pentatónica menor", base: "menor", grados: [0, 2, 3, 4, 6], st: [0, 3, 5, 7, 10] },
};

// Cómo se escribe la tónica según el modo, con las armaduras más usadas: [letra, alteración].
const TONICAS = {
    mayor: [[0, 0], [1, -1], [1, 0], [2, -1], [2, 0], [3, 0], [3, 1], [4, 0], [5, -1], [5, 0], [6, -1], [6, 0]],
    menor: [[0, 0], [0, 1], [1, 0], [2, -1], [2, 0], [3, 0], [3, 1], [4, 0], [4, 1], [5, 0], [6, -1], [6, 0]],
};

const altTxt = (alt, simbolos = false) => (alt > 0 ? (simbolos ? "♯" : "#") : alt < 0 ? (simbolos ? "♭" : "b") : "");

// Notas de la escala: [{ letra (0-6), alt, pc }], o null si son todas.
function escalaDeletreada(tonica, escala) {
    const e = ESCALAS[escala];
    if (!e || !e.st) return null;
    const [letraT] = TONICAS[e.base][tonica];
    return e.grados.map((g, i) => {
        const letra = (letraT + g) % 7;
        const pc = (tonica + e.st[i]) % 12;
        const alt = ((pc - ESC_PC[letra] + 18) % 12) - 6;
        return { letra, alt, pc };
    });
}

// Armadura: { letra: alteración } de la escala mayor o menor natural correspondiente.
function armaduraDe(tonica, escala) {
    const e = ESCALAS[escala];
    if (!e || !e.st) return {};
    const natural = escalaDeletreada(tonica, e.base === "mayor" ? "mayor" : "menor");
    const arm = {};
    for (const n of natural) if (n.alt) arm[n.letra] = n.alt;
    return arm;
}

function nombreTonica(tonica, escala, sistema) {
    const e = ESCALAS[escala];
    const [letra, alt] = TONICAS[e && e.base ? e.base : "mayor"][tonica];
    return (sistema === "americano" ? ESC_LETRAS : ESC_LATINO)[letra] + altTxt(alt);
}

function nombreEscala(tonica, escala, sistema = "latino") {
    if (escala === "todas" || !ESCALAS[escala]) return "";
    return `${nombreTonica(tonica, escala, sistema)} ${ESCALAS[escala].nombre.toLowerCase()}`;
}

// Llena los <select> de tónica y escala.
function llenarSelectEscala(selTonica, selEscala, cfg, alCambiar) {
    const pintarTonicas = () => {
        const actual = cfg.tonica;
        selTonica.replaceChildren(
            ...Array.from({ length: 12 }, (_, pc) => new Option(nombreTonica(pc, cfg.escala === "todas" ? "mayor" : cfg.escala, "latino"), pc))
        );
        selTonica.value = actual;
        selTonica.disabled = cfg.escala === "todas";
    };
    selEscala.replaceChildren(...Object.entries(ESCALAS).map(([k, e]) => new Option(e.nombre, k)));
    selEscala.value = cfg.escala;
    pintarTonicas();
    selTonica.addEventListener("change", (e) => {
        cfg.tonica = Number(e.target.value);
        alCambiar();
    });
    selEscala.addEventListener("change", (e) => {
        cfg.escala = e.target.value;
        pintarTonicas();
        alCambiar();
    });
}

if (typeof module !== "undefined") module.exports = { ESCALAS, escalaDeletreada, armaduraDe, nombreEscala };
