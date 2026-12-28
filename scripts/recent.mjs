// Only use public, unauthenticated events from Gavin's own repositories.
import { readFile, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';

const file = new URL('../README.md', import.meta.url);
const readme = await readFile(file, 'utf8');
const marker = /<!-- activity -->[\s\S]*?<!-- end activity -->/;
assert(marker.test(readme), 'Missing activity markers');
const get = async endpoint => {
  const response = await fetch('https://api.github.com/' + endpoint, {
    signal: AbortSignal.timeout(15000)
  });
  if (!response.ok) throw Error('GitHub returned ' + response.status);
  return response.json();
};

// Escape public text before embedding it in HTML and SVG.
const plain = value => value.replace(/[^\p{L}\p{N} ,.!?–—’'-]/gu,
  char => '&#' + char.codePointAt(0) + ';');

// Each section is a separate image so GitHub can link each node to its commit.
function drawCommit({repo, sha, date, title}, index, count) {
  const start = index === 0 ? 148 : -1;
  const end = index === count-1 ? 148 : 298;
  const label = repo.length > 13 ? repo.slice(0,11)+'…' : repo;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 296 172" font-family="Arial,sans-serif">
<title>${plain(repo)} · ${plain(title)}</title>
<style>
@media(max-width:160px){.sha{display:none}.repo{font-size:30px}.date{font-size:28px}}
</style>
<rect x=".75" y=".75" width="294.5" height="170.5" rx="14" fill="#101010" stroke="#393939" stroke-width="1.5"/>
<g fill="none" stroke="#a89ae7" stroke-width="3">
  <path d="M${start} 68 H${end}"/>
${index > 0 ? '<path d="M32 68 C75 68 73 94 115 94 Q148 94 148 68" stroke="#8352da"/>' : ''}
${index+1 < count ? '<path d="M148 68 Q148 94 181 94 C223 94 221 68 264 68" stroke="#8352da"/>' : ''}
</g>
<circle cx="148" cy="68" r="17" fill="#101010" stroke="#8d62f3" stroke-width="1.5"/>
<circle cx="148" cy="68" r="10" fill="${index===count-1 ? '#53e5ff' : '#111'}" stroke="#53e5ff" stroke-width="3"/>
<g text-anchor="middle" fill="#ffcf49">
  <text class="date" x="148" y="35" font-family="monospace" font-size="21">${date}</text>
  <text class="repo" x="148" y="127" font-weight="bold" font-size="24">${plain(label)}</text>
  <text class="sha" x="148" y="153" font-family="monospace" font-size="18" fill="#c2c0e3">${sha.slice(0,7)}</text>
</g>
<path d="M255 34l16-16h-14m14 0v14" stroke="#c2c0e3" fill="none" stroke-width="2"/>
</svg>\n`;
}

async function recent() {
  const events = await get('users/gavin100305/events/public?per_page=100');
  const entries = new Map();
  for (const {type, repo, payload, created_at} of events.sort((a,b) => b.created_at.localeCompare(a.created_at))) {
    if (type !== 'PushEvent' || entries.has(repo.name) || repo.name === 'gavin100305/gavin100305') continue;
    if (!/^gavin100305\/[\w.-]+$/.test(repo.name) || !/^[a-f0-9]{40}$/.test(payload.head)) continue;
    const commit = await get('repos/' + repo.name + '/commits/' + payload.head);
    if (commit.author?.login !== 'gavin100305') continue;
    const subject = commit.commit.message.split('\n')[0].trim();
    const title = subject.length > 96 ? subject.slice(0,93).replace(/\s+\S*$/, '') + '…' : subject;
    const date = new Date(created_at).toLocaleDateString('en-GB', {
      day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata'
    });
    entries.set(repo.name, {repo:repo.name.split('/')[1], date, title, sha:payload.head});
    if (entries.size === 3) break;
  }
  if (!entries.size) return;
  const changes = [...entries.values()].reverse();
  const links = [];
  for (const [i, change] of changes.entries()) {
    const {repo, title, sha, date} = change;
    const src = 'public/commit-' + ['left','center','right'][i] + '.svg';
    await writeFile(new URL('../'+src, import.meta.url), drawCommit(change, i, changes.length));
    const description = plain(date + ' · ' + repo + ' · ' + title);
    links.push(`  <a href="https://github.com/gavin100305/${repo}/commit/${sha}" title="${description}"><img width="32%" src="${src}" alt="${description}"></a>`);
  }
  const block = '<!-- activity -->\n\n<p align="center">\n' + links.join('\n') +
    '\n</p>\n\n<!-- end activity -->';
  await writeFile(file, readme.replace(marker, () => block));
}
await recent().catch(error => {
  console.warn('Keeping the previous public activity snapshot.', error.message);
});
