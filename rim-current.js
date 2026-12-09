/* The trace follows the opaque rim of the 66 × 88 Figma badge (152:18005). */
const SuitCurrent = (() => {
  const ns = 'http://www.w3.org/2000/svg';
  const shieldRim = 'M12 .7H54L63.7 11V42L65.7 44V51.7L64 53.3V72L33.3 87L1.7 72.3V53.7L0 52V44L2 42V11Z';
  const active = new Set();
  let frame = 0;
  const clamp = n => Math.min(1, Math.max(0, n));
  const xy = (x,y) => x.toFixed(1) + ' ' + y.toFixed(1);
  function make(tag, cls, parent) {
    const node = document.createElementNS(ns, tag);
    node.setAttribute('class', cls);
    parent.append(node);
    return node;
  }
  function mount(host, shield, elapsed, duration) {
    const old = [...active].find(item => item.host === host);
    if (old) return;
    const w = shield ? 66 : 100;
    const h = shield ? 88 : 100 * host.offsetHeight / Math.max(1, host.offsetWidth);
    const svg = make('svg','suit-current',host);
    svg.setAttribute('viewBox','0 0 '+w+' '+h);
    svg.setAttribute('preserveAspectRatio','none');
    svg.setAttribute('aria-hidden','true');
    const rail = make('path','current-rail',svg);
    const r = Math.min(12, Math.max(3, 100 * (parseFloat(getComputedStyle(host).borderTopLeftRadius) || 5) / Math.max(1,host.offsetWidth)));
    const pad=1.5;
    rail.setAttribute('d', shield ? shieldRim :
      'M'+xy(pad+r,pad)+'H'+(w-pad-r)+'Q'+xy(w-pad,pad)+' '+xy(w-pad,pad+r)+'V'+(h-pad-r)+'Q'+xy(w-pad,h-pad)+' '+xy(w-pad-r,h-pad)+'H'+(pad+r)+'Q'+xy(pad,h-pad)+' '+xy(pad,h-pad-r)+'V'+(pad+r)+'Q'+xy(pad,pad)+' '+xy(pad+r,pad)+'Z');
    const length = rail.getTotalLength();
    const count = Math.ceil(length);
    const points = Array.from({length:count}, (_,i) => rail.getPointAtLength(i*length/count));
    const item = {host,svg,rail,points,count,duration,start:PreviewTools.performanceNow()-Math.max(0,elapsed),
      glow:make('path','current-bloom',svg),wire:make('path','current-wire',svg),
      forks:make('path','current-forks',svg),hot:make('path','current-hot',svg),last:-Infinity};
    active.add(item);
    draw(item,PreviewTools.performanceNow());
    if (!frame) frame=PreviewTools.requestAnimationFrame(tick);
  }
  function sample(item,u) {
    const v=((u%1+1)%1)*item.count, i=Math.floor(v);
    const a=item.points[i], b=item.points[(i+1)%item.count], f=v-i;
    const dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy)||1;
    return {x:a.x+f*dx,y:a.y+f*dy,nx:dy/len,ny:-dx/len};
  }
  // Keep the contact point on the rim. Only the body and forks wander from it.
  function discharge(item,head,span,t,seed) {
    let wire='',forks='',hot='';
    const stepCount=Math.max(10,Math.ceil(span*item.count/2.4));
    for(let i=0;i<=stepCount;i++) {
      const f=i/stepCount, p=sample(item,head-span*(1-f));
      const wave=Math.sin(i*4.73+seed+t*17)+.56*Math.sin(i*2.19-seed-t*26);
      const d=Math.sin(Math.PI*f)*wave*1.5;
      const x=p.x+d*p.nx, y=p.y+d*p.ny;
      wire+=(i?'L':'M')+xy(x,y);
      if(f>.62 && f<.94) hot+=(hot?'L':'M')+xy(x,y);
      if(i%8===4 && f>.15 && f<.86) {
        const s=Math.sin(seed+i*2.1+t*13), size=2.2+3.6*Math.abs(s);
        forks+='M'+xy(x,y)+'l'+xy(p.nx*size*.55+p.ny*1.5,p.ny*size*.55-p.nx*1.5)
          +'l'+xy(-p.ny*2+p.nx*.4,p.nx*2+p.ny*.4)+'l'+xy(p.nx*size*.55-p.ny,p.ny*size*.55+p.nx);
      }
    }
    return {wire,hot,forks};
  }
  function draw(item, now) {
    const elapsed=Math.max(0,now-item.start), t=elapsed/1000;
    const progress=item.duration?clamp(elapsed/item.duration):1;
    const reduced=motionReduced();
    let wire='',forks='',hot='';
    for(let i=0;i<(item.duration?4:2);i++){
      const head=t*(i%2?.39:.32)+i*.413 + .025*Math.sin(t*3+i);
      const span=(.12+.045*Math.sin(t*4+i))*(item.duration?.35+.65*progress:1);
      const bolt=discharge(item,head,span,reduced?0:t,i*7.2);
      wire+=bolt.wire;forks+=bolt.forks;hot+=bolt.hot;
      if(item.duration && progress<.94){
        const p=sample(item,head);
        const reach=(1-progress)**1.3*18, bend=Math.sin(t*14+i*5);
        const point=(normal,tangent)=>xy(p.x+p.nx*normal-p.ny*tangent,p.y+p.ny*normal+p.nx*tangent);
        forks+='M'+point(reach,reach*.65)+'L'+point(reach*.64,reach*.51+bend*2)+'L'+point(reach*.61,reach*.19)+'L'+point(reach*.26,reach*.18+bend)+'L'+xy(p.x,p.y);
      }
    }
    item.svg.style.opacity=item.duration?String(clamp(progress*6)):'1';
    item.rail.style.opacity=item.duration?String(.12+.8*progress**2):'.28';
    item.rail.style.strokeDasharray=item.duration?progress*item.count+' '+item.count:'none';
    item.glow.setAttribute('d',wire);
    item.wire.setAttribute('d',wire);
    item.forks.setAttribute('d',forks);
    item.hot.setAttribute('d',hot);
  }
  function tick(now) {
    frame=0;
    for(const item of active) {
      if(!item.host.isConnected){active.delete(item);continue;}
      if(now-item.last>=32){draw(item,now);item.last=now;}
    }
    if(active.size && !motionReduced()) frame=PreviewTools.requestAnimationFrame(tick);
  }
  function remove(item){item.svg.remove();active.delete(item);}
  function form(){
    const host=document.getElementById('round-shield');
    host.classList.remove('gathering');
    for(const item of active) if(item.duration) remove(item);
  }
  function gather(elapsed,duration){
    const host=document.getElementById('round-shield');
    host.classList.add('gathering');
    mount(host,true,elapsed,duration);
  }
  function trace(host,shield,elapsed){if(host)mount(host,shield,elapsed,0);}
  function clear(){
    form();
    for(const item of active) remove(item);
    PreviewTools.cancelAnimationFrame(frame);
    frame=0;
  }
  return {trace,gather,form,clear};
})();
