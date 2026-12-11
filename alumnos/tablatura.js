// =====================================================================
// Lectura de tablatura: ritmo arriba, trastes en la tablatura y dedos abajo
// =====================================================================

const SOST = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
const LATINO = ["Do", "Do#", "Re", "Re#", "Mi", "Fa", "Fa#", "Sol", "Sol#", "La", "La#", "Si"];

// Cuerdas de arriba hacia abajo, como se ven en la tablatura (1ª cuerda arriba).
const INSTRUMENTOS = {
    guitarra: { cuerdas: [64, 59, 55, 50, 45, 40], maxPos: 9 },
    bajo: { cuerdas: [43, 38, 33, 28], maxPos: 9 },
    ukelele: { cuerdas: [69, 64, 60, 67], maxPos: 7 },
};
// Bajo de 4, 5 (Si grave) o 6 cuerdas (Si grave y Do agudo).
const BAJOS = { 4: [43, 38, 33, 28], 5: [43, 38, 33, 28, 23], 6: [48, 43, 38, 33, 28, 23] };
const inst = () => (cfg.instrumento === "bajo" ? { cuerdas: BAJOS[cfg.cuerdasBajo] || BAJOS[4] } : INSTRUMENTOS[cfg.instrumento]);

// ---------- Mano que pulsa: i (índice), m (medio), a (anular), c (meñique). Sin pulgar. ----------
const PULSA = ["i", "m", "a", "c"];
let alterno = "m"; // para alternar i-m en las melodías

// Dedo natural de cada cuerda cuando suenan varias juntas (posición del 0 = i).
function dedoFijo(cuerda) {
    if (cfg.instrumento === "guitarra") return [2, 1, 0, 0, 0, 0][cuerda]; // 1ª a, 2ª m, el resto i
    if (cfg.instrumento === "ukelele") return [2, 1, 0, 0][cuerda]; // A a, E m, C y G i
    return 0; // bajo: desde i
}

function asignarPulsacion(ev) {
    const notas = [...ev.notas].sort((a, b) => b.cuerda - a.cuerda); // de la más grave a la más aguda
    if (notas.length === 1) {
        alterno = alterno === "i" ? "m" : "i"; // melodía: i y m alternados
        notas[0].mano = alterno;
        return ev;
    }
    // Varias notas juntas: cada una con su dedo, sin repetir, de grave a agudo.
    let previo = -1;
    for (const n of notas) {
        previo = Math.min(PULSA.length - 1, Math.max(dedoFijo(n.cuerda), previo + 1));
        n.mano = PULSA[previo];
    }
    return ev;
}

const generar = () => asignarPulsacion(nuevoEvento());

const FIGURAS = {
    corchea: { nombre: "Corchea", tiempos: 0.5, texto: "½ tiempo" },
    negra: { nombre: "Negra", tiempos: 1, texto: "1 tiempo" },
    blanca: { nombre: "Blanca", tiempos: 2, texto: "2 tiempos" },
    redonda: { nombre: "Redonda", tiempos: 4, texto: "4 tiempos" },
};

// ---------- Opciones ----------
const POR_DEFECTO = {
    instrumento: "guitarra",
    cantidad: "1",
    figuras: ["negra", "blanca"],
    cuerdasBajo: "4",
    desde: 0,
    hasta: 4,
    tonica: 0,
    escala: "todas",
    bpm: 60,
    verNombre: "no",
    click: true,
    nota: true,
    volumen: 70,
};
let cfg = { ...POR_DEFECTO, ...JSON.parse(localStorage.getItem("tablatura-config") || "{}") };
const guardar = () => localStorage.setItem("tablatura-config", JSON.stringify(cfg));

// ---------- Generación ----------
const azar = (n) => Math.floor(Math.random() * n);
const elegir = (lista) => lista[azar(lista.length)];

let pos = 1; // traste donde apoya el dedo 1
let ultimo = null; // último evento (para que las notas no salten de cuerda sin sentido)

// Posiciones posibles del dedo 1 dentro del rango de trastes elegido.
function rangoPos() {
    const lo = Math.max(1, cfg.desde);
    return [lo, Math.max(lo, cfg.hasta - 3)];
}

