// This public endpoint is the GitHub calendar used by the portfolio.
import { runner } from './runner.mjs';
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
const width = left + columns * step + 18;
const months = new Intl.DateTimeFormat('en', { month: 'short', timeZone: 'UTC' });
const date = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeZone: 'UTC' });
const range = date.format(first) + ' – ' + date.format(new Date(days.at(-1).date));
let streak = 0, best = 0, active = 0;
const cells = days.map(({date, count}, i) => {
  const day = new Date(date);
  assert.equal(+day, +first + i * 86400000);
  assert(Number.isInteger(count) && count >= 0);
  if (count) active++;
  streak = count ? streak + 1 : 0;
  best = Math.max(best, streak);
  const x = left + Math.floor((i + offset)/7) * step;
  const y = 45 + day.getUTCDay() * step;
  const month = day.getUTCDate() === 1 && x < width-46
    ? `<text x="${x}" y="31">${months.format(day)}</text>` : '';
  return `${month}<rect x="${x}" y="${y}" width="11" height="11" rx="2.5" fill="${colors[intensity(count)]}"><title>${date} · ${count}</title></rect>`;
});
const summary = `${total.toLocaleString('en-US')} contributions on ${active} days`;
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} 194" font-family="Arial,sans-serif" fill="#bcbcbc" font-size="14">
<title>${range}. ${summary}. Current streak: ${streak}. Longest streak: ${best}.</title>
<rect x=".5" y=".5" width="${width-1}" height="193" rx="12" fill="#101010" stroke="#393939"/>
${['Mon','Wed','Fri'].map((d,i)=>`<text x="16" y="${70+i*28}">${d}</text>`).join('')}
${cells.join('\n')}
<text x="${left}" y="173" font-size="15" fill="#eee">${summary}</text>
<text x="${width/2}" text-anchor="middle" y="173">Streak: ${streak}d · Best: ${best}d</text>
<g transform="translate(${width-175} 173)">
<text>Less</text>
${colors.map((c,i)=>`<rect x="${40+i*15}" y="-11" width="11" height="11" rx="2.5" fill="${c}"/>`).join('')}
<text x="120">More</text>
</g>
</svg>\n`;
await writeFile(new URL('../public/calendar.svg', import.meta.url), svg);
await writeFile(new URL('../public/runner.svg', import.meta.url), runner(days, offset, step));
console.log(range, summary);
