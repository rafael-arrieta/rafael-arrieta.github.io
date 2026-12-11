// =====================================================================
// Afinador cromático con el micrófono (detección de altura con YIN)
// =====================================================================

const SOST = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
const LATINO = ["Do", "Do#", "Re", "Re#", "Mi", "Fa", "Fa#", "Sol", "Sol#", "La", "La#", "Si"];

// Cuerdas al aire (MIDI), de la más grave a la más aguda (el ukelele, en el orden en que se toca).
const INSTRUMENTOS = {
    cromatico: null,
    guitarra: [40, 45, 50, 55, 59, 64],
    bajo: [28, 33, 38, 43],
    bajo5: [23, 28, 33, 38, 43],
    bajo6: [23, 28, 33, 38, 43, 48],
    ukelele: [67, 60, 64, 69],
};

// ---------- Detección de altura (YIN) ----------
// Devuelve la frecuencia en Hz, o null si el sonido no tiene una altura clara.
function detectarTono(buf, sr, fMin = 28, fMax = 1500) {
    const maxTau = Math.min(Math.floor(sr / fMin), Math.floor(buf.length / 2));
    const minTau = Math.max(2, Math.floor(sr / fMax));
    const W = buf.length - maxTau;
    const umbral = 0.15;
    const cmnd = new Float32Array(maxTau + 1);
    cmnd[0] = 1;
    let acumulado = 0;
    let elegido = -1;

    for (let tau = 1; tau <= maxTau; tau++) {
        let s = 0;
        for (let j = 0; j < W; j++) {
            const dif = buf[j] - buf[j + tau];
            s += dif * dif;
        }
        acumulado += s;
        cmnd[tau] = acumulado ? (s * tau) / acumulado : 1;
        // Primer mínimo por debajo del umbral: ahí está el período.
        if (elegido < 0 && tau > minTau && cmnd[tau - 1] < umbral && cmnd[tau] >= cmnd[tau - 1]) {
            elegido = tau - 1;
            break;
        }
    }

    if (elegido < 0) {
        // Sin mínimo claro: se acepta el mínimo global si es razonable.
        let mejor = -1;
        for (let tau = minTau; tau <= maxTau; tau++) if (mejor < 0 || cmnd[tau] < cmnd[mejor]) mejor = tau;
        if (mejor < 0 || cmnd[mejor] > 0.3) return null;
        elegido = mejor;
    }

    // Interpolación parabólica para afinar el período.
    let t = elegido;
    if (t > 1 && t < maxTau) {
        const a = cmnd[t - 1];
        const b = cmnd[t];
        const c = cmnd[t + 1];
        const den = a + c - 2 * b;
        if (den) t += (a - c) / (2 * den);
    }
    return sr / t;
}

if (typeof module !== "undefined") module.exports = { detectarTono };

// ---------- Pantalla ----------
const cuerdasDe = () => INSTRUMENTOS[cfg.instrumento === "bajo" && cfg.cuerdasBajo !== "4" ? "bajo" + cfg.cuerdasBajo : cfg.instrumento];

const $ = (id) => document.getElementById(id);
let cfg;
const guardar = () => localStorage.setItem("afinador-config", JSON.stringify(cfg));

const nombre = (midi) => (cfg.cifrado === "latino" ? LATINO : SOST)[((midi % 12) + 12) % 12];
const octava = (midi) => Math.floor(midi / 12) - 1;
const hzDe = (midi) => cfg.a4 * Math.pow(2, (midi - 69) / 12);

let ctx = null;
let analizador = null;
let stream = null;
let buf = null;
let activo = false;
let ultimas = []; // últimas lecturas, para suavizar
let ultimaSenal = 0;
let cuadro = 0;

