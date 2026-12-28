// Keep tracking, expression triggers and vector artwork in one face-local
// coordinate system. One unit is the distance between the two eye centres.
window.cgFaceStudio=(()=>{
  const keys=['noseSize','nose','lengthN','bridge','tip','tipLift','eyes','tiltEye','brow','gaze','lipWidth','fullness','slim','cheek','chin','smooth','rose','gear','react','relight','follow'];
  const needs=c=>keys.some(k=>!!c[k]);
  const clamp=(v,lo=0,hi=1)=>Math.max(lo,Math.min(hi,v));
  const mix=(a,b,k)=>a+(b-a)*k;
  const mid=(a,b)=>[(a[0]+b[0])/2,(a[1]+b[1])/2];
  function track(data,w,h,prev,elapsed){
    if(!data.points||data.points.length<478)return null;
    const p=data.points;
    const [ax,ay]=mid(p[33],p[133]),[bx,by]=mid(p[362],p[263]);
    const span=Math.hypot((bx-ax)*w,(by-ay)*h);
    if(!(span>=10))return null;
    // Filter tracking noise at rest. Follow a large motion immediately and
    // never interpolate across a missing face or a newly opened session.
    if(prev&&elapsed<160){
      for(const i of [0,1,2,4,6,10,13,14,17,33,48,50,52,61,93,98,105,117,133,152,168,172,195,234,263,278,280,282,291,323,327,334,346,362,397,454,468,473]){
        const a=prev.p[i],b=p[i];
        const jump=Math.hypot((a[0]-b[0])*w,(a[1]-b[1])*h)/span;
        const k=1-Math.exp(-elapsed*(.014+Math.min(.18,jump*1.25)));
        p[i]=[mix(a[0],b[0],k),mix(a[1],b[1],k)];
      }
    }
    const l=mid(p[33],p[133]),r=mid(p[362],p[263]),o=mid(l,r);
    const dx=(r[0]-l[0])*w,dy=(r[1]-l[1])*h,d=Math.hypot(dx,dy);
    if(d<10)return null;
    const unit=([x,y])=>{
      const a=(x-o[0])*w,b=(y-o[1])*h;
      return [(a*dx+b*dy)/(d*d),(b*dx-a*dy)/(d*d)];
    };
    const q=i=>unit(p[i]),width=(i,j)=>Math.abs(q(i)[0]-q(j)[0]);
    const contour=mid(p[234],p[454]),height=Math.max(.001,q(152)[1]-q(10)[1]);
    const fw=Math.max(.01,width(234,454));
    const nose=q(4),mouth=mid(q(13),q(14)),jaw=q(152);
    const e1=q(468),e2=q(473);
    const s=data.scores||{};
    const gaze=(e,x,b)=>[clamp(e[0]-x,-.058,.058)*(1-(b||0)),clamp(e[1],-.036,.036)*(1-(b||0))];
    const tilt=clamp(1.45-Math.abs(nose[0]) * 2.45);
    const pose=clamp((fw-1.2)/.55)*tilt*clamp((d-10)/20);
    const gap=clamp((q(14)[1]-q(13)[1])/.32);
    return {p,s,d,dx,dy,ox:o[0]*w,oy:o[1]*h,pose,gap,
      box:[contour[0],(p[10][1]+p[152][1])*.5,fw*d/w,height*d/h],
      frame:[o[0]*w,o[1]*h,dx,dy],oval:[...mid(q(10),jaw),fw*.51,height*.5],
      eyes:[clamp(width(33,133),.24,.55),clamp(width(362,263),.24,.55),...q(195)],
      irises:[...gaze(e1,-.5,s.eyeBlinkLeft),...gaze(e2,.5,s.eyeBlinkRight)],
      nose:[...nose,clamp(width(48,278)*.5,.15,.37),clamp(q(2)[1]-q(6)[1],.36,1.1)],
      lips:[...mouth,clamp(width(61,291)*.5,.21,.66),clamp((q(17)[1]-q(0)[1])*.5,.09,.49)],
      brows:[...q(52),...q(282)],jaw:[...q(172),...q(397)],chin:jaw,
      cheeks:[...q(50),...q(280)],temples:[...q(117),...q(346)],top:q(10)};
  }

  // Reusable Bézier paths in hundredths of an eye span. No emoji fonts.
  const heart=new Path2D('M0 47 C-10 39 -53 13 -51 -17 C-50 -45 -18 -55 0 -30 C18 -55 50 -45 51 -17 C53 13 10 39 0 47Z');
  const glint=new Path2D('M0 -50 C4 -8 7 -5 36 0 C7 5 4 8 0 50 C-4 8 -7 5 -36 0 C-7 -5 -4 -8 0 -50Z');
  const lens=new Path2D('M-41 -14 Q-38 -24 -8 -25 Q31 -26 41 -16 C46 -7 37 23 22 26 Q-4 32 -23 25 C-37 19 -45 -3 -41 -14Z');
  const mask=new Path2D('M0 -11 C32 -36 60 -25 104 -37 C97 9 85 30 50 29 C20 29 17 10 0 25 C-17 10 -20 29 -50 29 C-85 30 -97 9 -104 -37 C-60 -25 -32 -36 0 -11Z M17 1 Q43 -21 81 -7 Q57 23 17 1Z M-17 1 Q-43 -21 -81 -7 Q-57 23 -17 1Z');
  function stops(g,cols){cols.forEach((v,i)=>g.addColorStop(i/(cols.length-1),v));return g}
  function metal(g){return stops(g.createLinearGradient(-74,-23,72,23),['#94592b','#ffe7a5','#c68c4a','#fff3cc','#ad753a'])}
  function shine(g,x,y,size,angle=0){
    g.save();g.translate(x,y);g.rotate(angle);g.scale(size/100,size/100);
    g.fillStyle='#fffcf5';g.fill(glint);g.restore();
  }
  function lacquer(g,x,y,size,angle,peach=false){
    g.save();g.translate(x,y);g.rotate(angle);g.scale(size/100,size/100);
    g.fillStyle=stops(g.createRadialGradient(-16,-21,3,1,-9,58),peach?
      ['#fff0e5','#ffacb0','#fa7087','#b02a54']:['#ffb4ca','#ff577c','#ee174b','#930f40']);
    g.fill(heart);g.lineWidth=1.5;g.strokeStyle='#fff3e4ae';g.stroke(heart);
    g.lineCap='round';g.lineWidth=5;g.strokeStyle='#fffaf0de';
    g.beginPath();g.moveTo(-40,-13);g.quadraticCurveTo(-39,-32,-24,-33);g.stroke();
    g.lineWidth=2;g.strokeStyle='#ffa4bd';g.beginPath();g.moveTo(7,32);g.quadraticCurveTo(28,15,35,2);g.stroke();
    g.fillStyle='white';g.beginPath();g.arc(-16,-32,2.5,0,Math.PI*2);g.fill();g.restore();
  }
  function glasses(g,f,hearts){
    const frame=metal(g),shape=hearts?heart:lens;
    g.lineWidth=3;g.strokeStyle=frame;g.beginPath();
    g.moveTo(-17,-4);g.quadraticCurveTo(0,-14,17,-4);g.moveTo(-92,-10);g.lineTo(-114,-15);g.moveTo(92,-10);g.lineTo(114,-15);g.stroke();
    for(const side of [-1,1]){
      g.save();g.translate(side*50,0);g.scale(side*clamp(f.eyes[side<0?0:1]/.4,.82,1.05),1);
      if(hearts){g.scale(.87,.82);g.translate(0,1)}
      g.fillStyle=stops(g.createLinearGradient(0,-27,0,32),hearts?
        ['#8e1438ee','#e03361c0','#ff977593']:['#111624fb','#2b3040f0','#594149db']);
      g.fill(shape);g.lineWidth=2.5;g.strokeStyle=frame;g.stroke(shape);
      g.save();g.clip(shape);g.transform(1,0,-side*.54,1,0,0);
      g.fillStyle='#fff7ee24';g.fillRect(-10,-55,13,110);g.fillRect(7,-55,3,110);
      g.restore();g.fillStyle='#ffe6a5';g.beginPath();g.arc(36,-9,1.6,0,Math.PI*2);g.fill();g.restore();
    }
    shine(g,78,-21,15,.2);
  }
  function trim(g,f,c){
    const mode=c.gear;
    if(mode===1||mode===5)return glasses(g,f,mode===5);
    if(mode===2||mode===3){
      g.save();g.translate(f.top[0]*100,f.top[1]*100-4);
      if(mode===2){
        g.rotate(-.09);g.fillStyle=metal(g);g.strokeStyle='#fff0bd';g.lineWidth=1.3;
        const band=new Path2D('M-62 -41 Q-34 -4 -27 -38 Q-17 -15 0 -58 Q17 -15 27 -38 Q34 -4 62 -41 L51 3 Q0 -7 -51 3Z');
        g.fill(band);g.stroke(band);
        for(const [x,y] of [[-62,-41],[-27,-38],[0,-58],[27,-38],[62,-41]]){
          g.beginPath();g.arc(x,y,3.6,0,Math.PI*2);g.fill();g.stroke();
        }
        lacquer(g,0,-17,18,0);shine(g,-42,-12,22,.15);
      }else{
        for(const side of [-1,1]){
          g.save();g.scale(side,1);g.translate(69,8);
          const ear=new Path2D('M-43 -2 Q0 -56 26 -47 Q40 -43 33 32 Q-2 4 -43 -2Z');
          g.fillStyle=stops(g.createLinearGradient(0,-48,0,30),['#443947','#201c2b']);g.fill(ear);
          g.strokeStyle='#e9bfba';g.lineWidth=1.8;g.stroke(ear);
          g.scale(.63,.63);g.translate(11,-3);g.fillStyle='#de939e';g.fill(ear);g.restore();
        }
      }
      g.restore();return;
    }
    if(mode===4){g.fillStyle=stops(g.createLinearGradient(-64,-28,64,28),['#291b34','#512d43','#181728']);g.fill(mask,'evenodd');
      g.strokeStyle=metal(g);g.lineWidth=1.6;g.stroke(mask);shine(g,0,-6,17);return}
    for(const side of [-1,1]){
      const i=side<0?0:2;
      g.save();g.translate(f.temples[i]*100,f.temples[i+1]*100+5);g.scale(side,1);
      if(mode===6)lacquer(g,-6,2,17,.23);
      if(mode===7){
        // Stable, irregular freckle placement attached to the cheekbone.
        g.fillStyle='#602c1a';g.globalCompositeOperation='multiply';
        for(let n=1;n<30;n++){
          const k=n+(side===1?19:0),x=-62+70*((k*.618)%1),y=((k*k*.747)%1)*18-6;
          g.globalAlpha=.19+.22*((k*.434)%1);g.beginPath();g.arc(x,y-5*Math.cos(x*.08),.52+.86*((k*.83)%1),0,Math.PI*2);g.fill();
        }
      }
      g.restore();
    }
  }
  function reaction(f,mode){
    const s=f.s;
    if(mode===1)return ((s.mouthSmileLeft||0)+(s.mouthSmileRight||0))*.5;
    if(mode===2)return Math.min(s.eyeBlinkLeft||0,s.eyeBlinkRight||0);
    if(mode===3||mode===4)return Math.max(s.jawOpen||0,f.gap*.56);
    return 0;
  }
  function draw(g,f,c,now,burst){
    g.save();
    g.transform(f.dx/100,f.dy/100,-f.dy/100,f.dx/100,f.ox,f.oy);
    g.lineCap='round';g.lineJoin='round';
    if(c.gear)trim(g,f,c);
    const elapsed=now-burst;
    if(elapsed>=0&&elapsed<1750&&c.react){
      const x=f.lips[0]*100,y=f.lips[1]*100;
      for(let j=0;j<(c.react===2?2:3);j++){
        const side=[1,-1,1][j],u=(elapsed-j*150)/(c.react===2?680:1320);
        if(u<=0||u>=1)continue;
        const t=1-(1-u)**2;
        const fade=Math.min(1,u*9,(1-u)*4);
        g.save();g.globalAlpha*=fade;
        if(c.react===4){
          // Stagger three hearts, curling out from the lips to the sides.
          const a=x+side*((j===2?81:150)*t+9*Math.sin(u*5)),b=y-(j===2?176:125)*u+12*Math.sin(u*5);
          const size=[36,28,22][j]*Math.min(1,u*6)*(1+.08*Math.sin(10*u));
          lacquer(g,a,b,size,side*(.28*Math.sin(u*5)+.16),j===1);
        }else if(c.react===1){
          const a=(j===2?26:side*103)+12*Math.sin(5*u+j),b=-28-95*u-(j===2?45:0);
          lacquer(g,a,b,j===2?19:27,side*(-.2+.4*u),j===0);
        }else if(c.react===2){
          shine(g,side*82,-10-15*u,31*Math.sin(u*Math.PI),.4*u);
          shine(g,side*96,5-14*u,14*Math.sin(u*Math.PI),-.25);
        }else{
          shine(g,x+side*t*(j===2?68:126),y-(j===2?176:131)*u,28*Math.sin(Math.PI*u),side*u*.7);
        }
        g.restore();
      }
    }
    g.restore();
  }
  return {needs,track,reaction,draw};
})();
