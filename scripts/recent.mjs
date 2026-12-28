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

// Escape Markdown and HTML from commit subjects before inserting into the README.
const plain = value => value.replace(/[^\p{L}\p{N} ,.!?–—’'-]/gu,
  char => '&#' + char.codePointAt(0) + ';');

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
    const link = '[![View commit](public/open.svg)](https://github.com/' + repo.name + '/commit/' + payload.head + ')';
    entries.set(repo.name, '- ' + date + ' · **' + plain(repo.name.split('/')[1]) + '** ' + link + ' · ' + plain(title));
    if (entries.size === 3) break;
  }
  if (!entries.size) return;
  const block = '<!-- activity -->\n\n' + [...entries.values()].join('\n') + '\n\n<!-- end activity -->';
  await writeFile(file, readme.replace(marker, () => block));
}
await recent().catch(error => {
  console.warn('Keeping the previous public activity snapshot.', error.message);
});
