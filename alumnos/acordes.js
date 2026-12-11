// =====================================================================
// Acordes al azar · guitarra, piano y ukelele
// =====================================================================

// ---------- Notas y nombres ----------
const LETRAS = ["C", "D", "E", "F", "G", "A", "B"];
const LETRAS_LATINO = ["Do", "Re", "Mi", "Fa", "Sol", "La", "Si"];
const PC_NATURAL = [0, 2, 4, 5, 7, 9, 11];

// Nota = { letra: 0..6, pc: 0..11 }. Así se escribe bien (Eb y no D#, según corresponda).
function nombreNota(n, cifrado) {
    const alt = ((n.pc - PC_NATURAL[n.letra] + 18) % 12) - 6; // -2..2
    const signos = { "-2": "bb", "-1": "b", 0: "", 1: "#", 2: "x" }[alt] ?? "";
    return (cifrado === "latino" ? LETRAS_LATINO : LETRAS)[n.letra] + signos;
}

function nota(letra, pc) {
    return { letra: ((letra % 7) + 7) % 7, pc: ((pc % 12) + 12) % 12 };
}

// ---------- Tipos de acorde ----------
// [semitonos desde la fundamental, función]
const T = (...pares) => pares.map(([s, f]) => ({ s, f }));
const TIPOS = {
    M: { sufijo: "", nombre: "Mayor", grupo: "Tríadas", tonos: T([0, "1"], [4, "3"], [7, "5"]) },
    m: { sufijo: "m", nombre: "Menor", grupo: "Tríadas", tonos: T([0, "1"], [3, "3"], [7, "5"]) },
    dim: { sufijo: "dim", nombre: "Disminuido", grupo: "Tríadas", tonos: T([0, "1"], [3, "3"], [6, "5"]) },
    aug: { sufijo: "aug", nombre: "Aumentado", grupo: "Tríadas", tonos: T([0, "1"], [4, "3"], [8, "5"]) },

    sus2: { sufijo: "sus2", nombre: "sus2", grupo: "Suspendidos", tonos: T([0, "1"], [2, "2"], [7, "5"]) },
    sus4: { sufijo: "sus4", nombre: "sus4", grupo: "Suspendidos", tonos: T([0, "1"], [5, "4"], [7, "5"]) },
    "7sus4": { sufijo: "7sus4", nombre: "7sus4", grupo: "Suspendidos", tonos: T([0, "1"], [5, "4"], [7, "5"], [10, "7"]) },

    6: { sufijo: "6", nombre: "6", grupo: "Sextas y add", tonos: T([0, "1"], [4, "3"], [7, "5"], [9, "6"]) },
    m6: { sufijo: "m6", nombre: "m6", grupo: "Sextas y add", tonos: T([0, "1"], [3, "3"], [7, "5"], [9, "6"]) },
    add9: { sufijo: "add9", nombre: "add9", grupo: "Sextas y add", tonos: T([0, "1"], [4, "3"], [7, "5"], [14, "9"]) },
    madd9: { sufijo: "m(add9)", nombre: "m(add9)", grupo: "Sextas y add", tonos: T([0, "1"], [3, "3"], [7, "5"], [14, "9"]) },

    7: { sufijo: "7", nombre: "7", grupo: "Séptimas", tonos: T([0, "1"], [4, "3"], [7, "5"], [10, "7"]) },
    maj7: { sufijo: "maj7", nombre: "maj7", grupo: "Séptimas", tonos: T([0, "1"], [4, "3"], [7, "5"], [11, "7"]) },
    m7: { sufijo: "m7", nombre: "m7", grupo: "Séptimas", tonos: T([0, "1"], [3, "3"], [7, "5"], [10, "7"]) },
    m7b5: { sufijo: "m7(b5)", nombre: "m7(b5)", grupo: "Séptimas", tonos: T([0, "1"], [3, "3"], [6, "5"], [10, "7"]) },
    dim7: { sufijo: "dim7", nombre: "dim7", grupo: "Séptimas", tonos: T([0, "1"], [3, "3"], [6, "5"], [9, "7"]) },

    9: { sufijo: "9", nombre: "9", grupo: "Novenas", tonos: T([0, "1"], [4, "3"], [7, "5"], [10, "7"], [14, "9"]) },
    maj9: { sufijo: "maj9", nombre: "maj9", grupo: "Novenas", tonos: T([0, "1"], [4, "3"], [7, "5"], [11, "7"], [14, "9"]) },
    m9: { sufijo: "m9", nombre: "m9", grupo: "Novenas", tonos: T([0, "1"], [3, "3"], [7, "5"], [10, "7"], [14, "9"]) },

    11: { sufijo: "11", nombre: "11", grupo: "Oncenas", tonos: T([0, "1"], [7, "5"], [10, "7"], [14, "9"], [17, "11"]) },
    m11: { sufijo: "m11", nombre: "m11", grupo: "Oncenas", tonos: T([0, "1"], [3, "3"], [7, "5"], [10, "7"], [14, "9"], [17, "11"]) },

    13: { sufijo: "13", nombre: "13", grupo: "Trecenas", tonos: T([0, "1"], [4, "3"], [7, "5"], [10, "7"], [14, "9"], [21, "13"]) },
    maj13: { sufijo: "maj13", nombre: "maj13", grupo: "Trecenas", tonos: T([0, "1"], [4, "3"], [7, "5"], [11, "7"], [14, "9"], [21, "13"]) },
    m13: { sufijo: "m13", nombre: "m13", grupo: "Trecenas", tonos: T([0, "1"], [3, "3"], [7, "5"], [10, "7"], [14, "9"], [21, "13"]) },
};

// Orden para mostrar (las claves numéricas de un objeto JS se reordenan solas).
const ORDEN_TIPOS = ["M", "m", "dim", "aug", "sus2", "sus4", "7sus4", "6", "m6", "add9", "madd9", "7", "maj7", "m7", "m7b5", "dim7", "9", "maj9", "m9", "11", "m11", "13", "maj13", "m13"];

const PRESETS = {
    triadas: ["M", "m", "dim", "aug"],
    septimas: ["M", "m", "dim", "7", "maj7", "m7", "m7b5"],
    jazz: ["7", "maj7", "m7", "m7b5", "9", "maj9", "m9", "11", "m11", "13", "maj13", "m13"],
    todos: ORDEN_TIPOS,
};

// Cuántas letras se corre cada función (para escribir bien las notas).
const PASO_LETRA = { 1: 0, 2: 1, 3: 2, 4: 3, 5: 4, 6: 5, 7: 6, 9: 1, 11: 3, 13: 5 };
const BASICAS = ["1", "2", "3", "4", "5", "6", "7"]; // las que pueden ir al bajo

// Nombre del intervalo para mostrar en el diagrama: b3, 5, b7, 9…
function etiquetaIntervalo(t) {
    const s = t.s % 12;
    const base = { 1: 0, 2: 2, 3: 4, 4: 5, 5: 7, 6: 9, 7: 11, 9: 2, 11: 5, 13: 9 }[t.f];
    const dif = s - base;
    if (t.f === "1") return "R";
    return (dif === -2 ? "bb" : dif === -1 ? "b" : dif === 1 ? "#" : "") + t.f;
}

