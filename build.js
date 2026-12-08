// Converteix els .docx i .odt NOUS en dades per a la web (els ja convertits s'ometen).
// Els .odt es passen a .docx amb LibreOffice (cal tenir-lo instal·lat; vegeu README):
//   docs/    -> site/posts/*.json   (entrades del blog)
//   autors/  -> site/equip/*.json   (pàgines d'autor: foto, nom i bio)
//   llibres/ -> site/llibres/*.json (llibres: portada, títol i sinopsi)
//   sobre.json -> site/sobre-data.js (pàgina Sobre el blog; l'edites tu)
//   descarregues/ -> site/descarregues/ (EPUB/PDF que es poden baixar; s'enllacen pel nom del Word del llibre)
// Per regenerar-ho tot: npm run build -- --force
const fs = require("fs");
const path = require("path");
const os = require("os");
const crypto = require("crypto");
const { spawnSync } = require("child_process");
const { pathToFileURL } = require("url");
const mammoth = require("mammoth");

const ROOT = __dirname;
const SITE = path.join(ROOT, "site");
const IMG = path.join(SITE, "img");
const force = process.argv.includes("--force");

const slugify = (s) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
const stripTags = (h) => // els salts de bloc fan espai; les etiquetes dins d'una frase (negreta...) no
  h.replace(/<\/(p|h[1-6]|li|div|blockquote|pre|tr)>|<br\s*\/?>/g, " ").replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
const netejaBuits = (h) => h.replace(/<p>(\s|&nbsp;)*<\/p>/g, "");
const enllacosExterns = (h) =>
  h.replace(/<a href="(https?:\/\/[^"]+)"/g, '<a target="_blank" rel="noopener" href="$1"');

const STYLE_MAP = [
  "p[style-name='Title'] => h1:fresh",
  "p[style-name='Subtitle'] => p.subtitol:fresh",
  "p[style-name='Quote'] => blockquote > p:fresh",
  "p[style-name='Cita'] => blockquote > p:fresh",
  // Codi: bloc (paràgrafs consecutius s'ajunten en un sol <pre>)
  "p[style-name='Code'] => pre:separator('\\n')",
  "p[style-name='Codi'] => pre:separator('\\n')",
  "p[style-name='Source Code'] => pre:separator('\\n')",
  "p[style-name='HTML Preformatted'] => pre:separator('\\n')",
  "p[style-name='Preformatted Text'] => pre:separator('\\n')",
  // Codi dins d'una frase (estil de caràcter)
  "r[style-name='Code Char'] => code",
  "r[style-name='Codi Char'] => code",
  "r[style-name='Verbatim Char'] => code",
  "r[style-name='HTML Code'] => code",
  // Noms que fa servir LibreOffice/ODT
  "p[style-name='Quotations'] => blockquote > p:fresh",
  "p[style-name='Block Quotation'] => blockquote > p:fresh",
  "p[style-name='Body Text'] => p:fresh",
  "r[style-name='Source Text'] => code",
];

// Word -> HTML, amb les imatges extretes a site/img/... (no en base64)
async function wordAHtml(file, imgDir, imgUrl) {
  fs.rmSync(imgDir, { recursive: true, force: true });
  fs.mkdirSync(imgDir, { recursive: true });
  let n = 0;
  const { value, messages } = await mammoth.convertToHtml({ path: file }, {
    styleMap: STYLE_MAP,
    ignoreEmptyParagraphs: false, // així les línies en blanc dins del codi es conserven
    convertImage: mammoth.images.imgElement(async (image) => {
      const ext = (image.contentType.split("/")[1] || "png").replace("jpeg", "jpg").replace(/\+.*/, "");
      const name = `${++n}.${ext}`;
      fs.writeFileSync(path.join(imgDir, name), await image.readAsBuffer());
      return { src: `${imgUrl}/${name}` };
    }),
  });
  if (messages.length)
    console.warn(`  Avisos a ${path.basename(file)}:`, messages.map((x) => x.message).join("; "));
  return netejaBuits(value);
}

