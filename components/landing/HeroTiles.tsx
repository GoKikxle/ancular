/**
 * Animated inline tiles for the hero headline (19 Dec 2026). Each is a looping, transparent
 * animated WebP rendered in Blender (scripts kept outside the repo):
 *  - hero-shape:  calm lilac→sky gradient shape morphing circle → triangle → square → star → circle
 *  - hero-camera: matte putty-grey instant camera; button, flash, a real event photo slides out
 *  - hero-lock:   matte putty-grey padlock; the key turns, the shackle opens and locks again
 * The camera and lock follow the user's product-mockup reference (soft studio light, matte plastic).
 */
/* eslint-disable @next/next/no-img-element */

function Tile({ name, cls }: { name: string; cls: string }) {
  return (
    <span className={`ht ${cls}`} aria-hidden="true">
      <img src={`/landing/v6/${name}.webp`} alt="" width={232} height={210} decoding="async" fetchPriority="high" />
    </span>
  );
}

export const ShapeTile = () => <Tile name="hero-shape" cls="ht-shape" />;
export const CameraTile = () => <Tile name="hero-camera" cls="ht-camera" />;
export const LockTile = () => <Tile name="hero-lock" cls="ht-lock" />;