// ---------- Escalas ----------
const ESCALAS = {
    mayor: { pasos: [0, 2, 4, 5, 7, 9, 11], grados: ["I", "II", "III", "IV", "V", "VI", "VII"] },
    menor: { pasos: [0, 2, 3, 5, 7, 8, 10], grados: ["I", "II", "III", "IV", "V", "VI", "VII"] },
    armonica: { pasos: [0, 2, 3, 5, 7, 8, 11], grados: ["I", "II", "III", "IV", "V", "VI", "VII"] },
};

const TONICAS_MAYOR = [[0, 0], [1, 1], [1, 2], [2, 3], [2, 4], [3, 5], [3, 6], [4, 7], [5, 8], [5, 9], [6, 10], [6, 11]];
const TONICAS_MENOR = [[0, 0], [0, 1], [1, 2], [2, 3], [2, 4], [3, 5], [3, 6], [4, 7], [4, 8], [5, 9], [6, 10], [6, 11]];
const RAICES_CROMATICAS = [[0, 0], [1, 1], [1, 2], [2, 3], [2, 4], [3, 5], [3, 6], [4, 7], [5, 8], [5, 9], [6, 10], [6, 11]];

// ---------- Instrumentos ----------
const INSTRUMENTOS = {
    guitarra: { afinacion: [40, 45, 50, 55, 59, 64], maxTraste: 15, minCuerdas: 3, mudasInternas: 1, maxInv: 3 },
    ukelele: { afinacion: [67, 60, 64, 69], maxTraste: 12, minCuerdas: 4, mudasInternas: 0, maxInv: 2 },
    piano: { maxInv: 3 },
};

const NOMBRES_INV = ["Posición fundamental", "1ª inversión", "2ª inversión", "3ª inversión"];

// ---------- Construcción del acorde ----------
// raiz = nota, tipo = clave de TIPOS, inv = número de inversión
function construir(raiz, tipo, inv) {
    const def = TIPOS[tipo];
    const tonos = def.tonos.map((t) => ({
        ...t,
        nota: nota(raiz.letra + PASO_LETRA[t.f], raiz.pc + t.s),
    }));
    const n = tonos.length;
    const tieneExt = tonos.some((t) => t.f === "11" || t.f === "13");
    for (const t of tonos) {
        // En instrumentos de cuerda se pueden omitir: la 5ª justa en acordes de 4+ notas, la 9ª si hay 11ª o 13ª.
        t.opcional = (t.f === "5" && t.s === 7 && n >= 4) || (t.f === "9" && tieneExt);
    }
    const basicas = tonos.filter((t) => BASICAS.includes(t.f));
    const bajo = basicas[Math.min(inv, basicas.length - 1)];
    return { raiz, tipo, inv, invMD: 0, tonos, basicas, bajo, maxInv: basicas.length - 1 };
}

function simbolo(ac, cifrado) {
    if (!ac) return "—";
    const r = nombreNota(ac.raiz, cifrado);
    const s = r + TIPOS[ac.tipo].sufijo;
    return ac.inv > 0 ? `${s}/${nombreNota(ac.bajo.nota, cifrado)}` : s;
}

// ---------- Digitaciones (guitarra y ukelele) ----------

// Asigna dedos (1 índice … 4 meñique) a una digitación y detecta la cejilla.
// Devuelve { dedos, cejillas } o null si no se puede pisar con una mano.
function digitar(trastes) {
    const dedos = trastes.map((f) => (f > 0 ? null : 0));
    const pis = trastes.map((f, i) => ({ f, i })).filter((x) => x.f > 0);
    if (!pis.length) return { dedos, cejillas: [] };
    const min = Math.min(...pis.map((x) => x.f));
    const orden = (lista) => [...lista].sort((a, b) => a.f - b.f || a.i - b.i);

    // Reparte dedos desde `primero`, respetando un dedo por traste cuando se puede.
    const repartir = (lista, primero, base) => {
        let d = primero - 1;
        for (const x of orden(lista)) {
            d = Math.max(d + 1, Math.min(4, x.f - base + 1));
            if (d > 4) return false;
            dedos[x.i] = d;
        }
        return true;
    };

    // Sin cejilla: hasta 4 notas pisadas.
    if (pis.length <= 4) {
        if (repartir(pis, 1, min)) return { dedos, cejillas: [] };
        // Si la distancia no deja, en orden simple.
        let d = 0;
        for (const x of orden(pis)) dedos[x.i] = ++d;
        return { dedos, cejillas: [] };
    }

    // Con cejilla: el índice aprieta todas las cuerdas del traste más bajo.
    const enMin = pis.filter((x) => x.f === min).map((x) => x.i);
    const desde = Math.min(...enMin);
    const hasta = Math.max(...enMin);
    // La cejilla no puede tapar una cuerda que tiene que sonar al aire.
    for (let i = desde; i <= hasta; i++) if (trastes[i] === 0) return null;
    for (const i of enMin) dedos[i] = 1;
    if (!repartir(pis.filter((x) => x.f > min), 2, min)) return null;
    return { dedos, cejillas: [{ traste: min, desde, hasta, dedo: 1 }] };
}

// ¿Esta digitación corresponde al acorde? (mismas reglas que la búsqueda)
function sirveDigitacion(ac, inst, fr) {
    const afin = INSTRUMENTOS[inst].afinacion;
    if (fr.length !== afin.length) return false;
    const pcs = new Set(ac.tonos.map((t) => t.nota.pc));
    const presentes = new Set();
    let grave = Infinity;
    let tocadas = 0;
    for (let i = 0; i < fr.length; i++) {
        if (fr[i] < 0) continue;
        const midi = afin[i] + fr[i];
        if (!pcs.has(midi % 12)) return false; // nada de notas que no son del acorde
        presentes.add(midi % 12);
        grave = Math.min(grave, midi);
        tocadas++;
    }
    if (tocadas < INSTRUMENTOS[inst].minCuerdas) return false;
    for (const t of ac.tonos) if (!t.opcional && !presentes.has(t.nota.pc)) return false;
    const exigeBajo = !(inst === "ukelele" && ac.inv === 0);
    return !exigeBajo || grave % 12 === ac.bajo.nota.pc;
}

// Formas móviles de cejilla de toda la vida (guitarra): con forma de Mi (fundamental en la 6ª)
// y de La (fundamental en la 5ª). [trastes relativos a la fundamental, dedos]
const FORMAS_CEJILLA = {
    M: [["E", [0, 2, 2, 1, 0, 0], [1, 3, 4, 2, 1, 1]], ["A", [null, 0, 2, 2, 2, 0], [0, 1, 2, 3, 4, 1]]],
    m: [["E", [0, 2, 2, 0, 0, 0], [1, 3, 4, 1, 1, 1]], ["A", [null, 0, 2, 2, 1, 0], [0, 1, 3, 4, 2, 1]]],
    7: [["E", [0, 2, 0, 1, 0, 0], [1, 3, 1, 2, 1, 1]], ["A", [null, 0, 2, 0, 2, 0], [0, 1, 3, 1, 4, 1]]],
    m7: [["E", [0, 2, 0, 0, 0, 0], [1, 3, 1, 1, 1, 1]], ["A", [null, 0, 2, 0, 1, 0], [0, 1, 3, 1, 2, 1]]],
    maj7: [["A", [null, 0, 2, 1, 2, 0], [0, 1, 3, 2, 4, 1]]],
};