// Notas posibles de una cuerda con la mano en `p`: un dedo por traste, dentro del rango
// y de la escala. Al aire solo si el rango arranca en 0 y la mano está en 1ª posición.
function opcionesCuerda(p, cuerda, pcs) {
    const abierta = inst().cuerdas[cuerda];
    const sirve = (traste) => traste >= cfg.desde && traste <= cfg.hasta && (!pcs || pcs.has((abierta + traste) % 12));
    const ops = [];
    if (p === 1 && sirve(0)) ops.push({ traste: 0, dedo: 0 });
    for (let d = 1; d <= 4; d++) if (sirve(p + d - 1)) ops.push({ traste: p + d - 1, dedo: d });
    return ops;
}

function moverMano(forzar = false) {
    const [lo, hi] = rangoPos();
    if (!ultimo || forzar || pos < lo || pos > hi) pos = lo + azar(hi - lo + 1);
    else if (hi > lo && Math.random() < 0.2) {
        // Cambio de posición corto, como en un ejercicio real.
        pos = Math.max(lo, Math.min(hi, pos + elegir([-2, -1, 1, 2])));
    }
}

function nuevoEvento(cuantas = Number(cfg.cantidad)) {
    moverMano();
    const nCuerdas = inst().cuerdas.length;
    const cantidad = Math.min(cuantas, nCuerdas);
    const escala = escalaDeletreada(cfg.tonica, cfg.escala);
    const pcs = escala ? new Set(escala.map((n) => n.pc)) : null;

    for (let intento = 0; intento < 300; intento++) {
        if (intento && intento % 60 === 0) moverMano(true); // en esta posición no sale: probar otra
        const ops = Array.from({ length: nCuerdas }, (_, c) => opcionesCuerda(pos, c, pcs));
        const usables = ops.map((o, c) => (o.length ? c : -1)).filter((c) => c >= 0);
        if (usables.length < cantidad) continue;

        // Cuerdas: juntas (como mucho 3 de distancia) y, si es una sola nota, cerca de la anterior.
        let cuerdas;
        if (cantidad === 1) {
            const prev = ultimo ? ultimo.notas[0].cuerda : elegir(usables);
            const cerca = usables.filter((c) => Math.abs(c - prev) <= 2);
            cuerdas = [elegir(cerca.length ? cerca : usables)];
        } else {
            const inicio = elegir(usables);
            const posibles = usables.filter((c) => c > inicio && c - inicio <= 3);
            if (posibles.length < cantidad - 1) continue;
            const resto = [...posibles].sort(() => Math.random() - 0.5).slice(0, cantidad - 1);
            cuerdas = [inicio, ...resto].sort((a, b) => a - b);
        }

        const notas = cuerdas.map((cuerda) => ({ cuerda, ...elegir(ops[cuerda]) }));

        // Cada dedo pisa una sola nota.
        const dedos = notas.filter((n) => n.dedo > 0).map((n) => n.dedo);
        if (new Set(dedos).size !== dedos.length) continue;
        // Sin zigzag: los dedos avanzan en un solo sentido de cuerda a cuerda (como en los acordes).
        if (dedos.length >= 3) {
            const sube = dedos.every((d, i) => i === 0 || d > dedos[i - 1]);
            const baja = dedos.every((d, i) => i === 0 || d < dedos[i - 1]);
            if (!sube && !baja) continue;
        }
        // Que no se repita igual la nota anterior (salvo que no haya otra opción).
        if (ultimo && intento < 250 && JSON.stringify(ultimo.notas) === JSON.stringify(notas)) continue;

        const figura = elegir(cfg.figuras.length ? cfg.figuras : ["negra"]);
        ultimo = { notas, figura, pos };
        return ultimo;
    }
    // Si con esa escala y ese rango no entran tantas notas juntas, una menos.
    if (cantidad > 1) return nuevoEvento(cantidad - 1);
    // Respaldo: una sola nota que sirva en cualquier posición del rango.
    const [lo, hi] = rangoPos();
    for (let p = lo; p <= hi; p++)
        for (let c = 0; c < nCuerdas; c++) {
            const o = opcionesCuerda(p, c, pcs);
            if (o.length) {
                pos = p;
                ultimo = { notas: [{ cuerda: c, ...o[0] }], figura: "negra", pos };
                return ultimo;
            }
        }
    ultimo = { notas: [{ cuerda: 0, traste: lo, dedo: 1 }], figura: "negra", pos: lo };
    return ultimo;
}

