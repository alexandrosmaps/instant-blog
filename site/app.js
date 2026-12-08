// Rutes (hash): #/ inici · #/articles arxiu amb cercador · #/llibres · #/llibre/<slug> · #/equip · #/autor/<slug> · #/sobre · #/<slug> entrada
const contingut = document.getElementById("contingut");
const posts = window.POSTS || [];   // ordenat per data, la més nova primer
const equip = window.EQUIP || [];
const llibres = window.LLIBRES || [];
const sobre = window.SOBRE || {};
const MAX_LLIBRES = 3;              // llibres destacats a l'inici
const MAX_INICI = 6;                // 3 columnes x 2 files

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const dataBonica = (d) =>
  new Date(d + "T00:00:00").toLocaleDateString("ca-ES", { day: "numeric", month: "long", year: "numeric" });
const sense = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase(); // cerca sense accents ni majúscules
const slug = (s) => sense(s).replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");      // igual que build.js
// Text de sobre.json: **negreta**, *cursiva* i [text](https://enllaç)
const md = (t) => esc(t)
  .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>").replace(/\*(.+?)\*/g, "<em>$1</em>")
  .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+|mailto:[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
const net = (t) => String(t).replace(/\[([^\]]+)\]\([^)]*\)/g, "$1").replace(/\*+/g, "");
const paragrafsSobre = () => [].concat(sobre.text || []).filter(Boolean);
const extracteSobre = () => { // part de la descripció: "resum" si n'hi ha; si no, el principi del primer paràgraf
  const t = net(sobre.resum || paragrafsSobre()[0] || "");
  if (sobre.resum || t.length <= 280) return t;
  return t.slice(0, 280).replace(/\s+\S*$/, "") + "…";
};
const to = (s) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 360, 7);        // to fix per categoria/persona
const ordre = (p) => { // PaginaPrincipal: nombre > 0 = posició a l'inici; null/buit = sense posició
  const n = Number(p.PaginaPrincipal);
  return p.PaginaPrincipal !== null && p.PaginaPrincipal !== "" && Number.isFinite(n) && n > 0 ? n : null;
};
const autorDe = (p) => (p.autor ? equip.find((a) => a.slug === slug(p.autor)) : null);
const articlesDe = (a) => posts.filter((p) => p.autor && slug(p.autor) === a.slug);
const plural = (n) => `${n} ${n === 1 ? "article" : "articles"}`;

function targeta(p) {
  return `<li class="targeta"><a href="#/${esc(p.slug)}">
    <div class="mini" style="--to:${to(p.categoria)}">
      ${p.cover ? `<img src="${esc(p.cover)}" alt="" loading="lazy">` : ""}
      <span class="cat">${esc(p.categoria)}</span>
    </div>
    <div class="text">
      <span class="data">${dataBonica(p.date)}${p.autor ? " · " + esc((autorDe(p) || {}).nom || p.autor) : ""}</span>
      <h2>${esc(p.title)}</h2>
      <p>${esc(p.excerpt)}${p.excerpt.length >= 170 ? "…" : ""}</p>
    </div></a></li>`;
}
const buit = `<div class="buit">Encara no hi ha entrades. Posa fitxers .docx a la carpeta <code>docs/</code> i executa <code>npm run build</code>.</div>`;

function marcaNav(r) {
  document.querySelectorAll(".cap nav a[data-ruta]").forEach((a) => a.classList.toggle("actiu", a.dataset.ruta === r));
}

// ----- Inici: articles, llibres destacats i "Sobre el blog" -----
// Primer els que tenen PaginaPrincipal (per ordre); si en falten, s'omple amb la resta (ja ordenada)
function triaInici(llista, max) {
  const fixes = llista.filter((x) => ordre(x) !== null)
    .sort((x, y) => ordre(x) - ordre(y) || (y.date || "").localeCompare(x.date || ""));
  return [...fixes, ...llista.filter((x) => ordre(x) === null)].slice(0, max);
}
const seccio = (titol, enllac, textEnllac, cos) => `
  <section class="seccio">
    <div class="seccio-cap"><h2>${titol}</h2><a href="${enllac}">${textEnllac}</a></div>
    ${cos}
  </section>`;

