// =====================================================================
// Lectura de partitura: una nota (o 2-3 a la vez) por vez, con la siguiente en gris
// =====================================================================

// Altura escrita en "pasos" diatónicos: paso = octava * 7 + letra (C=0 … B=6). C4 = 28.
const LETRAS = ["C", "D", "E", "F", "G", "A", "B"];
const LATINO = ["Do", "Re", "Mi", "Fa", "Sol", "La", "Si"];
const PC = [0, 2, 4, 5, 7, 9, 11];
const paso = (letra, octava) => octava * 7 + LETRAS.indexOf(letra);

const FIGURAS = {
    corchea: { nombre: "Corchea", tiempos: 0.5, texto: "½ tiempo" },
    negra: { nombre: "Negra", tiempos: 1, texto: "1 tiempo" },
    blanca: { nombre: "Blanca", tiempos: 2, texto: "2 tiempos" },
    redonda: { nombre: "Redonda", tiempos: 4, texto: "4 tiempos" },
};

// Rangos escritos. La guitarra se escribe en clave de sol y suena una octava más grave.
const RANGOS = {
    sol: { pentagrama: [paso("E", 4), paso("F", 5)], amplio: [paso("C", 4), paso("C", 6)] },
    guitarra: { pentagrama: [paso("E", 4), paso("F", 5)], amplio: [paso("E", 3), paso("A", 5)] },
    ukelele: { pentagrama: [paso("E", 4), paso("F", 5)], amplio: [paso("C", 4), paso("A", 5)] },
    fa: { pentagrama: [paso("G", 2), paso("A", 3)], amplio: [paso("C", 2), paso("C", 4)] },
};

// ---------- Opciones ----------
const POR_DEFECTO = {
    instrumento: "guitarra",
    mano: "der",
    cantidad: "1",
    figuras: ["negra", "blanca"],
    rango: "pentagrama",
    alteraciones: false,
    tonica: 0,
    escala: "todas",
    bpm: 60,
    verNombre: "no",
    click: true,
    nota: true,
    volumen: 70,
};
let cfg = { ...POR_DEFECTO, ...JSON.parse(localStorage.getItem("lectura-config") || "{}") };
const guardar = () => localStorage.setItem("lectura-config", JSON.stringify(cfg));

// ---------- Generación de notas ----------
const azar = (n) => Math.floor(Math.random() * n);
const elegir = (lista) => lista[azar(lista.length)];

let ultimo = null; // último paso usado (para que la melodía no salte demasiado)

function claveDelEvento() {
    if (cfg.instrumento !== "piano") return "sol";
    if (cfg.mano === "der") return "sol";
    if (cfg.mano === "izq") return "fa";
    return Math.random() < 0.5 ? "sol" : "fa";
}

function nuevoEvento() {
    const clave = claveDelEvento();
    const tabla = cfg.instrumento === "piano" ? RANGOS[clave] : RANGOS[cfg.instrumento];
    const [min, max] = tabla[cfg.rango];
    const cantidad = Number(cfg.cantidad);
    // Con escala: cada letra lleva la alteración de la escala; las letras que no están, no salen.
    const escala = escalaDeletreada(cfg.tonica, cfg.escala);
    const mapa = escala ? Object.fromEntries(escala.map((n) => [n.letra, n.alt])) : null;

    // Forma del acorde: pasos por encima de la nota de abajo (terceras, cuartas, quintas…)
    const formas = {
        1: [[0]],
        2: [[0, 2], [0, 3], [0, 4], [0, 5], [0, 7]],
        3: [[0, 2, 4], [0, 2, 5], [0, 3, 5]],
    }[cantidad];

    for (let intento = 0; intento < 80; intento++) {
        const forma = elegir(formas);
        const alto = forma[forma.length - 1];

        // Nota de abajo: cerca de la anterior si está en la misma clave.
        let base;
        const tope = max - alto;
        if (ultimo && ultimo.clave === clave && tope >= min && intento < 40) {
            const desde = Math.max(min, ultimo.base - 4);
            const hasta = Math.min(tope, ultimo.base + 4);
            do base = desde + azar(hasta - desde + 1);
            while (base === ultimo.base && hasta > desde);
        } else {
            base = min + azar(Math.max(1, tope - min + 1));
        }

        const pasos = forma.map((d) => base + d);
        if (mapa && !pasos.every((p) => (p % 7) in mapa)) continue;

        const notas = pasos.map((p) => {
            const letra = p % 7;
            let alt = 0;
            if (mapa) alt = mapa[letra];
            else if (cfg.alteraciones && Math.random() < 0.3) {
                // Sin E#, Fb, B#, Cb: solo alteraciones comunes.
                const puedeSost = [0, 1, 3, 4, 5].includes(letra);
                const puedeBem = [1, 2, 4, 5, 6].includes(letra);
                alt = puedeSost && puedeBem ? elegir([1, -1]) : puedeSost ? 1 : puedeBem ? -1 : 0;
            }
            return { paso: p, alt };
        });

        const figura = elegir(cfg.figuras.length ? cfg.figuras : ["negra"]);
        ultimo = { clave, base };
        return { clave, notas, figura };
    }
    // Respaldo: la tónica sola.
    ultimo = null;
    const t = escala ? escala[0] : { letra: 0, alt: 0 };
    let p = min;
    while (p % 7 !== t.letra) p++;
    return { clave, notas: [{ paso: p, alt: t.alt }], figura: "negra" };
}