// ---------- ENTRADES (docs/) ----------
async function convertPost(file) {
  const base = path.basename(file, ".docx");
  // Nom de fitxer opcional: 2026-10-05-El-meu-titol.docx -> data + títol
  const m = base.match(/^(\d{4}-\d{2}-\d{2})[-_ ]+(.*)$/);
  const date = m ? m[1] : fs.statSync(file).mtime.toISOString().slice(0, 10);
  const fallbackTitle = (m ? m[2] : base).replace(/[-_]+/g, " ").trim();
  const slug = slugify(m ? m[2] : base);

  let html = await wordAHtml(file, path.join(IMG, slug), `img/${slug}`);

  // Títol: primer h1/h2 del document; si no, el nom del fitxer
  let title = fallbackTitle;
  const h = html.match(/^\s*<h[12][^>]*>([\s\S]*?)<\/h[12]>/);
  if (h) { title = stripTags(h[1]); html = html.slice(h[0].length); }

  // Sense estil de títol: el primer paràgraf s'elimina si repeteix el títol
  if (!h) {
    const first = html.match(/^\s*<p>([\s\S]*?)<\/p>/);
    const norm = (t) => t.toLowerCase().replace(/[^a-z0-9\u00c0-\u017f]+/g, "");
    if (first && norm(stripTags(first[1])) === norm(title)) html = html.slice(first[0].length);
  }

  html = enllacosExterns(html);

  // Notes a peu de pàgina: mammoth les deixa en un <ol> final
  html = html.replace(/<ol>(<li id="(?:footnote|endnote)-)/,
    '<section class="notes"><h2>Notes</h2><ol>$1');
  if (html.includes('class="notes"')) html += "</section>";

  const firstP = html.match(/<p>([\s\S]*?)<\/p>/);
  const excerpt = firstP ? stripTags(firstP[1]).slice(0, 170) : "";
  const cover = (html.match(/<img[^>]+src="([^"]+)"/) || [])[1] || null;

  // autor, categoria i PaginaPrincipal s'editen a mà a site/posts/<slug>.json
  return { slug, title, date, autor: "", categoria: "General", PaginaPrincipal: null, excerpt, cover, html };
}

// ---------- FITXES AMB IMATGE: AUTORS (autors/) i LLIBRES (llibres/) ----------
// El Word porta: una imatge (foto/portada), el nom o títol (encapçalament o primer paràgraf curt) i un text.
async function llegeixFitxa(file, subcarpeta, maxNom) {
  const base = path.basename(file, ".docx");
  const fileSlug = slugify(base);
  let html = await wordAHtml(file, path.join(IMG, subcarpeta, fileSlug), `img/${subcarpeta}/${fileSlug}`);

  const foto = (html.match(/<img[^>]+src="([^"]+)"/) || [])[1] || null;
  html = netejaBuits(html.replace(/<img[^>]*>/g, "")); // la imatge es mostra a part

  let nom = base.replace(/[-_]+/g, " ").trim();
  const h = html.match(/<h[1-3][^>]*>([\s\S]*?)<\/h[1-3]>/);
  if (h) {
    nom = stripTags(h[1]);
    html = html.replace(h[0], "");
  } else {
    const p = html.match(/^\s*<p>([\s\S]*?)<\/p>/);
    if (p && stripTags(p[1]).length <= maxNom) { nom = stripTags(p[1]); html = html.slice(p[0].length); }
  }
  return { base: fileSlug, nom, foto, html: enllacosExterns(html) };
}

async function convertAutor(file) {
  const f = await llegeixFitxa(file, "autors", 60);
  return { slug: slugify(f.nom), nom: f.nom, foto: f.foto, resum: stripTags(f.html).slice(0, 140), bio: f.html };
}

async function convertLlibre(file) {
  const f = await llegeixFitxa(file, "llibres", 120);
  // "base" = nom del Word; serveix per trobar els seus EPUB/PDF a descarregues/
  // "autor" i "PaginaPrincipal" (posició als llibres destacats de l'inici) s'editen a mà al .json
  return { slug: slugify(f.nom), titol: f.nom, base: f.base, autor: "", PaginaPrincipal: null, portada: f.foto,
           resum: stripTags(f.html).slice(0, 200), sinopsi: f.html };
}

// Copia els EPUB/PDF de descarregues/ a site/descarregues/ i els associa als llibres pel nom del fitxer
function sincronitzaDescarregues() {
  const SRC = path.join(ROOT, "descarregues"), OUT = path.join(SITE, "descarregues");
  fs.mkdirSync(SRC, { recursive: true });
  fs.mkdirSync(OUT, { recursive: true });
  const mapa = {}, vius = new Set();
  for (const f of fs.readdirSync(SRC).filter((x) => /\.(epub|pdf)$/i.test(x))) {
    const ext = path.extname(f).slice(1).toLowerCase();
    const base = slugify(path.basename(f, path.extname(f)));
    const dest = `${base}.${ext}`; // nom segur per a la URL; el nom original es manté en baixar-lo
    vius.add(dest);
    const origen = path.join(SRC, f), desti = path.join(OUT, dest);
    if (!fs.existsSync(desti) || !fs.readFileSync(origen).equals(fs.readFileSync(desti))) fs.copyFileSync(origen, desti);
    (mapa[base] = mapa[base] || {})[ext] = { url: `descarregues/${dest}`, nom: f };
  }
  for (const f of fs.readdirSync(OUT)) if (!vius.has(f)) fs.rmSync(path.join(OUT, f)); // fitxers que ja no hi són
  return mapa;
}

// ---------- ODT -> DOCX (amb LibreOffice) ----------
let _soffice; // undefined = encara no buscat; null = no trobat
function trobaSoffice() {
  if (_soffice !== undefined) return _soffice;
  const candidats = ["soffice", "libreoffice",
    "/Applications/LibreOffice.app/Contents/MacOS/soffice",
    "C:\\Program Files\\LibreOffice\\program\\soffice.exe",
    "C:\\Program Files (x86)\\LibreOffice\\program\\soffice.exe"];
  _soffice = candidats.find((c) => { const r = spawnSync(c, ["--version"], { encoding: "utf8" }); return !r.error && r.status === 0; }) || null;
  return _soffice;
}

// Retorna la ruta del .docx temporal (mateix nom base, així l'entrada té el mateix slug) o null si falla
function odtADocx(odt) {
  const soffice = trobaSoffice();
  if (!soffice) return null;
  const tmp = path.join(os.tmpdir(), "blog-odt");
  fs.mkdirSync(tmp, { recursive: true });
  const sortida = path.join(tmp, path.basename(odt, path.extname(odt)) + ".docx");
  fs.rmSync(sortida, { force: true });
  // perfil propi perquè funcioni encara que tinguis LibreOffice obert
  const perfil = pathToFileURL(path.join(tmp, "perfil")).href;
  const r = spawnSync(soffice, [`-env:UserInstallation=${perfil}`, "--headless", "--convert-to", "docx", "--outdir", tmp, odt],
    { encoding: "utf8", timeout: 180000 });
  if (r.status !== 0 || !fs.existsSync(sortida)) { if (r.stderr) console.warn("  " + r.stderr.trim()); return null; }
  const st = fs.statSync(odt); // la data de l'entrada és la de l'.odt, no la de la conversió
  fs.utimesSync(sortida, st.atime, st.mtime);
  return sortida;
}

// ---------- Procés incremental comú ----------
async function processa(etiqueta, dirDocs, dirJson, convert, preserva = []) {
  fs.mkdirSync(dirDocs, { recursive: true });
  fs.mkdirSync(dirJson, { recursive: true });
  const manifestPath = path.join(dirJson, "_manifest.json");
  const manifest = fs.existsSync(manifestPath) ? JSON.parse(fs.readFileSync(manifestPath, "utf8")) : {};
  const noms = fs.readdirSync(dirDocs)
    .filter((f) => /\.(docx|odt)$/i.test(f) && !f.startsWith("~$") && !f.startsWith("."));
  const files = noms.filter((f) => { // si hi ha Foo.docx i Foo.odt, es fa servir el .docx
    const dup = /\.odt$/i.test(f) && noms.some((g) => /\.docx$/i.test(g) && path.basename(g, path.extname(g)) === path.basename(f, path.extname(f)));
    if (dup) console.warn(`[${etiqueta}] Ometo ${f}: ja hi ha un .docx amb el mateix nom`);
    return !dup;
  }).map((f) => path.join(dirDocs, f));

  let nous = 0, omesos = 0;
  for (const f of files) {
    const name = path.basename(f);
    const hash = crypto.createHash("sha256").update(fs.readFileSync(f)).digest("hex");
    const prev = manifest[name];
    const jaFet = prev && fs.existsSync(path.join(dirJson, prev.slug + ".json"));
    if (jaFet && !force) {
      omesos++;
      console.log(prev.hash === hash ? `[${etiqueta}] Ja convertit, ometo: ${name}`
        : `[${etiqueta}] Ja convertit, ometo: ${name}  (el document ha canviat; usa --force per regenerar-lo)`);
      continue;
    }
    console.log(`[${etiqueta}] Convertint`, name);
    let origen = f;
    if (/\.odt$/i.test(f)) {
      origen = odtADocx(f);
      if (!origen) {
        console.warn(`[${etiqueta}] NO s'ha pogut convertir ${name}: ` + (trobaSoffice()
          ? "ha fallat LibreOffice."
          : "cal instal·lar LibreOffice (libreoffice.org) o desar el document com a .docx."));
        continue;
      }
    }
    const item = await convert(origen);
    const fitxer = path.join(dirJson, item.slug + ".json");
    if (fs.existsSync(fitxer)) { // no perdre el que has editat a mà
      const vell = JSON.parse(fs.readFileSync(fitxer, "utf8"));
      for (const k of preserva) if (vell[k] !== undefined) item[k] = vell[k];
    }
    fs.writeFileSync(fitxer, JSON.stringify(item, null, 1));
    manifest[name] = { slug: item.slug, hash };
    nous++;
  }
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 1));
  console.log(`[${etiqueta}] ${nous} de noves, ${omesos} ja existents ometudes.`);
}