function pintaInici() {
  document.title = "Quadern de ruta";
  const arts = triaInici(posts, MAX_INICI), lli = triaInici(llibres, MAX_LLIBRES);
  const extracte = extracteSobre();
  if (!arts.length && !lli.length && !extracte) { contingut.innerHTML = buit; return; }
  contingut.innerHTML =
    (arts.length ? seccio("Articles", "#/articles", `Veure tots els articles (${posts.length})`,
      `<ul class="quadricula">${arts.map(targeta).join("")}</ul>`) : "") +
    (lli.length ? seccio("Llibres destacats", "#/llibres", `Veure tots els llibres (${llibres.length})`,
      `<ul class="llibres destacats">${lli.map((l) => targetaLlibre(l, true)).join("")}</ul>`) : "") +
    (extracte ? `
      <section class="seccio sobre-inici">
        <h2>${esc(sobre.titol || "Sobre el blog")}</h2>
        <p>${esc(extracte)}</p>
        <a class="boto" href="#/sobre">Saber-ne més</a>
      </section>` : "");
}

// ----- Articles (arxiu + cercador + filtre de categoria) -----
let filtre = "Totes", consulta = "";
function actualitzaArxiu() {
  const q = sense(consulta.trim());
  const llista = posts.filter((p) =>
    (filtre === "Totes" || p.categoria === filtre) && (!q || sense(p.title).includes(q)));
  document.querySelectorAll(".xip").forEach((b) => {
    const on = b.dataset.cat === filtre;
    b.classList.toggle("actiu", on); b.setAttribute("aria-pressed", on);
  });
  document.getElementById("recompte").textContent =
    llista.length === 1 ? "1 article" : `${llista.length} articles`;
  document.getElementById("llistaArxiu").innerHTML = llista.length
    ? llista.map(targeta).join("")
    : `<li class="sense">Cap article coincideix amb la cerca. Prova amb una altra paraula o canvia de categoria.</li>`;
}
function pintaArxiu() {
  document.title = "Articles · Quadern de ruta";
  if (!posts.length) { contingut.innerHTML = buit; return; }
  const cats = ["Totes", ...new Set(posts.map((p) => p.categoria))];
  contingut.innerHTML = `
    <h1 class="titol-vista">Articles</h1>
    <div class="cerca">
      <label for="cerca">Cerca un article pel títol</label>
      <input id="cerca" type="search" placeholder="Escriu el títol o part del títol" autocomplete="off" value="${esc(consulta)}">
    </div>
    <div class="filtres" role="group" aria-label="Filtra per categoria">
      ${cats.map((c) => `<button type="button" class="xip" data-cat="${esc(c)}">${esc(c)}</button>`).join("")}
    </div>
    <p class="recompte" id="recompte" aria-live="polite"></p>
    <ul class="quadricula" id="llistaArxiu"></ul>`;
  actualitzaArxiu();
}

// ----- Llibres -----
const botons = (l, curt = false) => {
  const b = [["epub", "EPUB"], ["pdf", "PDF"]].filter(([k]) => l[k]).map(([k, et]) =>
    `<a class="boto${k === "pdf" ? " sec" : ""}" href="${esc(l[k].url)}" download="${esc(l[k].nom)}" aria-label="Descarrega ${et}">${curt ? "↓ " : "Descarrega "}${et}</a>`);
  return b.length ? `<div class="botons">${b.join("")}</div>` : `<p class="aviat">Descàrrega no disponible encara.</p>`;
};
const coberta = (l, cl) => l.portada
  ? `<img class="${cl}" src="${esc(l.portada)}" alt="Portada de ${esc(l.titol)}" loading="lazy">`
  : `<div class="${cl} inicial" style="--to:${to(l.titol)}">${esc(l.titol.charAt(0))}</div>`;