function midiDe(n) {
    const letra = n.paso % 7;
    const octava = Math.floor(n.paso / 7);
    let m = 12 * (octava + 1) + PC[letra] + n.alt;
    if (cfg.instrumento === "guitarra") m -= 12; // suena una octava más grave de lo escrito
    return m;
}

function nombreDe(n, sistema) {
    const letra = n.paso % 7;
    const base = sistema === "latino" ? LATINO[letra] : LETRAS[letra];
    return base + (n.alt === 1 ? "#" : n.alt === -1 ? "b" : "");
}

// ---------- Dibujo del pentagrama ----------
const SVG = "http://www.w3.org/2000/svg";
function svg(tag, attrs = {}, texto) {
    const n = document.createElementNS(SVG, tag);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
    if (texto !== undefined) n.textContent = texto;
    return n;
}

const ESP = 12; // distancia entre líneas
// En pantallas angostas el pentagrama es más corto, así las notas se ven más grandes.
let ANCHO = 520;
let X_ACTUAL = 220;
let X_SIGUIENTE = 400;
function medidas() {
    const angosto = $("partitura").clientWidth < 460;
    ANCHO = angosto ? 340 : 520;
    X_ACTUAL = angosto ? 185 : 230;
    X_SIGUIENTE = angosto ? 285 : 405;
}
// Paso de la línea de abajo de cada pentagrama: Mi4 en clave de sol, Sol2 en clave de fa.
const LINEA_ABAJO = { sol: paso("E", 4), fa: paso("G", 2) };
// Dónde va cada alteración de la armadura en clave de sol: [letra, paso]. En clave de fa, dos octavas abajo.
const ORDEN_SOST = [[3, paso("F", 5)], [0, paso("C", 5)], [4, paso("G", 5)], [1, paso("D", 5)], [5, paso("A", 4)], [2, paso("E", 5)], [6, paso("B", 4)]];
const ORDEN_BEM = [[6, paso("B", 4)], [2, paso("E", 5)], [5, paso("A", 4)], [1, paso("D", 5)], [4, paso("G", 4)], [0, paso("C", 5)], [3, paso("F", 4)]];

function dibujar(actual, siguiente) {
    medidas();
    const piano = cfg.instrumento === "piano";
    const pentagramas = piano ? ["sol", "fa"] : ["sol"];
    const margenArriba = 70;
    const entre = 110;
    const alto = margenArriba + (pentagramas.length - 1) * entre + 4 * ESP + 80;
    const s = svg("svg", { viewBox: `0 0 ${ANCHO} ${alto}`, class: "pentagrama" });
    const yLinea = {};
    const arm = armaduraDe(cfg.tonica, cfg.escala);

    pentagramas.forEach((clave, i) => {
        const y0 = margenArriba + i * entre;
        yLinea[clave] = y0 + 4 * ESP; // y de la línea de abajo
        for (let l = 0; l < 5; l++) s.append(svg("line", { x1: 20, x2: ANCHO - 10, y1: y0 + l * ESP, y2: y0 + l * ESP, class: "linea" }));
        // Claves (fuente Noto Music)
        if (clave === "sol") s.append(svg("text", { x: 30, y: y0 + 3 * ESP + 10, class: "clave" }, "𝄞"));
        else s.append(svg("text", { x: 30, y: y0 + ESP + 30, class: "clave" }, "𝄢"));
        if (cfg.instrumento === "guitarra") s.append(svg("text", { x: 44, y: y0 + 4 * ESP + 30, class: "octava-8" }, "8"));
        // Armadura de clave
        const lineaAbajo = LINEA_ABAJO[clave];
        const sostenidos = Object.values(arm)[0] > 0;
        const posiciones = sostenidos ? ORDEN_SOST : ORDEN_BEM;
        posiciones
            .filter(([letra]) => arm[letra])
            .forEach(([, pasoSol], k) => {
                const p = clave === "sol" ? pasoSol : pasoSol - 14;
                const y = y0 + 4 * ESP - (p - lineaAbajo) * (ESP / 2);
                s.append(svg("text", { x: 72 + k * 10, y: y + 7, class: "alteracion armadura" }, sostenidos ? "♯" : "♭"));
            });
    });

    // Línea inicial y llave del sistema de piano
    const yTop = margenArriba;
    const yBot = margenArriba + (pentagramas.length - 1) * entre + 4 * ESP;
    s.append(svg("line", { x1: 20, x2: 20, y1: yTop, y2: yBot, class: "linea linea--barra" }));
    if (piano) {
        s.append(svg("path", { d: `M 14 ${yTop} C 2 ${yTop + 20}, 14 ${(yTop + yBot) / 2 - 16}, 4 ${(yTop + yBot) / 2} C 14 ${(yTop + yBot) / 2 + 16}, 2 ${yBot - 20}, 14 ${yBot}`, class: "llave" }));
    }

    const yDe = (clave, p) => yLinea[clave] - (p - LINEA_ABAJO[clave]) * (ESP / 2);

    if (actual) s.append(evento(actual, X_ACTUAL, yDe, "nota--actual", arm));
    if (siguiente) s.append(evento(siguiente, X_SIGUIENTE, yDe, "nota--siguiente", arm));
    return s;
}

