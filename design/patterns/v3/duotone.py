# Flatten a stipple image to a two-ink print: one ink for the form, violet for the highlight,
# on a flat paper colour. Grain dither + 2px violet mis-registration, like a risograph pull.
import sys, numpy as np
from PIL import Image
src, out, paper, ink, light = sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4], sys.argv[5] == "1"
hx = lambda h: np.array([int(h[i:i+2], 16) for i in (1, 3, 5)], float)
PAPER, INK, VIO = hx(paper), hx(ink), hx("#7b55ea")
im = np.asarray(Image.open(src).convert("RGB")).astype(float) / 255
r, g, b = im[..., 0], im[..., 1], im[..., 2]
mx, mn = im.max(-1), im.min(-1); sat = (mx - mn) / (mx + 1e-6)
# violet highlight: blue > green clearly, with real saturation
vmask = (sat > .28) & (b > g + .12) & (r > g)
L = .299 * r + .587 * g + .114 * b
cov = L if light else 1 - L                     # ink coverage
lo, hi = np.percentile(cov, [74, 99.7])         # background -> 0, darkest -> 1
cov = np.clip((cov - lo) / (hi - lo), 0, 1) ** .9
rng = np.random.default_rng(4)
th = rng.random(cov.shape)
inkdot = cov > th                               # stochastic grain
out_im = np.empty_like(im); out_im[:] = PAPER / 255
out_im[inkdot] = INK / 255
vm = np.roll(np.roll(vmask, 2, 0), -2, 1)       # slight mis-registration
vdot = vm & (rng.random(cov.shape) < .92)
out_im[vdot] = VIO / 255
# soft paper grain
out_im = np.clip(out_im + (rng.random(cov.shape)[..., None] - .5) * .035, 0, 1)
Image.fromarray((out_im * 255).astype(np.uint8)).save(out, quality=92)