const midiDe = (n) => inst().cuerdas[n.cuerda] + n.traste;
// Con escala, el nombre se escribe como en la escala (en Fa mayor, Sib y no La#).
function nombreDe(n, sistema) {
    const pc = midiDe(n) % 12;
    const escala = escalaDeletreada(cfg.tonica, cfg.escala);
    const enEscala = escala && escala.find((e) => e.pc === pc);
    if (enEscala) return (sistema === "latino" ? ESC_LATINO : ESC_LETRAS)[enEscala.letra] + altTxt(enEscala.alt);
    return (sistema === "latino" ? LATINO : SOST)[pc];
}

// ---------- Dibujo ----------
const SVG = "http://www.w3.org/2000/svg";
function svg(tag, attrs = {}, texto) {
    const n = document.createElementNS(SVG, tag);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
    if (texto !== undefined) n.textContent = texto;
    return n;
}

const $ = (id) => document.getElementById(id);
const ESP = 18; // distancia entre cuerdas
const Y_RITMO = 78; // línea donde van las figuras
const Y_TAB = 112; // primera cuerda
let ANCHO = 520;
let X_ACTUAL = 230;
let X_SIGUIENTE = 400;

function medidas() {
    const angosto = $("partitura").clientWidth < 460;
    ANCHO = angosto ? 340 : 520;
    X_ACTUAL = angosto ? 165 : 230;
    X_SIGUIENTE = angosto ? 270 : 400;
}

function dibujar(actual, siguiente) {
    medidas();
    const nC = inst().cuerdas.length;
    const yAbajo = Y_TAB + (nC - 1) * ESP;
    const filasDedos = Math.min(Number(cfg.cantidad), nC);
    const alto = yAbajo + 30 + filasDedos * 17 + 6;
    const s = svg("svg", { viewBox: `0 0 ${ANCHO} ${alto}`, class: "pentagrama tab" });

    // Indicación de tempo arriba a la izquierda
    const tempo = svg("text", { x: 20, y: 30, class: "tab-tempo" });
    tempo.append(svg("tspan", { class: "tab-tempo__nota" }, "♩"), svg("tspan", {}, ` = ${cfg.bpm}`));
    s.append(tempo);

    // Cuerdas
    for (let c = 0; c < nC; c++) {
        const y = Y_TAB + c * ESP;
        s.append(svg("line", { x1: 20, x2: ANCHO - 10, y1: y, y2: y, class: "linea" }));
    }
    s.append(svg("line", { x1: 20, x2: 20, y1: Y_TAB, y2: yAbajo, class: "linea linea--barra" }));
    // "TAB" en vertical
    const yMedio = (Y_TAB + yAbajo) / 2;
    // "TAB" ocupa el alto de las cuerdas (más apretado en bajo y ukelele, que tienen 4).
    const paso = Math.min(24, (yAbajo - Y_TAB) / 3);
    ["T", "A", "B"].forEach((l, i) =>
        s.append(svg("text", { x: 40, y: yMedio + (i - 1) * paso + 5, class: "tab-clave", "font-size": nC > 4 ? 17 : 14 }, l))
    );
    s.append(svg("text", { x: 14, y: yAbajo + 36, class: "tab-dedo-titulo" }, "Dedo"));

    if (actual) s.append(evento(actual, X_ACTUAL, yAbajo, "nota--actual"));
    if (siguiente) s.append(evento(siguiente, X_SIGUIENTE, yAbajo, "nota--siguiente"));
    return s;
}

