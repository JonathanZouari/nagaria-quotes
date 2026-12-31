/* The live cell: the same layout() the cards draw, built as low-poly 3D. Lengths are cm. */
const Live=(()=>{
 if(!window.THREE)return null;
 const T=THREE;let R;
 try{R=new T.WebGLRenderer({antialias:true,alpha:true})}catch{return null}
 R.outputEncoding=T.sRGBEncoding;
 const sc=new T.Scene(),cam=new T.PerspectiveCamera(30,1,1,3000);
 const sun=new T.DirectionalLight('#fff3df',.85);sun.position.set(-150,300,320);
 sc.add(new T.HemisphereLight('#fffaf0','#a9a48c',.95),sun);
 const mats={},mat=c=>mats[c]||(mats[c]=new T.MeshStandardMaterial({color:c,roughness:.85,flatShading:true}));
 const dark=new T.MeshStandardMaterial({color:'#2b2a26',roughness:.45,metalness:.4});
 const el=R.domElement;el.tabIndex=0;el.setAttribute('role','img');
 let host=null,group=null,az=.45,W=80,D=60;

 const box=(w,h,d,m,x,y,z)=>{const o=new T.Mesh(new T.BoxGeometry(w,h,d),m);o.position.set(x,y,z);return o};
 /* A garment's side outline, extruded to its thickness along the rod. */
 function garment(g,detail){
  if(detail==='box')return new T.BoxGeometry(g.t,g.len,g.w).translate(0,-g.len/2,0);
  const p=SHAPE[g.type].p.map(([u,v])=>new T.Vector2(u*g.su,v*g.sv)),sh=new T.Shape();
  if(detail==='rich'){sh.moveTo(p[0].x,p[0].y);sh.splineThru([...p.slice(1),p[0]])}else sh.setFromPoints(p);
  const rich=detail==='rich',geo=new T.ExtrudeGeometry(sh,{depth:g.t,steps:1,curveSegments:rich?24:1,bevelEnabled:rich,bevelThickness:.6,bevelSize:.6,bevelSegments:3});
  return geo.translate(0,0,-g.t/2).rotateY(Math.PI/2);
 }
 /* A folded towel or sweater: flat on top, rounded at the front fold. */
 function folded(s,detail){
  if(detail==='box'||s.kind==='box')return new T.BoxGeometry(s.w,s.h,s.d);
  const r=s.h/2,sh=new T.Shape();sh.moveTo(-s.d/2,-r);sh.lineTo(s.d/2-r,-r);sh.absarc(s.d/2-r,0,r,-Math.PI/2,Math.PI/2,false);sh.lineTo(-s.d/2,r);sh.lineTo(-s.d/2,-r);
  const rich=detail==='rich',geo=new T.ExtrudeGeometry(sh,{depth:s.w,steps:1,curveSegments:rich?16:3,bevelEnabled:rich,bevelThickness:.4,bevelSize:.4,bevelSegments:3});
  return geo.translate(0,0,-s.w/2).rotateY(-Math.PI/2);
 }
 function hanger(g){
  const o=new T.Group(),hook=new T.Mesh(new T.TorusGeometry(1.5,.25,3,6,Math.PI*1.4),dark),half=g.w*.42;
  hook.rotation.y=Math.PI/2;hook.position.y=3;o.add(hook);
  for(const q of[1,-1]){const b=box(.6,.6,half,dark,0,-.6,q*half/2);b.rotation.x=q*.14;o.add(b)}
  return o;
 }
 function build(c,w,d,show){
  if(group){sc.remove(group);group.traverse(o=>o.geometry&&o.geometry.dispose())}
  group=new T.Group();W=w;D=d;
  const L=layout(c,w,d),H=CELL.h,b=CELL.b,wood=mat(WOOD.c),x=v=>v-w/2;
  for(const q of[1,-1])group.add(box(b,H+2*b,d,wood,q*(w/2+b/2),H/2,0));
  group.add(box(w,b,d,wood,0,H+b/2,0),box(w,b,d,wood,0,-b/2,0),box(w,H,.6,mat(WOOD.back),0,H/2,-d/2+.3));
  for(const y of CELL.shelves)group.add(box(w,b,d-1.5,wood,0,y+b/2,.6));
  const rod=new T.Mesh(new T.CylinderGeometry(1.25,1.25,w,12).rotateZ(Math.PI/2),dark);rod.position.y=CELL.rod;group.add(rod);
  let tris=0;const count=o=>o.traverse(m=>{if(m.isMesh){const g=m.geometry;tris+=(g.index?g.index.count:g.attributes.position.count)/3}});
  if(show){
   for(const g of L.hang){const o=new T.Group();o.add(new T.Mesh(garment(g,c.detail),mat(g.color)));if(c.detail!=='box')o.add(hanger(g));o.position.set(x(g.x),CELL.rod-3,0);count(o);group.add(o)}
   for(const s of L.stacks)s.items.forEach((col,k)=>{const m=new T.Mesh(folded(s,c.detail),mat(col));m.position.set(x(s.x),s.y+s.h*(k+.5),0);count(m);group.add(m)});
  }
  sc.add(group);return Math.round(tris);
 }
 function render(){
  if(!host)return;const w=host.clientWidth,h=host.clientHeight;if(!w||!h)return;
  R.setPixelRatio(Math.min(2,devicePixelRatio||1));R.setSize(w,h,false);
  cam.aspect=w/h;const H=CELL.h+4,tan=Math.tan(cam.fov*Math.PI/360);
  const need=Math.max(H/2,((W+4)*Math.cos(az)+D*Math.abs(Math.sin(az)))/2/cam.aspect),dist=1.18*need/tan+D/2;
  cam.position.set(Math.sin(az)*dist,H/2+dist*.1,Math.cos(az)*dist);cam.lookAt(0,H/2,0);cam.updateProjectionMatrix();
  R.render(sc,cam);
 }
 const turn=v=>{az=Math.max(-1.1,Math.min(1.1,v));render()};
 let drag=null;
 el.addEventListener('pointerdown',e=>{drag=e.clientX;el.setPointerCapture(e.pointerId)});
 el.addEventListener('pointermove',e=>{if(drag===null)return;turn(az+(e.clientX-drag)*.006);drag=e.clientX});
 el.addEventListener('pointerup',()=>{drag=null});
 el.addEventListener('keydown',e=>{const q={ArrowLeft:.15,ArrowRight:-.15}[e.key];if(q){e.preventDefault();turn(az+q)}});
 const ro=new ResizeObserver(render);
 return{
  mount(h){host=h;h.replaceChildren(el);ro.observe(h);return true},
  update(c,w,d,show,label){const t=build(c,w,d,show);el.setAttribute('aria-label',label);render();return t}};
})();
