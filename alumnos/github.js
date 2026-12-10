// Lectura y escritura del repo de datos con la API de GitHub.

const GH_API = "https://api.github.com";

function urlRepo(ruta = "") {
    return `${GH_API}/repos/${CFG.DATA_OWNER}/${CFG.DATA_REPO}${ruta}`;
}

// Lee un JSON del repo. Sin token sirve para el repo público (los alumnos).
// Devuelve null si el archivo no existe.
async function leerJSON(ruta, token) {
    const headers = { Accept: "application/vnd.github.raw+json" };
    if (token) headers.Authorization = `Bearer ${token}`;

    const r = await fetch(urlRepo(`/contents/${ruta}?ref=${CFG.DATA_BRANCH}&t=${Date.now()}`), {
        headers,
        cache: "no-store",
    });
    if (r.status === 404) return null;
    if (r.ok) return r.json();

    // Límite de consultas sin token (60 por hora): probamos por la copia pública.
    if (!token && (r.status === 403 || r.status === 429)) {
        const raw = await fetch(
            `https://raw.githubusercontent.com/${CFG.DATA_OWNER}/${CFG.DATA_REPO}/${CFG.DATA_BRANCH}/${ruta}`,
            { cache: "no-store" }
        );
        if (raw.status === 404) return null;
        if (raw.ok) return raw.json();
    }
    throw new Error(`GitHub respondió ${r.status}`);
}

async function gh(token, metodo, ruta, cuerpo) {
    const r = await fetch(urlRepo(ruta), {
        method: metodo,
        headers: {
            Accept: "application/vnd.github+json",
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
        },
        body: cuerpo ? JSON.stringify(cuerpo) : undefined,
        cache: "no-store",
    });
    const datos = await r.json().catch(() => ({}));
    if (!r.ok) {
        const err = new Error(datos.message || `GitHub respondió ${r.status}`);
        err.status = r.status;
        throw err;
    }
    return datos;
}

// Verifica que el token sirva para escribir en el repo de datos.
async function verificarToken(token) {
    const repo = await gh(token, "GET", "");
    if (!repo.permissions || !repo.permissions.push) {
        throw new Error("El token no tiene permiso de escritura en el repo de datos.");
    }
    return repo;
}

// Sube varios archivos en un solo commit.
// archivos: { "ruta/archivo.json": "contenido" , "ruta/borrar.json": null }
async function commitArchivos(token, archivos, mensaje) {
    let ref;
    try {
        ref = await gh(token, "GET", `/git/ref/heads/${CFG.DATA_BRANCH}`);
    } catch (e) {
        if (e.status === 409 || e.status === 404) {
            throw new Error("El repo de datos está vacío. Creálo con un README (ver la guía) y probá de nuevo.");
        }
        throw e;
    }
    const padre = ref.object.sha;
    const commitPadre = await gh(token, "GET", `/git/commits/${padre}`);

    const tree = Object.entries(archivos).map(([path, contenido]) =>
        contenido === null
            ? { path, mode: "100644", type: "blob", sha: null }
            : { path, mode: "100644", type: "blob", content: contenido }
    );

    const nuevoTree = await gh(token, "POST", "/git/trees", { base_tree: commitPadre.tree.sha, tree });
    const commit = await gh(token, "POST", "/git/commits", {
        message: mensaje,
        tree: nuevoTree.sha,
        parents: [padre],
    });
    await gh(token, "PATCH", `/git/refs/heads/${CFG.DATA_BRANCH}`, { sha: commit.sha });
    return commit.sha;
}