function dibujarDial() {
    const s = $("dial");
    const NS = "http://www.w3.org/2000/svg";
    const mk = (tag, attrs) => {
        const n = document.createElementNS(NS, tag);
        for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
        return n;
    };
    const cx = 160;
    const cy = 170;
    const r = 130;
    const punto = (cents, radio) => {
        const ang = ((cents / 50) * 60 - 90) * (Math.PI / 180);
        return [cx + radio * Math.cos(ang), cy + radio * Math.sin(ang)];
    };
    // Zona verde (±5 cents)
    const [x1, y1] = punto(-5, r);
    const [x2, y2] = punto(5, r);
    s.append(mk("path", { d: `M ${x1} ${y1} A ${r} ${r} 0 0 1 ${x2} ${y2}`, class: "dial-ok" }));
    for (let c = -50; c <= 50; c += 5) {
        const largo = c === 0 ? 22 : c % 10 === 0 ? 14 : 7;
        const [a, b] = punto(c, r);
        const [d, e] = punto(c, r - largo);
        s.append(mk("line", { x1: a, y1: b, x2: d, y2: e, class: c === 0 ? "dial-tick dial-tick--0" : "dial-tick" }));
        if (c % 25 === 0 && c !== 0) {
            const [tx, ty] = punto(c, r + 16);
            const t = mk("text", { x: tx, y: ty + 4, class: "dial-txt" });
            t.textContent = c > 0 ? `+${c}` : c;
            s.append(t);
        }
    }
    const [bx, by] = punto(-50, r + 16);
    const [ex, ey] = punto(50, r + 16);
    const bemol = mk("text", { x: bx - 2, y: by + 22, class: "dial-txt dial-txt--grande" });
    bemol.textContent = "♭";
    const sost = mk("text", { x: ex + 2, y: ey + 22, class: "dial-txt dial-txt--grande" });
    sost.textContent = "♯";
    s.append(bemol, sost);
    const aguja = mk("g", { id: "aguja", class: "aguja" });
    aguja.append(mk("line", { x1: cx, y1: cy, x2: cx, y2: cy - r + 6 }), mk("circle", { cx, cy, r: 7 }));
    s.append(aguja);
}

function dibujarCuerdas() {
    const cuerdas = cuerdasDe();
    $("cuerdas").hidden = !cuerdas;
    if (!cuerdas) return;
    $("cuerdas").replaceChildren(
        ...cuerdas.map((m, i) => {
            const b = document.createElement("button");
            b.type = "button";
            b.className = "cuerda";
            b.dataset.midi = m;
            b.title = "Escuchar la nota de referencia";
            b.innerHTML = `<span>${nombre(m)}</span><small>${cfg.instrumento === "ukelele" ? i + 1 : cuerdas.length - i}ª</small>`;
            b.addEventListener("click", () => referencia(m));
            return b;
        })
    );
}

function sinSenal() {
    $("nota").textContent = "–";
    $("octava").textContent = "";
    $("cents").textContent = activo ? "Tocá una nota" : "Activá el micrófono para empezar";
    $("hz").textContent = "";
    $("estado").className = "af-estado";
    moverAguja(0, true);
    document.querySelectorAll(".cuerda").forEach((b) => b.classList.remove("is-on", "is-ok"));
}

function moverAguja(cents, apagada = false) {
    const ang = (Math.max(-50, Math.min(50, cents)) / 50) * 60;
    const aguja = $("aguja");
    aguja.style.transform = `rotate(${ang}deg)`;
    aguja.classList.toggle("is-off", apagada);
    aguja.classList.toggle("is-ok", !apagada && Math.abs(cents) < 5);
}

function mostrarLectura(f) {
    const cuerdas = cuerdasDe();
    const exacto = 69 + 12 * Math.log2(f / cfg.a4);
    let objetivo = Math.round(exacto);
    if (cuerdas) {
        // La cuerda más cercana a lo que suena.
        objetivo = cuerdas.reduce((a, b) => (Math.abs(b - exacto) < Math.abs(a - exacto) ? b : a));
    }
    const cents = Math.round((exacto - objetivo) * 100);
    const lejos = Math.abs(cents) > 50;

    $("nota").textContent = nombre(objetivo);
    $("octava").textContent = octava(objetivo);
    $("hz").textContent = `${f.toFixed(1)} Hz${cuerdas && lejos ? ` · suena ${nombre(Math.round(exacto))}${octava(Math.round(exacto))}` : ""}`;

    let texto;
    if (Math.abs(cents) < 5) texto = "Afinada";
    else if (cents > 0) texto = `+${cents} cents · Está alta${cuerdas ? ", aflojá" : ""}`;
    else texto = `${cents} cents · Está baja${cuerdas ? ", tensá" : ""}`;
    $("cents").textContent = texto;
    $("estado").className = "af-estado " + (Math.abs(cents) < 5 ? "is-ok" : Math.abs(cents) < 20 ? "is-cerca" : "is-lejos");
    moverAguja(cents);

    document.querySelectorAll(".cuerda").forEach((b) => {
        const on = Number(b.dataset.midi) === objetivo;
        b.classList.toggle("is-on", on);
        b.classList.toggle("is-ok", on && Math.abs(cents) < 5);
    });
}

