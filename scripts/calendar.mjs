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

// Count authored commits on public default branches, separately from contributions.
// Use the calendar's final UTC date so all three inclusive windows end together.
const stats = [];
for (const window of [7, 30, 365]) {
  const start = days.at(-window).date;
  const end = days.at(-1).date;
  const url = new URL('https://api.github.com/search/commits');
  url.searchParams.set('q', `author:${username} author-date:${start}..${end}`);
  url.searchParams.set('per_page', '1');
  const result = await fetch(url, {signal: AbortSignal.timeout(20000)});
  if (!result.ok) throw Error('GitHub commit search returned ' + result.status);
  const data = await result.json();
  assert(!data.incomplete_results && Number.isInteger(data.total_count), 'Incomplete commit count');
  stats.push({window, count:data.total_count.toLocaleString('en-US')});
}
const statsText = 'Public commits: ' + stats.map(({window,count}) => count + ' in ' + window + ' days').join(', ');
console.log(statsText);

// The cursor and weeks share one clock. The last few beats let the glow
// settle before the next pass. On phones the cursor wraps to the lower grid.
const beats = columns + 9;
const beat = .23;
const duration = beats * beat;
const lead = 10;
const pct = n => (100*n/beats).toFixed(4) + '%';
const delay = week => ((week - beats - lead)*beat).toFixed(3) + 's';

function scanStyle() {
  const levels = ['#34463f','#55a78a','#66d8aa','#91f3c9','#e1fff2'];
  return `<style>
@media (prefers-reduced-motion:no-preference) {
  .week rect {animation:light ${duration}s ease-out infinite;animation-delay:var(--start)}
  .cursor {animation:move ${duration}s linear infinite;animation-delay:var(--start)}
}
${levels.map((color,i) => '.l'+i+'{--flash:'+color+'}').join('\n')}
@keyframes light {
  0%,100% {fill:var(--flash)}
  ${pct(8)},${pct(beats-1.4)} {fill:var(--base)}
}
@keyframes move {
  0% {opacity:1;transform:translateX(0)}
  ${pct(columns-1)} {opacity:1;transform:translateX(${(columns-1)*step}px)}
  ${pct(columns)},100% {opacity:0;transform:translateX(${columns*step}px)}
}
</style>`;
}

function cursor(start, length, y) {
  return `<clipPath id="track${start}"><rect x="-3" y="-7" width="${length*step+3}" height="109"/></clipPath>
<g transform="translate(${left} ${y})" clip-path="url(#track${start})">
  <g class="cursor" opacity="0" style="--start:${delay(0)}">
    <g transform="translate(${-start*step} 0)" fill="#9fffd6">
      <rect x="-1.5" y="-2" width="14" height="99" rx="3" fill-opacity=".065" stroke="#8bdfbf" stroke-width="1"/>
      <path d="M2 -6h7L5.5 -2zM2 101h7L5.5 97z"/>
    </g>
  </g>
</g>`;
}

function calendar(compact) {
  const perRow = compact ? Math.ceil(columns/2) : columns;
  const width = left + perRow * step + 18;
  const height = compact ? 459 : 254;
  const weeks = Array.from({length:columns}, () => []);
  days.forEach(({date, count}, i) => {
    const day = new Date(date);
    const week = Math.floor((i + offset)/7);
    const secondRow = compact && week >= columns - perRow;
    const x = left + (secondRow ? week - (columns - perRow) : week)*step;
    const row = secondRow ? 145 : 0;
    const y = row + 45 + day.getUTCDay()*step;
    const month = day.getUTCDate() === 1
      ? `<text x="${Math.min(x,width-34)}" y="${row+31}">${months.format(day)}</text>` : '';
    const level = intensity(count);
    weeks[week].push(`${month}<rect class="l${level}" style="--base:${colors[level]}" x="${x}" y="${y}" width="11" height="11" rx="2.5" fill="${colors[level]}"><title>${date} · ${count}</title></rect>`);
  });
  const labels = ['Mon','Wed','Fri'].map((d,i)=>`<text x="16" y="${70+i*28}">${d}</text>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" font-family="Arial,sans-serif" fill="#bcbcbc" font-size="${compact ? 16 : 14}">
<title>${range}. ${summary}. Current streak: ${streak}. Longest streak: ${best}. ${statsText}.</title>
${scanStyle()}
<rect x=".5" y=".5" width="${width-1}" height="${height-1}" rx="12" fill="#101010" stroke="#393939"/>
${labels}
${compact ? '<g transform="translate(0 145)">'+labels+'</g>' : ''}
${weeks.map((days,week) => `<g class="week" style="--start:${delay(week)}">${days.join('\n')}</g>`).join('\n')}
${cursor(0, compact ? columns-perRow : columns, 45)}
${compact ? cursor(columns-perRow, perRow, 190) : ''}
<text x="${compact ? 16 : left}" y="${compact ? 315 : 173}" font-size="${compact ? 17 : 15}" fill="#eee">${summary}</text>
<text x="${compact ? 16 : width/2}" text-anchor="${compact ? 'start' : 'middle'}" y="${compact ? 340 : 173}">Streak: ${streak}d · Best: ${best}d</text>
<g transform="translate(${width-175} ${compact ? 340 : 173})">
<text>Less</text>
${colors.map((c,i)=>`<rect x="${40+i*15}" y="-11" width="11" height="11" rx="2.5" fill="${c}"/>`).join('')}
<text x="120">More</text>
</g>
<path stroke="#343434" d="M18 ${height- (compact ? 101 : 61)}H${width-18}"/>
<g transform="translate(${compact ? 17 : 29} ${height-(compact ? 78 : 30)})">
  <path d="M0 0h6m12 0h6M18 0a6 6 0 1 0-12 0 6 6 0 1 0 12 0" stroke="#90c9b0" stroke-width="2" fill="none"/>
  <text x="34" y="6" font-size="17" font-weight="bold" fill="#eee">Public commits</text>
</g>
${stats.map(({window,count},i) => {
    const x = compact ? (i+.5)*width/3 : 302 + i*191;
    return `<g transform="translate(${x} ${height-(compact ? 47 : 30)})">
  <text x="${compact ? 0 : -6}" y="7" text-anchor="${compact ? 'middle' : 'end'}" font-size="22" fill="white" font-weight="bold">${count}</text>
  <text x="${compact ? 0 : 3}" y="${compact ? 30 : 6}" text-anchor="${compact ? 'middle' : 'start'}" font-size="16">Last ${window} days</text>
</g>`;
  }).join('\n')}
</svg>\n`;
}

await writeFile(new URL('../public/calendar.svg', import.meta.url), calendar(false));
await writeFile(new URL('../public/calendar-mobile.svg', import.meta.url), calendar(true));
console.log(range, summary);
