// Plan short parabolic jumps between the edges of the weekly bars.
export function jumpPath(heights, step) {
  // Allow room for both feet, including when two platforms overlap.
  const bars = heights.map((h,i) => ({left:i*step-10, right:(i+1)*step+7, h}));
  const edges = [-35, ...bars.flatMap(b => [b.left,b.right]), heights.length*step+35];
  const ground = edges.sort((a,b) => a-b).map(x => ({
    x, h: Math.max(0, ...bars.filter(b => b.left<=x && b.right>=x).map(b => b.h))
  }));
  const arc = (a,b,x) => a.h + (b.h-a.h)*(x-a.x)/(b.x-a.x) + .019*(x-a.x)*(b.x-x);
  const path = [];
  for (let i=0; i<ground.length-1;) {
    const a = ground[i];
    let landing = i+1;
    // Take the longest jump that clears every intervening edge.
    for (let j=i+2; j<ground.length && ground[j].x-a.x<=68; j++) {
      if (ground.slice(i+1,j).every(p => arc(a,ground[j],p.x)>=p.h)) landing=j;
    }
    const b = ground[landing];
    // Include exact edge positions so linear interpolation cannot cut a corner.
    for (let k=i; k<landing; k++) {
      for (let x=ground[k].x; x<ground[k+1].x; x+=4) {
        path.push({x,h:arc(a,b,x)});
      }
    }
    i=landing;
  }
  return [...path,ground.at(-1)];
}

export function runner(days, offset, step) {
  const weeks = Array(Math.ceil((days.length+offset)/7)).fill(0);
  days.forEach(({count},i) => { weeks[Math.floor((i+offset)/7)] += count; });
  const max = Math.max(1,...weeks);
  const heights = weeks.map(n => n ? Math.round(4+35*Math.sqrt(n/max)) : 0);
  const path = jumpPath(heights,step);
  const still = path.find(p => p.x > 180 && p.x < 550 && p.h === heights[Math.floor(p.x/step)])
    ?? path[Math.floor(path.length/2)];
  const keyframes = path.map(({x,h}) => {
    const percent = 100*(x-path[0].x)/(path.at(-1).x-path[0].x);
    return `${percent.toFixed(3)}%{transform:translate(${x.toFixed(2)}px,${-h.toFixed(2)}px)}`;
  });
  const bars = heights.map((h,i) =>
    `<rect x="${i*step}" y="${-h}" width="11" height="${h}" fill="#686868"><title>${weeks[i]} contributions this week</title></rect>`);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${weeks.length*step-3} 88">
<title>Weekly contributions</title>
<defs><clipPath id="frame"><rect width="100%" height="88" rx="10"/></clipPath></defs>
<g clip-path="url(#frame)">
<rect width="100%" height="88" fill="#101010"/>
<style>
@media(prefers-reduced-motion:no-preference){
  #runner{animation:run 14s linear -2.25s infinite}
  #stride{animation:stride .34s steps(1) infinite}
  #scarf{animation:trail .17s steps(1) infinite}
}
@keyframes run{
${keyframes.join('\n')}
}
@keyframes stride{0%,100%{transform:scaleX(1)}25%,75%{transform:scaleX(.5)}50%{transform:scaleX(-1)}}
@keyframes trail{50%{transform:translateY(-2px)}}
</style>
<defs><clipPath id="track"><rect x="0" y="-93" width="${weeks.length*step-3}" height="94"/></clipPath></defs>
<g transform="translate(0 88)" clip-path="url(#track)">
  ${bars.join('\n  ')}
  <path stroke="#777" d="M0 0H${weeks.length*step}"/>
  <g id="runner" transform="translate(${still.x} ${-still.h})" fill="#fafafa">
    <g id="stride"><path d="M-5 -6h4v4h-5v2h-4v-4h5z M2 -6h4v4h3v2H2z"/></g>
    <path d="M-5 -14h11v9H-5z M-9 -12h3v5h-3z M7 -13h3v5H7z"/>
    <path id="scarf" fill="#bcbcbc" d="M-5 -15h-6v-2h-8v3h6v2h8z"/>
    <path d="M-8 -23h2v-2H8v2h2v9H8v2H-6v-2h-2z"/>
    <path d="M-3 -22h12v7H-3z" fill="#101010"/>
    <path d="M0 -20h2v3H0z M6 -20h2v3H6z"/>
  </g>
</g></g></svg>\n`;
}