function llegeix(dirJson, normalitza = (j) => j) {
  return fs.readdirSync(dirJson)
    .filter((f) => f.endsWith(".json") && !f.startsWith("_"))
    .map((f) => {
      const ruta = path.join(dirJson, f);
      const j = JSON.parse(fs.readFileSync(ruta, "utf8"));
      const p = normalitza(j);
      if (Object.keys(p).join() !== Object.keys(j).join()) // entrada antiga: s'actualitza el fitxer
        fs.writeFileSync(ruta, JSON.stringify(p, null, 1));
      return p;
    });
}

(async () => {
  const POSTS = path.join(SITE, "posts");
  const EQUIP = path.join(SITE, "equip");

  await processa("entrades", path.join(ROOT, "docs"), POSTS, convertPost, ["autor", "categoria", "PaginaPrincipal"]);
  await processa("autors", path.join(ROOT, "autors"), EQUIP, convertAutor);
  const LLIB = path.join(SITE, "llibres");
  await processa("llibres", path.join(ROOT, "llibres"), LLIB, convertLlibre, ["autor", "PaginaPrincipal"]);

  const posts = llegeix(POSTS, (j) => {
    const { slug, title, date, autor = "", categoria = "General", PaginaPrincipal = null, ...resta } = j;
    return { slug, title, date, autor, categoria, PaginaPrincipal, ...resta };
  }).sort((a, b) => b.date.localeCompare(a.date));

  const equip = llegeix(EQUIP).sort((a, b) => a.nom.localeCompare(b.nom, "ca"));

  const descarregues = sincronitzaDescarregues();
  const llibres = llegeix(LLIB, (j) => {
    const { slug, titol, base, autor = "", PaginaPrincipal = null, ...resta } = j;
    return { slug, titol, base, autor, PaginaPrincipal, ...resta };
  }).map((l) => ({ ...l, epub: (descarregues[l.base] || {}).epub || null, pdf: (descarregues[l.base] || {}).pdf || null }))
    .sort((a, b) => a.titol.localeCompare(b.titol, "ca"));

  // Es generen com a .js perquè la web funcioni també obrint index.html directament
  fs.writeFileSync(path.join(SITE, "posts-data.js"), "window.POSTS = " + JSON.stringify(posts, null, 1) + ";\n");
  fs.writeFileSync(path.join(SITE, "equip-data.js"), "window.EQUIP = " + JSON.stringify(equip, null, 1) + ";\n");
  // Pàgina "Sobre el blog": es llegeix de sobre.json (si no existeix, es crea un de mostra)
  const sobrePath = path.join(ROOT, "sobre.json");
  if (!fs.existsSync(sobrePath))
    fs.writeFileSync(sobrePath, JSON.stringify({ titol: "Sobre el blog", text: ["Escriu aquí la descripció del blog."], contacte: "" }, null, 2));
  let sobre = {};
  try { sobre = JSON.parse(fs.readFileSync(sobrePath, "utf8")); }
  catch (e) { console.warn("  Avís: sobre.json no és un JSON vàlid (" + e.message + "). La pàgina Sobre el blog quedarà buida."); }
  fs.writeFileSync(path.join(SITE, "sobre-data.js"), "window.SOBRE = " + JSON.stringify(sobre, null, 1) + ";\n");

  fs.writeFileSync(path.join(SITE, "llibres-data.js"), "window.LLIBRES = " + JSON.stringify(llibres, null, 1) + ";\n");
  for (const l of llibres) if (!l.epub && !l.pdf)
    console.warn(`  Avís: "${l.titol}" no té cap EPUB/PDF a descarregues/ (hauria de dir-se ${l.base}.epub o ${l.base}.pdf)`);
  console.log(`Fet: ${posts.length} entrades, ${equip.length} autors i ${llibres.length} llibres.`);
})();