function formasCejilla(ac) {
    return (FORMAS_CEJILLA[ac.tipo] || [])
        .map(([forma, rel, dedos]) => {
            const r = (ac.raiz.pc - (forma === "E" ? 4 : 9) + 12) % 12;
            if (r === 0) return null; // con 0 es el acorde abierto, que ya está en el banco
            const trastes = rel.map((x) => (x === null ? -1 : x + r));
            return `${trastes.join(",")}|${dedos.join(",")}|${r}`;
        })
        .filter(Boolean);
}

// Digitaciones del banco de acordes reales (chords-db), con sus dedos y cejillas.
function desdeBanco(ac, inst) {
    const banco = window.ACORDES_DB && window.ACORDES_DB[inst];
    const filas = [...((banco && banco[`${ac.raiz.pc}:${ac.tipo}`]) || []), ...(inst === "guitarra" ? formasCejilla(ac) : [])];
    const res = [];
    for (const fila of filas) {
        const [t, d, c] = fila.split("|");
        const trastes = t.split(",").map(Number);
        if (!sirveDigitacion(ac, inst, trastes)) continue;
        const dedos = d.split(",").map(Number);
        const cejillas = (c ? c.split(",").map(Number) : []).map((traste) => {
            const cuerdas = trastes.map((f, i) => (f === traste ? i : -1)).filter((i) => i >= 0);
            const dedo = Math.min(...cuerdas.map((i) => dedos[i]).filter((x) => x > 0));
            const con = cuerdas.filter((i) => dedos[i] === dedo);
            return { traste, desde: Math.min(...con), hasta: Math.max(...con), dedo };
        }).filter((cj) => cj.hasta > cj.desde);
        res.push({ trastes, dedos, cejillas, banco: true });
    }
    return res;
}

// Qué tan cómoda y completa es una digitación (más es mejor).
function puntuar(ac, inst, fr, mano) {
    const afin = INSTRUMENTOS[inst].afinacion;
    const tocadas = [];
    for (let i = 0; i < fr.length; i++) if (fr[i] >= 0) tocadas.push(i);
    let mudas = 0;
    for (let i = tocadas[0]; i <= tocadas[tocadas.length - 1]; i++) if (fr[i] < 0) mudas++;
    const pisadas = tocadas.map((i) => fr[i]).filter((f) => f > 0);
    const presentes = new Set(tocadas.map((i) => (afin[i] + fr[i]) % 12));
    const grave = Math.min(...tocadas.map((i) => afin[i] + fr[i]));

    let puntaje = tocadas.length * 3 - mudas * 4;
    puntaje -= (pisadas.reduce((a, f) => a + f, 0) / Math.max(1, pisadas.length)) * 0.35;
    if (pisadas.length > 4) puntaje -= 2;
    if (mano && mano.cejillas.length) puntaje -= 1;
    // Muy arriba del mástil: mejor ofrecer primero la posición baja.
    if (pisadas.length) puntaje -= Math.max(0, Math.min(...pisadas) - 4) * 0.8;
    // Cuerdas al aire mezcladas con trastes altos: incómodo y poco usado.
    if (pisadas.length && tocadas.some((i) => fr[i] === 0) && Math.max(...pisadas) > 4) puntaje -= 5;
    if (inst === "ukelele" && ac.inv === 0 && grave % 12 === ac.bajo.nota.pc) puntaje += 0.5;
    for (const t of ac.tonos) if (t.opcional && presentes.has(t.nota.pc)) puntaje += 0.8;
    // En posición fundamental, mejor si el bajo está en las cuerdas graves.
    if (inst === "guitarra" && tocadas[0] > 2) puntaje -= 1.5;
    return puntaje;
}

// Junta las del banco y las calculadas, ordenadas por comodidad (las reales van primero, salvo que el banco no tenga la forma cómoda).
function buscarDigitaciones(ac, inst) {
    const vistas = new Set();
    const todas = [];
    for (const d of desdeBanco(ac, inst)) {
        const clave = d.trastes.join(",");
        if (vistas.has(clave)) continue;
        // Si el banco trae dedos mal cargados, se recalculan.
        const dedosOk = d.trastes.every((f, i) => f <= 0 || (d.dedos[i] >= 1 && d.dedos[i] <= 4));
        const mano = dedosOk ? d : digitar(d.trastes);
        if (!mano) continue;
        vistas.add(clave);
        todas.push({ ...d, dedos: mano.dedos, cejillas: mano.cejillas, puntaje: puntuar(ac, inst, d.trastes, mano) + 6 });
    }
    for (const d of generarDigitaciones(ac, inst)) {
        const clave = d.trastes.join(",");
        if (vistas.has(clave)) continue;
        vistas.add(clave);
        todas.push({ ...d, ...digitar(d.trastes) });
    }
    return todas.sort((a, b) => b.puntaje - a.puntaje).slice(0, 8);
}

// Cuando el banco no tiene la digitación (por ejemplo, ciertas inversiones), se calcula:
// prueba todas las combinaciones tocables en ventanas de 4 trastes y se queda con las mejores.
function generarDigitaciones(ac, inst) {
    const cfg = INSTRUMENTOS[inst];
    const pcs = new Set(ac.tonos.map((t) => t.nota.pc));
    const necesarias = new Set(ac.tonos.filter((t) => !t.opcional).map((t) => t.nota.pc));
    necesarias.add(ac.bajo.nota.pc);
    const opcionales = new Set(ac.tonos.filter((t) => t.opcional).map((t) => t.nota.pc));
    const bajoPc = ac.bajo.nota.pc;
    const cuerdas = cfg.afinacion.length;
    const vistas = new Map();

    for (let pos = 1; pos <= cfg.maxTraste - 3; pos++) {
        const opciones = cfg.afinacion.map((abierta) => {
            const o = [-1];
            if (pos <= 3 && pcs.has(abierta % 12)) o.push(0);
            for (let f = pos; f < pos + 4; f++) if (pcs.has((abierta + f) % 12)) o.push(f);
            return o;
        });

        const actual = new Array(cuerdas);
        const recorrer = (i) => {
            if (i === cuerdas) return evaluar(actual);
            for (const f of opciones[i]) {
                actual[i] = f;
                recorrer(i + 1);
            }
        };
        recorrer(0);
    }

    function evaluar(fr) {
        const tocadas = [];
        for (let i = 0; i < cuerdas; i++) if (fr[i] >= 0) tocadas.push(i);
        if (tocadas.length < cfg.minCuerdas) return;

        let mudas = 0;
        for (let i = tocadas[0]; i <= tocadas[tocadas.length - 1]; i++) if (fr[i] < 0) mudas++;
        if (mudas > cfg.mudasInternas) return;

        // La nota más grave tiene que ser la del bajo.
        let grave = Infinity;
        const presentes = new Set();
        for (const i of tocadas) {
            const midi = cfg.afinacion[i] + fr[i];
            grave = Math.min(grave, midi);
            presentes.add(midi % 12);
        }
        // En ukelele (Sol agudo) la posición fundamental no exige el bajo: así salen las formas de siempre.
        const exigeBajo = !(inst === "ukelele" && ac.inv === 0);
        if (exigeBajo && grave % 12 !== bajoPc) return;
        for (const pc of necesarias) if (!presentes.has(pc)) return;

        // Dedos: hasta 4, o cejilla en el traste más bajo (sin tapar cuerdas al aire).
        const pisadas = tocadas.map((i) => fr[i]).filter((f) => f > 0);
        if (pisadas.length) {
            const min = Math.min(...pisadas);
            const max = Math.max(...pisadas);
            if (max - min > 3) return;
        }
        const mano = digitar(fr);
        if (!mano) return;

        const puntaje = puntuar(ac, inst, fr, mano);

        const clave = fr.join(",");
        if (!vistas.has(clave) || vistas.get(clave).puntaje < puntaje) {
            vistas.set(clave, { trastes: fr.slice(), puntaje });
        }
    }

    return [...vistas.values()].sort((a, b) => b.puntaje - a.puntaje).slice(0, 8);
}

