const CGMixer=(()=>{
 const clamp=(n,lo,hi)=>Math.min(hi,Math.max(lo,n));
 function cover(ctx,image,x,y,w,h){
   const a=image?.videoWidth||image?.width,b=image?.videoHeight||image?.height;
   if(!a||!b||image.readyState<2)return;
   const k=Math.max(w/a,h/b),sw=w/k,sh=h/k;
   ctx.drawImage(image,(a-sw)/2,(b-sh)/2,sw,sh,x,y,w,h);
 }
 function create(get,store){
   const cv=get('preview'),ctx=cv.getContext('2d',{alpha:false});
   const cfg={mode:'split',split:50,inset:32,x:.95,y:.92,edge:'white',shape:'soft',swap:false};
   let dirty=false,box=null,drag=null;
   const inset=()=>cfg.mode==='inset';
   function ui(){
     for(const k of ['split','inset'])get(k).setAttribute('aria-pressed',String(cfg.mode===k));
     get('swap').textContent=inset()?'Flip corner':'Swap sides';
     get('inset-tools').hidden=!inset();
     get('size').value=cfg[cfg.mode];get('percent').textContent=cfg[cfg.mode]+'%';
     get('edge').value=cfg.edge;get('shape').value=cfg.shape;
     cv.classList.toggle('drag',inset());cv.tabIndex=inset()?0:-1;
   }
   function save(){dirty=true;store.set({cgDuoLayout:{...cfg}}).catch(()=>{})}
   store.get('cgDuoLayout').then(({cgDuoLayout:v})=>{
     if(!v||dirty)return;
     for(const k of ['x','y','inset','split'])if(Number.isFinite(v[k]))cfg[k]=k.length===1?clamp(v[k],0,1):clamp(v[k],18,72);
     if(v.mode==='inset')cfg.mode=v.mode;
     for(const k of ['edge','shape'])if([...get(k).options].some(o=>o.value===v[k]))cfg[k]=v[k];
     cfg.swap=v.swap===true;ui();
   }).catch(()=>{});
   for(const k of ['split','inset'])get(k).onclick=()=>{cfg.mode=k;ui();save()};
   get('swap').onclick=()=>{if(inset())cfg.x=1-cfg.x;else cfg.swap=!cfg.swap;save()};
   get('size').oninput=e=>{cfg[cfg.mode]=+e.target.value;dirty=true;ui()};
   get('size').onchange=save;
   for(const k of ['shape','edge'])get(k).onchange=()=>{cfg[k]=get(k).value;save()};
   const point=e=>{const r=cv.getBoundingClientRect();return [(e.clientX-r.left)*cv.width/r.width,(e.clientY-r.top)*cv.height/r.height]};
   cv.onpointerdown=e=>{
     if(!inset()||!box)return;
     const [x,y]=point(e);
     if(x<box.x||x>box.x+box.w||y<box.y||y>box.y+box.h)return;
     drag={id:e.pointerId,x:x-box.x,y:y-box.y};cv.setPointerCapture(e.pointerId);
   };
   cv.onpointermove=e=>{
     if(!drag||drag.id!==e.pointerId||!box)return;
     const [x,y]=point(e);
     cfg.x=clamp((x-drag.x-box.pad)/box.dx,0,1);cfg.y=clamp((y-drag.y-box.pad)/box.dy,0,1);
   };
   cv.onlostpointercapture=()=>{drag=null;save()};
   cv.onkeydown=e=>{
     if(!inset()||!e.key.startsWith('Arrow'))return;
     e.preventDefault();
     cfg.x=clamp(cfg.x+({ArrowLeft:-.04,ArrowRight:.04}[e.key]||0),0,1);
     cfg.y=clamp(cfg.y+({ArrowUp:-.04,ArrowDown:.04}[e.key]||0),0,1);save();
   };
   function render(local,guest,watch=false){
     const w=cv.width,h=cv.height,cut=Math.round(w*cfg.split/100);
     ctx.fillStyle='#19272a';ctx.fillRect(0,0,w,h);box=null;
     if(!guest||watch){cover(ctx,watch?guest:local,0,0,w,h);return}
     if(!inset()){
       const sep=cfg.swap?cut:w-cut;
       cover(ctx,cfg.swap?guest:local,0,0,sep,h);
       cover(ctx,cfg.swap?local:guest,sep,0,w-sep,h);
       ctx.fillStyle='#ffffffdc';ctx.fillRect(sep-1,0,2,h);return;
     }
     cover(ctx,local,0,0,w,h);
     const pad=Math.round(.023*Math.min(w,h)),sq=cfg.shape!=='soft';
     const a=Math.min(w*cfg.inset/100,h*(sq?.9:1.14)),b=sq?a:a*.75,dx=w-a-pad*2,dy=h-b-pad*2;
     const x=pad+dx*cfg.x,y=pad+dy*cfg.y;
     box={x,y,w:a,h:b,pad,dx,dy};
     ctx.save();ctx.beginPath();
     ctx.roundRect(x,y,a,b,cfg.shape==='circle'?a*.5:sq?0:Math.min(a,b)*.1);
     ctx.shadowColor='#0007';ctx.shadowBlur=pad;ctx.shadowOffsetY=pad*.33;ctx.fill();ctx.restore();
     ctx.save();ctx.clip();cover(ctx,guest,x,y,a,b);ctx.restore();
     if(cfg.edge!=='none'){ctx.lineWidth=Math.max(2,pad*.28);ctx.strokeStyle={white:'#fff',dark:'#142127',mint:'#78edc4'}[cfg.edge];ctx.stroke()}
   }
   ui();
   return {render};
 }
 return {create,cover};
})();