function ciclo() {
    if (!activo) return;
    requestAnimationFrame(ciclo);
    if (cuadro++ % 2) return; // con la mitad de los cuadros alcanza y ahorra batería

    analizador.getFloatTimeDomainData(buf);
    let rms = 0;
    for (let i = 0; i < buf.length; i++) rms += buf[i] * buf[i];
    rms = Math.sqrt(rms / buf.length);

    const f = rms > 0.008 ? detectarTono(buf, ctx.sampleRate) : null;
    const ahora = performance.now();
    if (f) {
        ultimaSenal = ahora;
        ultimas.push(f);
        if (ultimas.length > 5) ultimas.shift();
        // Mediana: descarta saltos sueltos de octava.
        const orden = [...ultimas].sort((a, b) => a - b);
        mostrarLectura(orden[Math.floor(orden.length / 2)]);
    } else if (ahora - ultimaSenal > 1200) {
        ultimas = [];
        sinSenal();
    }
}

async function prender() {
    try {
        stream = await navigator.mediaDevices.getUserMedia({
            audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
        });
    } catch (e) {
        $("cents").textContent = "No se pudo usar el micrófono. Revisá el permiso en el navegador.";
        return;
    }
    ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
    await ctx.resume();
    const fuente = ctx.createMediaStreamSource(stream);
    analizador = ctx.createAnalyser();
    analizador.fftSize = 4096;
    buf = new Float32Array(analizador.fftSize);
    fuente.connect(analizador);
    activo = true;
    $("btn-mic").textContent = "Apagar micrófono";
    $("btn-mic").classList.add("is-playing");
    sinSenal();
    ciclo();
}

function apagar() {
    activo = false;
    if (stream) stream.getTracks().forEach((t) => t.stop());
    stream = null;
    $("btn-mic").textContent = "🎤 Activar micrófono";
    $("btn-mic").classList.remove("is-playing");
    sinSenal();
}

// Nota de referencia, para afinar de oído.
function referencia(midi) {
    ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
    ctx.resume();
    const t = ctx.currentTime + 0.02;
    const g = ctx.createGain();
    const filtro = ctx.createBiquadFilter();
    filtro.type = "lowpass";
    filtro.frequency.value = 2500;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.25, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 2.5);
    filtro.connect(g).connect(ctx.destination);
    for (const [mult, nivel] of [[1, 1], [2, 0.5], [3, 0.25]]) {
        const o = ctx.createOscillator();
        const og = ctx.createGain();
        o.type = "triangle";
        o.frequency.value = hzDe(midi) * mult;
        og.gain.value = nivel;
        o.connect(og).connect(filtro);
        o.start(t);
        o.stop(t + 2.6);
    }
}

function segmentado(id, clave, alCambiar) {
    const cont = $(id);
    const pintar = () => cont.querySelectorAll("button").forEach((b) => b.classList.toggle("is-on", b.dataset.v === String(cfg[clave])));
    cont.addEventListener("click", (e) => {
        const b = e.target.closest("button");
        if (!b) return;
        cfg[clave] = b.dataset.v;
        pintar();
        guardar();
        alCambiar();
    });
    pintar();
}

function iniciar() {
    cfg = { instrumento: "guitarra", cuerdasBajo: "4", a4: 440, cifrado: "latino", ...JSON.parse(localStorage.getItem("afinador-config") || "{}") };

    $("btn-salir").addEventListener("click", () => {
        apagar();
        sessionStorage.removeItem("portal-alumno");
        location.href = "index.html";
    });

    dibujarDial();
    dibujarCuerdas();
    sinSenal();

    const verBajo = () => ($("opciones-bajo").hidden = cfg.instrumento !== "bajo");
    verBajo();
    segmentado("cuerdas-bajo", "cuerdasBajo", () => {
        dibujarCuerdas();
        ultimas = [];
    });
    segmentado("instrumento", "instrumento", () => {
        verBajo();
        dibujarCuerdas();
        ultimas = [];
    });
    segmentado("cifrado", "cifrado", dibujarCuerdas);

    const ponerA4 = (v) => {
        cfg.a4 = Math.max(415, Math.min(466, v));
        $("a4").textContent = cfg.a4;
        guardar();
    };
    ponerA4(cfg.a4);
    document.querySelectorAll("[data-a4]").forEach((b) => b.addEventListener("click", () => ponerA4(cfg.a4 + Number(b.dataset.a4))));
    $("a4-reset").addEventListener("click", () => ponerA4(440));

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        $("btn-mic").disabled = true;
        $("cents").textContent = "Este navegador no permite usar el micrófono.";
    }
    $("btn-mic").addEventListener("click", () => (activo ? apagar() : prender()));
    document.addEventListener("visibilitychange", () => document.hidden && activo && apagar());
}

if (typeof window !== "undefined" && sessionStorage.getItem("portal-alumno")) iniciar();
