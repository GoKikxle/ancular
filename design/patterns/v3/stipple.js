// Living stipple: each duotone image becomes a field of dots that breathes and sways.
// The base stays rooted, the top moves most, a few dots drift off on the wind and
// come back, the violet dots glow. The pointer pushes dots aside. Still under reduced motion.
{
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const hex = (r, g, b) => '#' + [r, g, b].map(v => v.toString(16).padStart(2, '0')).join('');
function build(el) {
  const src = el.dataset.stip, wind = +(el.dataset.wind || 1);
  const c = document.createElement('canvas'); c.style.cssText = 'position:absolute;inset:0;width:100%;height:100%';
  el.appendChild(c);
  const img = new Image(); img.src = src;
  img.onload = () => {
    const N = 360, o = document.createElement('canvas'); o.width = o.height = N;
    const ox = o.getContext('2d', { willReadFrequently: true }); ox.drawImage(img, 0, 0, N, N);
    const d = ox.getImageData(0, 0, N, N).data;
    let pr = 0, pg = 0, pb = 0; for (let y = 0; y < 12; y++) for (let x = 0; x < 12; x++) { const i = (y * N + x) * 4; pr += d[i]; pg += d[i + 1]; pb += d[i + 2]; }
    pr = Math.round(pr / 144); pg = Math.round(pg / 144); pb = Math.round(pb / 144); const paperL = (pr + pg + pb) / 3;
    el.style.background = hex(pr, pg, pb);
    const P = [];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const i = (y * N + x) * 4, r = d[i], g = d[i + 1], b = d[i + 2], L = (r + g + b) / 3;
      const vio = b > g + 40 && r > g + 15 && b > 120;
      if (!vio && Math.abs(L - paperL) < 70) continue;
      if (!vio && Math.random() < .35) continue;            // thin the field a little
      P.push({ hx: x / N, hy: y / N, vio, ph: Math.random() * 6.28, f: .6 + Math.random() * .9,
               free: !vio && Math.random() < .025, life: Math.random(), dx: 0, dy: 0 });
    }
    const ink = paperL > 128 ? 'rgba(25,20,32,.92)' : 'rgba(236,230,218,.9)';
    const ctx = c.getContext('2d'); let W = 0, H = 0, mx = -1e3, my = -1e3, on = true;
    const size = () => { const r = el.getBoundingClientRect(), k = devicePixelRatio || 1; W = r.width; H = r.height; c.width = W * k; c.height = H * k; ctx.setTransform(k, 0, 0, k, 0, 0); };
    new ResizeObserver(size).observe(el); size();
    el.addEventListener('pointermove', e => { const r = el.getBoundingClientRect(); mx = e.clientX - r.left; my = e.clientY - r.top; });
    el.addEventListener('pointerleave', () => { mx = my = -1e3; });
    new IntersectionObserver(es => { on = es[0].isIntersecting; if (on && !still) requestAnimationFrame(draw); }).observe(el);
    const dot = Math.max(1.1, 360 / N * .9);
    function draw(ms) {
      const t = (ms || 0) / 1000, s = W / N;
      ctx.clearRect(0, 0, W, H);
      const gust = Math.sin(t * .35) * .6 + Math.sin(t * .9) * .25;
      for (const p of P) {
        const lift = Math.pow(1 - p.hy, 1.6);                // rooted at the bottom
        let x = p.hx * W + (still ? 0 : gust * 9 * lift * wind + Math.sin(t * p.f + p.ph) * .7);
        let y = p.hy * H + (still ? 0 : Math.cos(t * p.f * .8 + p.ph) * .6 - Math.abs(gust) * 2 * lift);
        let a = 1;
        if (p.free && !still) {                              // drift away on the wind, then return
          p.life += .0025 * p.f; if (p.life > 1) p.life = 0;
          x += p.life * W * .35 * wind; y -= p.life * H * .18 + Math.sin(p.life * 9 + p.ph) * 6;
          a = p.life < .1 ? p.life * 10 : 1 - p.life;
        }
        const ddx = x - mx, ddy = y - my, dd = ddx * ddx + ddy * ddy;
        if (dd < 2500) { const k = (1 - dd / 2500) * 3; p.dx += ddx / 50 * k; p.dy += ddy / 50 * k; }
        p.dx *= .9; p.dy *= .9; x += p.dx; y += p.dy;
        if (p.vio) { ctx.globalAlpha = .75 + Math.sin(t * 2 + p.ph) * .25; ctx.fillStyle = '#7b55ea'; }
        else { ctx.globalAlpha = a; ctx.fillStyle = ink; }
        ctx.fillRect(x, y, dot * s * .9, dot * s * .9);
      }
      ctx.globalAlpha = 1;
      if (on && !still) requestAnimationFrame(draw);
    }
    draw(0);
  };
}
document.querySelectorAll('[data-stip]').forEach(build);
}
