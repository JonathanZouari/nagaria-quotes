/* A block-model wardrobe that explodes. s is scroll progress 0..1; it is whole at both ends and apart in the middle. */
const View3D=(()=>{
 if(!window.THREE)return null;
 const T=THREE,B=.04;
 const make=(alpha)=>{const r=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:alpha});r.outputEncoding=T.sRGBEncoding;r.shadowMap.enabled=true;r.shadowMap.type=T.PCFSoftShadowMap;return r};
 let small,big;
 try{small=make(true);small.setSize(400,270,false)}catch{return null}
 const parts=type=>{
  const a=[],add=(k,s,p,v,o)=>a.push({k,s,p,v,o});
  add('body',[B,2.4,.6],[-1.18,0,0],[-.45,0,0],.5);add('body',[B,2.4,.6],[1.18,0,0],[.45,0,0],.5);
  add('body',[B,2.32,.58],[-.4,0,0],[-.15,0,0],.55);add('body',[B,2.32,.58],[.4,0,0],[.15,0,0],.55);
  add('body',[2.32,B,.6],[0,1.18,0],[0,.4,0],.6);add('body',[2.32,B,.6],[0,-1.18,0],[0,-.35,0],.6);
  add('back',[2.36,2.36,.015],[0,0,-.31],[0,0,-1],.7);
  for(let i=0;i<5;i++)add('shelf',[.76,B*.8,.54],[0,-.75+i*.38,0],[0,0,.75],.35+i*.03);
  for(const x of[-.79,.79]){
   add('shelf',[.72,B*.8,.54],[x,-.5,0],[Math.sign(x)*.2,0,.75],.4);
   add('rod',[.72,.03,.03],[x,.98,0],[Math.sign(x)*.2,.12,.6],.45);
   for(let j=0;j<2;j++)add('drawer',[.7,.26,.54],[x,-1.01+j*.29,.02],[Math.sign(x)*.12,0,1.25+j*.18],.2+j*.05);}
  if(type==='hinged')for(let i=0;i<6;i++)add('door',[.385,2.36,.03],[-.98+i*.392,0,.33],[(i-2.5)*.1,0,2.5],i*.02);
  if(type==='sliding')for(const i of[0,1])add('door',[1.22,2.36,.03],[i?.59:-.59,0,.33+i*.045],[i?.3:-.3,0,2.3+i*.35],i*.08);
  return a};
 const grain=(base,dark)=>{const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d');g.fillStyle=base;g.fillRect(0,0,256,256);
  let r=7;const rnd=()=>(r=(r*16807)%2147483647)/2147483647;
  for(let i=0;i<90;i++){g.strokeStyle=dark;g.globalAlpha=.05+rnd()*.16;g.lineWidth=.5+rnd()*2.4;const x=rnd()*256,w=rnd()*9;g.beginPath();g.moveTo(x,0);g.bezierCurveTo(x+w,80,x-w,170,x,256);g.stroke()}
  const t=new T.CanvasTexture(c);t.encoding=T.sRGBEncoding;return t};
 const tex={oak:grain('#d8b07a','#7a4c20'),nut:grain('#8a5530','#3a1d0b')};
 const cache=new Map();
 const build=c=>{
  const bg={studio:'#efe8dd',dark:'#15100d',brand:PAL[c.pal].m}[c.d3bg],key=[c.d3type,c.d3look,bg].join();
  if(cache.has(key))return cache.get(key);
  const sc=new T.Scene();sc.background=new T.Color(bg);const dark=c.d3bg==='dark',x=c.d3look==='xray';
  const lum=new T.Color(bg).getHSL({}).l,line=lum<.45?'#ffffff':'#24150d';
  sc.add(new T.HemisphereLight('#fff6ea','#6b5a4c',dark?.28:.75));
  const sun=new T.DirectionalLight('#fff2df',dark?1.5:.75);sun.position.set(-3,5,6);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);
  Object.assign(sun.shadow.camera,{left:-4,right:4,top:4,bottom:-4});sun.shadow.bias=-.002;sun.shadow.normalBias=.02;sc.add(sun);
  const M=o=>new T.MeshStandardMaterial({roughness:.65,...o});
  const mats=x?null:c.d3look==='clay'?{body:M({color:'#f4f1ec'}),door:M({color:'#ffffff'}),drawer:M({color:'#e9e4dc'})}
   :{body:M({map:tex.oak}),door:M({map:tex.nut}),drawer:M({map:tex.oak,color:'#f3d9b8'})};
  const rod=M({color:'#b9bcc0',metalness:.7,roughness:.3}),knob=M({color:'#2a2522',metalness:.5});
  const items=parts(c.d3type).map(p=>{
   const g=new T.BoxGeometry(...p.s);let m;
   if(x){m=new T.Mesh(g,new T.MeshBasicMaterial({color:line,transparent:true,opacity:.06,depthWrite:false}));m.add(new T.LineSegments(new T.EdgesGeometry(g),new T.LineBasicMaterial({color:line})))}
   else{m=new T.Mesh(g,p.k==='rod'?rod:mats[p.k]||mats.body);m.castShadow=m.receiveShadow=true;
    if(p.k==='door'||p.k==='drawer'){const h=new T.Mesh(new T.BoxGeometry(p.k==='door'?.02:.18,p.k==='door'?.3:.02,.03),knob);h.position.set(p.k==='door'?p.s[0]/2*.8*(p.p[0]<0?1:-1):0,0,p.s[2]/2+.015);m.add(h)}}
   sc.add(m);return{...p,m}});
  const out={sc,items};cache.set(key,out);return out};
 const cam=new T.PerspectiveCamera(30,1.5,.1,60),ease=x=>x*x*(3-2*x),clamp=x=>Math.min(1,Math.max(0,x));
 const draw=(r,c,s,aspect)=>{
  const{sc,items}=build(c),e=1-Math.abs(1-2*s);
  for(const it of items){
   let k=ease(e),v=it.v;
   if(c.d3mode==='radial'){const p=it.p;v=[p[0]*.95,p[1]*.8,p[2]*2+it.v[2]*.55]}
   if(c.d3mode==='pieces')k=ease(clamp(e*2-it.o*1.4));
   it.m.position.set(it.p[0]+v[0]*k,it.p[1]+v[1]*k,it.p[2]+v[2]*k)}
  let a=-.8,R=10,y=3.2;
  if(c.d3cam==='orbit')a=-1.15+s*.8;
  if(c.d3cam==='dolly'){a=-.8*(1-ease(s));R=10-ease(s)*5.4;y=3.2-ease(s)*3}
  R*=Math.max(1,1.45/aspect);
  cam.aspect=aspect;cam.updateProjectionMatrix();cam.position.set(Math.sin(a)*R,y,Math.cos(a)*R);cam.lookAt(0,-.1,c.d3cam==='dolly'?.6-ease(s)*.6:.6);
  r.render(sc,cam)};
 return{
  thumb(c,s){draw(small,c,s,400/270);return small.domElement.toDataURL('image/jpeg',.82)},
  live(canvasHost,c,s){if(!big){big=make(false);canvasHost.prepend(big.domElement);big.domElement.setAttribute('role','img');big.domElement.setAttribute('aria-label','ארון בתלת־ממד שמתפרק ונסגר')}
   const w=big.domElement.clientWidth,h=big.domElement.clientHeight;if(!w||!h)return;
   const pr=Math.min(2,devicePixelRatio||1);if(big.w!==w||big.h!==h){big.w=w;big.h=h;big.setPixelRatio(pr);big.setSize(w,h,false)}
   draw(big,c,s,w/h)}};
})();
