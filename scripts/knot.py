"""Render a trefoil from overlapping spheres with a depth buffer. Requires NumPy."""
from pathlib import Path
import numpy as np

FRAMES = 216
SECONDS = 12
RAMP = "...,:;-=+!ix%#@@"
# Each monospace character occupies roughly 6 x 9 pixels.
y, x = np.mgrid[-19:20, -29:30]
x = x * .128
y = y * .192


def frame(phase):
    # Rotating the (2,3) torus knot by 120 degrees restores the same geometry.
    t = np.linspace(0, 2*np.pi, 420, endpoint=False)
    u = np.sin(t) + 2*np.sin(2*t)
    v = np.cos(t) - 2*np.cos(2*t)
    a = u*np.cos(phase) - v*np.sin(phase)
    b = u*np.sin(phase) + v*np.cos(phase)
    c = 1.03*np.sin(3*t)
    tilt = .16 * np.sin(3 * phase)
    b, c = b*np.cos(tilt)-c*np.sin(tilt), b*np.sin(tilt)+c*np.cos(tilt)
    depth = np.full_like(x, -10.)
    shade = np.zeros_like(x)
    for cx, cy, cz in zip(a,b,c):
        nx, ny = (x-cx)/.5, (y-cy)/.5
        r2 = nx*nx + ny*ny
        nz = np.sqrt(np.maximum(1-r2, 0))
        visible = (r2 <= 1) & (cz+nz > depth)
        depth[visible] = (cz+nz)[visible]
        light = -.38*nx - .55*ny + .74*nz
        shade[visible] = (.08 + .85*np.maximum(light,0) + .1*cz)[visible]
    chars = np.array(list(RAMP))[(np.clip(shade,0,1)*(len(RAMP)-1)).astype(int)]
    chars[depth < -5] = ' '
    return ''.join(f'<tspan x="0" y="{i*9}">{line}</tspan>'
                   for i,row in enumerate(chars) if (line := ''.join(row).rstrip()))


def render():
    frames = []
    for i in range(FRAMES):
        delay = (i-FRAMES)*SECONDS/FRAMES
        art = frame(i*2*np.pi/(3*FRAMES) + .2)
        frames.append(f'<text style="animation-delay:{delay:.6f}s">{art}</text>')
    return f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 400">
<title>Gavin Soares — Full-stack developer in Mumbai</title>
<defs>
  <linearGradient id="sun"><stop stop-color="#ff608e"/><stop offset=".52" stop-color="#ff9254"/><stop offset="1" stop-color="#ffe04a"/></linearGradient>
  <linearGradient id="prism" gradientUnits="userSpaceOnUse" x1="40" y1="15" x2="330" y2="310"><stop stop-color="#ff69cf"/><stop offset=".37" stop-color="#b379ff"/><stop offset=".7" stop-color="#4bdfff"/><stop offset="1" stop-color="#52ffad"/></linearGradient>
</defs>
<desc>A slowly rotating trefoil knot drawn with ASCII characters.</desc>
<style>
.knot text{{font:bold 10px "Courier New",monospace;white-space:pre;visibility:hidden}}
.knot text:first-child{{visibility:visible}}
@media (prefers-reduced-motion:no-preference){{
  .knot text{{animation:turn {SECONDS}s steps(1,end) infinite}}
}}
@keyframes turn{{0%{{visibility:visible}}{100/FRAMES:.8f}%,100%{{visibility:hidden}}}}
</style>
<rect width="1200" height="400" rx="18" fill="#080808"/>
<text x="67" y="201" fill="url(#sun)" font-family="Helvetica Neue,Arial,sans-serif" font-weight="bold" font-size="92" letter-spacing="-5">Gavin Soares</text>
<text x="73" y="263" fill="#c4c3df" font-family="monospace" font-size="28">Full-stack developer  ·  Mumbai, IN</text>
<g class="knot" fill="url(#prism)" transform="translate(770 31)" xml:space="preserve">
{chr(10).join(frames)}
</g>
</svg>
"""


if __name__ == '__main__':
    (Path(__file__).resolve().parents[1] / 'public/header.svg').write_text(render())
