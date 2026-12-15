/* Blue and gold lightning. All animation uses the table clock. */
const SuitCurrent = (() => {
// Contours use CSS pixels. Each ribbon carries its own brightness, heat and width.
class Light {
 constructor(canvas){
  this.c=canvas;
  const gl=this.gl=canvas.getContext("webgl",{alpha:true,premultipliedAlpha:true,antialias:false,depth:false,preserveDrawingBuffer:false});
  if(!gl){this.ctx=canvas.getContext("2d");return}
  const build=(type,source)=>{
   const sh=gl.createShader(type);gl.shaderSource(sh,source);gl.compileShader(sh);
   if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));return sh;
  };
  const prog=this.prog=gl.createProgram();
  gl.attachShader(prog,build(gl.VERTEX_SHADER,`
   attribute vec2 xy;
   attribute vec4 profile;
   uniform vec2 size;
   varying vec4 data;
   void main(){data=profile; gl_Position=vec4((xy/size*2.-1.)*vec2(1.,-1.),0.,1.);}`));
  gl.attachShader(prog,build(gl.FRAGMENT_SHADER,`
   precision mediump float;
   varying vec4 data;
   uniform vec3 cold,hot;
   uniform float bloom;
   void main(){
    float d=abs(data.x),w=max(.15,data.y);
    float r=d/w;
    float core=1.-smoothstep(.12,1.25,r);
    float aura=exp(-d/(1.0+w*.86))*.60+exp(-d/(4.+w*2.))*.18;
    vec3 hue=mix(cold,hot,data.w);
    vec3 white=mix(hue,vec3(1.,.985,.96),smoothstep(.36,1.26,data.z)*.96);
    vec3 rgb=(core*white + hue*bloom*aura)*data.z;
    gl_FragColor=vec4(rgb,max(rgb.r,max(rgb.g,rgb.b)));
   }`));
  gl.linkProgram(prog);if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog));
  gl.useProgram(prog);gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
  for(const [name,n,off] of [['xy',2,0],['profile',4,8]]){
   let loc=gl.getAttribLocation(prog,name);gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,n,gl.FLOAT,false,24,off)
  }
  for(const key of ['size','cold','hot','bloom'])this[key]=gl.getUniformLocation(prog,key);
  gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);gl.clearColor(0,0,0,0);
  this.buf=new Float32Array(6*90000)
 }
 resize(w,h){
  this.w=w;this.h=h;const ratio=Math.min(Math.max(1.65,devicePixelRatio||1),2.6,Math.sqrt(3250000/(w*h)));this.c.width=Math.ceil(w*ratio);this.c.height=Math.ceil(h*ratio);
  if(this.gl)this.gl.viewport(0,0,this.c.width,this.c.height);else this.ctx.setTransform(ratio,0,0,ratio,0,0);
 }
 begin(palette,g){
  this.pal=palette;this.g=g;this.n=0;
  let gl=this.gl;
  if(!gl){let ctx=this.ctx;ctx.globalCompositeOperation='source-over';ctx.clearRect(0,0,this.w,this.h);ctx.globalCompositeOperation='lighter';return}
  gl.clear(gl.COLOR_BUFFER_BIT);gl.uniform2f(this.size,this.w,this.h);gl.uniform3fv(this.cold,palette[0]);gl.uniform3fv(this.hot,palette[1]);gl.uniform1f(this.bloom,g)
 }
 line(pts){
  if(pts.length<2)return;
  if(!this.gl){
   let c=this.ctx;
   for(let i=1;i<pts.length;i++){
    const [x,y,,,w,k,t]=pts[i];if(k<.015)continue;
    const hue=this.pal[0].map((v,j)=>Math.round(255*(v*(1-t)+this.pal[1][j]*t)));
    c.strokeStyle='rgba('+hue.join(',')+','+Math.min(1,k)+')';c.shadowColor=c.strokeStyle;c.shadowBlur=5*this.g;c.lineWidth=w*1.9;c.beginPath();c.moveTo(pts[i-1][0],pts[i-1][1]);c.lineTo(x,y);c.stroke();
    if(k>.6){c.shadowBlur=0;c.strokeStyle='rgba(255,255,255,'+Math.min(1,k-.55)+')';c.lineWidth=w;c.stroke()}
   }return
  }
  const b=this.buf;let n=this.n;
  if(n+pts.length*12+12>b.length)return;
  if(n){b.copyWithin(n,n-6,n);n+=12}
  const first=n;
  for(let i=0;i<pts.length;i++){
   const p=pts[i],r=Math.min(40,10+10*p[4]),dx=p[2]*r,dy=p[3]*r;
   const inner=Math.min(r,p[7]??r);
   b[n++]=p[0]-p[2]*inner;b[n++]=p[1]-p[3]*inner;b[n++]=-inner;b[n++]=p[4];b[n++]=p[5];b[n++]=p[6];
   b[n++]=p[0]+dx;b[n++]=p[1]+dy;b[n++]=r;b[n++]=p[4];b[n++]=p[5];b[n++]=p[6]
  }
  if(first)b.copyWithin(first-6,first,first+6);this.n=n;
 }
 finish(){let gl=this.gl;if(!gl||!this.n)return;gl.bufferData(gl.ARRAY_BUFFER,this.buf.subarray(0,this.n),gl.DYNAMIC_DRAW);gl.drawArrays(gl.TRIANGLE_STRIP,0,this.n/6)}
}
const TAU=Math.PI*2,clamp=x=>Math.max(0,Math.min(1,x)),frac=x=>x-Math.floor(x),ease=x=>(x=clamp(x),x*x*(3-2*x));
function hash(i){let a=Math.imul(i^2347825,1597334677);a=Math.imul(a^(a>>>16),2246822519);return ((a^(a>>>13))>>>0)/2147483648-1}
function noise(x,t){
 const i=Math.floor(x),f=x-i,j=Math.floor(t),k=ease(t-j),s=i+673*j;
 return (hash(s)*(1-f)+hash(s+1)*f)*(1-k)+(hash(s+673)*(1-f)+hash(s+674)*f)*k
}
function spark(x,t){
 return noise(x,t)*.68+noise(2.23*x+17,t*1.49)*.34+noise(4.91*x+31,t*2.3)*.18+noise(x*9.7,t*3)*.075
}
function outline(el,area){
 const box=el.getBoundingClientRect(),w=box.width,h=box.height;
 if(!w)return null;
 const x=box.left-area.left,y=box.top-area.top,badge=el.id==='badge',pill=el.id==='pill';
 let nodes=[];
 if(badge){
   nodes=[[36,1],[160,1],[192,33],[192,126],[197,132],[197,155],[193,160],[193,217],[99,263],[4,217],[4,160],[0,155],[0,132],[5,126],[5,33]].map(([a,b])=>[x+a*w/198,y+b*h/264]);
 }else{
   let r=pill?h/2:w*.073;
   for(let j=0;j<4;j++){
    let cx=x+(j<2?w-r:r),cy=y+((j===1||j===2)?h-r:r);
    for(let k=0;k<=24;k++){let a=(j-1+k/24)*Math.PI*.5;nodes.push([cx+Math.cos(a)*r,cy+Math.sin(a)*r])}
   }
 }
 nodes.push(nodes[0]);let len=0,parts=[];
 for(let i=1;i<nodes.length;i++){
  let [a,b]=nodes[i-1],dx=nodes[i][0]-a,dy=nodes[i][1]-b,m=Math.hypot(dx,dy);
  if(m>.0001){parts.push({a,b,dx:dx/m,dy:dy/m,len});len+=m}
 }
 const count=Math.ceil(len/.85),s=[];
 for(let i=0,j=0;i<count;i++){
  const u=i*len/count;while(j+1<parts.length&&parts[j+1].len<=u)j++;
  const p=parts[j];s.push([p.a+p.dx*(u-p.len),p.b+p.dy*(u-p.len)])
 }
 for(let i=0;i<count;i++){
  let a=s[(i+count-17)%count],b=s[(i+17)%count],l=Math.hypot(b[0]-a[0],b[1]-a[1]);
  const nx=(b[1]-a[1])/l,ny=(a[0]-b[0])/l;
  const corner=clamp((28.9-l)*.35);
  s[i].push(nx,ny,corner);
 }
 return {s,len,count,el,x:x+w/2,y:y+h/2,scale:Math.max(.52,Math.min(1.6,len/680)),pill,badge}
}
function rim(light,o,time,pos,opt,seed,level,flash){
 if(!o||level<.001)return;
 const {s,count,len,scale:z,pill,badge}=o;
 const margin=opt.gap*z-(pill?o.el.offsetWidth*.008:0),power=opt.width*z;
 const sample=(v,d,w,k,heat)=>{
  let [x,y,nx,ny,c]=s[(v%count+count)%count];
  if(!pill)d=margin+(d-margin)*(1-.7*c);
  return [x+nx*d,y+ny*d,nx,ny,w,level*k,heat,pill?36:Math.max(.6,Math.min(8,6-4*c+d))]
 };
 const rail=[];
 for(let i=0;i<=count;i+=1)rail.push(sample(i,margin,Math.max(.7,power*1.18),.36+flash*.62,0));
 light.line(rail);
 // Two different clocks keep slow travel independent from the rapid discharges.
 for(let j=0;j<4;j++){
  const id=seed*37+j*331,tm=time*5.3+id;
  const head=frac(pos*(j%2?-.132:.158)+j*.246+(j===1?.09:0)+seed*.11+.045*Math.sin(time*1.2+j*4+seed));
  const band=Math.ceil(count*(.19+.041*Math.sin(time*1.7+id))),start=Math.round(head*count)-Math.floor(band/2);
  const hot=j===1||j===2?1:0;
  const surge=(.82+.21*Math.sin(2.7*time+id)+.13*noise(id+.2,tm))*(1+flash*.7);
  let main=[],arc=[];
  for(let i=0;i<=band;i++){
   const f=i/band,bell=Math.sin(f*Math.PI),u=i*len/count/z/20,amp=bell*surge;
   const offset=spark(u+id-pos*.8,tm)*opt.jump*z*bell;
   const k=amp*(.9+.36*noise(u*1.5+id,tm*.8));
   main.push(sample(start+i,margin,power*(1.33+amp*.58),amp*1.16,hot));
   arc.push(sample(start+i,margin+offset,power*(.43+bell*.45+Math.abs(offset)*.022),k*1.35,hot))
  }
  light.line(main);light.line(arc);
 }
 for(let j=0;j<opt.forks;j++){
  let age=frac(time*(1.28+.103*j)+j*.614+seed),cycle=Math.floor(time*(1.28+.103*j)+j*.614+seed);
  let phase=cycle*107+j*73+seed*937,heat=hash(phase)>-.12?1:0;
  let start=Math.round(frac(hash(phase+1)*.5+pos*.077)*count),m=Math.round(count*(.063+.028*hash(phase+2))),branch=[];
  for(let i=0;i<=m;i++){
   const f=i/m,mask=Math.sin(f*Math.PI),a=mask*Math.sin(age*Math.PI),off=(spark(f*4+phase,age*3)+.36)*mask;
   branch.push(sample(start+i,margin+off*opt.jump*z*1.1,power*(.31+.29*a),a*.85,heat))
  }light.line(branch)
 }
}
// Each channel has a stable backbone and faster, fine scale discharges.
function strike(light,x,y,w,t,ax,ay,start,arrival,release,gauge,hot,id){
 const travel=clamp((t-start)/(arrival-start)),tail=ease((t-release)/.17);
 if(!travel||tail>=1)return;
 const dx=-ax*w,dy=-ay*w,len=Math.hypot(dx,dy),nx=-dy/len,ny=dx/len;
 const z=w/66,tm=t*14+id,impact=Math.exp(-Math.abs(t-arrival)*23);
 const power=(.87+.18*noise(id,tm)+.46*impact+.4*Math.exp(-Math.abs(t-.47)*38))*(1-tail*tail);
 function channel(u){
  const bend=noise(6*u+id,1)*.115+noise(13*u+id,4)*.054+noise(29*u+id,tm)*.031+noise(61*u+id,tm*1.6)*.014;
  const d=len*(bend+.042*noise(9*u+id,3))*Math.min(1,5*(1-u),u*8);
  return [x-dx*(1-u)+nx*d,y-dy*(1-u)+ny*d];
 }
 const pts=[],steps=Math.ceil(94*(travel-tail));
 for(let i=0;i<=steps;i++){
  const u=tail+(travel-tail)*i/steps,tip=Math.exp((u-travel)*24),[a,b]=channel(u);
  const q=ease((u-tail)*7),kink=noise(id+u*12,tm*.5);
  const width=z*gauge*(.56+.29*kink+.25*noise(id+u*32,tm)+.34*u+.36*tip);
  pts.push([a,b,nx,ny,Math.max(.12,width)*q,power*q*(1+.25*kink+.48*tip),hot]);
 }
 for(let i=1;i<steps;i++){
  const a=pts[i-1],b=pts[i+1];
  pts[i][4]*=Math.min(2.25,Math.hypot(b[0]-a[0],b[1]-a[1])*steps/(2*len*(travel-tail)));
 }
 // A narrow leader just ahead of the bright plasma.
 const tip=pts[steps];
 for(let j=1;j<=4;j++){
  const q=1-j/4,d=j*z*1.6*(1-tail);
  pts.push([tip[0]-ny*d,tip[1]+nx*d,nx,ny,tip[4]*q*q,tip[5]*q*q,hot]);
 }
 light.line(pts);
 for(let j=0;j<6;j++){
  const seed=id+71*j,u=.15+j*.115+.052*hash(seed);
  if(u<=tail||u>=travel)continue;
  const [a,b]=channel(u),dir=(j%2?1:-1),reach=.23+.105*hash(seed+2);
  const growth=clamp((travel-u)/reach),pan=(.115+.078*hash(seed+3))*dir;
  const fade=ease((u-tail)*8)*power*(.78+.24*hash(seed+1)),fork=[];
  for(let i=0;i<=22;i++){
   const f=i*growth/22;
   const d=len*(pan*f+spark(seed+f*4,tm)*.043*Math.min(f*6,1));
   fork.push([a+dx*f*reach+d*nx,b+dy*f*reach+d*ny,nx,ny,
    z*(.29+gauge*.34)*(1-f)*(.95+.5*hash(seed+i)),fade*(1-f*f),hot]);
  }
  light.line(fork);
 }
}
function contact(light,p,z,k,hot){
 if(!p||k<.01)return;
 const halo=[];
 for(let j=-8;j<=8;j++){
  const f=Math.abs(j/8),q=(1-f)*(1-f);
  halo.push([p[0]+j*z,p[1],0,1,z*(.25+3*q),k*q,hot]);
 }
 light.line(halo);
}
function converge(light,o,w,h,t,opt){
 const {x,s,count}=o,y=o.y-h*(.5-107/264),z=w/66;
 // Unequal, overlapping strokes. The last pair meets at the metal crossbar.
 strike(light,x,y,w,t,-2.21,-1.34,0,.32,.315,2.35,0,41);
 strike(light,x,y,w,t,2.24,-.47,.071,.375,.347,1.52,1,89);
 strike(light,x,y,w,t,-1.83,1.47,.144,.455,.403,1.7,0,117);
 strike(light,x,y,w,t,1.22,-1.78,.245,.477,.428,2.67,1,263);
 if(t<.315)return;
 const handoff=ease((t-.89)/.11),level=1-handoff;
 const cross=ease((t-.445)/.141),surge=Math.exp(-Math.abs(t-.48)*22);
 const seal=Math.exp(-Math.abs(t-.838)*32);
 if(!o.contacts){
  const nearest=(a,b)=>s.reduce((k,p,i)=>Math.hypot(p[0]-a,p[1]-b)<Math.hypot(s[k][0]-a,s[k][1]-b)?i:k,0);
  o.contacts=[nearest(x-w/2,y),nearest(x+w/2,y),nearest(x,o.y-h/2),nearest(x,o.y+h/2)];
 }
 const [left,right,top,bottom]=o.contacts;
 for(const hot of [0,1]){
  const side=hot?right:left,to=s[side],line=[];
  const reach=cross+(1-cross)*(.05+.09*surge);
  for(let i=0;i<=42;i++){
   const u=reach*i/42,front=Math.exp(-.26*(42-i));
   const zig=spark(17+hot*57+u*4,t*17)*z*(4-3.75*ease((t-.56)/.22))*Math.sin(Math.PI*u);
   line.push([x+(to[0]-x)*u,y+(to[1]-y)*u+zig,0,1,
    z*(.77+1.6*surge+.82*front+.25*noise(u*14,t*13)),level*(.97+surge+.56*front-.47*ease((t-.68)/.2)),hot]);
  }
  light.line(line);
  contact(light,line[42],z,level*(1-ease((t-.57)/.07))*(.65+surge),hot);
  if(t<=.568)continue;
  // Follow the bevels of the persistent rim, meeting at the crown and point.
  for(const dest of [top,bottom]){
   const direction=(hot===1)===(dest===top)?-1:1;
   const distance=((dest-side)*direction+count)%count;
   const progress=clamp((t-.568)/(dest===top?.23:.27));
   const end=Math.round(distance*progress),rail=[],filament=[];
   for(let i=0;i<=end;i++){
    const [a,b,nx,ny,corner]=s[(side+direction*i+count)%count];
    const u=i/distance,front=Math.exp((i-end)/Math.max(3,z*6))*(1-ease((t-.84)/.065));
    const v=i/(9*z)+side,tm=t*14;
    const d=z*(.65*noise(v,tm)+.55)*(1-.75*corner);
    const k=level*(1.01+.85*front+.22*noise(v*2,tm)+.44*seal);
    rail.push([a+nx*d,b+ny*d,nx,ny,z*(1.12+.42*noise(v*1.6,tm)+1.06*front+.47*seal),k,hot,5*z]);
    const f=d+z*(1+spark(v+35,tm)*6)*Math.sin(u*Math.PI)*(1-ease((t-.8)/.13));
    filament.push([a+nx*f,b+ny*f,nx,ny,.48*z,k*(.39+.39*front),hot,4*z]);
   }
   light.line(rail);light.line(filament);
   contact(light,rail[end],z,level*(1-ease((t-.82)/.063)),hot);
  }
 }
 if(handoff)rim(light,o,0,0,opt,2,handoff,1);
}
function burst(light,x,y,R,t){
 if(t<0||t>=.85)return;
 for(let j=0;j<28;j++){
  let a=j*2.4,dx=Math.cos(a),dy=Math.sin(a),d=R*(.25+.75*ease(t*1.8))*(.96+.46*hash(j+41)),l=R*(1-t)*.1;
  let p=[];for(let i=0;i<=6;i++)p.push([x+dx*(d+i*l/6),y+dy*(d+i*l/6),-dy,dx,1.3*(1-t)+.1,Math.sin(i/6*Math.PI)*(1-t/.85)*1.6,j%3===1?0:1]);
  light.line(p)
 }
}

