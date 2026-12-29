import { catalog } from './catalog.js';
import { escape as e } from './reader.js';
import { frame } from './portal.js';
import { publicPaperPage } from './papers.js';
import {netPaperHtml,netPaperCount,loadNetRows} from './net-pyq.js';
const home = '/explore/';
export async function explore(path, resolve, params = {}) {
  const item = catalog.find((c) => c.tool && c.path === path);
  if (!item && path !== home) return;
  const pyq = item?.tool === 'pyq';
  const query = typeof params.q === 'string' ? params.q : '';
  const cursor = typeof params.cursor === 'string' ? params.cursor : '';
  const {rows:records,nextCursor} = pyq && process.env.KYNETRA_PYQ === '1'
    ? await publicPaperPage((await resolve()).query, {query,cursor})
    : {rows:[],nextCursor:null};
  const title = item?.title || 'Explore More';
  const hint =
    item?.keywords ||
    'Find opportunities, prepare for exams or get your application files ready.';
  let body = `<section class="kx" data-tool="${item?.tool || ''}"><a href="${item ? home : '/'}">← ${item ? 'Explore More' : 'Home'}</a><h1>${e(title)}</h1><p>${e(hint)}</p>`;
  if (!item || pyq) {
    body += pyq ? netPaperHtml(params,await loadNetRows()) : `<label>Search the catalogue<input id="kx-search" type="search" placeholder="Try JRF, signature or PDF"></label><p role="status" id="kx-count"></p>`;
    if (pyq) {
      if (process.env.KYNETRA_PYQ==='1') body += records.length
        ? records
            .map(
              (p) =>
                `<article data-entry><h2>${e(p.exam)} · ${e(p.year)}</h2><p>${[p.board, p.subject, p.paper, p.language].map(e).join(' · ')}</p><a href="${e(p.source)}" rel="noopener noreferrer">${e(new URL(p.source).hostname)} · ${e(p.file)}</a><p>Verified ${e(p.verified)}</p></article>`,
            )
            .join('')
        : `<article>${query || cursor ? 'No matching verified papers on this page.' : 'No verified papers have been published yet.'} <a href="/exams/">Browse exam notices</a></article>`;
      if(nextCursor) body += `<a class="save" href="/explore/pyq/?${e(new URLSearchParams({q:query,cursor:nextCursor}).toString())}">Next published page →</a>`;
    } else
      for (const group of new Set(catalog.map((c) => c.group))) {
        body +=
          `<section data-group><h2>${e(group)}</h2><div class="kx-grid">` +
          catalog
            .filter((c) => c.group === group)
            .map(
              (c) =>
                `<a data-entry href="${c.path}"><b>${e(c.title)}</b><span aria-hidden="true"><svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 10h12m-6-6 6 6-6 6"/></svg></span><small>${e(c.keywords)}${c.status === 'empty' && !netPaperCount() && process.env.KYNETRA_PYQ !== '1' ? ' · No papers yet' : ''}</small></a>`,
            )
            .join('') +
          '</div></section>';
      }
  } else
    body +=
      '<article id="bench">Files stay on this device. JavaScript is required for editing.</article>';
  body +=
    '<p><a href="/tool-licenses.txt">Open-source licences</a> · <a href="/ocr-assets/v7/LICENSE.txt">OCR engine licences</a></p></section><script type="module" src="/kx.js"></script>';
  return frame(
    title + ' | Kynetra',
    hint,
    path,
    body,
    false,
    null,
    undefined,
    pyq && ((!netPaperCount()&&!records.length) || !!query || !!cursor || !!params.exam || !!params.subject || !!params.session || !!params.year || !!params.available || !!params.page),
  ).replace('</head>', '<link rel="stylesheet" href="/kx.css"></head>');
}
