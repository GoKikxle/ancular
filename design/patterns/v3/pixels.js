// Square-pixel clusters. Ink and greys; purple only for highlights.
const INK='#211e26',G1='#5b5663',G2='#a39fab',G3='#d6d3dc',P='#7b55ea',P2='#b7a3ff';
function rng(seed){let s=seed;return()=>{s=(s*16807)%2147483647;return s/2147483647}}
function setup(c,h){const d=2,W=c.clientWidth;c.width=W*d;c.height=h*d;c.style.height=h+'px';const x=c.getContext('2d');x.scale(d,d);return[x,W,h]}
function sq(x,cs,gx,gy,col,a=1){x.globalAlpha=a;x.fillStyle=col;x.fillRect(gx*cs,gy*cs,cs-2,cs-2);x.globalAlpha=1}
const gauss=r=>(r()+r()+r()+r()-2)/2;
const P_={
 // 1 Flow: scattered photos stream right and tighten; the matches turn purple and lead the way out
 flow(c){const[x,W,H]=setup(c,360),r=rng(11),cs=9,cols=W/cs,seen=new Set();
  for(let i=0;i<3200;i++){const t=Math.pow(r(),.9),gx=Math.round(t*cols),sp=Math.max(1.2,(1-t)*15),mid=H/cs/2+Math.sin(t*3.2)*2.2,gy=Math.round(mid+gauss(r)*sp);
   const k=gx+','+gy;if(seen.has(k))continue;seen.add(k);
   const core=Math.abs(gy-mid)<1.6;let col,a=1;
   if(t<.4)col=r()<.65?INK:G1;else if(t<.66)col=core&&r()<.25?P:(r()<.55?G1:G2);else col=core?(r()<.75?P:P2):(r()<.5?G2:G3);
   if(t<.22)a=.45+r()*.55;sq(x,cs,gx,gy,col,a)}
  for(let i=0;i<9;i++)sq(x,cs,Math.round(cols*.9+i*1.6),Math.round(H/cs/2+Math.sin(3.2)*2.2-5),i%2?P2:P)},
 // 2 Crowd: a loose cloud of squares with ragged edges and stray dust; purple matches inside
 crowd(c){const[x,W,H]=setup(c,360),r=rng(5),cs=9,cx=W/cs/2,cy=H/cs/2,seen=new Set();
  const lobes=[[0,0,7],[-12,-2,6],[11,3,6],[-5,6,5],[17,-4,4],[-19,5,4],[4,-7,4]];
  for(let i=0;i<4200;i++){const L=lobes[Math.floor(r()*lobes.length)],sx=L[2]*(r()<.15?3:1.5),gx=Math.round(cx+L[0]*1.5+gauss(r)*sx),gy=Math.round(cy+L[1]+gauss(r)*sx*.6);
   const k=gx+','+gy;if(seen.has(k))continue;seen.add(k);const dd=Math.hypot((gx-cx-L[0]*1.5)/1.5,gy-cy-L[1])/L[2];
   if(dd>.9&&r()<.35)continue;sq(x,cs,gx,gy,dd<.6?INK:dd<1.1?G1:dd<1.7?G2:G3,dd>2?.7:1)}
  for(let i=0;i<16;i++){const L=lobes[Math.floor(r()*lobes.length)];sq(x,cs,Math.round(cx+L[0]*1.5+gauss(r)*L[2]),Math.round(cy+L[1]+gauss(r)*L[2]*.5),i%3?P:P2)}},
 // 3 Gather: a wide field condenses into one tight purple block (your album)
 gather(c){const[x,W,H]=setup(c,360),r=rng(23),cs=9,cols=Math.floor(W/cs),rows=Math.floor(H/cs),tx=Math.floor(cols*.8),ty=Math.floor(rows/2);
  for(let gx=0;gx<cols;gx++)for(let gy=0;gy<rows;gy++){const t=gx/cols,dy=Math.abs(gy-ty),band=(1-t)*rows*.5+3;
   if(dy>band||r()>(.55-t*.25))continue;if(gx>tx-1)continue;sq(x,cs,gx,gy,t<.4?INK:t<.65?G1:G2,t<.15?.6:1)}
  for(let gx=tx;gx<tx+6;gx++)for(let gy=ty-3;gy<ty+3;gy++)sq(x,cs,gx,gy,(gx+gy)%5?P:P2)},
 // 4 Lens: squares orbit a ring; inside, a small purple cluster is found
 lens(c){const[x,W,H]=setup(c,360),r=rng(9),cs=9,cx=W/cs/2,cy=H/cs/2,R=15,seen=new Set();
  for(let i=0;i<3800;i++){const a=r()*Math.PI*2,d=R+gauss(r)*(r()<.7?2:9),gx=Math.round(cx+Math.cos(a)*d*1.15),gy=Math.round(cy+Math.sin(a)*d);
   const k=gx+','+gy;if(seen.has(k))continue;seen.add(k);const e=Math.abs(d-R);sq(x,cs,gx,gy,e<1.5?INK:e<4?G1:e<8?G2:G3)}
  for(let i=0;i<22;i++)sq(x,cs,Math.round(cx+gauss(r)*3),Math.round(cy+gauss(r)*2.4),r()<.7?P:P2)},
 // 5 Contact sheet: a faint full grid of photos, one purple cluster lit up
 sheet(c){const[x,W,H]=setup(c,360),r=rng(3),cs=9,cols=Math.floor(W/cs),rows=Math.floor(H/cs),hx=cols*.68,hy=rows*.42;
  for(let gx=0;gx<cols;gx++)for(let gy=0;gy<rows;gy++){const d=Math.hypot((gx-hx)/1.6,gy-hy);
   if(d<3.2&&r()<.85){sq(x,cs,gx,gy,r()<.7?P:P2);continue}
   const v=r();sq(x,cs,gx,gy,v<.06?INK:v<.18?G1:v<.45?G2:G3,v<.45?1:.55)}},
 // ---- Stories ----
 // 6 The evening: time runs left to right; columns are bursts of photos (arrival, first dance, speeches, party); your photos glow where you were caught
 evening(c){const[x,W,H]=setup(c,300),r=rng(31),cs=9,cols=Math.floor(W/cs),rows=Math.floor(H/cs),base=rows-2;
  const peaks=[[.12,.35],[.38,.95],[.55,.55],[.82,.8]];
  for(let gx=0;gx<cols;gx++){const t=gx/cols;let h=.06;for(const[p,a]of peaks)h+=a*Math.exp(-((t-p)**2)/.0035);h=Math.min(1,h)*(rows-4)*(.75+r()*.25);
   for(let k=0;k<h;k++){const gy=base-k;if(r()<.12)continue;let col=k<h*.5?INK:k<h*.8?G1:G2;
    if(peaks.some(([p])=>Math.abs(t-p)<.025)&&k>h*.25&&k<h*.6&&r()<.55)col=r()<.7?P:P2;sq(x,cs,gx,gy,col)}}
  for(let gx=0;gx<cols;gx++)sq(x,cs,gx,base+1,G3)},
 // 7 Many cameras: three photographers' streams merge into one event
 merge(c){const[x,W,H]=setup(c,300),r=rng(17),cs=9,cols=W/cs,rows=H/cs,seen=new Set();
  const starts=[rows*.18,rows*.5,rows*.82];
  for(let i=0;i<3000;i++){const s=starts[i%3],t=r(),gx=Math.round(t*cols),mid=s+(rows/2-s)*Math.min(1,t/.6)**1.6,sp=t<.6?2.2:2.2+(t-.6)*6,gy=Math.round(mid+gauss(r)*sp);
   const k=gx+','+gy;if(seen.has(k))continue;seen.add(k);let col=t<.6?[INK,G1,G2][i%3]:(r()<.5?INK:G1);if(t>.72&&Math.abs(gy-rows/2)<1.5&&r()<.5)col=P;sq(x,cs,gx,gy,col)}},
 // 8 The door: invite only. A walled field, one gap; guests line up, one is waiting
 door(c){const[x,W,H]=setup(c,300),r=rng(41),cs=9,cols=Math.floor(W/cs),rows=Math.floor(H/cs),wx=Math.floor(cols*.55),gap=Math.floor(rows/2);
  for(let gy=1;gy<rows-1;gy++)if(Math.abs(gy-gap)>1)sq(x,cs,wx,gy,INK);
  for(let gx=wx+2;gx<cols-1;gx++)for(let gy=2;gy<rows-2;gy++)if(r()<.42)sq(x,cs,gx,gy,r()<.5?G1:G2);
  for(let i=0;i<12;i++)sq(x,cs,wx-3-i*2,gap,i<4?G1:G2,i<4?1:.6);
  for(let gy=gap-1;gy<=gap+1;gy++)sq(x,cs,wx,gy,P2,.35);sq(x,cs,wx-1,gap,P);
  for(let i=0;i<60;i++)sq(x,cs,Math.floor(r()*(wx-4)),Math.floor(r()*rows),G3,.7)},
 // 9 Shared: your album splits into small bundles that travel to friends
 share(c){const[x,W,H]=setup(c,300),r=rng(29),cs=9,cols=W/cs,rows=H/cs,ox=Math.round(cols*.2),oy=Math.round(rows/2);
  for(let gx=ox-3;gx<=ox+3;gx++)for(let gy=oy-3;gy<=oy+3;gy++)if(r()<.92)sq(x,cs,gx,gy,(gx+gy)%4?P:P2);
  const ends=[[.62,.18],[.85,.42],[.7,.75],[.9,.85]];
  for(const[ex,ey]of ends){const tx=ex*cols,ty=ey*rows;
   for(let s=0;s<1;s+=.045){const gx=Math.round(ox+4+(tx-ox-4)*s),gy=Math.round(oy+(ty-oy)*s+Math.sin(s*Math.PI)*-2);if(r()<.6)sq(x,cs,gx,gy,s<.5?P2:G2,.8)}
   for(let i=0;i<7;i++)sq(x,cs,Math.round(tx+gauss(r)*1.3),Math.round(ty+gauss(r)*1.3),i<3?P:INK)}}
};
document.querySelectorAll('canvas[data-p]').forEach(c=>P_[c.dataset.p](c));