// ---------- Piano ----------
// Bajo en la octava 3 y el resto en posición cerrada hacia arriba.
// Mano izquierda: el bajo. Mano derecha: el acorde en posición cerrada.
// ac.invMD = inversión que practica la mano derecha (cuando el bajo queda en la fundamental).
// Digitación de la mano derecha según los intervalos (posición cerrada, de abajo hacia arriba).
// El dedo que se "saltea" va donde está el intervalo más grande.
function dedosDerecha(notas) {
    const iv = notas.slice(1).map((m, k) => m - notas[k]);
    if (notas.length === 1) return [1];
    if (notas.length === 2) return [1, iv[0] <= 4 ? 3 : 5];
    if (notas.length === 3) {
        if (iv[1] <= 2) return [1, 4, 5];
        if (iv[0] <= 2) return [1, 2, 5];
        return iv[1] > iv[0] ? [1, 2, 5] : [1, 3, 5];
    }
    if (notas.length === 4) return iv[1] > iv[2] ? [1, 2, 4, 5] : [1, 2, 3, 5];
    return [1, 2, 3, 4, 5].slice(0, notas.length);
}

// Lo mismo para la izquierda (el 5 abajo, el 1 arriba).
function dedosIzquierda(notas) {
    const iv = notas.slice(1).map((m, k) => m - notas[k]);
    if (notas.length === 1) return [5];
    if (notas.length === 2) return [5, iv[0] <= 4 ? 3 : 1];
    if (notas.length === 3) {
        if (iv[0] <= 2) return [5, 4, 1];
        if (iv[1] <= 2) return [5, 2, 1];
        return iv[0] >= 5 ? [5, 2, 1] : [5, 3, 1]; // 5-3-1, y 5-2-1 cuando abajo hay una 4ª (2ª inversión)
    }
    if (notas.length === 4) return iv[1] > iv[0] ? [5, 4, 2, 1] : [5, 3, 2, 1];
    return [5, 4, 3, 2, 1].slice(-notas.length);
}

// Apila notas hacia arriba desde `desde` (MIDI), en el orden de las funciones dadas.
function apilar(tonos, desde) {
    const notas = [];
    for (const t of tonos) {
        let m = notas.length ? notas[notas.length - 1] + 1 : desde;
        while (m % 12 !== t.nota.pc) m++;
        notas.push(m);
    }
    return notas;
}

// Voicings de jazz sin fundamental (la toca la izquierda), para acordes con 9ª, 11ª o 13ª.
// Tipo A empieza en la 3ª; tipo B, en la 7ª.
const VOICINGS_JAZZ = {
    9: { A: ["3", "5", "7", "9"], B: ["7", "9", "3", "5"] },
    maj9: { A: ["3", "5", "7", "9"], B: ["7", "9", "3", "5"] },
    m9: { A: ["3", "5", "7", "9"], B: ["7", "9", "3", "5"] },
    11: { A: ["11", "5", "7", "9"], B: ["7", "9", "11", "5"] },
    m11: { A: ["3", "11", "7", "9"], B: ["7", "9", "3", "11"] },
    13: { A: ["3", "13", "7", "9"], B: ["7", "9", "3", "13"] },
    maj13: { A: ["3", "13", "7", "9"], B: ["7", "9", "3", "13"] },
    m13: { A: ["3", "13", "7", "9"], B: ["7", "9", "3", "13"] },
};

function voicingPiano(ac) {
    const orden = [...ac.tonos].sort((a, b) => a.s - b.s);
    const funcion = (f) => ac.tonos.find((t) => t.f === f);
    const extendido = ac.tonos.length >= 5;
    let etiqueta = null;

    // ----- Derecha -----
    let der;
    const jazz = cfg.pianoExt !== "cerrado" && VOICINGS_JAZZ[ac.tipo];
    if (jazz && extendido) {
        const tipoV = cfg.pianoExt === "B" ? "B" : "A";
        const tonos = jazz[tipoV].map(funcion).filter(Boolean);
        // Alrededor del Do central: la nota de abajo entre Sol3 y Fa#4.
        der = apilar(tonos, 55);
        etiqueta = `Voicing tipo ${tipoV} (sin fundamental)`;
    } else {
        // En acordes de 5 o más notas, sin la fundamental (ya la toca la izquierda) y, si hace falta, sin la 5ª.
        let usar = orden;
        if (usar.length >= 5) {
            usar = usar.filter((t) => t.f !== "1");
            if (usar.length > 4) usar = usar.filter((t) => !(t.f === "5" && t.opcional));
        }
        let inicio = 0;
        if (ac.invMD) {
            const k = usar.indexOf(ac.basicas[ac.invMD]);
            if (k >= 0) inicio = k;
        }
        // Desde la nota de abajo, el resto ordenado por cercanía: todo dentro de una octava.
        const base = usar[inicio].nota.pc;
        const rot = [usar[inicio], ...usar.filter((_, k) => k !== inicio).sort((x, y) => ((x.nota.pc - base + 12) % 12) - ((y.nota.pc - base + 12) % 12))];
        der = apilar(rot, 60); // empieza entre C4 y B4
    }

    // ----- Izquierda -----
    const b = 36 + ac.bajo.nota.pc; // C2..B2
    let izq = [b];
    if (cfg.pianoIzq === "octava") izq = [b, b + 12];
    else if (cfg.pianoIzq === "quinta") {
        const quinta = funcion("5");
        izq = ac.bajo.f === "1" && quinta ? [b, b + (quinta.s % 12)] : [b, b + 12];
    } else if (cfg.pianoIzq === "acorde") {
        if (extendido || jazz) {
            // Acordes grandes: fundamental y 7ª (o 3ª), como en el jazz.
            const septima = funcion("7") || funcion("3");
            izq = septima && ac.bajo.f === "1" ? [b, b + (septima.s % 12)] : [b, b + 12];
        } else {
            // El acorde en posición cerrada desde el bajo (la fundamental, o la nota del bajo si lleva barra).
            const pb = ac.bajo.nota.pc;
            const resto = orden.filter((t) => t !== ac.bajo).sort((x, y) => ((x.nota.pc - pb + 12) % 12) - ((y.nota.pc - pb + 12) % 12));
            izq = apilar([ac.bajo, ...resto], 41); // el bajo entre F2 y E3
        }
    }
    // Que la derecha no choque con la izquierda.
    const techo = Math.max(...izq);
    if (der[0] <= techo) der = der.map((m) => m + 12);

    return { izq, dedosIzq: dedosIzquierda(izq), der, dedosDer: dedosDerecha(der), etiqueta };
}

// ---------- Estado y opciones ----------
const POR_DEFECTO = {
    instrumento: "guitarra",
    modo: "escala",
    tonica: 0,
    escala: "mayor",
    tipos: PRESETS.triadas,
    inversiones: 0,
    bpm: 80,
    tiempos: 4,
    pianoInv: "derecha",
    pianoIzq: "nota",
    pianoExt: "cerrado",
    pianoManos: "juntas",
    etiquetas: "dedos",
    cifrado: "americano",
    click: true,
    acorde: true,
    volumen: 70,
};