// Dibuja una figura (una o varias notas con una sola plica).
function evento(ev, x, yDe, clase, arm = {}) {
    const g = svg("g", { class: `nota ${clase}` });
    const lineaAbajo = LINEA_ABAJO[ev.clave];
    const lineaArriba = lineaAbajo + 8;
    const pasos = ev.notas.map((n) => n.paso);
    const bajo = Math.min(...pasos);
    const alto = Math.max(...pasos);

    // Líneas adicionales
    for (let p = lineaAbajo - 2; p >= bajo; p -= 2) {
        g.append(svg("line", { x1: x - 13, x2: x + 13, y1: yDe(ev.clave, p), y2: yDe(ev.clave, p), class: "linea linea--adicional" }));
    }
    for (let p = lineaArriba + 2; p <= alto; p += 2) {
        g.append(svg("line", { x1: x - 13, x2: x + 13, y1: yDe(ev.clave, p), y2: yDe(ev.clave, p), class: "linea linea--adicional" }));
    }

    const hueca = ev.figura === "blanca" || ev.figura === "redonda";
    for (const n of ev.notas) {
        const y = yDe(ev.clave, n.paso);
        if (ev.figura === "redonda") {
            g.append(svg("ellipse", { cx: x, cy: y, rx: 8, ry: 5.4, class: "cabeza cabeza--hueca cabeza--redonda" }));
        } else {
            g.append(svg("ellipse", { cx: x, cy: y, rx: 7, ry: 5, transform: `rotate(-20 ${x} ${y})`, class: `cabeza ${hueca ? "cabeza--hueca" : ""}` }));
        }
        // Alteración solo si la nota se aparta de la armadura (♮ si la anula).
        const enArmadura = arm[n.paso % 7] || 0;
        if (n.alt !== enArmadura) g.append(svg("text", { x: x - 28, y: y + 7, class: "alteracion" }, n.alt === 1 ? "♯" : n.alt === -1 ? "♭" : "♮"));
    }

    // Plica: hacia abajo si las notas están de la línea del medio para arriba.
    if (ev.figura !== "redonda") {
        const medio = lineaAbajo + 4;
        const abajo = (bajo + alto) / 2 >= medio;
        const largo = 3.5 * ESP;
        const xp = abajo ? x - 6.4 : x + 6.4;
        const y1 = abajo ? yDe(ev.clave, alto) : yDe(ev.clave, bajo);
        const y2 = abajo ? yDe(ev.clave, bajo) + largo : yDe(ev.clave, alto) - largo;
        g.append(svg("line", { x1: xp, x2: xp, y1, y2, class: "plica" }));
        if (ev.figura === "corchea") {
            const d = abajo
                ? `M ${xp} ${y2} c 1 -10 12 -12 10 -26`
                : `M ${xp} ${y2} c 1 10 12 12 10 26`;
            g.append(svg("path", { d, class: "corchete" }));
        }
    }
    return g;
}

// ---------- Pantalla ----------
const $ = (id) => document.getElementById(id);
let cola = [];
let indice = 0;