const opt={speed:.8,width:1,forks:5,glow:1,jump:9,gap:5.5};
const colors=[[.018,.32,1],[1,.32,.035]];
const pool=new Map(),active=new Map();
let frame=0,pulse=-Infinity;
function draw(item,now){
 const {light,host,shield,duration,node}=item,w=host.offsetWidth,h=host.offsetHeight;
 if(!w||!h)return;
 if(w!==item.w||h!==item.h){
  const pad=duration?Math.ceil(w*1.99):26;
  item.w=w;item.h=h;
  node.style.cssText='position:absolute;inset:-'+pad+'px auto auto -'+pad+'px;width:'+(w+2*pad)+'px;height:'+(h+2*pad)+'px;pointer-events:none;z-index:5;animation:none;transform:none;mix-blend-mode:screen;background:none;visibility:visible';
  light.resize(w+pad*2,h+pad*2);
  item.o=outline({id:shield?'badge':'face',getBoundingClientRect:()=>({width:w,height:h,left:pad,top:pad})},{left:0,top:0});
 }
 const age=Math.max(0,now-item.start),o=item.o,t=motionReduced()?0:age/1000;
 light.begin(colors,opt.glow);
 if(duration){
  const progress=clamp(age/duration);
  converge(light,o,w,h,progress,opt);
  if(item.plate)item.plate.style.opacity=ease((progress-.815)/.16);
 }
 else{
  const hit=(now-pulse)/1000;
  const flash=motionReduced()?0:Math.max(shield?Math.exp(-t*6):0,hit>=0?Math.exp(-hit*5):0);
  rim(light,o,t,t*opt.speed,opt,shield?2:item.side==='ct'?1:4,shield?1:.87,flash);
  if(!motionReduced()&&hit>=0&&hit<.85)burst(light,o.x,o.y,.83*w,hit);
 }
 light.finish();
}
function tick(now){
 frame=0;
 for(const [key,item] of active){
  if(!item.node.isConnected){active.delete(key);continue}
  draw(item,now);
 }
 if(active.size&&!motionReduced())frame=PreviewTools.requestAnimationFrame(tick);
}
function mount(host,shield,elapsed,duration=0){
 if(!host)return;
 const key=shield?'shield':host.closest('#ct-card')?'ct':'t';
 if(active.has(key))return;
 let item=pool.get(key);
 if(!item){
   const node=document.createElement('canvas');node.setAttribute('aria-hidden','true');
   item={node,light:new Light(node),side:key};
   node.addEventListener('webglcontextlost',e=>e.preventDefault());
   node.addEventListener('webglcontextrestored',()=>{
     item.light=new Light(node); item.w=0;
     if(active.has(key))draw(item,PreviewTools.performanceNow());
   });
   pool.set(key,item);
 }
 const now=PreviewTools.performanceNow();
 Object.assign(item,{host,shield,start:now-Math.max(0,elapsed),duration,w:0,h:0});
 item.node.className=duration?'token-gather':'suit-current';
 host.append(item.node);active.set(key,item);
 draw(item,now);
 if(!frame&&!motionReduced())frame=PreviewTools.requestAnimationFrame(tick);
}
function trace(host,shield,elapsed,hitAge=elapsed){
 if(!shield)pulse=PreviewTools.performanceNow()-hitAge;
 mount(host,shield,elapsed);
}
function gather(elapsed,duration){
 const host=document.getElementById('round-shield');
 if(active.has('shield'))return;
 const plate=document.createElement('i');
 plate.style.cssText='position:absolute;inset:0;pointer-events:none;opacity:0;background:center/100% 100% no-repeat';
 plate.style.backgroundImage=getComputedStyle(host).backgroundImage;
 host.classList.add('gathering');host.append(plate);mount(host,true,elapsed,duration);
 const item=active.get('shield');item.plate=plate;
 plate.style.opacity=ease((elapsed/duration-.815)/.16);
}
function form(){
 document.getElementById('round-shield').classList.remove('gathering');
 const item=active.get('shield');
 if(item?.duration){item.plate?.remove();item.plate=null;item.node.remove();active.delete('shield')}
}
function clear(){
 form();pulse=-Infinity;
 for(const item of active.values()){item.node.remove();item.host=null}
 active.clear();PreviewTools.cancelAnimationFrame(frame);frame=0;
}
return {trace,gather,form,clear};
})();
