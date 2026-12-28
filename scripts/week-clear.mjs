// One lit calendar tile = one active day. Pack days in date order, seven at
// a time. The values on the tiles are contributions, not calendar streaks.
export function weekClear(tiles, width, top, compact) {
  const groups = Math.ceil(tiles.length / 7);
  if (!groups) return {css:'', art:'', height:0};
  const size = compact ? 33 : 34;
  const pitch = size+6;
  const center = width/2;
  const y = top + (compact ? 51 : 54);
  const height = compact ? 151 : 110;
  const batches = Math.floor(tiles.length/7);
  const start = 1.05;
  const cycle = 1.32;
  const end = start + groups*cycle;
  const duration = end + 3.4;
  const percent = t => (100*t/duration).toFixed(5)+'%';
  const num = n => n.toLocaleString('en-US');
  const css = [];
  const art = [];
  const slot = i => center + (i-3)*pitch;
  const label = (x,y,content,style='') => `<text x="${x}" y="${y}" ${style}>${content}</text>`;
  const caption = 'fill="#c4c3df" font-size="13" letter-spacing="1.4" font-weight="bold"';
  const value = 'fill="#ffcf49" font-size="23" font-weight="bold"';
  const lx = compact ? 25 : 34;
  const rx = width-lx;
  const line = y + (compact ? 60 : -7);
  art.push(`<g class="game" font-family="monospace">
    ${label(lx,line,'WEEKS PACKED',caption)}
    ${label(rx,line,'CONTRIBUTIONS',caption+' text-anchor="end"')}`);
  art.push('<g style="animation:slots '+duration+'s linear infinite">');
  for (let i=0;i<7;i++) {
    art.push(`<rect x="${slot(i)-size/2}" y="${y-size/2}" width="${size}" height="${size}" rx="6" stroke="#454545" fill="#191919"/>`);
  }
  art.push('</g>');
  css.push(`@keyframes slots{0%,${percent(end-.2)},100%{opacity:1}${percent(end+.2)},${percent(end+2.5)}{opacity:${tiles.length%7 ? 1 : 0}}}`);
  const score = (i,points) => label(lx,line+26,`<tspan fill="#ff7eb8">${String(i).padStart(2,'0')}</tspan><tspan fill="#aca8ce" font-size="16"> / ${batches}</tspan>`,value)
    + label(rx,line+26,num(points),value+' text-anchor="end"');
  let points = 0;
  for(let g=0;g<=groups;g++) {
    const time = start+g*cycle;
    const from = g ? time-.16 : 0;
    const until = g===groups ? duration-.45 : time+cycle-.16;
    css.push(`@keyframes score${g}{0%{visibility:hidden}${percent(from)}{visibility:visible}${percent(until)},100%{visibility:hidden}}`);
    art.push(`<g style="animation:score${g} ${duration}s steps(1) infinite">${score(Math.min(g,batches),points)}</g>`);
    if(g===groups) break;
    const batch = tiles.slice(g*7,g*7+7);
    const gain = batch.reduce((s,t)=>s+t.count,0);
    points+=gain;
    if(batch.length===7){
      css.push(`@keyframes bank${g}{0%,${percent(time+.89)}{opacity:0;transform:translateY(0)}${percent(time+1.04)}{opacity:1}${percent(time+1.46)},100%{opacity:0;transform:translateY(-12px)}}`);
      art.push(`<g style="animation:bank${g} ${duration}s linear infinite">${label(center,y+42,'+ '+gain+' contributions','text-anchor="middle" fill="#ff7eb8" font-size="14"')}</g>`);
    }
  }
  // A shared clock lets each launch land at its own time but clear in sync.
  tiles.forEach(({x,y:row,count,color},i)=>{
    const g=Math.floor(i/7), j=i%7;
    const t=start+g*cycle;
    const launch=t+j*.074;
    const land=launch+.4;
    const clear=g<batches ? t+1.04 : end+2.1;
    const dx=slot(j)-x-5.5,dy=y-row-5.5;
    const base='translate(0px,0px) scale(1)';
    const target=`translate(${dx}px,${dy}px)`;
    css.push(`@keyframes fly${i}{
0%,${percent(launch)}{transform:${base};opacity:1;fill:${color}}
${percent(launch+.12)}{transform:translate(${dx*.15}px,${dy*.45}px) scale(1.35);fill:#ffea6d}
${percent(land)}{transform:${target} scale(3.15);fill:#57eaff}
${percent(land+.07)},${percent(clear)}{transform:${target} scale(${size/11});opacity:1;fill:#57eaff}
${percent(clear+.17)}{transform:${target} scale(.1);opacity:0}
${percent(end+2.4)}{opacity:0;transform:${base};fill:${color}}
${percent(end+3.1)},100%{opacity:1;transform:${base};fill:${color}}}
@keyframes digit${i}{0%,${percent(land-.035)}{visibility:hidden}${percent(land)}{visibility:visible}${percent(clear+.03)},100%{visibility:hidden}}`);
    art.push(`<g transform="translate(${x+5.5} ${row+5.5})"><rect x="-5.5" y="-5.5" width="11" height="11" rx="2" style="animation:fly${i} ${duration}s ease-in-out infinite"/></g>
${label(slot(j),y+6,count,`fill="#08132a" font-weight="bold" font-size="16" text-anchor="middle" style="animation:digit${i} ${duration}s steps(1) infinite"`)}`);
  });
  const extra=tiles.length%7;
  const result = `${tiles.length} active days = ${batches} weeks${extra?' + '+extra+'d':''}`;
  css.push(`@keyframes result{0%,${percent(end)}{opacity:0}${percent(end+.35)},${percent(end+2)}{opacity:1}${percent(end+2.3)},100%{opacity:0}}`);
  art.push(label(center,extra?y+37:y+6,result,`text-anchor="middle" font-weight="bold" fill="#53e5ff" font-size="15" style="animation:result ${duration}s linear infinite"`));
  art.push(`</g><g class="still">${label(center,top+height/2,result,'fill="#ff7eb8" text-anchor="middle" font-size="16"')}</g>`);
  const styles = `<style>.game{display:none}
@media(prefers-reduced-motion:no-preference){.game{display:inline}.still{display:none}.active{fill:#272727}}
${css.join('\n')}</style>`;
  return {css: styles,art:art.join('\n'),height};
}
