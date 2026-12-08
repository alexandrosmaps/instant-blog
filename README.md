# Quadern de ruta — blog generat des de documents Word

Un blog estàtic (HTML, CSS i JavaScript simple) on **les entrades, els autors i els llibres s'escriuen en Word (`.docx`) o en LibreOffice (`.odt`)**.
Un script de Node (`build.js`) llegeix els documents i els converteix en dades que la web mostra.

## Estructura de carpetes

```
blog/
├── docs/               Words de les ENTRADES (un .docx per entrada)
├── autors/             Words dels AUTORS (un .docx per persona: foto, nom i presentació)
├── llibres/            Words dels LLIBRES (un .docx per llibre: portada, títol i sinopsi)
├── descarregues/       Els EPUB i PDF dels llibres (es poden baixar des de la web)
├── sobre.json          Contingut de la pàgina "Sobre el blog" (l'edites tu)
├── build.js            El node que converteix els Words
├── package.json
├── .github/workflows/pages.yml   Fa que GitHub només publiqui la carpeta site/
└── site/               LA WEB (és el que es publica)
    ├── index.html, style.css, app.js     Part estàtica i part dinàmica
    ├── posts/          Una entrada convertida per fitxer .json (aquí edites autor, categoria...)
    ├── equip/          Un autor convertit per fitxer .json
    ├── llibres/        Un llibre convertit per fitxer .json
    ├── descarregues/   Còpia publicada dels EPUB/PDF (es genera sola)
    ├── img/            Imatges extretes dels Words
    ├── posts-data.js   Llista d'entrades (es genera sola)
    ├── equip-data.js   Llista d'autors (es genera sola)
    ├── llibres-data.js Llista de llibres (es genera sola)
    └── sobre-data.js   Còpia de sobre.json per a la web (es genera sola)
```

Mai cal editar a mà `posts-data.js`, `equip-data.js`, `llibres-data.js` ni `sobre-data.js`: es regeneren a cada `npm run build`.

## Requisits i primera vegada

