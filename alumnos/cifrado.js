// Cifrado de los datos con la contraseña (AES-256-GCM + PBKDF2), todo en el navegador.
// En el repo solo queda texto cifrado: sin la contraseña no se puede leer.

const ITERACIONES = 600000;
const _enc = new TextEncoder();
const _dec = new TextDecoder();

function aBase64(bytes) {
    let s = "";
    const arr = new Uint8Array(bytes);
    for (let i = 0; i < arr.length; i++) s += String.fromCharCode(arr[i]);
    return btoa(s);
}

function deBase64(texto) {
    return Uint8Array.from(atob(texto), (c) => c.charCodeAt(0));
}

function bytesAlAzar(n) {
    return crypto.getRandomValues(new Uint8Array(n));
}

async function derivarLlave(clave, sal, iteraciones = ITERACIONES) {
    const base = await crypto.subtle.importKey("raw", _enc.encode(clave), "PBKDF2", false, ["deriveKey"]);
    return crypto.subtle.deriveKey(
        { name: "PBKDF2", salt: sal, iterations: iteraciones, hash: "SHA-256" },
        base,
        { name: "AES-GCM", length: 256 },
        false,
        ["encrypt", "decrypt"]
    );
}

// Cifra con una llave ya derivada (para no repetir el cálculo lento).
async function cifrarConLlave(objeto, llave, sal) {
    const iv = bytesAlAzar(12);
    const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, llave, _enc.encode(JSON.stringify(objeto)));
    return { v: 1, iter: ITERACIONES, sal: aBase64(sal), iv: aBase64(iv), datos: aBase64(ct) };
}

async function cifrar(objeto, clave) {
    const sal = bytesAlAzar(16);
    return cifrarConLlave(objeto, await derivarLlave(clave, sal), sal);
}

// Tira error si la contraseña no es la correcta.
async function descifrar(sobre, clave) {
    const llave = await derivarLlave(clave, deBase64(sobre.sal), sobre.iter);
    const pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv: deBase64(sobre.iv) }, llave, deBase64(sobre.datos));
    return JSON.parse(_dec.decode(pt));
}

// Nombre del archivo de cada alumno: no deja ver los usuarios en el repo.
async function idDeUsuario(usuario) {
    const hash = await crypto.subtle.digest("SHA-256", _enc.encode("clases-musica:" + usuario.trim().toLowerCase()));
    return Array.from(new Uint8Array(hash).slice(0, 16), (b) => b.toString(16).padStart(2, "0")).join("");
}

// Contraseñas fáciles de dictar pero difíciles de adivinar: "tambor-ceibo-lima-482".
const PALABRAS = (
    "acorde alfajor arpa bajo bandoneon barrio bombo cancion ceibo charango cielo coro cuerda " +
    "disco escala faro fogon folklore gaita guitarra hornero jazz lago lapacho lima luna mate " +
    "medialuna milonga nota ombu oro pampa pentagrama piano plaza puerto quena rio ritmo rock " +
    "ruta selva sol solfeo tambor tango teclado tempo tilo tren trompeta viento violin vals zamba " +
    "andes bosque brisa cactus cometa condor delta duna estrella fuego granito hielo isla jarilla " +
    "laurel madera mar monte nube olivo palmera piedra pino playa quebrada roble salina sauce " +
    "sierra tierra trueno valle volcan yerba arena aurora bahia cerro colina glaciar lluvia"
).split(" ");

function generarClave() {
    const r = crypto.getRandomValues(new Uint32Array(4));
    const palabras = [0, 1, 2].map((i) => PALABRAS[r[i] % PALABRAS.length]);
    return `${palabras.join("-")}-${100 + (r[3] % 900)}`;
}
