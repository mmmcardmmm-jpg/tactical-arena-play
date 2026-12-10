/* Play premultiplied-light footage exported as transparent sprite sheets. */
const SuitCurrent = (() => {
  const active = new Map();
  let frame = 0;
  function paint(item,now) {
    const time=Math.max(0,now-item.start);
    const columns = item.duration ? 8 : 16;
    const index = item.duration ? Math.min(31, Math.floor(time * 32 / item.duration))
      : motionReduced() ? 0 : Math.floor(time * 16 / 1000) % 128;
    if(index===item.index)return;
    item.index=index;
    const rows=item.duration?4:8;
    item.node.style.backgroundPosition=(index % columns) * 100 / (columns - 1) + '% ' + Math.floor(index / columns) * 100 / (rows - 1) + '%';
  }
  function tick(now){
    frame=0;
    for(const [host,item] of active){
      if(!item.node.isConnected){active.delete(host);continue;}
      paint(item,now);
    }
    if(active.size&&!motionReduced())frame=PreviewTools.requestAnimationFrame(tick);
  }
  function mount(host,kind,elapsed,duration=0){
    if(!host||active.has(host))return;
    const node=document.createElement('i');
    node.className='suit-current '+kind;
    node.setAttribute('aria-hidden','true');
    host.append(node);
    const now=PreviewTools.performanceNow();
    const item={node,start:now-Math.max(0,elapsed),duration,index:-1};
    active.set(host,item);
    paint(item,now);
    if(!frame&&!motionReduced())frame=PreviewTools.requestAnimationFrame(tick);
  }
  function gather(elapsed,duration){
    const host=document.getElementById('round-shield');
    host.classList.add('gathering');
    mount(host,'charge-film',elapsed,duration);
  }
  function form(){
    const host=document.getElementById('round-shield');
    host.classList.remove('gathering');
    const item=active.get(host);
    if(item?.duration){item.node.remove();active.delete(host);}
  }
  function trace(host,shield,elapsed){mount(host,shield?'shield-film':'card-film',elapsed);}
  function clear(){
    form();
    for(const item of active.values())item.node.remove();
    active.clear();
    PreviewTools.cancelAnimationFrame(frame);
    frame=0;
  }
  return {gather,form,trace,clear};
})();