const nomAutor = (l) => (autorDe(l) || {}).nom || l.autor;

function targetaLlibre(l, curta = false) {
  return `<li class="llibre">
    <a class="capa" href="#/llibre/${esc(l.slug)}" aria-label="${esc(l.titol)}">${coberta(l, "portada")}</a>
    <div class="text">
      <h2><a href="#/llibre/${esc(l.slug)}">${esc(l.titol)}</a></h2>
      ${l.autor ? `<span class="data">${esc(nomAutor(l))}</span>` : ""}
      <p>${esc(l.resum)}${l.resum.length >= 200 ? "…" : ""}</p>
      ${botons(l, curta)}
    </div></li>`;
}

function pintaLlibres() {
  document.title = "Llibres · Quadern de ruta";
  contingut.innerHTML = `<h1 class="titol-vista">Llibres</h1>` + (llibres.length
    ? `<ul class="llibres">${llibres.map((l) => targetaLlibre(l)).join("")}</ul>`
    : `<div class="buit">Encara no hi ha llibres. Posa un .docx a la carpeta <code>llibres/</code> i els EPUB/PDF a <code>descarregues/</code>, i executa <code>npm run build</code>.</div>`);
}

function pintaLlibre(l) {
  document.title = l.titol + " · Quadern de ruta";
  const a = autorDe(l);
  const autor = l.autor ? `<span class="data">${a ? `<a class="autor" href="#/autor/${esc(a.slug)}">${esc(a.nom)}</a>` : esc(l.autor)}</span>` : "";
  contingut.innerHTML = `
    <a class="enrere" href="#/llibres">← Tots els llibres</a>
    <section class="perfil">
      ${coberta(l, "portada gran")}
      <div class="bio"><h1>${esc(l.titol)}</h1>${autor}${l.sinopsi}${botons(l)}</div>
    </section>`;
}

// ----- Equip i pàgina d'autor -----
const retrat = (a, cl) => a.foto
  ? `<img class="${cl}" src="${esc(a.foto)}" alt="Foto de ${esc(a.nom)}" loading="lazy">`
  : `<div class="${cl} inicial" style="--to:${to(a.nom)}">${esc(a.nom.charAt(0))}</div>`;

function pintaEquip() {
  document.title = "Equip · Quadern de ruta";
  contingut.innerHTML = `<h1 class="titol-vista">Equip</h1>` + (equip.length
    ? `<ul class="quadricula">${equip.map((a) => `
        <li class="targeta persona"><a href="#/autor/${esc(a.slug)}">
          ${retrat(a, "foto")}
          <div class="text">
            <h2>${esc(a.nom)}</h2>
            <p>${esc(a.resum)}${a.resum.length >= 140 ? "…" : ""}</p>
            <span class="data">${plural(articlesDe(a).length)}</span>
          </div></a></li>`).join("")}</ul>`
    : `<div class="buit">Encara no hi ha autors. Posa un .docx a la carpeta <code>autors/</code> i executa <code>npm run build</code>.</div>`);
}

function pintaAutor(a) {
  document.title = a.nom + " · Quadern de ruta";
  const seus = articlesDe(a);
  contingut.innerHTML = `
    <a class="enrere" href="#/equip">← Tot l'equip</a>
    <section class="perfil">
      ${retrat(a, "retrat")}
      <div class="bio"><h1>${esc(a.nom)}</h1>${a.bio}</div>
    </section>
    <h2 class="subtitol">Articles de ${esc(a.nom)}</h2>
    ${seus.length ? `<ul class="quadricula">${seus.map(targeta).join("")}</ul>`
      : `<div class="buit">Encara no ha escrit cap article.</div>`}`;
}

