import { createHash } from 'node:crypto';
import { cp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { dosyaDeneyleri } from './dosya-deneyleri.mjs';
import MarkdownIt from 'markdown-it';
import katex from 'katex';
import { parseFragment, serialize, serializeOuter } from 'parse5';

const markdown = new MarkdownIt();
const basePath = (process.env.SITE_BASE_PATH || '').replace(/\/$/, '');
const writePage = (path, html) => writeFile(path, html.replace(/(\b(?:href|src)=")\/(?!\/)/g, '$1' + basePath + '/'));
const versionedAssets = (await readdir('src/assets')).filter(name => /\.(css|js)$/.test(name));
const assetVersions = new Map(await Promise.all(versionedAssets.map(async name => {
  const content = await readFile(`src/assets/${name}`);
  return [name, createHash('sha256').update(content).digest('hex').slice(0, 10)];
})));
const assetUrl = name => `/assets/${name}?v=${assetVersions.get(name)}`;
const profile = JSON.parse(await readFile('content/ozgecmis.json', 'utf8'));
const site = JSON.parse(await readFile('content/site.json', 'utf8'));
const siteName = site.ad;
const dateFormat = new Intl.DateTimeFormat('tr-TR', { dateStyle: 'long', timeZone: 'UTC' });
const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[char]);
const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const coverStyles = new Set(['curve', 'notes', 'shape']);
const titleSlug = title => title.toLocaleLowerCase('tr').normalize('NFD')
  .replace(/\p{M}/gu, '').replaceAll('ı', 'i').replace(/[^a-z0-9]+/g, '-')
  .replace(/^-|-$/g, '');

const experiments = {
  ...dosyaDeneyleri,
  curve: () => `
    <figure class="experiment" data-experiment="curve">
      <figcaption>Hareket eğrileri</figcaption>
      <div class="experiment-controls" role="group" aria-label="Hareket eğrisi">
        <button type="button" data-curve="linear" aria-pressed="false">Doğrusal</button>
        <button type="button" data-curve="smooth" aria-pressed="true">Yumuşak</button>
        <button type="button" data-curve="sharp" aria-pressed="false">Keskin</button>
      </div>
      <canvas class="experiment-graph" role="img" aria-label="Yumuşak eğride yol, başta ve sonda yavaş artar."></canvas>
      <div class="motion-lanes" aria-label="Hareket karşılaştırması">
        <div class="motion-lane"><span>Referans</span><div class="track"><i data-reference></i></div></div>
        <div class="motion-lane"><span>Seçilen</span><div class="track"><i data-selected></i></div></div>
      </div>
      <div class="experiment-bottom"><p data-curve-note aria-live="polite">Başta ve sonda yavaş, ortada hızlı.</p><button type="button" data-replay>Yeniden oynat</button></div>
    </figure>`,
  notes: () => `
    <figure class="experiment" data-experiment="notes">
      <figcaption>Notun üç hâli</figcaption>
      <div class="experiment-controls" role="group" aria-label="Notun aşaması">
        <button type="button" data-note="raw" aria-pressed="true">Ham not</button>
        <button type="button" data-note="groups" aria-pressed="false">Grupla</button>
        <button type="button" data-note="draft" aria-pressed="false">Taslak</button>
      </div>
      <div class="note-sample" aria-live="polite">
        <div data-note-panel="raw"><ul><li>Sabah kıyı sakin.</li><li>Akşam ışık değişiyor.</li><li>Aynı rota günün iki saatinde nasıl hissettiriyor?</li><li>Seslere ve mola verdiğim yere dikkat et.</li></ul></div>
        <div data-note-panel="groups" hidden><p><strong>Soru</strong><br>Aynı rota günün iki saatinde nasıl hissettiriyor?</p><p><strong>Gözlemler</strong><br>Sabah kıyı sakin. Akşam ışık değişiyor.</p><p><strong>Sonraki yürüyüş</strong><br>Sesleri dinle ve mola verdiğim yeri not et.</p></div>
        <div data-note-panel="draft" hidden><p><strong>Aynı rota, iki ayrı saat</strong></p><p>Sabah kıyı boyunca yürürken durup suyu dinledim. Akşam aynı noktada ışık değişmişti ve yürümeye devam ettim. Bir dahaki sefere seslerdeki farkı ve nerede durmak istediğimi not edeceğim.</p></div>
      </div>
    </figure>`,
  shape: index => `
    <figure class="experiment" data-experiment="shape">
      <figcaption>Çokgen tabanlı piramit</figcaption>
      <div class="range-control"><label for="sides-${index}">Taban kenarı</label><input id="sides-${index}" type="range" min="3" max="10" value="5"><output for="sides-${index}" data-sides>5</output></div>
      <canvas class="experiment-graph shape-graph" role="img" aria-label="Beşgen tabanlı piramit çizimi"></canvas>
      <p class="shape-hint" hidden>Sürükleyerek veya ok tuşlarıyla döndür.</p>
      <dl class="shape-stats" aria-live="polite"><div><dt>Yüz</dt><dd data-faces>6</dd></div><div><dt>Kenar</dt><dd data-edges>10</dd></div><div><dt>Köşe</dt><dd data-vertices>6</dd></div></dl>
    </figure>`,
};

function renderArticle(source) {
  const tokens = markdown.parse(source, {});
  const headings = [];
  const usedIds = new Set();
  for (const [index, token] of tokens.entries()) {
    if (token.type !== 'inline') continue;
    const previous = tokens[index - 1];
    if (previous?.type === 'heading_open') {
      const label = token.children.filter(child => ['text', 'code_inline', 'image'].includes(child.type))
        .map(child => child.content).join('');
      const base = titleSlug(label) || 'bolum';
      let id = base;
      let count = 2;
      while (usedIds.has(id)) id = `${base}-${count++}`;
      usedIds.add(id);
      previous.attrSet('id', id);
      if (previous.tag === 'h2') headings.push({ id, label });
    }
    const experiment = token.content.match(/^::: deney ([a-z]+)$/);
    if (previous?.type === 'paragraph_open' && experiment) {
      const render = Object.hasOwn(experiments, experiment[1]) && experiments[experiment[1]];
      if (!render) throw new Error(`Bilinmeyen deney: ${experiment[1]}`);
      previous.hidden = true;
      tokens[index + 1].hidden = true;
      token.type = 'html_block';
      token.content = render(index);
    }
  }
  return { headings, html: markdown.renderer.render(tokens, markdown.options, {}) };
}

async function readArticle(file) {
  const slug = file.slice(0, -3);
  const source = await readFile(`content/yazilar/${file}`, 'utf8');
  const match = source.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/);
  if (!slugPattern.test(slug) || !match) throw new Error(`Yazı adı veya üst bilgisi geçersiz: ${file}`);
  const info = JSON.parse(match[1]);
  if (info.taslak) return null;
  if (!['baslik', 'ozet', 'tarih', 'kategori'].every(field => typeof info[field] === 'string' && info[field].trim())
      || !/^\d{4}-\d{2}-\d{2}$/.test(info.tarih) || !Number.isFinite(Date.parse(info.tarih))
      || new Date(info.tarih).toISOString().slice(0, 10) !== info.tarih) {
    throw new Error(`Eksik veya geçersiz yazı bilgisi: ${file}`);
  }
  if (info.html === true) {
    const html = await readFile(`content/yazilar/${slug}.html`, 'utf8');
    const headings = Array.from(html.matchAll(/<h2 id="([a-z0-9-]+)">([^<]+)<\/h2>/g),
      ([, id, label]) => ({ id, label: markdown.utils.unescapeAll(label) }));
    const rendered = html.replace(/<span class="tex">([^<]+)<\/span>/g, (_, formula) =>
      katex.renderToString(markdown.utils.unescapeAll(formula), { output: 'mathml', throwOnError: true }));
    return { ...info, slug, minutes: info.okumaSuresi, html: rendered, headings };
  }
  const words = match[2].replace(/^::: deney [a-z]+$/gm, '').trim().split(/\s+/u).length;
  return { ...info, slug, minutes: Math.max(1, Math.ceil(words / 180)), ...renderArticle(match[2]) };
}

const posts = (await Promise.all((await readdir('content/yazilar'))
  .filter(file => file.endsWith('.md')).map(readArticle)))
  .filter(Boolean).sort((a, b) => b.tarih.localeCompare(a.tarih) || a.slug.localeCompare(b.slug));

function layout({ title, summary, page, body, scripts = [] }) {
  const fullTitle = title === siteName ? title : `${title} · ${siteName}`;
  return `<!doctype html>
<html lang="tr">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <meta name="description" content="${escape(summary)}">
  <meta name="theme-color" content="${page === 'home' ? '#d4d0c6' : '#f8f6ef'}">
  <title>${escape(fullTitle)}</title>
  <link rel="icon" type="image/png" href="/assets/favicon.png">
  <link rel="stylesheet" href="${assetUrl('style.css')}">
  ${page === 'home' ? `<link rel="stylesheet" href="${assetUrl('paper.css')}">` : ''}
  ${scripts.includes('dosyalar') ? `<link rel="stylesheet" href="${assetUrl('dosyalar.css')}">` : ''}
  ${scripts.map(script => `<script type="module" src="${assetUrl(script + '.js')}"></script>`).join('\n  ')}
</head>
<body data-page="${page}">
  <a class="skip" href="#icerik">İçeriğe geç</a>
  ${page === 'home' ? '' : `<header class="site-header">
    <div class="shell header-row">
      <a class="brand" href="/" ${page === 'home' ? 'aria-current="page"' : ''}><span class="brand-mark" aria-hidden="true"></span><span>${escape(siteName)}</span></a>
      <nav aria-label="Ana menü">
        <a href="/#yazilar" ${page === 'post' ? 'aria-current="true"' : ''}>Düşüncelerim</a>
        <a href="/ozgecmis/" ${page === 'cv' ? 'aria-current="page"' : ''}>Ben kimim?</a>
      </nav>
    </div>
  </header>`}
  ${body}
  ${page === 'home' ? '' : `<footer class="site-footer">
    <div class="shell footer-row"><a class="brand" href="/"><span class="brand-mark" aria-hidden="true"></span><span>${escape(siteName)}</span></a><a href="/ozgecmis/">Ben kimim?</a></div>
  </footer>`}
</body>
</html>`;
}

function meta(post) {
  return `<span>${post.ornek ? 'Örnek<span class="meta-dot" aria-hidden="true"></span>' : ''}<time datetime="${escape(post.tarih)}">${dateFormat.format(new Date(post.tarih))}</time><span class="meta-dot" aria-hidden="true"></span>${post.minutes} dk</span>`;
}

function card(post) {
  const cover = coverStyles.has(post.gorsel) ? post.gorsel : 'default';
  return `<article class="post-card" data-category="${escape(post.kategori)}">
    <a class="post-link" href="/yazilar/${post.slug}/">
      ${post.kapak
        ? `<div class="post-art"><img src="/assets/${escape(post.kapak)}" width="768" height="432" alt=""></div>`
        : `<div class="post-art art-${cover}"><canvas aria-hidden="true" data-cover="${cover}"></canvas></div>`}
      <div class="post-card-content">
        <span class="category">${escape(post.kategori)}</span>
        <h3>${escape(post.baslik)}</h3>
        <p>${escape(post.ozet)}</p>
        <div class="post-meta">${meta(post)}</div>
      </div>
    </a>
  </article>`;
}

const [lead, ...otherPosts] = posts;
const issueStories = otherPosts.filter(post => post.tarih === lead.tarih).slice(0, 3);
const archive = otherPosts.filter(post => !issueStories.includes(post));
const categories = [...new Set(archive.map(post => post.kategori))];
const issueDate = lead && new Intl.DateTimeFormat('tr-TR', { dateStyle: 'full', timeZone: 'UTC' }).format(new Date(lead.tarih));
const issue = String(posts.length).padStart(2, '0');
const author = escape(profile.ad || '@' + site.kullanici);

function frontStory(post) {
  const edition = post.gazete || {};
  const href = `/yazilar/${post.slug}/`;
  const photo = edition.fotograf || post.kapak;
  const columns = issueStories.length ? issueStories.map(story =>
    `<article><span class="column-topic">${escape(story.kategori)}</span>
      <h3><a href="/yazilar/${story.slug}/">${escape(story.baslik)}</a></h3>
      <p>${escape(story.ozet)}</p></article>`) : (edition.bolumler || []).map(section => {
    const heading = post.headings.find(h => h.id === section.id);
    if (!heading) throw new Error(`Gazete bölüm bağlantısı bulunamadı: ${post.slug}#${section.id}`);
    return `<article><span class="column-topic">${escape(section.konu)}</span>
      <h3><a href="${href}#${heading.id}">${escape(heading.label)}</a></h3>
      <p>${escape(section.ozet)}</p></article>`;
  });
  return `<article class="press-lead${photo ? '' : ' text-edition'}">
    <div class="lead-copy">
      <p class="press-kicker"><b>Manşet</b><span>${escape(edition.dosya || post.kategori)}</span></p>
      <h2><a href="${href}">${escape(edition.manset || post.baslik)}</a></h2>
      <p class="lead-summary">${escape(post.ozet)}</p>
      <div class="lead-links"><a href="${href}">Yazıyı oku <span aria-hidden="true">→</span></a><span>${post.minutes} dk okuma</span></div>
    </div>
    ${photo ? `<figure class="lead-photo"><div><img src="/assets/${escape(photo)}" alt="${escape(edition.alt || '')}" width="768" height="510"></div>
      ${edition.altyazi ? `<figcaption><span>${escape(edition.altyazi)}</span> ${edition.kaynak ? `<a href="${escape(edition.kaynak)}">${escape(edition.kredi)}</a>` : escape(edition.kredi)}</figcaption>` : ''}</figure>` : ''}
    </article>
    ${columns.length ? `<section class="press-columns" aria-label="${issueStories.length ? 'Bu sayıdaki diğer yazılar' : 'Manşet yazısından bölümler'}">${columns.join('')}</section>` : ''}`;
}

function insideStory(post) {
  const path = `/yazilar/${post.slug}/`;
  const blocks = parseFragment(post.html).childNodes.filter(node => node.tagName);
  const heading = blocks[0]?.tagName === 'h2' ? blocks.shift() : null;
  const opening = [];
  while (opening.length < 3 && ['p', 'ul', 'ol', 'blockquote', 'pre'].includes(blocks[0]?.tagName)) {
    opening.push(blocks.shift());
  }
  // Relative references in an excerpt still belong to the original article.
  function articleReferences(node) {
    for (const attr of node.attrs || []) {
      if (['href', 'src'].includes(attr.name) && !/^(?:[a-z][a-z\d+.-]*:|\/)/i.test(attr.value)) {
        const url = new URL(attr.value, 'https://persona.invalid' + path);
        attr.value = url.pathname + url.search + url.hash;
      }
    }
    for (const child of node.childNodes || []) articleReferences(child);
  }
  opening.forEach(articleReferences);
  const nextHeading = blocks[0]?.tagName === 'h2' && blocks[0].attrs.find(a => a.name === 'id')?.value;
  const nextLink = path + (nextHeading ? '#' + encodeURIComponent(nextHeading) : '');
  const related = post.headings.filter(h => h.id !== heading?.attrs.find(a => a.name === 'id')?.value).slice(0, 3);
  return `<article class="inside-story">
    <header class="inside-title"><p class="press-kicker"><b>${escape(post.kategori)}</b><span>${escape(post.gazete?.dosya || 'Manşetin devamı')}</span></p>
      <h1>${heading ? serialize(heading) : escape(post.sayfaBasligi || post.baslik)}</h1>
      <p class="inside-byline">${author} · ${escape(issueDate)}</p></header>
    <div class="inside-layout"><div class="inside-body">
      ${opening.length ? opening.map(node => serializeOuter(node)).join('\n') : `<p>${escape(post.spot || post.ozet)}</p>`}
      <p class="lead-links"><a href="${nextLink}">${nextHeading ? 'Sonraki bölümü oku' : 'Yazının tamamı'} <span aria-hidden="true">→</span></a></p>
    </div>
    ${post.kapak || related.length ? `<aside class="inside-aside" aria-label="Yazıdan">
      ${post.kapak ? `<img src="/assets/${escape(post.kapak)}" alt="" width="768" height="432">` : ''}
      ${related.length ? `<h2>Yazının devamında</h2><ul>${related.map(h => `<li><a href="${path}#${h.id}">${escape(h.label)}</a></li>`).join('')}</ul>` : ''}
    </aside>` : ''}</div></article>`;
}

function editionPage(number) {
  const front = number === 1;
  const turnLink = front
    ? '<a class="folio-link" data-turn href="/sayfa/2/">2. sayfa <span aria-hidden="true">→</span></a>'
    : '<a class="folio-link" data-turn href="/"><span aria-hidden="true">←</span> 1. sayfa</a>';
  const scripts = front && archive.length ? ['home', 'paper'] : ['paper'];
  return layout({
    title: front ? siteName : 'İkinci sayfa', summary: front ? site.giris : lead.ozet, page: 'home', scripts,
    body: `<header class="desk-bar">
    <a href="/" aria-current="page"><i class="paper-icon" aria-hidden="true"></i> Okuma masası</a>
    <nav aria-label="Gazete menüsü"><button type="button" data-fold aria-controls="gazete" aria-expanded="true" hidden>Gazeteyi katla</button><a href="/ozgecmis/">Ben kimim? <span aria-hidden="true">↗</span></a></nav>
  </header>
  <main id="icerik" class="press-desk">
    <div class="paper-stage" data-folio="${number}"><div class="paper-plane">
      <div class="under-sheet" aria-hidden="true"></div><div class="under-sheet second" aria-hidden="true"></div>
      <div class="newsprint" id="gazete">
        ${front ? `<header class="masthead">
          <div class="mast-wing"><b>Kişisel gazete</b><span>${author}</span></div>
          <h1>${escape(siteName)}</h1>
          <div class="mast-wing issue-mark"><b>Sayı</b><span>${issue}</span></div>
        </header>` : `<header class="running-head"><span>${escape(siteName)}</span><b>İç sayfa &nbsp; / &nbsp; 02</b></header>`}
        <div class="dateline"><span>Fikir ve bilim</span>${lead ? `<time datetime="${lead.tarih}">${escape(issueDate)}</time>` : ''}${lead ? turnLink : ''}</div>
        <div id="yazilar">${lead ? (front ? frontStory(lead) : insideStory(lead)) : '<p class="empty-issue">İlk yazı hazırlanıyor.</p>'}</div>
        <footer class="paper-foot"><span>${escape(siteName)} · ${author}</span>${lead ? turnLink : ''}</footer>
      </div>
      <div class="paper-leaf" hidden aria-hidden="true" inert>
        <div class="leaf-inside"></div>
        <div class="leaf-cover"><span class="cover-name">${escape(siteName)}</span>
          <div class="cover-date">Kişisel gazete · Sayı ${issue}</div>
          ${lead ? `<strong>${escape(lead.gazete?.manset || lead.baslik)}</strong><p>${escape(lead.ozet)}</p>` : ''}
        </div>
      </div>
      ${lead ? `<a class="paper-edge" data-turn data-grip hidden tabindex="-1" aria-hidden="true" draggable="false"
        href="${front ? '/sayfa/2/' : '/'}" title="${front ? 'İkinci sayfa için sola sürükle' : 'Birinci sayfa için sağa sürükle'}"></a>` : ''}
    </div></div>
    ${front && archive.length ? `<section class="press-archive" id="arsiv"><h2>Önceki yazılar</h2>
      ${categories.length > 1 ? `<div class="filters" role="group" aria-label="Yazı kategorileri" hidden>
        <button type="button" aria-pressed="true" data-filter="">Tümü</button>
        ${categories.map(category => `<button type="button" aria-pressed="false" data-filter="${escape(category)}">${escape(category)}</button>`).join('')}</div>` : ''}
      <div class="post-grid">${archive.map(card).join('')}</div><p class="sr-only" data-filter-result aria-live="polite"></p></section>` : ''}
  </main>`,
  });
}

function postPage(post) {
  const scripts = ['article', post.betik || 'experiments'];
  const longContents = post.headings.length > 8;
  const contentsList = `<ol>${post.headings.map(heading => `<li><a href="#${heading.id}">${escape(heading.label)}</a></li>`).join('')}</ol>`;
  const contents = longContents
    ? `<details class="toc-details" data-wide-open><summary>İçindekiler</summary>${contentsList}</details>`
    : `<p>İçindekiler</p>${contentsList}`;
  return layout({
    title: post.baslik, summary: post.ozet, page: 'post', scripts,
    body: `<div class="reading-progress" aria-hidden="true"><span></span></div><main id="icerik" class="shell inner-page">
      <a class="back-link" href="/#yazilar">Düşüncelerim</a>
      <header class="page-heading">
        <div class="post-meta"><span class="category">${escape(post.kategori)}</span>${meta(post)}</div>
        <h1>${escape(post.sayfaBasligi || post.baslik)}</h1>
        <p>${escape(post.spot || post.ozet)}</p>
      </header>
      ${post.betik === 'dosyalar' && post.kapak ? `<figure class="story-picture"><img src="/assets/${escape(post.kapak)}" alt="${escape(post.gazete?.alt)}" width="1440" height="960"><figcaption>${escape(post.gazete?.altyazi)} ${escape(post.gazete?.kredi)}</figcaption></figure>` : ''}
      <div class="reading-layout">
        ${post.headings.length ? `<aside class="toc"><nav aria-label="İçindekiler">${contents}</nav></aside>` : ''}
        <article class="prose${post.betik === 'osai' ? ' osai-article' : ''}">${post.html}</article>
      </div>
    </main>`,
  });
}

function timeline(title, entries) {
  if (!entries.length) return '';
  return `<section class="cv-section"><h2>${title}</h2><div class="cv-entries">${entries.map(entry => `
    <div class="cv-entry"><div><h3>${escape(entry.baslik)}</h3><p>${escape(entry.kurum)}</p></div>
    <p class="cv-date">${escape(entry.tarih)}</p>${entry.aciklama ? `<p class="cv-detail">${escape(entry.aciklama)}</p>` : ''}</div>`).join('')}</div></section>`;
}
const profileLinks = profile.baglantilar.filter(link => /^(https?:\/\/|mailto:)/i.test(link.url));
const cvSections = [
  timeline('Deneyim', profile.deneyim),
  timeline('Eğitim', profile.egitim),
  profile.beceriler.length ? `<section class="cv-section"><h2>Beceriler</h2><ul class="cv-skills">${profile.beceriler.map(skill => `<li>${escape(skill)}</li>`).join('')}</ul></section>` : '',
  profileLinks.length ? `<section class="cv-section"><h2>Bağlantılar</h2><ul class="cv-links">${profileLinks.map(link => `<li><a href="${escape(link.url)}">${escape(link.etiket)}</a></li>`).join('')}</ul></section>` : '',
].filter(Boolean);
const cv = layout({
  title: 'Ben kimim?', summary: profile.hakkimda || 'Kişisel özgeçmiş.', page: 'cv', scripts: ['article'],
  body: `<main id="icerik" class="shell inner-page cv-page">
    <a class="back-link" href="/">Ana sayfa</a>
    <header class="page-heading cv-heading">
      <div>${profile.ad ? '<p class="category">Ben kimim?</p>' : ''}<h1>${escape(profile.ad || 'Ben kimim?')}</h1>${profile.unvan ? `<p>${escape(profile.unvan)}</p>` : ''}</div>
      ${cvSections.length ? '<button class="button secondary" type="button" data-print hidden>Yazdır / PDF</button>' : ''}
    </header>
    <div class="cv-content">
      ${profile.hakkimda ? `<section class="cv-section"><h2>Hakkımda</h2><p>${escape(profile.hakkimda)}</p></section>` : ''}
      ${cvSections.join('')}
    </div>
  </main>`,
});

await rm('dist', { recursive: true, force: true });
await mkdir('dist/ozgecmis', { recursive: true });
await cp('src/assets', 'dist/assets', { recursive: true });
const fonts = {
  '@fontsource-variable/manrope': ['manrope-latin-wght-normal.woff2', 'manrope-latin-ext-wght-normal.woff2'],
};
for (const [family, files] of Object.entries(fonts)) {
  for (const file of files) await cp(`node_modules/${family}/files/${file}`, `dist/assets/${file}`);
  await cp(`node_modules/${family}/LICENSE`, `dist/assets/${family.split('/')[1]}-LICENSE.txt`);
}
await writePage('dist/index.html', editionPage(1));
if (lead) {
  await mkdir('dist/sayfa/2', { recursive: true });
  await writePage('dist/sayfa/2/index.html', editionPage(2));
}
await writePage('dist/ozgecmis/index.html', cv);
for (const post of posts) {
  const directory = `dist/yazilar/${post.slug}`;
  await mkdir(directory, { recursive: true });
  await writePage(`${directory}/index.html`, postPage(post));
}
console.log(`Derlendi: ana sayfa, özgeçmiş, ${posts.length} yazı.`);