let cfg = { ...POR_DEFECTO, ...JSON.parse(localStorage.getItem("acordes-config") || "{}") };
let actual = null;
let siguiente = null;
let digitaciones = [];
let digIndex = 0;
const historial = []; // acordes anteriores, para volver atrás

function guardar() {
    localStorage.setItem("acordes-config", JSON.stringify(cfg));
}

// Lista de acordes posibles según las opciones.
function candidatos() {
    const tipos = cfg.tipos.filter((t) => TIPOS[t]);
    const lista = [];
    if (cfg.modo === "cromatico") {
        for (const [l, pc] of RAICES_CROMATICAS) for (const t of tipos) lista.push({ raiz: nota(l, pc), tipo: t });
        return lista;
    }
    const esc = ESCALAS[cfg.escala];
    const tonicas = cfg.escala === "mayor" ? TONICAS_MAYOR : TONICAS_MENOR;
    const [tl, tpc] = tonicas[cfg.tonica];
    // Nota de la escala para cada letra (en La menor armónica: G = G#).
    const porLetra = {};
    esc.pasos.forEach((p, grado) => (porLetra[(tl + grado) % 7] = (tpc + p) % 12));
    esc.pasos.forEach((p, grado) => {
        const raiz = nota(tl + grado, tpc + p);
        for (const t of tipos) {
            const tonos = construir(raiz, t, 0).tonos;
            if (tonos.every((x) => porLetra[x.nota.letra] === x.nota.pc)) {
                lista.push({ raiz, tipo: t, grado });
            }
        }
    });
    return lista;
}

function maxInversiones() {
    return INSTRUMENTOS[cfg.instrumento].maxInv;
}

// Elige un acorde al azar que se pueda tocar en el instrumento elegido.
function nuevoAcorde(evitar) {
    const lista = candidatos();
    if (!lista.length) return null;
    for (let intento = 0; intento < 40; intento++) {
        let c = lista[Math.floor(Math.random() * lista.length)];
        if (evitar && lista.length > 1 && c.raiz.pc === evitar.raiz.pc && c.tipo === evitar.tipo) continue;

        const prueba = construir(c.raiz, c.tipo, 0);
        const tope = Math.min(cfg.inversiones, prueba.maxInv, maxInversiones());
        const inv = Math.floor(Math.random() * (tope + 1));

        // Si una inversión no tiene digitación tocable, probamos con las anteriores.
        for (let k = inv; k >= 0; k--) {
            const ac = construir(c.raiz, c.tipo, k);
            ac.grado = c.grado;
            if (cfg.instrumento === "piano") {
                // Inversión en la mano derecha: el bajo queda en la fundamental y el cifrado sin barra.
                if (cfg.pianoInv === "derecha" && k > 0) {
                    const mano = construir(c.raiz, c.tipo, 0);
                    mano.grado = c.grado;
                    mano.invMD = k;
                    return mano;
                }
                return ac;
            }
            ac.digitaciones = buscarDigitaciones(ac, cfg.instrumento);
            if (ac.digitaciones.length) return ac;
        }
    }
    return null;
}

// ---------- Dibujos ----------
const SVG = "http://www.w3.org/2000/svg";
function svg(tag, attrs = {}, texto) {
    const n = document.createElementNS(SVG, tag);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
    if (texto !== undefined) n.textContent = texto;
    return n;
}

function romano(n) {
    const tabla = [[10, "X"], [9, "IX"], [5, "V"], [4, "IV"], [1, "I"]];
    let r = "";
    for (const [v, l] of tabla) while (n >= v) (r += l), (n -= v);
    return r;
}

function funcionDe(ac, pc) {
    return ac.tonos.find((t) => t.nota.pc === pc);
}

function diagramaCuerdas(ac, dig, inst) {
    const afin = INSTRUMENTOS[inst].afinacion;
    const n = afin.length;
    const pisadas = dig.trastes.filter((f) => f > 0);
    const inicio = pisadas.length && Math.max(...pisadas) > 4 ? Math.min(...pisadas) : 1;
    const trastes = 5;
    const sep = 34;
    const alto = 38;
    const x0 = 54; // lugar a la izquierda para los números romanos
    const y0 = 46;
    const ancho = x0 + 40 + sep * (n - 1);
    const s = svg("svg", { viewBox: `0 0 ${ancho} ${y0 + alto * trastes + 44}`, class: "diag" });

    // trastes y cuerdas
    for (let f = 0; f <= trastes; f++) {
        s.append(svg("line", { x1: x0, x2: x0 + sep * (n - 1), y1: y0 + f * alto, y2: y0 + f * alto, class: f === 0 && inicio === 1 ? "cejuela" : "traste" }));
    }
    for (let i = 0; i < n; i++) {
        s.append(svg("line", { x1: x0 + i * sep, x2: x0 + i * sep, y1: y0, y2: y0 + alto * trastes, class: "cuerda" }));
    }
    // Número de traste en romanos al costado de cada traste; resaltados los que se pisan.
    for (let f = 0; f < trastes; f++) {
        const num = inicio + f;
        const usado = pisadas.includes(num);
        s.append(svg("text", { x: x0 - 16, y: y0 + (f + 0.5) * alto + 5, class: usado ? "diag-fret is-usado" : "diag-fret", "text-anchor": "end" }, romano(num)));
    }

    // Cejilla: una barra debajo de los puntos, de la cuerda más grave a la más aguda que aprieta.
    for (const cj of dig.cejillas || []) {
        const y = y0 + (cj.traste - inicio + 0.5) * alto;
        const xa = x0 + cj.desde * sep;
        const xb = x0 + cj.hasta * sep;
        s.append(svg("rect", { x: xa - 14, y: y - 14, width: xb - xa + 28, height: 28, rx: 14, class: "cejilla" }));
    }
    const conDedos = cfg.etiquetas !== "intervalos" && dig.dedos;

    // nota más grave (bajo)
    let grave = Infinity;
    dig.trastes.forEach((f, i) => f >= 0 && (grave = Math.min(grave, afin[i] + f)));

    dig.trastes.forEach((f, i) => {
        const x = x0 + i * sep;
        if (f < 0) {
            s.append(svg("text", { x, y: y0 - 14, class: "diag-x", "text-anchor": "middle" }, "×"));
            return;
        }
        const midi = afin[i] + f;
        const t = funcionDe(ac, midi % 12);
        const esBajo = midi === grave;
        if (f === 0) {
            s.append(svg("circle", { cx: x, cy: y0 - 19, r: 9, class: esBajo ? "abierta abierta--bajo" : "abierta" }));
        } else {
            const y = y0 + (f - inicio + 0.5) * alto;
            s.append(svg("circle", { cx: x, cy: y, r: 14, class: esBajo ? "dedo dedo--bajo" : "dedo" }));
            s.append(svg("text", { x, y: y + 4.5, class: "dedo-txt", "text-anchor": "middle" }, conDedos ? dig.dedos[i] || "" : etiquetaIntervalo(t)));
        }
        s.append(svg("text", { x, y: y0 + alto * trastes + 26, class: "diag-nota", "text-anchor": "middle" }, nombreNota(t.nota, cfg.cifrado)));
    });
    return s;
}

