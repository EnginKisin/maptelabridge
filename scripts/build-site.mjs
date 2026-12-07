import { copyFile, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { dirname, join, posix } from 'node:path'
import { fileURLToPath } from 'node:url'
import { overview, site, topics } from '../site/content.mjs'

const root = fileURLToPath(new URL('../', import.meta.url))
const output = join(root, 'public')
const escape = value => String(value).replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character])
const route = (lang, slug = '') => `${lang === 'tr' ? '/tr' : ''}/guides/${slug ? slug + '/' : ''}`
const relative = (from, to) => {
  const [pathname, suffix = ''] = to.split(/(?=[?#])/, 2)
  let result = posix.relative(from, pathname) || '.'
  if (pathname.endsWith('/') && !result.endsWith('/')) result += '/'
  return result + suffix
}
const absolute = path => new URL(path, site.origin).href
const json = value => JSON.stringify(value).replace(/</g, '\\u003c')
const labels = {
  en: { guides: 'Guides', open: 'Open app', editor: 'Open Editor', mapping: 'Open Mapping', language: 'Türkçe', skip: 'Skip to content', how: 'How to use it', example: 'Example', questions: 'Common questions', related: 'Explore the other tools', privacy: 'Your payloads stay in your browser', note: 'The workspace interface is in English. No account is required.', source: 'Source code', breadcrumb: 'Breadcrumb', view: 'Read the guide', navigation: 'Tool guides', media: 'The MaptelaBridge workspace' },
  tr: { guides: 'Rehberler', open: 'Uygulamayı aç', editor: 'Editörü aç', mapping: 'Mapping’i aç', language: 'English', skip: 'İçeriğe geç', how: 'Nasıl kullanılır?', example: 'Örnek', questions: 'Sık sorulan sorular', related: 'Diğer araçları keşfet', privacy: 'Payloadların tarayıcında kalır', note: 'Çalışma alanındaki düğme adları İngilizcedir. Hesap açman gerekmez.', source: 'Kaynak kodu', breadcrumb: 'Sayfa yolu', view: 'Rehberi oku', navigation: 'Araç rehberleri', media: 'MaptelaBridge çalışma alanı' },
}
const routes = ['/']
const analyticsNotice = {
  en: 'The live site uses Cloudflare Web Analytics for visit, country and page performance statistics. Payloads, mappings and analysis notes are not included in analytics.',
  tr: 'Canlı sitede ziyaret, ülke ve sayfa performansı istatistikleri için Cloudflare Web Analytics kullanılır. Payloadlar, eşleştirmeler ve analiz notları analitiğe dahil edilmez.',
}

function render(lang, topic) {
  const text = labels[lang]
  const data = topic ? topic[lang] : overview[lang]
  const url = route(lang, topic?.slug)
  const languageUrl = route(lang === 'en' ? 'tr' : 'en', topic?.slug)
  const href = target => escape(relative(url, target))
  const canonical = absolute(url)
  const image = topic?.image || 'editor.png'
  const openLabel = topic ? text[topic.mode] : text.open
  const app = topic ? `/?mode=${topic.mode}` : '/'
  const pageGraph = [
    { '@type': 'WebPage', '@id': canonical + '#page', url: canonical, name: data.title, description: data.description, inLanguage: lang, isPartOf: { '@id': site.origin + '/#website' }, about: { '@id': site.origin + '/#app' } },
    { '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: site.name, item: site.origin + '/' },
      { '@type': 'ListItem', position: 2, name: text.guides, item: absolute(route(lang)) },
      ...(topic ? [{ '@type': 'ListItem', position: 3, name: data.nav, item: canonical }] : []),
    ] },
  ]
  const cards = topics.filter(item => item !== topic).map(item => `<a class="guide-card" href="${href(route(lang, item.slug))}"><h3>${escape(item[lang].nav)}</h3><p>${escape(item[lang].description)}</p><span>${escape(text.view)} <span aria-hidden="true">→</span></span></a>`).join('\n')
  return `<!doctype html>
<html lang="${lang}">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escape(data.title)}</title>
  <meta name="description" content="${escape(data.description)}" />
  <meta name="theme-color" content="#f8fafc" />
  <link rel="canonical" href="${canonical}" />
  <link rel="alternate" hreflang="en" href="${absolute(route('en', topic?.slug))}" />
  <link rel="alternate" hreflang="tr" href="${absolute(route('tr', topic?.slug))}" />
  <link rel="alternate" hreflang="x-default" href="${absolute(route('en', topic?.slug))}" />
  <link rel="icon" type="image/svg+xml" href="${href('/favicon.svg')}" />
  <link rel="stylesheet" href="${href('/guides/assets/styles.css')}" />
  <meta property="og:type" content="website" />
  <meta property="og:site_name" content="MaptelaBridge" />
  <meta property="og:title" content="${escape(data.title)}" />
  <meta property="og:description" content="${escape(data.description)}" />
  <meta property="og:url" content="${canonical}" />
  <meta property="og:locale" content="${lang === 'tr' ? 'tr_TR' : 'en_US'}" />
  <meta property="og:image" content="${absolute('/guides/assets/' + image)}" />
  <meta property="og:image:alt" content="${escape(topic?.[lang].imageAlt || text.media)}" />
  <meta name="twitter:card" content="summary_large_image" />
  <script type="application/ld+json">${json({ '@context': 'https://schema.org', '@graph': pageGraph })}</script>
</head>
<body>
  <a class="skip-link" href="#content">${escape(text.skip)}</a>
  <header class="site-header"><a class="brand" href="${href('/')}" aria-label="MaptelaBridge"><img src="${href('/favicon.svg')}" width="30" height="30" alt="" />MaptelaBridge<span>.</span></a><nav aria-label="${escape(text.navigation)}"><a href="${href(route(lang))}"${!topic ? ' aria-current="page"' : ''}>${escape(text.guides)}</a><a href="${href(languageUrl)}" lang="${lang === 'en' ? 'tr' : 'en'}" hreflang="${lang === 'en' ? 'tr' : 'en'}">${escape(text.language)}</a><a class="button primary" href="${href(app)}">${escape(openLabel)} <span aria-hidden="true">↗</span></a></nav></header>
  <main id="content">
    <nav class="breadcrumbs" aria-label="${escape(text.breadcrumb)}"><a href="${href('/')}">MaptelaBridge</a><span aria-hidden="true">/</span>${topic ? `<a href="${href(route(lang))}">${escape(text.guides)}</a><span aria-hidden="true">/</span><span>${escape(data.nav)}</span>` : `<span>${escape(text.guides)}</span>`}</nav>
    <section class="hero"><div><p class="eyebrow">${escape(topic ? data.nav : 'JSON · XML · IDoc · Excel')}</p><h1>${escape(data.h1)}</h1><p class="intro">${escape(data.intro)}</p><a class="button primary" href="${href(app)}">${escape(openLabel)} <span aria-hidden="true">→</span></a><p class="workspace-note">${escape(text.note)}</p></div><ul class="benefits">${data.benefits.map(item => `<li><span aria-hidden="true">✓</span>${escape(item)}</li>`).join('')}</ul></section>
    ${!topic ? `<section class="tools"><h2>${escape(text.navigation)}</h2><div class="guide-grid">${cards}</div></section>` : `<section class="instructions"><h2>${escape(text.how)}</h2><ol>${data.steps.map(step => `<li>${escape(step)}</li>`).join('')}</ol></section>`}
    <figure class="workspace-image"><img src="${href('/guides/assets/' + image)}" width="1366" height="768" loading="lazy" alt="${escape(topic?.[lang].imageAlt || text.media)}" /><figcaption>${escape(topic?.[lang].imageAlt || text.media)}</figcaption></figure>
    <section${!topic ? ' id="privacy"' : ''} class="reading"><h2>${escape(data.detailTitle)}</h2>${data.details.map(paragraph => `<p>${escape(paragraph)}</p>`).join('')}</section>
    ${topic ? `<section class="example"><h2>${escape(topic.example.label[lang])}</h2><pre><code>${escape(topic.example.code)}</code></pre></section><section class="questions"><h2>${escape(text.questions)}</h2>${data.questions.map(([question, answer]) => `<details><summary>${escape(question)}</summary><p>${escape(answer)}</p></details>`).join('')}</section><section class="tools"><h2>${escape(text.related)}</h2><div class="guide-grid">${cards}</div></section>` : ''}
    <section class="closing"><div><h2>${escape(text.privacy)}</h2><p>${escape(text.note)}</p><p>${escape(analyticsNotice[lang])}</p></div><a class="button primary" href="${href(app)}">${escape(openLabel)} <span aria-hidden="true">→</span></a></section>
  </main>
  <footer class="site-footer"><span>MaptelaBridge · ${lang === 'tr' ? 'Tarayıcıda payload araçları' : 'Payload tools in your browser'}</span><nav><a href="${href(route(lang))}">${escape(text.guides)}</a><a href="${href(route(lang) + '#privacy')}">${lang === 'tr' ? 'Veri ve gizlilik' : 'Data & privacy'}</a><a href="https://github.com/EnginKisin/maptelabridge" target="_blank" rel="noopener noreferrer">${escape(text.source)}</a></nav></footer>
  <script defer src="${href('/web-analytics.js')}"></script>
</body>
</html>
`
}

await rm(join(output, 'guides'), { recursive: true, force: true })
await rm(join(output, 'tr', 'guides'), { recursive: true, force: true })
await mkdir(join(output, 'guides', 'assets'), { recursive: true })
await copyFile(join(root, 'site', 'styles.css'), join(output, 'guides', 'assets', 'styles.css'))
for (const image of new Set(['editor.png', ...topics.map(topic => topic.image)])) {
  await copyFile(join(root, 'docs', 'images', image), join(output, 'guides', 'assets', image))
}
for (const lang of ['en', 'tr']) for (const topic of [null, ...topics]) {
  const url = route(lang, topic?.slug)
  const file = join(output, url.slice(1), 'index.html')
  await mkdir(dirname(file), { recursive: true })
  await writeFile(file, render(lang, topic), 'utf8')
  routes.push(url)
}
await writeFile(join(output, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${routes.map(url => `  <url><loc>${escape(absolute(url))}</loc></url>`).join('\n')}\n</urlset>\n`, 'utf8')
await writeFile(join(output, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${site.origin}/sitemap.xml\n`, 'utf8')
console.log(`Generated ${routes.length - 1} English/Turkish guide pages, robots.txt and sitemap.xml.`)