function evento(ev, x, yAbajo, clase) {
    const g = svg("g", { class: `nota ${clase}` });

    // Figura rítmica arriba
    const hueca = ev.figura === "blanca" || ev.figura === "redonda";
    if (ev.figura === "redonda") {
        g.append(svg("ellipse", { cx: x, cy: Y_RITMO, rx: 7.5, ry: 5, class: "cabeza cabeza--hueca cabeza--redonda" }));
    } else {
        g.append(svg("ellipse", { cx: x, cy: Y_RITMO, rx: 6.5, ry: 4.6, transform: `rotate(-20 ${x} ${Y_RITMO})`, class: `cabeza ${hueca ? "cabeza--hueca" : ""}` }));
        const xp = x + 5.9;
        g.append(svg("line", { x1: xp, x2: xp, y1: Y_RITMO, y2: Y_RITMO - 34, class: "plica" }));
        if (ev.figura === "corchea") g.append(svg("path", { d: `M ${xp} ${Y_RITMO - 34} c 1 9 11 11 9 24`, class: "corchete" }));
    }

    // Trastes sobre las cuerdas, con un fondo que "corta" la línea
    for (const n of ev.notas) {
        const y = Y_TAB + n.cuerda * ESP;
        const ancho = n.traste >= 10 ? 22 : 14;
        g.append(svg("rect", { x: x - ancho / 2, y: y - 9, width: ancho, height: 18, class: "tab-fondo" }));
        g.append(svg("text", { x, y: y + 6, class: "tab-traste" }, n.traste));
    }

    // Dedos abajo, en el mismo orden que las cuerdas
    [...ev.notas]
        .sort((a, b) => a.cuerda - b.cuerda)
        .forEach((n, i) => g.append(svg("text", { x, y: yAbajo + 36 + i * 17, class: "tab-dedo" }, n.mano)));
    return g;
}

// ---------- Pantalla ----------
let cola = [];
let indice = 0;

function actualYSiguiente() {
    while (cola.length < indice + 2) cola.push(generar());
    return [cola[indice], cola[indice + 1]];
}

function mostrar() {
    const [actual, siguiente] = actualYSiguiente();
    $("btn-ant").disabled = indice === 0;
    $("partitura").replaceChildren(dibujar(actual, siguiente));
    const f = FIGURAS[actual.figura];
    $("figura").textContent = `${f.nombre} · ${f.texto}`;
    const alAire = actual.notas.every((n) => n.traste === 0);
    $("posicion").textContent = alAire ? "Cuerdas al aire" : `Índice en el traste ${actual.pos}`;
    const esc = nombreEscala(cfg.tonica, cfg.escala, cfg.verNombre === "americano" ? "americano" : "latino");
    $("escala-chip").textContent = esc;
    $("escala-chip").hidden = !esc;
    $("nombre").textContent =
        cfg.verNombre === "no" ? "" : [...actual.notas].sort((a, b) => b.cuerda - a.cuerda).map((n) => nombreDe(n, cfg.verNombre)).join(" · ");
}

function reiniciar() {
    cola = [];
    indice = 0;
    ultimo = null;
    pos = 1;
    alterno = "m";
    mostrar();
}

// ---------- Audio ----------
let ctx = null;
let master = null;
let sonando = false;
let timer = null;
let proximoPulso = 0;
let numPulso = 0;
let proximoEvento = 0;
let programado = 0;

function iniciarAudio() {
    if (ctx) return;
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain();
    master.gain.value = cfg.volumen / 100;
    master.connect(ctx.destination);
}

function click(t, acento) {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.frequency.value = acento ? 1500 : 1000;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(acento ? 0.5 : 0.3, t + 0.002);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
    o.connect(g).connect(master);
    o.start(t);
    o.stop(t + 0.06);
}

function sonar(ev, t, dur) {
    const largo = Math.max(0.25, Math.min(dur * 0.95, 2));
    ev.notas.forEach((n, i) => {
        const m = midiDe(n);
        const grave = m < 52;
        const f = 440 * Math.pow(2, (m - 69) / 12);
        const ti = t + i * 0.012;
        const g = ctx.createGain();
        const filtro = ctx.createBiquadFilter();
        filtro.type = "lowpass";
        filtro.frequency.setValueAtTime(3000, ti);
        filtro.frequency.exponentialRampToValueAtTime(600, ti + largo);
        const vol = (0.18 / Math.sqrt(ev.notas.length)) * (grave ? 1.5 : 1);
        g.gain.setValueAtTime(0.0001, ti);
        g.gain.exponentialRampToValueAtTime(vol, ti + 0.006);
        g.gain.exponentialRampToValueAtTime(0.0001, ti + largo);
        filtro.connect(g).connect(master);
        const capas = [[1, "sawtooth", 0.7], [2, "sine", grave ? 0.6 : 0.2], [3, "sine", grave ? 0.3 : 0]];
        for (const [mult, tipo, nivel] of capas) {
            if (!nivel) continue;
            const o = ctx.createOscillator();
            const og = ctx.createGain();
            o.type = tipo;
            o.frequency.value = f * mult;
            og.gain.value = nivel;
            o.connect(og).connect(filtro);
            o.start(ti);
            o.stop(ti + largo + 0.05);
        }
    });
}