// Un teclado por mano, con la digitación sugerida en cada tecla.
function teclado(ac, notas, dedos, titulo, clase) {
    const desde = Math.floor(Math.min(...notas) / 12) * 12;
    const octavas = Math.max(2, Math.ceil((Math.max(...notas) - desde + 1) / 12));
    const blancas = [0, 2, 4, 5, 7, 9, 11];
    const ancho = 24;
    const alto = 110;
    const s = svg("svg", { viewBox: `0 0 ${octavas * 7 * ancho + 2} ${alto + 30}`, class: "diag diag--piano" });
    const pos = new Map();
    const dedoDe = (m) => dedos[notas.indexOf(m)];

    for (let o = 0; o < octavas; o++) {
        blancas.forEach((pc, i) => {
            const midi = desde + o * 12 + pc;
            const x = 1 + (o * 7 + i) * ancho;
            const on = notas.includes(midi);
            s.append(svg("rect", { x, y: 1, width: ancho, height: alto, rx: 3, class: `tecla-b ${on ? clase : ""}` }));
            if (on) s.append(svg("text", { x: x + ancho / 2, y: alto - 10, class: "dedo-num", "text-anchor": "middle" }, dedoDe(midi)));
            if (pc === 0) s.append(svg("text", { x: x + ancho / 2, y: alto - 10, class: "do-ref", "text-anchor": "middle" }, on ? "" : `C${midi / 12 - 1}`));
            pos.set(midi, x + ancho / 2);
        });
    }
    for (let o = 0; o < octavas; o++) {
        [1, 3, 6, 8, 10].forEach((pc) => {
            const izq = blancas.indexOf(pc - 1);
            const midi = desde + o * 12 + pc;
            const x = 1 + (o * 7 + izq + 1) * ancho - 8;
            const on = notas.includes(midi);
            s.append(svg("rect", { x, y: 1, width: 16, height: alto * 0.6, rx: 2, class: `tecla-n ${on ? clase : ""}` }));
            if (on) s.append(svg("text", { x: x + 8, y: alto * 0.6 - 8, class: "dedo-num dedo-num--negra", "text-anchor": "middle" }, dedoDe(midi)));
            pos.set(midi, x + 8);
        });
    }
    for (const m of notas) {
        const t = funcionDe(ac, m % 12);
        s.append(svg("text", { x: pos.get(m), y: alto + 22, class: "diag-nota", "text-anchor": "middle" }, nombreNota(t.nota, cfg.cifrado)));
    }

    const fig = document.createElement("figure");
    fig.className = "mano";
    const cap = document.createElement("figcaption");
    cap.textContent = titulo;
    fig.append(cap, s);
    return fig;
}

function diagramaPiano(ac) {
    const v = voicingPiano(ac);
    const cont = document.createElement("div");
    cont.className = "manos";
    // Como en la partitura: la derecha arriba, la izquierda abajo.
    const der = teclado(ac, v.der, v.dedosDer, "Mano derecha", "on");
    const izq = teclado(ac, v.izq, v.dedosIzq, "Mano izquierda", "on on--bajo");
    der.classList.toggle("is-muted", cfg.pianoManos === "izq");
    izq.classList.toggle("is-muted", cfg.pianoManos === "der");
    cont.append(der, izq);
    return cont;
}

// ---------- Pantalla ----------
const $ = (id) => document.getElementById(id);

function mostrar() {
    const ac = actual;
    $("acorde").textContent = simbolo(ac, cfg.cifrado);
    $("siguiente").textContent = simbolo(siguiente, cfg.cifrado);

    if (!ac) {
        $("notas").textContent = "No hay acordes con estas opciones. Probá sumar tipos de acorde o cambiar la escala.";
        $("diagrama").replaceChildren();
        $("inversion").textContent = "";
        $("grado").hidden = true;
        return;
    }

    const esc = ESCALAS[cfg.escala];
    $("grado").hidden = cfg.modo !== "escala" || ac.grado === undefined;
    if (ac.grado !== undefined) {
        const tercera = ac.tonos.find((t) => t.f === "3");
        const menor = tercera && tercera.s === 3;
        const g = esc.grados[ac.grado];
        $("grado").textContent = `Grado ${menor ? g.toLowerCase() : g}`;
    }
    const voz = cfg.instrumento === "piano" ? voicingPiano(ac) : null;
    $("inversion").textContent = voz && voz.etiqueta
        ? voz.etiqueta
        : ac.invMD > 0
            ? `${NOMBRES_INV[ac.invMD]} en la mano derecha`
            : NOMBRES_INV[ac.inv] + (ac.inv ? ` · bajo en ${etiquetaIntervalo(ac.bajo)}` : "");

    const orden = [...ac.tonos].sort((a, b) => a.s - b.s);
    $("notas").replaceChildren(
        ...orden.flatMap((t, i) => {
            const span = document.createElement("span");
            span.textContent = nombreNota(t.nota, cfg.cifrado);
            span.title = etiquetaIntervalo(t);
            if (t === ac.bajo) span.className = "is-bass";
            return i ? [" · ", span] : [span];
        })
    );

    if (cfg.instrumento === "piano") {
        $("diagrama").replaceChildren(diagramaPiano(ac));
    } else {
        const dig = ac.digitaciones[digIndex % ac.digitaciones.length];
        const pie = document.createElement("p");
        pie.className = "diag-pie";
        const cj = dig.cejillas && dig.cejillas[0];
        // Posición: el traste donde cae el índice (si no se usa, se deduce de otro dedo).
        let pos = 0;
        dig.trastes.forEach((f, i) => {
            const d = dig.dedos && dig.dedos[i];
            if (f > 0 && d > 0) {
                const p = Math.max(1, f - (d - 1));
                if (d === 1 || !pos) pos = d === 1 ? f : Math.min(pos || p, p);
            }
        });
        if (!pos) {
            const pis = dig.trastes.filter((f) => f > 0);
            if (pis.length) pos = Math.min(...pis);
        }
        const partes = [];
        if (cj) partes.push(`Cejilla en el traste ${romano(cj.traste)}${cj.dedo !== 1 ? ` con el dedo ${cj.dedo}` : ""}`);
        else if (pos) partes.push(`Posición ${romano(pos)}`);
        if (cfg.etiquetas !== "intervalos") partes.push("1 índice · 2 medio · 3 anular · 4 meñique");
        pie.replaceChildren(...partes.map((t, k) => {
            const sp = document.createElement("span");
            sp.textContent = t;
            if (k === 0 && (cj || pos)) sp.className = "diag-pos";
            return sp;
        }));
        $("diagrama").replaceChildren(diagramaCuerdas(ac, dig, cfg.instrumento), pie);
    }
    $("btn-anterior").disabled = historial.length === 0;
    $("btn-digitacion").hidden = cfg.instrumento === "piano" || ac.digitaciones.length < 2;
}

function avanzar() {
    if (actual) {
        historial.push({ ac: actual, dig: digIndex });
        if (historial.length > 50) historial.shift();
    }
    actual = siguiente && siguiente.instrumento === cfg.instrumento ? siguiente : nuevoAcorde(actual);
    if (actual) actual.instrumento = cfg.instrumento;
    siguiente = nuevoAcorde(actual);
    if (siguiente) siguiente.instrumento = cfg.instrumento;
    digIndex = 0;
    mostrar();
}

function retroceder() {
    const prev = historial.pop();
    if (!prev) return;
    siguiente = actual;
    actual = prev.ac;
    digIndex = prev.dig;
    mostrar();
}

function reiniciar() {
    siguiente = null;
    historial.length = 0;
    actual = null;
    avanzar();
}

