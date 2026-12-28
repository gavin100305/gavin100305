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

const colors = ['#282828','#575757','#8a8a8a','#bebebe','#fafafa'];
const first = new Date(days[0].date);
const offset = first.getUTCDay();
const columns = Math.ceil((days.length + offset) / 7);
const step = 14;
const left = (800 - columns * step + 3) / 2;
const months = new Intl.DateTimeFormat('en', { month: 'short', timeZone: 'UTC' });
const date = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeZone: 'UTC' });
const range = date.format(first) + ' – ' + date.format(new Date(days.at(-1).date));
let streak = 0, best = 0, active = 0;
const cells = days.map(({date, count, level}, i) => {
  const day = new Date(date);
  assert.equal(+day, +first + i * 86400000);
  assert(Number.isInteger(count) && count >= 0 && Number.isInteger(level) && colors[level]);
  if (count) active++;
  streak = count ? streak + 1 : 0;
  best = Math.max(best, streak);
  const x = left + Math.floor((i + offset)/7) * step;
  const y = 133 + day.getUTCDay() * step;
  const month = day.getUTCDate() === 1 && x < 747
    ? `<text x="${x}" y="122">${months.format(day)}</text>` : '';
  return `${month}<rect x="${x}" y="${y}" width="11" height="11" rx="2" fill="${colors[level]}"><title>${date} · ${count}</title></rect>`;
});

const stats = [
  [total.toLocaleString('en-US'), 'Contributions'],
  [active, 'Active days'],
  [streak + (streak === 1 ? ' day' : ' days'), 'Current streak'],
  [best + ' days', 'Longest streak'],
];
const summary = stats.map(([value,label]) => label + ': ' + value).join('. ');
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 370" font-family="Arial,sans-serif" fill="#bcbcbc" font-size="15">
<title>${range}. ${summary}</title>
<rect x=".5" y=".5" width="799" height="369" rx="12" fill="#101010" stroke="#393939"/>
${stats.map(([value,label], i) => `<g transform="translate(${32 + i*193} 0)">
  <text y="46" font-size="30" font-weight="bold" fill="#fafafa">${value}</text>
  <text y="70" font-size="17">${label}</text>
</g>`).join('\n')}
<path d="M31 91H769" stroke="#363636"/>
${cells.join('\n')}
${runner(days, offset, left, step)}
<text x="31" y="348">${range}</text>
<text x="581" y="348">Less</text>
${colors.map((c,i)=>`<rect x="${628+i*17}" y="337" width="12" height="12" rx="2" fill="${c}"/>`).join('\n')}
<text x="725" y="348">More</text>
</svg>\n`;
await writeFile(new URL('../public/calendar.svg', import.meta.url), svg);
console.log(range, summary);