function marcarPulso(n) {
    const puntos = $("pulsos").children;
    for (let i = 0; i < puntos.length; i++) puntos[i].classList.toggle("is-on", i === n);
}

const enMs = (t) => Math.max(0, (t - ctx.currentTime) * 1000);

function programar() {
    const seg = 60 / cfg.bpm;
    const limite = ctx.currentTime + 0.12;

    while (proximoPulso < limite) {
        const t = proximoPulso;
        const n = numPulso;
        if (cfg.click) click(t, n % 4 === 0);
        setTimeout(() => {
            if (!sonando) return;
            marcarPulso(n % 4);
            if (n < 4) $("nombre").textContent = `${4 - n}…`;
        }, enMs(t));
        numPulso++;
        proximoPulso += seg;
    }

    while (proximoEvento < limite) {
        const t = proximoEvento;
        const i = programado;
        while (cola.length < i + 2) cola.push(generar());
        const ev = cola[i];
        const dur = FIGURAS[ev.figura].tiempos * seg;
        if (cfg.nota) sonar(ev, t, dur);
        setTimeout(() => {
            if (!sonando) return;
            indice = i;
            mostrar();
        }, enMs(t));
        programado++;
        proximoEvento += dur;
    }
}

function empezar() {
    iniciarAudio();
    ctx.resume();
    sonando = true;
    const seg = 60 / cfg.bpm;
    const inicio = ctx.currentTime + 0.1;
    proximoPulso = inicio;
    numPulso = 0;
    proximoEvento = inicio + 4 * seg; // 4 clicks de cuenta
    programado = indice;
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
    mostrar();
}