// ---------- Audio ----------
let ctx = null;
let master = null;
let sonando = false;
let pulso = 0;
let proximoTiempo = 0;
let timer = null;

function iniciarAudio() {
    if (ctx) return;
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain();
    master.gain.value = cfg.volumen / 100;
    master.connect(ctx.destination);
}

function click(tiempo, acento) {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.frequency.value = acento ? 1500 : 1000;
    g.gain.setValueAtTime(0.0001, tiempo);
    g.gain.exponentialRampToValueAtTime(acento ? 0.5 : 0.3, tiempo + 0.002);
    g.gain.exponentialRampToValueAtTime(0.0001, tiempo + 0.05);
    o.connect(g).connect(master);
    o.start(tiempo);
    o.stop(tiempo + 0.06);
}

function midiAHz(m) {
    return 440 * Math.pow(2, (m - 69) / 12);
}

// mano: "izq", "der" o "ambas" (en guitarra y ukelele se ignora).
function notasParaSonar(ac, mano = "ambas") {
    if (cfg.instrumento === "piano") {
        const v = voicingPiano(ac);
        if (mano === "izq") return v.izq;
        if (mano === "der") return v.der;
        return [...v.izq, ...v.der];
    }
    const afin = INSTRUMENTOS[cfg.instrumento].afinacion;
    const dig = ac.digitaciones[digIndex % ac.digitaciones.length];
    return dig.trastes.map((f, i) => (f >= 0 ? afin[i] + f : null)).filter((m) => m !== null);
}

// Qué mano suena en cada tiempo del compás según el modo de práctica.
function manosEnTiempo(enCompas) {
    if (cfg.instrumento !== "piano") return enCompas === 0 ? "ambas" : null;
    switch (cfg.pianoManos) {
        case "der":
            return enCompas === 0 ? "der" : null;
        case "izq":
            return enCompas === 0 ? "izq" : null;
        case "bajo-acorde":
            // Izquierda en el 1, derecha en el resto. Con un solo tiempo, juntas.
            if (cfg.tiempos === 1) return "ambas";
            return enCompas === 0 ? "izq" : "der";
        default:
            return enCompas === 0 ? "ambas" : null;
    }
}

// Al tocar a mano ("Otro acorde", "Otra digitación"): respeta si practica una sola mano.
function manoManual() {
    return cfg.instrumento === "piano" && ["der", "izq"].includes(cfg.pianoManos) ? cfg.pianoManos : "ambas";
}

function tocarAcorde(ac, tiempo, duracion, mano = "ambas") {
    if (!ac) return;
    const notas = notasParaSonar(ac, mano);
    const piano = cfg.instrumento === "piano";
    const rasgueo = piano ? 0.003 : 0.025;
    const dur = Math.min(duracion, piano ? 2.5 : 1.8);
    notas.forEach((m, i) => {
        const t = tiempo + i * rasgueo;
        const grave = m < 60;
        // Los graves llevan más armónicos y volumen: si no, en parlantes chicos no se escuchan.
        const capas = piano ? [[1, "triangle", 1], [2, "sine", grave ? 0.6 : 0.25], [3, "sine", grave ? 0.3 : 0]] : [[1, "sawtooth", 1]];
        const g = ctx.createGain();
        const filtro = ctx.createBiquadFilter();
        filtro.type = "lowpass";
        filtro.frequency.setValueAtTime(piano ? 2600 : 3200, t);
        filtro.frequency.exponentialRampToValueAtTime(piano ? 800 : 500, t + dur);
        const vol = (0.15 / Math.sqrt(notas.length)) * (piano && grave ? 1.5 : 1);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        filtro.connect(g).connect(master);
        for (const [mult, tipo, nivel] of capas) {
            if (!nivel) continue;
            const o = ctx.createOscillator();
            const og = ctx.createGain();
            o.type = tipo;
            o.frequency.value = midiAHz(m) * mult;
            og.gain.value = nivel;
            o.connect(og).connect(filtro);
            o.start(t);
            o.stop(t + dur + 0.05);
        }
    });
}

function marcarPulso(n) {
    const puntos = $("pulsos").children;
    for (let i = 0; i < puntos.length; i++) puntos[i].classList.toggle("is-on", i === n);
}

function dibujarPulsos() {
    $("pulsos").replaceChildren(...Array.from({ length: cfg.tiempos }, () => document.createElement("span")));
}

// Programador con anticipación: el audio queda en tiempo aunque la pantalla se trabe un poco.
function programar() {
    const seg = 60 / cfg.bpm;
    while (proximoTiempo < ctx.currentTime + 0.12) {
        const enCompas = pulso % cfg.tiempos;
        const t = proximoTiempo;
        if (enCompas === 0 && pulso > 0) {
            const espera = Math.max(0, (t - ctx.currentTime) * 1000);
            setTimeout(() => {
                if (sonando) avanzar();
            }, espera);
        }
        if (cfg.click) click(t, enCompas === 0);
        const mano = cfg.acorde ? manosEnTiempo(enCompas) : null;
        if (mano) {
            // En el cambio suena el acorde que va a aparecer; en los otros tiempos, el que está.
            const ac = enCompas === 0 && pulso > 0 ? siguiente : actual;
            const resto = enCompas === 0 ? cfg.tiempos : cfg.tiempos - enCompas;
            const dur = cfg.pianoManos === "bajo-acorde" && cfg.instrumento === "piano" && cfg.tiempos > 1 ? seg * (enCompas === 0 ? cfg.tiempos : 1) : seg * resto;
            tocarAcorde(ac, t, dur, mano);
        }
        setTimeout(() => sonando && marcarPulso(enCompas), Math.max(0, (t - ctx.currentTime) * 1000));
        pulso++;
        proximoTiempo += seg;
    }
}

function empezar() {
    iniciarAudio();
    ctx.resume();
    if (!actual) avanzar();
    sonando = true;
    pulso = 0;
    proximoTiempo = ctx.currentTime + 0.08;
    dibujarPulsos();
    timer = setInterval(programar, 25);
    programar();
    $("btn-play").textContent = "■ Parar";
    $("btn-play").classList.add("is-playing");
}

function parar() {
    sonando = false;
    clearInterval(timer);
    marcarPulso(-1);
    $("btn-play").textContent = "▶ Empezar";
    $("btn-play").classList.remove("is-playing");
}

// ---------- Controles ----------
function segmentado(id, clave, alCambiar) {
    const cont = $(id);
    const pintar = () => cont.querySelectorAll("button").forEach((b) => b.classList.toggle("is-on", b.dataset.v === cfg[clave]));
    cont.addEventListener("click", (e) => {
        const b = e.target.closest("button");
        if (!b) return;
        cfg[clave] = b.dataset.v;
        pintar();
        guardar();
        alCambiar && alCambiar();
    });
    pintar();
}

function llenarTonicas() {
    const tonicas = cfg.escala === "mayor" ? TONICAS_MAYOR : TONICAS_MENOR;
    $("tonica").replaceChildren(
        ...tonicas.map(([l, pc], i) => {
            const o = document.createElement("option");
            o.value = i;
            o.textContent = nombreNota(nota(l, pc), cfg.cifrado) + (cfg.escala === "mayor" ? "" : "m");
            return o;
        })
    );
    $("tonica").value = cfg.tonica;
}

