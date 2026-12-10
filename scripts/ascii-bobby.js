/*
 * The homepage hero: Bobby drawn in text characters from a photo of him (assets/bobby/real-sit.webp),
 * given depth so he turns to follow the pointer anywhere on the page, and further when dragged.
 * Needs <canvas id="scene">, sized by CSS to a box around him (the backdrop is drawn by site.js).
 * Colours come from the CSS custom properties set below (--bg, --accent, --ink, --fg, --glow).
 */
(function(){
  if(!document.getElementById('scene'))return;
  const PALS=[
    {n:'Blue + pink',bg:'#0a2f8c',glow:'#2a63f0',accent:'#fd91cc',ink:'#07205f',fg:'#ffffff',sh:'#8fb2ff'},
    {n:'Black + orange',bg:'#050505',glow:'#3a1503',accent:'#fe5101',ink:'#0c0c0c',fg:'#ffffff',sh:'#8c8c8c'},
    {n:'Forest + peach',bg:'#012b1d',glow:'#04895a',accent:'#feb192',ink:'#012b1d',fg:'#ffffff',sh:'#7fdcb2'},
    {n:'Navy + lime',bg:'#102c40',glow:'#215a80',accent:'#dbff00',ink:'#102c40',fg:'#f7fafc',sh:'#8fb6d0'},
    {n:'Cherry + yellow',bg:'#6d0317',glow:'#e52150',accent:'#f4eb06',ink:'#4a0210',fg:'#ffffff',sh:'#ffa3b6'},
    {n:'Neon',bg:'#070620',glow:'#2a1a7a',accent:'#ff4fd8',ink:'#0b0a2e',fg:'#9ff8ff',sh:'#4f63ff'}];
  let P=PALS[0];const hex=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
  const cv=document.getElementById('scene'),ctx=cv.getContext('2d');
  const FUR=".,:;~-=+*xoO0#8%&@@",MARK=".:=+xoX%#&8@@",GLY='@#%&8*+=/\\<>{}[]01';
  const SRC=['/assets/bobby/real-sit.webp'];
  const still=matchMedia('(prefers-reduced-motion:reduce)').matches;
  let W=0,H=0,dpr=1,fs=6.5,cw=3.9,chh=6.6,small=false,img=null,which=0,front=[],back=[],bx=0,by=0,feetY=0,FLOOR=[];
  let mx=-9999,my=-9999,gx=-9999,gy=-9999,yaw=0,pitch=0,uy=0,up=0,vy=0,drag=null,moved=0,scrAt=0,visible=true,t0=performance.now();
  const SIDE=".:;-=+";
  // --- looks (preview only: the switcher on the page picks one) ---
  const LOOKS=['classic','holo','sunset','neon'];
  let look=(new URLSearchParams(location.search).get('look'))||'classic';if(!LOOKS.includes(look))look='classic';
  let RAMPC=null;
  function hsl(h,s2,l){return`hsl(${h.toFixed(0)} ${s2}% ${l.toFixed(0)}%)`}
  function makeRamps(){const G=24,LV=8;RAMPC=[];
    if(look==='holo'){for(let g=0;g<G;g++){const h=(330-g*7+360)%360,row=[];for(let l=0;l<LV;l++)row.push(hsl(h,88,26+l*9));RAMPC.push(row)}}
    if(look==='sunset'){const stops=[[255,232,163],[255,170,205],[253,120,190],[170,130,255],[90,125,255]];
      for(let g=0;g<G;g++){const t=g/(G-1)*(stops.length-1),k=Math.min(stops.length-2,t|0),c=mix(stops[k],stops[k+1],t-k),row=[];
        for(let l=0;l<LV;l++)row.push(css(mix(hex(P.bg),c,.25+.75*l/(LV-1))));RAMPC.push(row)}}}
  function lookFill(c,si,px,py){const lv=Math.max(0,Math.min(7,Math.round(c.li*8)-(2-si)-(c.mk?1:0)));
    if(look==='holo'){const g=((px/W)*16+(py/H)*9+yaw*28+(c.mk?7:0))%24;return RAMPC[(g+24)%24|0][lv]}
    const g=Math.max(0,Math.min(23,((py-by)/(H*.8)+.5)*23+(c.mk?3:0)|0));return RAMPC[g][lv]}
  window.setBobbyLook=(name)=>{if(!LOOKS.includes(name))return;look=name;
    setPal(name==='neon'?5:0);document.querySelectorAll('[data-look]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.look===look));
    const sel=document.getElementById('look');if(sel)sel.value=look};
  // the "Bobby" dropdown on the home page picks one of the looks
  {const sel=document.getElementById('look');if(sel){sel.value=look;sel.addEventListener('change',()=>window.setBobbyLook(sel.value))}}
  const mix=(a,b,t)=>a.map((v,k)=>v+(b[k]-v)*t),css=c=>`rgb(${c[0]|0},${c[1]|0},${c[2]|0})`;

  function setPal(i){P=PALS[i];const r=document.documentElement.style;
    r.setProperty('--bg',P.bg);r.setProperty('--glow',P.glow);r.setProperty('--accent',P.accent);r.setProperty('--ink',P.ink);r.setProperty('--fg',P.fg);
    
    const s=hex((typeof look!=='undefined'&&(look==='holo'||look==='sunset'))?P.accent:P.sh);FLOOR=[];for(let k=0;k<10;k++)FLOOR.push(`rgba(${s[0]},${s[1]},${s[2]},${(.16+k/9*.8).toFixed(2)})`);
    if(typeof makeRamps==='function')makeRamps();if(typeof lastKey!=='undefined')lastKey='';
    build();}
  
  let sideImg=null,backImg=null;
  function load(i){const im=new Image();im.onload=()=>{img=im;scrAt=performance.now();build()};im.src=SRC[i]}
  function build(){
    if(!img)return;
    W=cv.clientWidth;H=cv.clientHeight;if(!W||!H)return;const VW=innerWidth;dpr=Math.min(devicePixelRatio||1,1.5);small=VW<700;
    cv.width=W*dpr;cv.height=H*dpr;ctx.setTransform(dpr,0,0,dpr,0,0);
    fs=(small?4.6:VW<1200?5.3:6)*(1+.25*quality);cw=fs*.6;chh=fs*1.0;
    const maxH=H*(small?.54:.8),maxW=W*(small?.92:.7),k=Math.min(maxW/img.width,maxH/img.height);
    const cols=Math.round(img.width*k/cw),rows=Math.round(img.height*k/chh),n=cols*rows;
    bx=W*.5;by=H/2+(small?-H*.03:H*.03);feetY=by+rows*chh*.44;
    const o=document.createElement('canvas');o.width=cols;o.height=rows;const x=o.getContext('2d',{willReadFrequently:true});
    x.imageSmoothingQuality='high';x.drawImage(img,0,0,cols,rows);const d=x.getImageData(0,0,cols,rows).data,inside=i=>d[i*4+3]>=100;
    // tone, sharpened a little so the eye, nose and the edges of his markings hold up
    const L=new Float32Array(n),Bl=new Float32Array(n);for(let i=0;i<n;i++)L[i]=(d[i*4]*.3+d[i*4+1]*.59+d[i*4+2]*.11)/255;
    for(let y=0;y<rows;y++)for(let xx=0;xx<cols;xx++){let s=0,c=0;for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){const X=xx+b,Y=y+a;if(X<0||Y<0||X>=cols||Y>=rows||!inside(Y*cols+X))continue;s+=L[Y*cols+X];c++}Bl[y*cols+xx]=c?s/c:0}
    // depth: distance from the outline, rounded off like an inflated shape
    const D=new Float32Array(n),INF=1e9;for(let i=0;i<n;i++)D[i]=inside(i)?INF:0;
    for(let y=0;y<rows;y++)for(let xx=0;xx<cols;xx++){const i=y*cols+xx;if(!D[i])continue;D[i]=Math.min(D[i],(xx>0?D[i-1]:0)+cw,(y>0?D[i-cols]:0)+chh)}
    for(let y=rows-1;y>=0;y--)for(let xx=cols-1;xx>=0;xx--){const i=y*cols+xx;if(!D[i])continue;D[i]=Math.min(D[i],(xx<cols-1?D[i+1]:0)+cw,(y<rows-1?D[i+cols]:chh*6)+chh)}
    let dmax=1;for(let i=0;i<n;i++)if(D[i]>dmax)dmax=D[i];const cap=dmax*.85;
    let Z=new Float32Array(n),T=new Float32Array(n);
    for(let i=0;i<n;i++){const dd=Math.min(D[i],cap);Z[i]=D[i]?Math.sqrt(Math.max(0,2*cap*dd-dd*dd))*1.0:0}
    for(let p=0;p<3;p++){for(let y=0;y<rows;y++)for(let xx=0;xx<cols;xx++){const i=y*cols+xx;if(!D[i]){T[i]=0;continue}
      let s=0,c=0;for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){const X=xx+b,Y=y+a;if(X<0||Y<0||X>=cols||Y>=rows)continue;s+=Z[Y*cols+X];c++}T[i]=s/c}const q=Z;Z=T;T=q}
    const ls=[],lf=[];for(let i=0;i<n;i++)if(inside(i)){ls.push(L[i]);const a=d[i*4],b=d[i*4+1],c=d[i*4+2],m=Math.max(a,b,c);if(m&&(m-Math.min(a,b,c))/m<.16&&L[i]>.3)lf.push(L[i])}
    ls.sort();lf.sort();const lo=ls[ls.length*.02|0]||0,hi=ls[ls.length*.98|0]||1,loF=lf[lf.length*.04|0]||.4,hiF=lf[lf.length*.9|0]||.9;
    const fur=hex(P.fg),sh=hex(P.sh),ac=hex(P.accent),bg=hex(P.bg),deep=ac.map(v=>v*.4),eye=mix(bg,[0,0,0],.6),lite=mix(ac,[255,255,255],.4),dk=mix(bg,sh,.42);
    function tone(R,G,B,l0,bl,noEye){
      const ls2=Math.min(1,Math.max(0,l0+(l0-bl)*1.8));let l=Math.min(1,Math.max(0,(ls2-lo)/(hi-lo)));
      const mxc=Math.max(R,G,B),sat=mxc?(mxc-Math.min(R,G,B))/mxc:0;
      const mk=Math.min(1,Math.max(0,(sat-.2)*5)+Math.max(0,(.4-l0)*3));
      if(l0<.085&&!noEye)return[eye,'@'];
      const tn=Math.min(1,Math.max(0,(l-.1)/.55)),mcol=tn<.6?mix(deep,ac,tn/.6):mix(ac,lite,(tn-.6)/.4),f0=Math.min(1,Math.max(0,(ls2-loF)/(hiF-loF))),fl=f0,fcol=fl<.3?mix(dk,sh,fl/.3):mix(sh,fur,Math.min(1,(fl-.3)/.4));
      return[mix(fcol,mcol,mk),mk>.5?MARK[Math.min(MARK.length-1,(1-tn)*(MARK.length-1)+.5|0)]:FUR[Math.min(FUR.length-1,1+fl*(FUR.length-2)|0)]];}
    // his real back, from a photo taken behind him, stretched onto the same outline (mirrored, as you see it from behind)
    let bd=null;if(backImg){const o2=document.createElement('canvas');o2.width=cols;o2.height=rows;const x2=o2.getContext('2d',{willReadFrequently:true});
      x2.imageSmoothingQuality='high';x2.translate(cols,0);x2.scale(-1,1);x2.drawImage(backImg,0,0,backImg.width,backImg.height*.7,0,0,cols,rows);bd=x2.getImageData(0,0,cols,rows).data}
    // his flanks, from a side-on photo: nose end towards the front of the body, tail end towards the back
    const SW=64;let sd=null,zmax=1;for(let i=0;i<n;i++)if(Z[i]>zmax)zmax=Z[i];
    if(sideImg){const o3=document.createElement('canvas');o3.width=SW;o3.height=rows;const x3=o3.getContext('2d',{willReadFrequently:true});
      x3.imageSmoothingQuality='high';x3.drawImage(sideImg,0,0,SW,rows);sd=x3.getImageData(0,0,SW,rows).data}
    const flank=(col,ch,nx,z,y)=>{if(!sd)return[col,ch];const w=Math.min(1,Math.max(0,(Math.abs(nx)-.45)/.3));if(w<=0)return[col,ch];
      const u=Math.min(SW-1,Math.max(0,Math.round((z/(2*zmax)+.5)*(SW-1)))),k=(y*SW+u)*4;if(sd[k+3]<120)return[col,ch];
      const l0=(sd[k]*.3+sd[k+1]*.59+sd[k+2]*.11)/255,t3=tone(sd[k],sd[k+1],sd[k+2],l0,l0,true);return[mix(col,t3[0],w),w>.5?t3[1]:ch]};
    const rowW=new Int32Array(rows);let wMax=1;for(let y=0;y<rows;y++){let c=0;for(let xx=0;xx<cols;xx++)if(inside(y*cols+xx))c++;rowW[y]=c;if(c>wMax)wMax=c}
    const G={maxW:wMax,yEar:0,yNeck:0,yBot:rows-1,cx:cols/2};
    for(let y=0;y<rows;y++)if(rowW[y]>wMax*.36){G.yEar=y;break}
    for(let y=G.yEar;y<rows;y++)if(rowW[y]>wMax*.8){G.yNeck=y;break}
    for(let y=rows-1;y>0;y--)if(rowW[y]>0){G.yBot=y;break}
    {let sx=0,c=0;for(let y=G.yNeck;y<=G.yBot;y++)for(let xx=0;xx<cols;xx++)if(inside(y*cols+xx)){sx+=xx;c++}if(c)G.cx=sx/c}
    const hsh=(a,b)=>{const t=Math.sin(a*127.1+b*311.7)*43758.5453;return t-Math.floor(t)},
      noise=(x,y)=>{const xi=Math.floor(x),yi=Math.floor(y),fx=x-xi,fy=y-yi,sx=fx*fx*(3-2*fx),sy=fy*fy*(3-2*fy);
        const a=hsh(xi,yi),b=hsh(xi+1,yi),c=hsh(xi,yi+1),d2=hsh(xi+1,yi+1);return a+(b-a)*sx+(c-a)*sy+(a-b-c+d2)*sx*sy};
    const fbm=(x,y)=>(noise(x,y)+.5*noise(x*2.1+5,y*2.1+3)+.25*noise(x*4.3+11,y*4.3+7))/1.75;
    // ---- shape ----
    const bodyH=G.yBot-G.yNeck,smooth=(A,pass)=>{let S=A,Tm=new Float32Array(n);for(let p=0;p<pass;p++){for(let y=0;y<rows;y++)for(let xx=0;xx<cols;xx++){const i=y*cols+xx;if(!D[i]){Tm[i]=0;continue}
      let q=0,c=0;for(let aa=-1;aa<=1;aa++)for(let bb=-1;bb<=1;bb++){const X=xx+bb,Y=y+aa;if(X<0||Y<0||X>=cols||Y>=rows)continue;q+=S[Y*cols+X];c++}Tm[i]=q/c}const t=S;S=Tm;Tm=t}return S};
    // front: his head gets its own volume, so the face stands forward of the chest instead of sitting on one dome
    const HM=new Float32Array(n),HD=new Float32Array(n);
    for(let i=0;i<n;i++){if(!inside(i))continue;const y=(i/cols)|0;if(y<G.yEar-1||y>G.yNeck+bodyH*.3)continue;
      const R=d[i*4],Gc=d[i*4+1],B=d[i*4+2],m=Math.max(R,Gc,B);if((m&&(m-Math.min(R,Gc,B))/m>.22)||L[i]<.4)HM[i]=1}
    {let Bm=new Float32Array(n);const r=Math.max(2,cols/22|0);for(let y=0;y<rows;y++)for(let xx=0;xx<cols;xx++){const i=y*cols+xx;if(!inside(i))continue;let q=0,c=0;
      for(let aa=-r;aa<=r;aa+=1)for(let bb=-r;bb<=r;bb+=1){const X=xx+bb,Y=y+aa;if(X<0||Y<0||X>=cols||Y>=rows)continue;q+=HM[Y*cols+X];c++}Bm[i]=q/c}
      for(let i=0;i<n;i++)HD[i]=Bm[i]>.42?1e9:0}
    for(let y=0;y<rows;y++)for(let xx=0;xx<cols;xx++){const i=y*cols+xx;if(!HD[i])continue;HD[i]=Math.min(HD[i],(xx>0?HD[i-1]:0)+cw,(y>0?HD[i-cols]:0)+chh)}
    for(let y=rows-1;y>=0;y--)for(let xx=cols-1;xx>=0;xx--){const i=y*cols+xx;if(!HD[i])continue;HD[i]=Math.min(HD[i],(xx<cols-1?HD[i+1]:0)+cw,(y<rows-1?HD[i+cols]:0)+chh)}
    let hmax=1;for(let i=0;i<n;i++)if(HD[i]>hmax)hmax=HD[i];const hcap=hmax*.9;
    let ZF=new Float32Array(n),MB=new Float32Array(n);const ZC=new Float32Array(n);
    for(let i=0;i<n;i++){if(!D[i])continue;const xx=i%cols,y=(i/cols)|0,u=(xx-G.cx)/G.maxW,v=(y-G.yNeck)/bodyH,rim=Math.min(1,D[i]/(cw*5));
            const dd=Math.min(D[i],cap),qb=Math.sqrt(Math.max(0,2*cap*dd-dd*dd))/cap,hd=Math.min(HD[i],hcap),qh=Math.sqrt(Math.max(0,2*hcap*hd-hd*hd))/hcap;
      const q=HD[i]>0?Math.max(qh,qb*.45):qb;
      const g=(cu,cv,ru,rv)=>Math.exp(-(((u-cu)/ru)**2+((v-cv)/rv)**2));
      // depth: a rounded body with his head sitting forward of his chest (the shape that turns cleanly)
      const hb=cap*.3*Math.min(1,Math.max(0,(.49-y/rows)/.16));ZC[i]=0;ZF[i]=qb*cap*1.15+hb*1.25;
      MB[i]=0;}
    const smoothIn=(A,pass)=>{let S=A,Tm=new Float32Array(n);for(let p=0;p<pass;p++){for(let y=0;y<rows;y++)for(let xx=0;xx<cols;xx++){const i=y*cols+xx;if(!D[i]){Tm[i]=0;continue}
      let q=0,c=0;for(let aa=-1;aa<=1;aa++)for(let bb=-1;bb<=1;bb++){const X=xx+bb,Y=y+aa;if(X<0||Y<0||X>=cols||Y>=rows||!D[Y*cols+X])continue;q+=S[Y*cols+X];c++}Tm[i]=q/c}const t=S;S=Tm;Tm=t}return S};
    ZF=smoothIn(ZF,3);MB=smoothIn(MB,3);const ZB=MB;
    const norm=(A,i,xx,y)=>{const e=A[i]-(A===ZF?1:-1)*0,zl=xx>0&&D[i-1]?A[i-1]:e-cw*3,zr=xx<cols-1&&D[i+1]?A[i+1]:e-cw*3,zu=y>0&&D[i-cols]?A[i-cols]:e-chh*3,zd=y<rows-1&&D[i+cols]?A[i+cols]:e-chh*3;
      let nx=-(zr-zl)/(2*cw),ny=-(zd-zu)/(2*chh),nz=1;const nl=Math.hypot(nx,ny,nz);return[nx/nl,ny/nl,nz/nl]};
    const brown=t=>t<.6?mix(deep,ac,t/.6):mix(ac,lite,(t-.6)/.4),furc=f=>f<.3?mix(dk,sh,f/.3):mix(sh,fur,Math.min(1,(f-.3)/.4));
    const qc=c=>css(c.map(v=>Math.round(v/10)*10)),tri=c=>[qc(mix(c,bg,.58)),qc(mix(c,bg,.26)),qc(c)];
    front=[];back=[];const cx=cols/2,cy=rows/2;
    for(let y=0;y<rows;y++)for(let xx=0;xx<cols;xx++){const i=y*cols+xx;if(!inside(i))continue;
      const tc=tone(d[i*4],d[i*4+1],d[i*4+2],L[i],Bl[i]),col=tc[0],nf=norm(ZF,i,xx,y),nb=norm(ZB,i,xx,y);
      const X=(xx-cx)*cw,Y=(y-cy)*chh;
      front.push({X,Y,Z:ZF[i],nx:nf[0],ny:nf[1],nz:nf[2],ch:tc[1],c:tri(col),li:(col[0]*.3+col[1]*.59+col[2]*.11)/255,mk:col[0]>col[2]+10?1:0});
      const bc=col,bch=tc[1];
      // fill the steep parts of his sides so he is solid when seen edge-on
      const fc=tri(col),bcc=tri(bc);
      const wall=(arr,sign,vert,z0,z1,ch,cc)=>{const dz=z1-z0,unit=vert?chh:cw,st=Math.min(22,Math.floor(Math.abs(dz)/(unit*1.7)));if(st<1)return;const sd2=dz>0?-.9:.9;
        for(let k=1;k<=st;k++){const q=k/(st+1),back2=dz<0?q:1-q,shd=tri(mix(col,bg,.22+.6*back2));
          arr.push({X:vert?X:X+cw*q,Y:vert?Y+chh*q:Y,Z:sign*(z0+dz*q),nx:vert?0:sd2,ny:vert?sd2:0,nz:sign*.43,ch:SIDE[Math.min(SIDE.length-1,(1-back2)*SIDE.length|0)],c:[shd[0],shd[0],shd[1]],li:(col[0]*.3+col[1]*.59+col[2]*.11)/255*(1-.6*back2),mk:col[0]>col[2]+10?1:0})}};
      const rI=xx<cols-1&&inside(i+1),dI=y<rows-1&&inside(i+cols),zc=ZC[i];
      wall(front,1,0,ZF[i],rI?ZF[i+1]:zc,tc[1],fc);if(xx===0||!inside(i-1))wall(front,1,0,zc,ZF[i],tc[1],fc);}
    back.length=0;front.sort((p,q)=>p.Z-q.Z);{const b=hex(P.bg);SHADOW=`rgba(${b[0]*.35|0},${b[1]*.35|0},${b[2]*.35|0},.55)`}layer.width=cv.width;layer.height=cv.height;lctx.setTransform(dpr,0,0,dpr,0,0);lastKey='';lastAt=0;draw(performance.now());
  }
  let SHADOW='rgba(0,0,0,.3)';
  const layer=document.createElement('canvas'),lctx=layer.getContext('2d');let lastKey='',lastAt=0,quality=0,slow=0,renders=0;
  // remember the detail level this device settled on, so he doesn't change after every page load
  try{quality=Math.max(0,Math.min(3,+sessionStorage.getItem('bobby-q')||0))}catch(_){}
  let ca=1,sa=0,cb=1,sb=0,scr=0;
  function put(c){
    const x1=c.X*ca+c.Z*sa,z1=-c.X*sa+c.Z*ca,y1=c.Y*cb-z1*sb,z2=c.Y*sb+z1*cb;
    const n1x=c.nx*ca+c.nz*sa,n1z=-c.nx*sa+c.nz*ca,n2y=c.ny*cb-n1z*sb,n2z=c.ny*sb+n1z*cb;
    if(n2z<-.08)return;
    const f=2400/(2400-z2);let px=bx+x1*f,py=by+y1*f,ch=c.ch;
    const s=n2z*.78+(n1x*-.4+n2y*-.42)*.3;   // edges that turn away from you fall into shadow
    const dx=px-gx,dy=py-gy,dd=dx*dx+dy*dy,Rr=small?70:120;
    if(dd<Rr*Rr){const d=Math.sqrt(dd)||1,q=1-d/Rr;px+=dx/d*q*q*14;py+=dy/d*q*q*14}
    
    const si=s>.66?2:s>.42?1:0;lctx.fillStyle=(look==='holo'||look==='sunset')?lookFill(c,si,px,py):c.c[si];lctx.fillText(ch,px,py);
  }
  function draw(now){
    if(!front.length)return;
    const t=(now-t0)/1000,has=mx>-999;
    if(!drag){uy+=vy;vy*=.9;uy*=.985}uy=Math.max(-.32,Math.min(.32,uy));
    const wy=uy+(has&&!drag?Math.max(-.3,Math.min(.3,(mx-bx)/innerWidth*.85)):Math.sin(t*.45)*.22),wp=up+(has&&!drag?Math.max(-.16,Math.min(.16,(my-by)/innerHeight*.34)):0);
    yaw+=(wy-yaw)*.12;pitch+=(wp-pitch)*.12;gx+=(mx-gx)*.3;gy+=(my-gy)*.3;
    scr=still?0:Math.max(0,1-(now-scrAt)/650);
    ctx.clearRect(0,0,W,H);ctx.textBaseline='middle';ctx.textAlign='center';
    {const rx=W*(small?.3:.36),g=ctx.createRadialGradient(bx,feetY,0,bx,feetY,rx);g.addColorStop(0,SHADOW);g.addColorStop(1,'rgba(0,0,0,0)');
      ctx.save();ctx.translate(0,feetY);ctx.scale(1,.2);ctx.translate(0,-feetY);ctx.fillStyle=g;ctx.fillRect(bx-rx,feetY-rx,rx*2,rx*2);ctx.restore();}
    yaw=Math.max(-.34,Math.min(.34,yaw));pitch=Math.max(-.25,Math.min(.25,pitch));
    const near=mx>-999&&Math.abs(gx-bx)<W*.5&&Math.abs(gy-by)<H*.5,key=near?yaw.toFixed(3)+'|'+pitch.toFixed(3)+'|'+Math.round(gx/2)+','+Math.round(gy/2):yaw.toFixed(2)+'|'+pitch.toFixed(2);
    const busy=drag||near||scr>0;
    if(key!==lastKey&&(busy||now-lastAt>(has?30:66))){   // idle sway is redrawn at ~15 fps, interaction at full rate
      const t1=performance.now();lastKey=key;lastAt=now;ca=Math.cos(yaw);sa=Math.sin(yaw);cb=Math.cos(pitch);sb=Math.sin(pitch);
      lctx.clearRect(0,0,W,H);lctx.textBaseline='middle';lctx.textAlign='center';lctx.font=`700 ${fs*1.3}px "JetBrains Mono",monospace`;
    const facing=ca>=0,A=facing?back:front,B=facing?front:back;
      for(let i=0;i<front.length;i++)put(front[i]);
      const dt=performance.now()-t1;slow=renders?slow*.8+dt*.2:dt;renders++;
      if(renders>6&&slow>9&&quality<3){quality++;renders=0;try{sessionStorage.setItem('bobby-q',quality)}catch(_){}build();return}
    }
    ctx.setTransform(1,0,0,1,0,0);ctx.drawImage(layer,0,0);ctx.setTransform(dpr,0,0,dpr,0,0);
  }
  let lastFrame=0;
  function loop(now){if(visible&&!document.hidden&&(drag||now-lastFrame>30)){lastFrame=now;draw(now)}requestAnimationFrame(loop)}
  const pos=e=>{const r=cv.getBoundingClientRect();return[e.clientX-r.left,e.clientY-r.top]};
  cv.addEventListener('pointerdown',e=>{const p=pos(e);drag={x:p[0],y:p[1]};moved=0;vy=0;try{cv.setPointerCapture(e.pointerId)}catch(_){}cv.style.cursor='grabbing'});
  addEventListener('pointermove',e=>{if(!drag&&e.pointerType&&e.pointerType!=='mouse')return;const p=pos(e);mx=p[0];my=p[1];
    if(drag){const dx=p[0]-drag.x,dy=p[1]-drag.y;moved+=Math.abs(dx)+Math.abs(dy);uy+=dx*.011;vy=dx*.0035;up=Math.max(-.2,Math.min(.2,up+dy*.004));drag={x:p[0],y:p[1]}}
    if(still)draw(performance.now())});
  const end=e=>{drag=null;cv.style.cursor='grab';if(e&&e.pointerType&&e.pointerType!=='mouse'){mx=my=-9999}};
  cv.addEventListener('pointerup',end);cv.addEventListener('pointercancel',()=>{drag=null});
  document.documentElement.addEventListener('pointerleave',()=>{if(!drag){mx=my=-9999}});
  cv.style.cursor='grab';cv.turnTo=a=>{uy=a;vy=0;yaw=a};
  new IntersectionObserver(e=>visible=e[0].isIntersecting).observe(cv);
  let rt;addEventListener('resize',()=>{clearTimeout(rt);rt=setTimeout(build,120)});
  setPal(look==='neon'?5:0);document.querySelectorAll('[data-look]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.look===look));
  Promise.race([document.fonts?document.fonts.load('700 11px "JetBrains Mono"'):Promise.resolve(),new Promise(r=>setTimeout(r,1200))]).then(()=>load(0),()=>load(0));
  if(document.fonts)document.fonts.load('700 11px "JetBrains Mono"').then(()=>{lastKey=''},()=>{});
  if(!still)requestAnimationFrame(loop);
})();
