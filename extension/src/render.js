// All coordinates are top-left normalized camera coordinates.
window.cg4Renderer=(canvas)=>{
 const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,preserveDrawingBuffer:false});
 if(!gl)throw Error('WebGL 2 unavailable');
 const program=gl.createProgram();
 function compile(type,source){
   const s=gl.createShader(type);gl.shaderSource(s,'#version 300 es\n'+source);gl.compileShader(s);
   if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
   gl.attachShader(program,s);gl.deleteShader(s);
 }
 compile(gl.VERTEX_SHADER,`
 out vec2 uv;
 void main(){
  vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
  uv=vec2(p.x,1.-p.y);gl_Position=vec4(p*2.-1.,0,1);
 }`);
 compile(gl.FRAGMENT_SHADER,`
 precision highp float;
 in vec2 uv;out vec4 outColor;
 uniform sampler2D camera,mask,photo;
 uniform vec4 tone,style,fx,face,beauty,scene;
 uniform vec4 frame,oval,eyes,irises,nose,lips,brows,jaw,cheeks;
 uniform vec4 noseShape,features,outline;
 uniform vec2 chin,noseDetail;
 uniform vec2 size;
 uniform float clock;
 float noise(vec2 x){return fract(sin(dot(x,vec2(13.35,72.16)))*43567.4);}
 float lum(vec3 c){return dot(c,vec3(.299,.587,.114));}
 vec3 readAt(vec2 p){return texture(camera,p).rgb;}
 float falloff(vec2 v,vec2 radius,float plateau){
   return 1.-smoothstep(plateau,1.,length(v/radius));
 }
 // Smooth inverse displacement, measured in eye spans rather than screen
 // pixels. Keep each adjustment inside its own region, even on head roll.
 vec2 reshape(vec2 a,out float skin,out float cheek,out float inside){
   vec2 delta=vec2(0.);
   vec2 d=(a-oval.xy)/oval.zw;
   inside=1.-smoothstep(.72,1.,length(d));
   skin=inside;
   cheek=0.;
   if(abs(d.x)>1.48||abs(d.y)>1.38)return a;
   for(int i=0;i<2;i++){
     float side=i==0?-1.:1.;
     vec2 j=a-(i==0?jaw.xy:jaw.zw);
     vec2 high=a-(i==0?cheeks.xy:cheeks.zw);
     delta.x+=side*(beauty.y*.086*falloff(j,vec2(.62,.76),.08)
                      -outline.x*.065*falloff(high,vec2(.59,.56),.1));
     cheek+=falloff(high+vec2(side*.14,.045),vec2(.43,.235),.06);
     vec2 b=a-(i==0?brows.xy:brows.zw);
     float brow=falloff(b,vec2(.52,.30),.20);
     delta.y+=brow*features.y*.07;
     skin*=1.-brow;
     vec2 eye=a-vec2(side*.5,0.);
     float ew=i==0?eyes.x:eyes.y;
     float eyeZone=falloff(eye,vec2(ew*.99,.273),.35);
     delta+=eyeZone*vec2(-eye.x*beauty.z*.16,side*eye.x*features.x*.2-eye.y*beauty.z*.23);
     delta+=(i==0?irises.xy:irises.zw)*beauty.w*falloff(eye,vec2(ew*.43,.103),.31);
     skin*=1.-falloff(eye,vec2(ew*.93,.212),.53);
   }
   delta.y-=outline.y*.098*falloff(a-chin,vec2(.68,.51),.11);
   vec2 m=a-lips.xy;
   float mouth=falloff(m,lips.zw+vec2(.29,.21),.47);
   delta-=m*vec2(features.z*.138,features.w*.227)*mouth;
   skin*=1.-falloff(m,lips.zw+vec2(.17,.155),.61);
   vec2 n=a-nose.xy;
   float base=falloff(n,vec2(nose.z*2.13,nose.w*.61),.32);
   vec2 bridge=a-eyes.zw;
   float ridge=falloff(bridge,vec2(nose.z*1.47,nose.w*.67),.18);
   float tip=falloff(n,vec2(nose.z*1.09,nose.w*.365),.26);
   // Bound the combined displacement when size and individual controls stack.
   vec2 amount=clamp(noseShape.xy+noseDetail.x*vec2(.91,.82),-1.18,1.18);
   delta.x-=n.x*(amount.x*.219*base+noseShape.w*.161*tip)
            +bridge.x*(noseShape.z*.23+noseDetail.x*.056)*ridge*(1.-base);
   delta.y-=amount.y*nose.w*.107*falloff(n,vec2(nose.z*1.95,nose.w*.68),.27)
            +(n.y*noseShape.w*.186-noseDetail.y*nose.w*.052)*tip;
   skin*=1.-.94*falloff(n-vec2(0.,.10),vec2(nose.z*1.52,.195),.42);
   return a+delta*outline.w;
 }
 void main(){
   vec2 p=uv,stepPx=1./size;
   float t=floor(clock*17.),n=noise(vec2(floor(p.y*42.),t));
   p.x+=sin(p.y*22.+clock*3.)*fx.y*.038;
   if(n>1.-fx.w*.18)p.x+=(n-.92)*fx.w*1.5;
   p.x+=(noise(vec2(t,floor(p.y*size.y)))-.5)*fx.z*.009;
   if(fx.x>1.)p=(floor(p*size/fx.x)+.5)*fx.x/size;
   float skin=0.,inside=0.,cheek=0.;
   if(face.z>.001){
     mat2 basis=mat2(frame.zw,vec2(-frame.w,frame.z));
     vec2 a=transpose(basis)*(p*size-frame.xy)/dot(frame.zw,frame.zw);
     vec2 mapped=reshape(a,skin,cheek,inside);
     p+=basis*(mapped-a)/size;
   }
   vec3 c=readAt(p);
   if(beauty.x>0.&&skin>0.){
     vec3 sum=c;float total=1.;
     for(int j=-2;j<=2;j++)for(int i=-2;i<=2;i++){
       vec3 v=readAt(p+vec2(i,j)*stepPx*clamp(length(frame.zw)*.023,1.,5.));
       float w=exp(-dot(v-c,v-c)*38.-float(i*i+j*j)*.16);sum+=w*v;total+=w;
     }
     c=mix(c,sum/total,skin*beauty.x*.82);
   }
   c=mix(c,c*vec3(1.045,.89,.935)+vec3(.047,.0,.018),cheek*skin*outline.z);
   c+=style.y*inside*(1.-c)*(.28+.58*(1.-lum(c)));
   if(scene.x>0.){
     float a=smoothstep(.26,.78,texture(mask,p).r);
     vec3 bg=vec3(.105,.127,.15);
     if(scene.x==1.){
       bg=vec3(0.);
       for(int i=0;i<32;i++){
         float k=float(i),r=sqrt((k+.5)/32.)*scene.y;
         bg+=readAt(p+stepPx*r*vec2(cos(k*2.4),sin(k*2.4)))/32.;
       }
     }else if(scene.x==2.)bg=mix(vec3(.035,.05,.23),vec3(.16,.82,.73),.5+.5*sin(uv.y*3.+uv.x*4.));
     else if(scene.x==3.)bg=mix(vec3(.32,.13,.46),vec3(1.,.63,.32),uv.y);
     else if(scene.x==5.&&scene.z>0.)bg=texture(photo,(p-.5)*min(vec2(1.),vec2(scene.w,1./scene.w))+.5).rgb;
     c=mix(bg,c,a);
   }
   c=(c-.5)*tone.y+.5;c=mix(vec3(lum(c)),c,tone.z)*tone.x;
   c+=vec3(.15,.032,-.14)*tone.w;
   if(style.x==1.)c+=mix(vec3(-.07,.045,.086),vec3(.12,.04,-.06),lum(c));
   if(style.x==2.)c=c*vec3(1.12,.99,.83)+vec3(.045,.017,.02);
   if(style.x==3.)c=vec3(lum(c)*1.18-.08);
   if(style.x==4.)c=c*vec3(.86,.93,1.13)+vec3(.02,.01,.06);
   if(style.z>0.){
     float edge=length(vec2(dFdx(lum(c)),dFdy(lum(c))));
     float steps=style.z==1.?5.:9.;
     c=floor(c*steps+.5)/steps;
     if(style.z==2.)c=mix(vec3(lum(c)),c,1.29)*.94+vec3(.09,.055,.075);
     c*=1.-.85*smoothstep(.035,.13,edge);
   }
   c+=fx.z*(.064*sin(uv.y*size.y*3.14159)+.13*(noise(uv+t)-.5));
   outColor=vec4(c,1.);
 }`);
 gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
 gl.useProgram(program);
 const loc=name=>gl.getUniformLocation(program,name),u={};
 const landmarks=['frame','oval','eyes','irises','nose','lips','brows','jaw','cheeks'];
 for(const name of [...landmarks,'tone','style','fx','face','beauty','scene','size','clock','noseShape','noseDetail','features','outline','chin'])u[name]=loc(name);
 for(const [i,name] of ['camera','mask','photo'].entries()){
   gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
   for(const axis of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,axis,gl.CLAMP_TO_EDGE);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
   gl.uniform1i(loc(name),i);
 }
 let lastMask,lastPhoto;
 gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);
 return {close:()=>gl.getExtension('WEBGL_lose_context')?.loseContext(),draw(video,c,f,mask,photo,now){
   if(gl.isContextLost())throw Error('Graphics context lost');
   if(mask&&mask!==lastMask){
     gl.activeTexture(gl.TEXTURE1);
     gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,mask.w,mask.h,0,gl.RED,gl.UNSIGNED_BYTE,mask.alpha);lastMask=mask;
   }
   if(photo&&photo!==lastPhoto){
     gl.activeTexture(gl.TEXTURE2);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,photo);lastPhoto=photo;
   }
   gl.activeTexture(gl.TEXTURE0);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,video);
   gl.uniform2f(u.size,canvas.width,canvas.height);gl.uniform1f(u.clock,now/1000);
   gl.uniform4f(u.face,...(f?.box||[0,0,0,0]));
   if(f){
     for(const key of landmarks)gl.uniform4fv(u[key],f[key]);
     gl.uniform2fv(u.chin,f.chin);
     gl.uniform4f(u.noseShape,c.nose/100,c.lengthN/100,c.bridge/100,c.tip/100);
     gl.uniform2f(u.noseDetail,c.noseSize/100,c.tipLift/100);
     gl.uniform4f(u.features,c.tiltEye/100,c.brow/100,c.lipWidth/100,c.fullness/100);
     gl.uniform4f(u.outline,c.cheek/100,c.chin/100,c.rose/100,f.pose);
   }
   gl.uniform4f(u.beauty,c.smooth/100,c.slim/100,c.eyes/100,c.gaze/100);
   gl.uniform4f(u.tone,c.light/100,c.contrast/100,c.sat/100,c.warm/60);
   gl.uniform4f(u.style,c.grade,c.relight/100,c.toon,0);
   gl.uniform4f(u.fx,c.pixel,c.wave/100,c.vhs/100,c.glitch/100);
   gl.uniform4f(u.scene,c.bg,c.blur,photo?1:0,photo?canvas.width*photo.height/(canvas.height*photo.width):1);
   gl.drawArrays(gl.TRIANGLES,0,3);
 }};
};