// ----- Sobre el blog (contingut de sobre.json) i peu -----
function pintaSobre() {
  document.title = (sobre.titol || "Sobre el blog") + " · Quadern de ruta";
  contingut.innerHTML = `
    <div class="lectura">
      <a class="enrere" href="#/">← Tornar</a>
      <article>
        <h1>${esc(sobre.titol || "Sobre el blog")}</h1>
        ${paragrafsSobre().map((p) => `<p>${md(p)}</p>`).join("")}
      </article>
    </div>`;
}
function pintaPeu() {
  const p = document.getElementById("contacte");
  if (sobre.contacte) { p.innerHTML = `<strong>Contacte.</strong> ${md(sobre.contacte)}`; p.hidden = false; }
}

// ----- Entrada -----
function pintaEntrada(p) {
  document.title = p.title + " · Quadern de ruta";
  const a = autorDe(p);
  const autor = p.autor
    ? ` · ${a ? `<a class="autor" href="#/autor/${esc(a.slug)}">${esc(a.nom)}</a>` : esc(p.autor)}` : "";
  contingut.innerHTML = `
    <div class="lectura">
      <a class="enrere" href="#/">← Tornar</a>
      <article>
        <h1>${esc(p.title)}</h1>
        <span class="data">${dataBonica(p.date)} · ${esc(p.categoria)}${autor}</span>
        ${p.html}
      </article>
    </div>`;
  contingut.querySelectorAll("article pre").forEach((pre) => { // botó "Copia" als blocs de codi
    const b = document.createElement("button");
    b.className = "copia"; b.type = "button"; b.textContent = "Copia";
    b.addEventListener("click", async () => {
      try { await navigator.clipboard.writeText(pre.innerText.replace(/Copia$/, "").trimEnd()); b.textContent = "Copiat"; }
      catch { b.textContent = "No s'ha pogut"; }
      setTimeout(() => (b.textContent = "Copia"), 1500);
    });
    pre.appendChild(b);
  });
}

function ruta() {
  const r = decodeURIComponent(location.hash.replace(/^#\/?/, ""));
  const p = posts.find((x) => x.slug === r);
  if (r === "articles") { filtre = "Totes"; consulta = ""; marcaNav("articles"); pintaArxiu(); }
  else if (r === "llibres") { marcaNav("llibres"); pintaLlibres(); }
  else if (r.startsWith("llibre/")) {
    const l = llibres.find((x) => x.slug === r.slice(7));
    marcaNav("llibres"); l ? pintaLlibre(l) : pintaLlibres();
  }
  else if (r === "sobre" && paragrafsSobre().length) { marcaNav("sobre"); pintaSobre(); }
  else if (r === "equip") { marcaNav("equip"); pintaEquip(); }
  else if (r.startsWith("autor/")) {
    const a = equip.find((x) => x.slug === r.slice(6));
    marcaNav("equip"); a ? pintaAutor(a) : pintaEquip();
  }
  else if (p) { marcaNav(""); pintaEntrada(p); }
  else { marcaNav("home"); pintaInici(); }
  window.scrollTo(0, 0);
}

// Cercador i filtre (s'actualitza només la llista, perquè l'input no perdi el focus)
contingut.addEventListener("input", (e) => {
  if (e.target.id === "cerca") { consulta = e.target.value; actualitzaArxiu(); }
});
contingut.addEventListener("click", (e) => {
  const b = e.target.closest(".xip");
  if (b) { filtre = b.dataset.cat; actualitzaArxiu(); }
});

// Notes a peu de pàgina (#footnote-N): no han de canviar la ruta
document.addEventListener("click", (e) => {
  const a = e.target.closest('a[href^="#footnote-"], a[href^="#endnote-"]');
  if (!a) return;
  e.preventDefault();
  const destí = document.getElementById(a.getAttribute("href").slice(1));
  if (destí) {
    document.querySelectorAll(".notes li.activa").forEach((n) => n.classList.remove("activa"));
    destí.scrollIntoView({ block: "center" });
    destí.classList.add("activa");
  }
});

window.addEventListener("hashchange", () => {
  const h = location.hash;
  if (h === "#contacte") return; // àncora del peu
  ruta();
});
pintaPeu();
ruta();