function actualYSiguiente() {
    while (cola.length < indice + 2) cola.push(nuevoEvento());
    return [cola[indice], cola[indice + 1]];
}

function mostrar() {
    const [actual, siguiente] = actualYSiguiente();
    $("btn-ant").disabled = indice === 0;
    $("partitura").replaceChildren(dibujar(actual, siguiente));
    const f = FIGURAS[actual.figura];
    $("figura").textContent = `${f.nombre} · ${f.texto}`;
    const esc = nombreEscala(cfg.tonica, cfg.escala, cfg.verNombre === "americano" ? "americano" : "latino");
    $("escala-chip").textContent = esc;
    $("escala-chip").hidden = !esc;
    $("nombre").textContent =
        cfg.verNombre === "no" ? "" : [...actual.notas].sort((a, b) => a.paso - b.paso).map((n) => nombreDe(n, cfg.verNombre)).join(" · ");
}

function reiniciar() {
    cola = [];
    indice = 0;
    ultimo = null;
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
let programado = 0; // índice del próximo evento a programar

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
    const piano = cfg.instrumento === "piano";
    const largo = Math.max(0.25, Math.min(dur * 0.95, piano ? 3 : 2));
    for (const n of ev.notas) {
        const m = midiDe(n);
        const grave = m < 60;
        const f = 440 * Math.pow(2, (m - 69) / 12);
        const g = ctx.createGain();
        const filtro = ctx.createBiquadFilter();
        filtro.type = "lowpass";
        filtro.frequency.setValueAtTime(piano ? 2600 : 3000, t);
        filtro.frequency.exponentialRampToValueAtTime(700, t + largo);
        const vol = (0.18 / Math.sqrt(ev.notas.length)) * (grave ? 1.4 : 1);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
        g.gain.exponentialRampToValueAtTime(0.0001, t + largo);
        filtro.connect(g).connect(master);
        const capas = piano ? [[1, "triangle", 1], [2, "sine", grave ? 0.6 : 0.25], [3, "sine", grave ? 0.3 : 0]] : [[1, "sawtooth", 0.7], [2, "sine", grave ? 0.5 : 0.2]];
        for (const [mult, tipo, nivel] of capas) {
            if (!nivel) continue;
            const o = ctx.createOscillator();
            const og = ctx.createGain();
            o.type = tipo;
            o.frequency.value = f * mult;
            og.gain.value = nivel;
            o.connect(og).connect(filtro);
            o.start(t);
            o.stop(t + largo + 0.05);
        }
    }
}

function marcarPulso(n) {
    const puntos = $("pulsos").children;
    for (let i = 0; i < puntos.length; i++) puntos[i].classList.toggle("is-on", i === n);
}

const enMs = (t) => Math.max(0, (t - ctx.currentTime) * 1000);

// Programa clicks y notas un poco por adelantado para que no se atrasen.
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
        actualYSiguiente();
        while (cola.length < i + 2) cola.push(nuevoEvento());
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
    proximoEvento = inicio + 4 * seg; // después de 4 clicks de cuenta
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
                if (!quedan.length) return; // al menos una figura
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

    const verPiano = () => ($("opciones-piano").hidden = cfg.instrumento !== "piano");
    verPiano();
    const alCambiar = () => {
        if (sonando) parar();
        reiniciar();
    };
    segmentado("instrumento", "instrumento", () => {
        verPiano();
        alCambiar();
    });
    segmentado("mano", "mano", alCambiar);
    segmentado("cantidad", "cantidad", alCambiar);
    segmentado("rango", "rango", alCambiar);
    dibujarFiguras();

    const verAlteraciones = () => ($("con-alteraciones").hidden = cfg.escala !== "todas");
    verAlteraciones();
    llenarSelectEscala($("tonica"), $("escala"), cfg, () => {
        guardar();
        verAlteraciones();
        alCambiar();
    });

    $("alteraciones").checked = cfg.alteraciones;
    $("alteraciones").addEventListener("change", (e) => {
        cfg.alteraciones = e.target.checked;
        guardar();
        alCambiar();
    });

    const ponerBpm = (v) => {
        cfg.bpm = Math.max(30, Math.min(160, v));
        $("bpm").value = cfg.bpm;
        $("bpm-txt").textContent = cfg.bpm;
        guardar();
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

    // Redibujar cuando cargue la fuente de las claves.
    if (document.fonts) document.fonts.ready.then(mostrar);
    let ancho = innerWidth;
    addEventListener("resize", () => {
        if (Math.abs(innerWidth - ancho) > 40) (ancho = innerWidth), mostrar();
    });
    mostrar();
}

if (sessionStorage.getItem("portal-alumno")) iniciar();