// ---------- Controles ----------
function segmentado(id, clave, alCambiar) {
    const cont = $(id);
    const pintar = () => cont.querySelectorAll("button").forEach((b) => b.classList.toggle("is-on", b.dataset.v === String(cfg[clave])));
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

function dibujarFiguras() {
    $("figuras").replaceChildren(
        ...Object.entries(FIGURAS).map(([k, f]) => {
            const b = document.createElement("button");
            b.type = "button";
            b.className = "chip-t" + (cfg.figuras.includes(k) ? " is-on" : "");
            b.textContent = f.nombre;
            b.addEventListener("click", () => {
                const quedan = cfg.figuras.includes(k) ? cfg.figuras.filter((x) => x !== k) : [...cfg.figuras, k];
                if (!quedan.length) return;
                cfg.figuras = quedan;
                guardar();
                dibujarFiguras();
                reiniciar();
            });
            return b;
        })
    );
}

function iniciar() {
    $("btn-salir").addEventListener("click", () => {
        parar();
        sessionStorage.removeItem("portal-alumno");
        location.href = "index.html";
    });

    const alCambiar = () => {
        if (sonando) parar();
        reiniciar();
    };
    const verBajo = () => ($("opciones-bajo").hidden = cfg.instrumento !== "bajo");
    verBajo();
    segmentado("instrumento", "instrumento", () => {
        verBajo();
        alCambiar();
    });
    segmentado("cuerdas-bajo", "cuerdasBajo", alCambiar);
    segmentado("cantidad", "cantidad", alCambiar);
    llenarSelectEscala($("tonica"), $("escala"), cfg, () => {
        guardar();
        alCambiar();
    });

    // Rango de trastes: al menos 4 trastes (uno por dedo).
    const selDesde = $("desde");
    const selHasta = $("hasta");
    selDesde.replaceChildren(...Array.from({ length: 13 }, (_, i) => new Option(i, i)));
    const pintarRango = () => {
        selHasta.replaceChildren(...Array.from({ length: 15 - (cfg.desde + 3) + 1 }, (_, i) => new Option(cfg.desde + 3 + i, cfg.desde + 3 + i)));
        selDesde.value = cfg.desde;
        selHasta.value = cfg.hasta;
        document.querySelectorAll("#rangos button").forEach((b) => b.classList.toggle("is-on", b.dataset.r === `${cfg.desde}-${cfg.hasta}`));
    };
    const ponerRango = (d, h) => {
        cfg.desde = d;
        cfg.hasta = Math.max(d + 3, Math.min(15, h));
        guardar();
        pintarRango();
        alCambiar();
    };
    if (!(cfg.hasta >= cfg.desde + 3)) cfg.hasta = cfg.desde + 3;
    pintarRango();
    selDesde.addEventListener("change", (e) => {
        const d = Number(e.target.value);
        ponerRango(d, cfg.hasta - cfg.desde + d); // mantiene el ancho del rango
    });
    selHasta.addEventListener("change", (e) => ponerRango(cfg.desde, Number(e.target.value)));
    document.querySelectorAll("#rangos button").forEach((b) =>
        b.addEventListener("click", () => {
            const [d, h] = b.dataset.r.split("-").map(Number);
            ponerRango(d, h);
        })
    );
    dibujarFiguras();

    const ponerBpm = (v) => {
        cfg.bpm = Math.max(30, Math.min(160, v));
        $("bpm").value = cfg.bpm;
        $("bpm-txt").textContent = cfg.bpm;
        guardar();
        if (!sonando && cola.length) mostrar(); // actualiza la indicación de tempo
    };
    ponerBpm(cfg.bpm);
    $("bpm").addEventListener("input", (e) => ponerBpm(Number(e.target.value)));
    document.querySelectorAll("[data-bpm]").forEach((b) => b.addEventListener("click", () => ponerBpm(cfg.bpm + Number(b.dataset.bpm))));

    $("ver-nombre").value = cfg.verNombre;
    $("ver-nombre").addEventListener("change", (e) => {
        cfg.verNombre = e.target.value;
        guardar();
        mostrar();
    });

    $("snd-click").checked = cfg.click;
    $("snd-nota").checked = cfg.nota;
    $("snd-click").addEventListener("change", (e) => ((cfg.click = e.target.checked), guardar()));
    $("snd-nota").addEventListener("change", (e) => ((cfg.nota = e.target.checked), guardar()));
    $("volumen").value = cfg.volumen;
    $("volumen").addEventListener("input", (e) => {
        cfg.volumen = Number(e.target.value);
        if (master) master.gain.value = cfg.volumen / 100;
        guardar();
    });

    $("btn-play").addEventListener("click", () => (sonando ? parar() : empezar()));
    $("btn-ant").addEventListener("click", () => {
        if (indice === 0) return;
        if (sonando) parar();
        indice--;
        mostrar();
        if (cfg.nota) {
            iniciarAudio();
            ctx.resume();
            sonar(cola[indice], ctx.currentTime + 0.02, 1.2);
        }
    });

    $("btn-sig").addEventListener("click", () => {
        if (sonando) parar();
        indice++;
        mostrar();
        if (cfg.nota) {
            iniciarAudio();
            ctx.resume();
            sonar(cola[indice], ctx.currentTime + 0.02, 1.2);
        }
    });

    document.addEventListener("keydown", (e) => {
        if (e.code === "Space" && !["INPUT", "SELECT", "TEXTAREA", "BUTTON"].includes(document.activeElement.tagName)) {
            e.preventDefault();
            sonando ? parar() : empezar();
        }
        // Flechas: nota anterior / siguiente.
        if (["ArrowLeft", "ArrowRight"].includes(e.key) && !["INPUT", "SELECT", "TEXTAREA"].includes(document.activeElement.tagName)) {
            e.preventDefault();
            $(e.key === "ArrowLeft" ? "btn-ant" : "btn-sig").click();
        }
    });

    if (document.fonts) document.fonts.ready.then(mostrar);
    let ancho = innerWidth;
    addEventListener("resize", () => {
        if (Math.abs(innerWidth - ancho) > 40) (ancho = innerWidth), mostrar();
    });
    mostrar();
}

if (sessionStorage.getItem("portal-alumno")) iniciar();