function llenarInversiones() {
    const max = maxInversiones();
    cfg.inversiones = Math.min(cfg.inversiones, max);
    const textos = ["Solo posición fundamental", "Hasta 1ª inversión", "Hasta 2ª inversión", "Hasta 3ª inversión (acordes de 4 notas)"];
    $("inversiones").replaceChildren(
        ...textos.slice(0, max + 1).map((t, i) => {
            const o = document.createElement("option");
            o.value = i;
            o.textContent = t;
            return o;
        })
    );
    $("inversiones").value = cfg.inversiones;
}

function dibujarTipos() {
    const grupos = {};
    for (const k of ORDEN_TIPOS) (grupos[TIPOS[k].grupo] ||= []).push([k, TIPOS[k]]);
    $("tipos").replaceChildren(
        ...Object.entries(grupos).map(([grupo, tipos]) => {
            const fila = document.createElement("div");
            fila.className = "tipos-grupo";
            const titulo = document.createElement("span");
            titulo.textContent = grupo;
            fila.append(titulo);
            const chips = document.createElement("div");
            chips.className = "chips";
            for (const [k, t] of tipos) {
                const b = document.createElement("button");
                b.type = "button";
                b.className = "chip-t" + (cfg.tipos.includes(k) ? " is-on" : "");
                b.textContent = t.nombre;
                b.addEventListener("click", () => {
                    cfg.tipos = cfg.tipos.includes(k) ? cfg.tipos.filter((x) => x !== k) : [...cfg.tipos, k];
                    guardar();
                    dibujarTipos();
                    reiniciar();
                });
                chips.append(b);
            }
            fila.append(chips);
            return fila;
        })
    );
    document.querySelectorAll("[data-preset]").forEach((b) => {
        const p = PRESETS[b.dataset.preset];
        b.classList.toggle("is-on", p.length === cfg.tipos.length && p.every((x) => cfg.tipos.includes(x)));
    });
}

function iniciar() {
    $("btn-salir").addEventListener("click", () => {
        parar();
        sessionStorage.removeItem("portal-alumno");
        location.href = "index.html";
    });

    const verPiano = () => {
        $("opciones-piano").hidden = cfg.instrumento !== "piano";
        $("opciones-cuerdas").hidden = cfg.instrumento === "piano";
    };
    segmentado("etiquetas", "etiquetas", mostrar);
    verPiano();
    $("piano-inv").value = cfg.pianoInv;
    $("piano-izq").value = cfg.pianoIzq;
    $("piano-ext").value = cfg.pianoExt;
    $("piano-ext").addEventListener("change", (e) => {
        cfg.pianoExt = e.target.value;
        guardar();
        mostrar();
    });
    $("piano-inv").addEventListener("change", (e) => {
        cfg.pianoInv = e.target.value;
        guardar();
        reiniciar();
    });
    $("piano-manos").value = cfg.pianoManos;
    $("piano-manos").addEventListener("change", (e) => {
        cfg.pianoManos = e.target.value;
        guardar();
        mostrar();
    });
    $("piano-izq").addEventListener("change", (e) => {
        cfg.pianoIzq = e.target.value;
        guardar();
        mostrar();
    });

    segmentado("instrumento", "instrumento", () => {
        verPiano();
        llenarInversiones();
        reiniciar();
    });
    segmentado("modo", "modo", () => {
        $("opciones-escala").hidden = cfg.modo !== "escala";
        reiniciar();
    });
    $("opciones-escala").hidden = cfg.modo !== "escala";

    llenarTonicas();
    $("tonica").addEventListener("change", (e) => {
        cfg.tonica = Number(e.target.value);
        guardar();
        reiniciar();
    });
    $("escala").value = cfg.escala;
    $("escala").addEventListener("change", (e) => {
        cfg.escala = e.target.value;
        guardar();
        llenarTonicas();
        reiniciar();
    });

    document.querySelectorAll("[data-preset]").forEach((b) =>
        b.addEventListener("click", () => {
            cfg.tipos = [...PRESETS[b.dataset.preset]];
            guardar();
            dibujarTipos();
            reiniciar();
        })
    );
    dibujarTipos();

    llenarInversiones();
    $("inversiones").addEventListener("change", (e) => {
        cfg.inversiones = Number(e.target.value);
        guardar();
        reiniciar();
    });

    const ponerBpm = (v) => {
        cfg.bpm = Math.max(40, Math.min(200, v));
        $("bpm").value = cfg.bpm;
        $("bpm-txt").textContent = cfg.bpm;
        guardar();
    };
    ponerBpm(cfg.bpm);
    $("bpm").addEventListener("input", (e) => ponerBpm(Number(e.target.value)));
    document.querySelectorAll("[data-bpm]").forEach((b) => b.addEventListener("click", () => ponerBpm(cfg.bpm + Number(b.dataset.bpm))));

    $("tiempos").value = cfg.tiempos;
    $("tiempos").addEventListener("change", (e) => {
        cfg.tiempos = Number(e.target.value);
        guardar();
        dibujarPulsos();
        if (sonando) pulso = Math.ceil(pulso / cfg.tiempos) * cfg.tiempos;
    });

    $("cifrado").value = cfg.cifrado;
    $("cifrado").addEventListener("change", (e) => {
        cfg.cifrado = e.target.value;
        guardar();
        llenarTonicas();
        mostrar();
    });

    $("snd-click").checked = cfg.click;
    $("snd-acorde").checked = cfg.acorde;
    $("snd-click").addEventListener("change", (e) => ((cfg.click = e.target.checked), guardar()));
    $("snd-acorde").addEventListener("change", (e) => ((cfg.acorde = e.target.checked), guardar()));
    $("volumen").value = cfg.volumen;
    $("volumen").addEventListener("input", (e) => {
        cfg.volumen = Number(e.target.value);
        if (master) master.gain.value = cfg.volumen / 100;
        guardar();
    });

    $("btn-play").addEventListener("click", () => (sonando ? parar() : empezar()));
    $("btn-nuevo").addEventListener("click", () => {
        avanzar();
        if (!sonando && cfg.acorde && actual) {
            iniciarAudio();
            ctx.resume();
            tocarAcorde(actual, ctx.currentTime + 0.02, 2, manoManual());
        }
    });
    $("btn-anterior").addEventListener("click", () => {
        retroceder();
        if (!sonando && cfg.acorde && actual) {
            iniciarAudio();
            ctx.resume();
            tocarAcorde(actual, ctx.currentTime + 0.02, 2, manoManual());
        }
    });
    $("btn-digitacion").addEventListener("click", () => {
        digIndex++;
        mostrar();
        if (cfg.acorde && actual) {
            iniciarAudio();
            ctx.resume();
            tocarAcorde(actual, ctx.currentTime + 0.02, 2, manoManual());
        }
    });

    // Barra espaciadora: empezar / parar.
    document.addEventListener("keydown", (e) => {
        if (e.code === "Space" && !["INPUT", "SELECT", "TEXTAREA", "BUTTON"].includes(document.activeElement.tagName)) {
            e.preventDefault();
            sonando ? parar() : empezar();
        }
        // Flechas: acorde anterior / siguiente.
        if (["ArrowLeft", "ArrowRight"].includes(e.key) && !["INPUT", "SELECT", "TEXTAREA"].includes(document.activeElement.tagName)) {
            e.preventDefault();
            (e.key === "ArrowLeft" ? $("btn-anterior") : $("btn-nuevo")).click();
        }
    });

    dibujarPulsos();
    avanzar();
}

if (sessionStorage.getItem("portal-alumno")) iniciar();
