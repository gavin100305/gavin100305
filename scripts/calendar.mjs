// This public endpoint is the GitHub calendar used by the portfolio.
import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';

const response = await fetch('https://gavin-soares.vercel.app/api/github-contributions', {
  signal: AbortSignal.timeout(20000)
});
if (!response.ok) throw new Error('Calendar unavailable: ' + response.status);
const { username, days, total } = await response.json();
assert.equal(username, 'gavin100305');
assert(days.length >= 365 && days.length <= 371);
assert.equal(days.reduce((sum, d) => sum + d.count, 0), total);

// Fixed bins keep small changes legible even when a few days have 80+ commits.
const colors = ['#272727','#646464','#989898','#cbcbcb','#ffffff'];
const intensity = count => [1,3,7,16].filter(n => count >= n).length;
const first = new Date(days[0].date);
const offset = first.getUTCDay();
const columns = Math.ceil((days.length + offset) / 7);
const step = 14;
const left = 57;
const months = new Intl.DateTimeFormat('en', { month: 'short', timeZone: 'UTC' });
const date = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeZone: 'UTC' });
const range = date.format(first) + ' – ' + date.format(new Date(days.at(-1).date));
let streak = 0, best = 0, active = 0;
days.forEach(({date, count}, i) => {
  const day = new Date(date);
  assert.equal(+day, +first + i * 86400000);
  assert(Number.isInteger(count) && count >= 0);
  if (count) active++;
  streak = count ? streak + 1 : 0;
  best = Math.max(best, streak);
});
const summary = `${total.toLocaleString('en-US')} contributions on ${active} days`;

async function github(endpoint) {
  const response = await fetch('https://api.github.com/users/' + username + endpoint, {
    signal: AbortSignal.timeout(15000)
  });
  if (!response.ok) throw Error('GitHub returned ' + response.status);
  return response.json();
}

const profile = await github('');
assert(Number.isInteger(profile.public_repos) && Number.isInteger(profile.followers));
let stars = 0;
for (let page = 1; ; page++) {
  const repos = await github('/repos?type=owner&per_page=100&page=' + page);
  for (const repo of repos) if (!repo.fork) stars += repo.stargazers_count;
  if (repos.length < 100) break;
}
const stats = [
  [profile.public_repos, 'Public repos', '#91b8ed', 'M5 3h14v18H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2ZM3 19a2 2 0 0 1 2-2h14M8 7h6'],
  [stars, 'Stars earned', '#edca80', 'M12 2l3.1 6.5 7.2 1-5.2 5 1.3 7.1L12 18.2l-6.4 3.4 1.3-7.1-5.2-5 7.2-1Z'],
  [profile.followers, 'Followers', '#87d1b5', 'M2 21v-2a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v2M13 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M17 4a4 4 0 0 1 0 7m1 4q4 1 4 6'],
];
const statsText = stats.map(([n,label]) => n + ' ' + label).join(', ');
console.log(statsText);

function calendar(compact) {
  const perRow = compact ? Math.ceil(columns/2) : columns;
  const width = left + perRow * step + 18;
  const height = compact ? 436 : 254;
  const cells = days.map(({date, count}, i) => {
    const day = new Date(date);
    const week = Math.floor((i + offset)/7);
    const secondRow = compact && week >= columns - perRow;
    const x = left + (secondRow ? week - (columns - perRow) : week)*step;
    const row = secondRow ? 145 : 0;
    const y = row + 45 + day.getUTCDay()*step;
    const month = day.getUTCDate() === 1
      ? `<text x="${Math.min(x,width-34)}" y="${row+31}">${months.format(day)}</text>` : '';
    return `${month}<rect x="${x}" y="${y}" width="11" height="11" rx="2.5" fill="${colors[intensity(count)]}"><title>${date} · ${count}</title></rect>`;
  });
  const labels = ['Mon','Wed','Fri'].map((d,i)=>`<text x="16" y="${70+i*28}">${d}</text>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" font-family="Arial,sans-serif" fill="#bcbcbc" font-size="${compact ? 16 : 14}">
<title>${range}. ${summary}. Current streak: ${streak}. Longest streak: ${best}. ${statsText}.</title>
<rect x=".5" y=".5" width="${width-1}" height="${height-1}" rx="12" fill="#101010" stroke="#393939"/>
${labels}
${compact ? '<g transform="translate(0 145)">'+labels+'</g>' : ''}
${cells.join('\n')}
<text x="${compact ? 16 : left}" y="${compact ? 315 : 173}" font-size="${compact ? 17 : 15}" fill="#eee">${summary}</text>
<text x="${compact ? 16 : width/2}" text-anchor="${compact ? 'start' : 'middle'}" y="${compact ? 340 : 173}">Streak: ${streak}d · Best: ${best}d</text>
<g transform="translate(${width-175} ${compact ? 340 : 173})">
<text>Less</text>
${colors.map((c,i)=>`<rect x="${40+i*15}" y="-11" width="11" height="11" rx="2.5" fill="${c}"/>`).join('')}
<text x="120">More</text>
</g>
<path stroke="#343434" d="M18 ${height- (compact ? 78 : 61)}H${width-18}"/>
${stats.map(([n,label,color,path],i) => {
    const x = (i+.5)*width/3;
    const digits = String(n).length;
    return `<g transform="translate(${x} ${height-(compact ? 52 : 30)})">
  <path transform="translate(${compact ? -14 - digits*7 : -71 - digits*6} -12)" d="${path}" fill="none" stroke="${color}" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round"/>
  <text x="${compact ? 16 - digits*7 : -39 - digits*6}" y="7" font-size="${compact ? 22 : 21}" fill="white" font-weight="bold">${n}</text>
  <text x="${compact ? 0 : -28 + digits*6}" y="${compact ? 31 : 6}" text-anchor="${compact ? 'middle' : 'start'}" font-size="16">${label}</text>
</g>`;
  }).join('\n')}
</svg>\n`;
}

await writeFile(new URL('../public/calendar.svg', import.meta.url), calendar(false));
await writeFile(new URL('../public/calendar-mobile.svg', import.meta.url), calendar(true));
console.log(range, summary);
