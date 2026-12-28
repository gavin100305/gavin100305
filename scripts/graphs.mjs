import { execFileSync } from 'node:child_process';
import { writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';

const query = `
query($cursor:String) {
  user(login:"gavin100305") {
    repositories(first:50, after:$cursor, privacy:PUBLIC, isFork:false, ownerAffiliations:[OWNER]) {
      pageInfo { hasNextPage endCursor }
      nodes {
        languages(first:100, orderBy:{field:SIZE,direction:DESC}) {
          totalSize edges { size node { name } }
        }
      }
    }
  }
}
`;

// Sum bytes, not repository counts. Forks would include other authors' projects.
function languages() {
  const sizes = new Map();
  let total = 0, cursor;
  do {
    const args = ['api', 'graphql', '-f', 'query=' + query];
    if (cursor) args.push('-f', 'cursor=' + cursor);
    const response = JSON.parse(execFileSync('gh', args, { timeout: 30000 }));
    const { nodes, pageInfo } = response.data.user.repositories;
    for (const { languages } of nodes) {
      total += languages.totalSize;
      for (const { size, node } of languages.edges)
        sizes.set(node.name, (sizes.get(node.name) || 0) + size);
    }
    cursor = pageInfo.hasNextPage && pageInfo.endCursor;
  } while (cursor);
  assert(total > 0);
  const top = [...sizes].sort((a,b) => b[1] - a[1]).slice(0,5);
  const rest = total - top.reduce((sum, [,size]) => sum + size, 0);
  if (rest) top.push(['Other', rest]);
  return top.map(([name, size]) => [name, 100 * size / total]);
}

const label = (x,y,text,attrs='') => `<text x="${x}" y="${y}" ${attrs}>${text}</text>`;
function panel(title, subtitle, chart) {
  return `<rect x=".5" y=".5" width="399" height="227" rx="12" fill="#101010" stroke="#393939"/>
  ${label(20,31,title,'font-size="19" font-weight="bold"')}
  ${label(20,53,subtitle,'fill="#bcbcbc" font-size="14"')}
  ${chart}`;
}

function activity(days) {
  const totals = new Map();
  for (const {date,count} of days) {
    const month = date.slice(0,7);
    totals.set(month, (totals.get(month) || 0) + count);
  }
  const months = [...totals].slice(-12);
  const peak = Math.max(1,...months.map(([,count]) => count));
  const bars = months.map(([month,count],i) => {
    const x = 35 + i*30;
    const height = count ? Math.max(2, 98*count/peak) : 0;
    const name = new Date(month+'-01').toLocaleString('en',{month:'short',timeZone:'UTC'});
    return `<rect x="${x-9}" y="${184-height}" width="18" height="${height}" rx="3" fill="${count===peak?'#86f7a9':'#38c971'}"/>
      ${label(x,177-height,count)}${label(x,206,name,'fill="#bcbcbc"')}`;
  });
  return panel('Monthly contributions', 'Through ' + days.at(-1).date,
    `<g font-size="12" text-anchor="middle">${bars.join('\n')}</g>`);
}

function breakdown() {
  const colors = ['#58bfff','#3985ed','#ffe04b','#ff744f','#ff85ae','#999'];
  let offset = 0;
  const slices = languages().map(([name,share],i) => {
    const y = 90 + i*23;
    const arc = `<circle cx="92" cy="144" r="55" pathLength="100" fill="none"
      stroke="${colors[i]}" stroke-width="19" stroke-dasharray="${share} 100"
      stroke-dashoffset="${-offset}" transform="rotate(-90 92 144)"/>
      <circle cx="181" cy="${y-5}" r="5" fill="${colors[i]}"/>
      ${label(193,y,name.replaceAll('&','&amp;').replaceAll('<','&lt;'))}
      ${label(380,y,share.toFixed(1)+'%','text-anchor="end"')}`;
    offset += share;
    return arc;
  });
  return panel('Languages','By bytes in public repos, excluding forks',slices.join('\n'));
}

export async function graphs(days) {
  const left = activity(days), right = breakdown();
  for (const mobile of [false,true]) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${mobile?'400 470':'814 228'}" font-family="Arial,sans-serif" font-size="15" fill="#eee">
<title>Monthly GitHub contributions and language share</title>
${left}
<g transform="translate(${mobile?'0 242':'414 0'})">${right}</g>
</svg>\n`;
    await writeFile(new URL('../public/graphs'+(mobile?'-mobile':'')+'.svg',import.meta.url),svg);
  }
}