1. Instal·la [Node.js](https://nodejs.org).
2. Dins de la carpeta `blog/`, un cop: `npm install`.
3. **Només si fas servir `.odt`**: instal·la [LibreOffice](https://www.libreoffice.org) (el build l'utilitza en segon pla per convertir els `.odt` a `.docx`). Si només fas servir `.docx`, no el necessites.

## Flux de treball habitual

**Afegir una entrada**
1. Posa el `.docx` a `docs/`.
2. `npm run build`
3. Obre `site/index.html` al navegador per revisar-ho.
4. (Opcional) Obre `site/posts/<nom>.json` i omple `autor`, `categoria` i `PaginaPrincipal` (vegeu més avall). Després torna a executar `npm run build`.
5. Puja els canvis a GitHub (vegeu "Publicar").

**Afegir un autor/a**
1. Crea un Word a `autors/` amb: una **foto**, el **nom** (com a encapçalament o com a primer paràgraf curt, de menys de 60 caràcters) i el **text de presentació**.
2. `npm run build`. Es crea la seva targeta a **Equip** i la seva pàgina `#/autor/<nom>`.

**Afegir un llibre**
1. Crea un Word a `llibres/` amb: la **portada** (una imatge), el **títol** (encapçalament o primer paràgraf curt, de menys de 120 caràcters) i la **sinopsi**.
2. Posa l'EPUB i/o el PDF a `descarregues/` amb **el mateix nom que el Word** (`El_meu_llibre.docx` → `El_meu_llibre.epub` i `El_meu_llibre.pdf`; no importen majúscules, accents ni espais/guions baixos). Pots posar-ne només un dels dos.
3. `npm run build`. Surt a la pestanya **Llibres** amb la portada, la sinopsi i els botons de descàrrega.

## Fitxers `.odt` (LibreOffice)

Pots posar `.odt` a `docs/`, `autors/` i `llibres/` igual que els `.docx`, i barrejar-los. El build converteix cada `.odt` a `.docx` amb LibreOffice (`soffice`, que detecta sol a Windows, macOS i Linux) i després segueix el procés normal. El nom, la data (pel nom del fitxer o la de modificació) i la resta funcionen igual.

- Si hi ha `Foo.docx` i `Foo.odt`, es fa servir el `.docx` i s'ignora l'`.odt` (el build ho avisa).
- Si LibreOffice no està instal·lat, el build avisa amb "NO s'ha pogut convertir…" i salta aquell fitxer; la resta es processa. Alternativa: desa el document com a `.docx` des de l'editor.
- Estils d'`.odt` reconeguts: `Preformatted Text` i `Source Text` (codi), `Quotations` i `Block Quotation` (cites), `Title` i els encapçalaments. També funcionen els estils propis `Code`/`Code Char`/`Codi`/`Cita` descrits a sota.
- Pot sortir algun avís de la conversió (per exemple sobre estils interns de LibreOffice): normalment són innocus.
- La primera conversió pot trigar uns segons per document.

## Com cal escriure el Word

**Entrades (`docs/`)**
- **Títol**: el primer encapçalament del document (o l'estil "Títol"). Si no n'hi ha, es fa servir el nom del fitxer; si el primer paràgraf repeteix el títol, s'elimina.
- **Data i títol pel nom del fitxer** (opcional): `2026-10-05-El-meu-titol.docx`. Sense això, la data és la de modificació del fitxer.
- **Es converteixen**: negreta, cursiva, encapçalaments, llistes, taules, cites, enllaços, imatges i notes a peu de pàgina.
- **Enllaços** externs: s'obren en una pestanya nova.
- **Imatges**: s'extreuen a `site/img/<entrada>/`. La primera fa de miniatura a les targetes.
- **Notes a peu de pàgina**: surten en una secció "Notes" al final, amb enllaç de tornada.
- **Cites**: estil de paràgraf `Quote` o `Cita`.
- **Codi**: Word no porta aquests estils per defecte; crea'ls una vegada amb aquests noms exactes.
  - Bloc de codi: estil de paràgraf `Code` (també `Codi`, `Source Code`, `HTML Preformatted`). Les línies seguides formen un sol bloc i es conserven les línies en blanc i la indentació.
  - Codi dins d'una frase: estil de caràcter `Code Char` (també `Codi Char`, `Verbatim Char`, `HTML Code`).
  - Cada bloc té un botó **Copia**. No hi ha colors de sintaxi.
  - Si el teu Word fa servir un altre nom d'estil, el build avisa amb un missatge; afegeix-lo a la llista `STYLE_MAP` de `build.js`.

**Autors (`autors/`)**
- La **primera imatge** és la foto. Es mostra a la targeta d'Equip i a la pàgina de l'autor.
- El **nom** és el primer encapçalament (o, si no n'hi ha, un primer paràgraf curt). Si no, es fa servir el nom del fitxer.
- La resta del text és la presentació (negreta, cursiva i enllaços es conserven).

## La pàgina "Sobre el blog" (`sobre.json`)

El contingut de la pàgina **Sobre el blog** i el contacte del peu surten del fitxer `sobre.json`, a l'arrel del projecte:

```json
{
  "titol": "Sobre el blog",
  "text": [
    "Primer paràgraf.",
    "Segon paràgraf, amb **negreta**, *cursiva* i un [enllaç](https://exemple.cat)."
  ],
  "contacte": "hola@exemple.cat"
}
```

- **`titol`**: títol de la pàgina i de la secció de l'Inici.
- **`text`**: llista de paràgrafs. Admet `**negreta**`, `*cursiva*` i `[text](https://enllaç)`.
- **`contacte`**: es mostra al peu de totes les pàgines (admet `[escriu-nos](mailto:hola@exemple.cat)`). Si el deixes buit, no surt.
- **`resum`** (opcional): text curt per a la secció "Sobre el blog" de l'Inici. Si no el poses, s'hi mostra el principi del primer paràgraf (màxim ~280 caràcters).

Després d'editar `sobre.json`, executa `npm run build`. Si el fitxer té un error de format (una coma de més, unes cometes sense tancar…), el build t'ho avisa.

## Els camps que edites a mà (`site/posts/<nom>.json`)

Estan a dalt de tot de cada fitxer:

```json
"autor": "Marta Puig",
"categoria": "Viatges",
"PaginaPrincipal": 1,
```

- **`autor`**: el nom de la persona. Ha de coincidir amb el nom del seu Word d'autor (no importen majúscules ni accents). Surt a l'article com a enllaç a la seva pàgina. Si l'autor no té Word a `autors/`, surt com a text sense enllaç. Per defecte és buit.
- **`categoria`**: surt a la targeta, a l'article i al filtre de l'arxiu. Per defecte és `"General"`. Escriu-la sempre igual ("Viatges" i "viatges" serien dues categories).
- **`PaginaPrincipal`**: posició a l'Inici (`1` = primera). `null` = sense posició fixa. També existeix als llibres (`site/llibres/<nom>.json`) per triar els 3 llibres destacats.

Els llibres també tenen el camp `"autor"` a `site/llibres/<nom>.json` (opcional; surt a la targeta i enllaça a la pàgina de l'autor).

Després d'editar un `.json`, executa `npm run build` perquè la web s'actualitzi (no reconverteix els Words, només torna a reunir les dades).

## Com es veu la web

- **Inici**: tres seccions.
  1. **Articles**: quadrícula de 3 columnes × 2 files, màxim **6 entrades**. Primer surten les que tenen `PaginaPrincipal` (per ordre); si en falten, s'omple amb les més noves. Si en marques més de 6, només surten les 6 primeres.
  2. **Llibres destacats**: **3 llibres**, triats igual amb el `PaginaPrincipal` del seu `.json`; si en falten, s'omple amb la resta per ordre alfabètic. Cada llibre té botons de descàrrega.
  3. **Sobre el blog**: un extracte de `sobre.json` amb un botó "Saber-ne més" que porta a la pàgina completa.
  Si una secció no té contingut (per exemple, cap llibre), no es mostra.
- **Sobre el blog**: pàgina pròpia (`#/sobre`) amb el text de `sobre.json`.
- **Articles**: arxiu amb **totes** les entrades, un **cercador pel títol** (sense distingir accents ni majúscules) i filtre per categoria. Es poden combinar.
- **Llibres**: una targeta per llibre amb portada, títol, sinopsi i botons **Descarrega EPUB / PDF** (només surten els formats que existeixen). En clicar el títol o la portada s'obre la pàgina del llibre amb la sinopsi completa. Els llibres van ordenats alfabèticament.
- **Equip**: una targeta per autor (foto, nom, resum i nombre d'articles). En clicar-la s'obre la seva pàgina amb foto, nom, presentació i tots els seus articles.
- **Entrada**: títol, data, categoria i autor (enllaç).
- Responsive (3 → 2 → 1 columnes) i mode fosc automàtic.

## Build incremental

`npm run build` **només converteix els Words nous**; els que ja s'han convertit s'ometen i no es sobreescriuen (així no perds el que has editat als `.json`).

- Si edites un Word ja convertit, el build t'ho avisa però no el toca.
- Per regenerar-ho tot: `npm run build -- --force`. Es conserven `autor`, `categoria` i `PaginaPrincipal`.
- **Esborrar una entrada**: elimina `site/posts/<nom>.json` i `site/img/<nom>/` (i treu-la també de `_manifest.json` o deixa que `--force` no la torni a crear si has esborrat el Word). Esborrar només el `.docx` **no** treu l'entrada de la web.
- **Esborrar un llibre**: elimina `site/llibres/<nom>.json` i `site/img/llibres/<nom>/`. Per treure només una descàrrega, esborra l'EPUB/PDF de `descarregues/` i fes `npm run build` (també s'esborra de `site/descarregues/`).
- **Esborrar un autor**: elimina `site/equip/<nom>.json` i `site/img/autors/<nom>/`.
- Si canvies el nom dins del Word d'un autor i fas `--force`, el fitxer antic a `site/equip/` no s'esborra sol.

## Publicar a GitHub Pages

GitHub **només publica** la carpeta `site/`; no instal·la ni converteix res. La conversió la fas tu en local.

**Configuració (una vegada)**
1. Crea un repositori **públic** a github.com.
2. Puja-hi tot el contingut de `blog/` (inclosa la carpeta oculta `.github`).
3. A **Settings → Pages**, a **Source** tria **GitHub Actions**.
4. A la pestanya **Actions**, el workflow "Publicar blog" s'executa; quan acaba (≈1 min) la web és a `https://EL-TEU-USUARI.github.io/NOM-DEL-REPO/`.

**Cada vegada que afegeixes alguna cosa**

Després de `npm run build`, puja els canvis:
```
git add .
git commit -m "Nova entrada"
git push
```
(També pots pujar-ho des de la web de GitHub amb **Add file → Upload files**.) El que ha d'arribar sempre: `site/posts-data.js`, `site/equip-data.js`, `site/llibres-data.js`, `site/sobre-data.js`, `site/posts/`, `site/equip/`, `site/llibres/`, `site/descarregues/` i `site/img/`. Els EPUB/PDF s'han de pujar (via `site/descarregues/`) perquè es puguin baixar. Pujar `docs/` i `autors/` és opcional, però serveix de còpia de seguretat.

## Personalitzar

- **Nom del blog i banner**: `site/index.html`. **Sobre el blog i contacte**: `sobre.json` (el contacte `hola@exemple.cat` és de mostra).
- **Colors i tipografia**: les variables del principi de `site/style.css`.
- **Nombre d'entrades i de llibres a l'Inici**: `MAX_INICI` i `MAX_LLIBRES` a `site/app.js`.
- **Contingut de mostra**: `docs/Lorem_Ipsum.docx`, `autors/Marta_Puig.docx` i `llibres/El_llibre_de_mostra.docx` (amb els seus fitxers a `descarregues/`) són de prova; pots esborrar-los (i els seus fitxers `.json` i imatges, com s'explica a dalt).

## Problemes habituals

- **No surt una entrada nova**: has executat `npm run build`? Has pujat `site/posts-data.js`?
- **Un llibre surt sense botons de descàrrega**: l'EPUB/PDF ha de dir-se igual que el Word del llibre; el build avisa quan no troba cap fitxer.
- **He canviat `sobre.json` i no es veu**: has executat `npm run build` i has pujat `site/sobre-data.js`?
- **L'autor no té enllaç**: comprova que el nom del `.json` coincideix amb el del Word d'autor i que has fet `npm run build` després d'editar.
- **Un `.odt` no es converteix**: comprova que LibreOffice està instal·lat i que no hi ha una còpia `.docx` amb el mateix nom.
- **El codi surt com a text normal**: l'estil del Word no té el nom exacte (`Code` / `Code Char`); mira els avisos del build.
- **A GitHub la pàgina surt en blanc**: comprova que a Settings → Pages el Source és **GitHub Actions**.
- **`npm install` falla amb un error de symlink**: passa en carpetes sincronitzades o de sistemes que no admeten enllaços simbòlics; copia el projecte a una carpeta normal del teu disc.
