(() => {
  'use strict';
  const $ = selector => document.querySelector(selector);
  const $$ = selector => Array.from(document.querySelectorAll(selector));
  const stage = $('.portraits'), caption = $('.caption'), book = $('dialog');
  const tracks = $$('.choices button'), run = $('#run'), menu = $('#mobile');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const signal = $('.signal'), route = $('.route'), marks = $('.marks');
  const base = $('.base'), proof = $('.proof'), network = $('.network');
  const svg = (tag, attr) => {
    const el=document.createElementNS('http://www.w3.org/2000/svg',tag);
    for(const key in attr)el.setAttribute(key,attr[key]);
    return el;
  };
  stage.setAttribute('aria-label','Choose a person to see their part in the request');
  const cast = $$('.person').map(panel => {
    const color = panel.querySelector('img'), mono = color.cloneNode();
    const photo=document.createElement('div'), wing=document.createElement('div');
    const label=panel.querySelector('span'), id=panel.dataset.id;
    photo.className='photo';
    wing.className='wing';
    mono.className='mono';
    panel.prepend(wing,photo);
    photo.append(mono,color);
    wing.style.backgroundImage='url("'+color.src+'")';
    let arrival;
    if(panel.dataset.meet){
      arrival=new Image();
      arrival.alt='';
      arrival.className='arrival';
      arrival.onerror=()=>{arrival.remove();arrival=null};
      arrival.src=panel.dataset.meet;
      photo.append(arrival);
    }
    panel.setAttribute('role','button');
    panel.setAttribute('aria-label','Show the story for '+label.textContent.trim());
    return {panel,color,id,label,photo,wing,get arrival(){return arrival}};
  });
  const stories = {rn:$$('#rn li'),ob:$$('#ob li')};
  const limit = stories.rn.length-1;
  let track='rn', index=0, position=0, selected=false, resting=false;
  let userPaused=false, playing=!reduced.matches, visible=true, frame=0, previous=0, transition=null;
  let width=0, height=0, compact=false, current, finishedDetail=false;
  let markX=0,markY=0,markSize=0,captionPending=false;
  const clamp = x => Math.max(0,Math.min(1,x));
  const ease = t => t<.5 ? 4*t*t*t : 1-Math.pow(-2*t+2,3)/2;
  const mix = (a,b,t) => a+(b-a)*t;
  const visibleStep = () => stories[track][index];
  const duration = () => Number(visibleStep().dataset.hold);

  const ticks=$$('.audit div').map(row=>{
    const circle=svg('svg',{viewBox:'0 0 26 26'});
    const tick=svg('path',{d:'M7 13l4 4 8-9',pathLength:1});
    circle.append(svg('circle',{cx:13,cy:13,r:11}),tick);
    row.append(circle);
    return tick;
  });
  // Three simultaneous states per unit. These strands illustrate concurrency, not volumes.
  const loom=$('.loom svg'), threads=[];
  $$('.units span').forEach((unit,u)=>{
    $$('.states span').forEach((state,s)=>{
      const line=svg('path',{class:'s'+s,pathLength:1});
      const dot=svg('circle',{class:'s'+s,r:4});
      loom.append(line,dot);
      threads.push({line,dot,unit,state,u,s});
    });
  });
  function weave(){
    const bounds=loom.getBoundingClientRect(), mid=bounds.width/2;
    const y=el=>{const r=el.getBoundingClientRect();return r.y+r.height/2-bounds.y};
    const step=compact?4:Math.min(height/45,9);
    threads.forEach(strand=>{
      const {line,u,s,unit,state,dot}=strand;
      const start=y(unit)+(s-1)*step, end=y(state)+(u-2)*step;
      const middle=bounds.height/2+((u-2)*3+s-1)*step*.38;
      const a=mid*.46,b=mid*.59;
      line.setAttribute('d','M0 '+start+' C'+a+' '+start+' '+b+' '+middle+' '+mid+' '+middle+
        ' S'+(mid*2-a)+' '+end+' '+mid*2+' '+end);
      strand.length=line.getTotalLength();
      dot.setAttribute('r',compact?2.6:4);
    });
  }

  function layout(){
    const id=visibleStep().dataset.focus;
    const pair=id===track, all=id==='system', detail=[1,3,5].includes(index);
    const paper=detail ? (compact ? .51 : .306) : 0;
    const fractions=cast.map(({id:name})=>{
      if(pair) return name===track || name==='manager' ? .5 : 0;
      if(all) return 1/cast.length;
      if(compact) return name===id?1-paper:0;
      if(['rn','ob'].includes(name) && name!==track)return 0;
      if(index===2)return name===track ? .302 : ({manager:.34,supplier:.178,finance:.18})[name]||0;
      if(!detail)return name===id ? .34 : .165;
      if(name===({1:'credentials',3:'finance',5:'supplier'})[index])return 0;
      return name===id ? .25 : .148;
    });
    const light=cast.map(({id:name})=>Number(id===name || (pair&&name==='manager')));
    const n=cast.findIndex(person=>person.id===id);
    const focusX=fractions.slice(0,n).reduce((a,b)=>a+b,0)+(fractions[n]||0)/2;
    const cursor=compact ? [.14,.26,.14,.42,.5,.75,.5][index] : pair||all ? .5 : focusX;
    // Keep the completed portion when a manager chooses a candidate.
    const first=compact ? .14 : .17, review=compact ? .26 : .273, ready=compact ? .42 : .421;
    const reach=[first,review,review,ready,.5,1,1][index];
    return {fractions,light,cursor,pair:Number(pair),all:Number(all),first,blue:Math.min(ready,reach),reach};
  }
  function interpolate(from,to,t){
    const result={};
    // The system wash arrives before the cast expands, then lifts after it closes.
    const photos=to.all ? clamp((t-.28)/.72) : from.all ? clamp(t/.72) : t;
    for(const key of ['fractions','light'])result[key]=to[key].map((v,i)=>mix(from[key][i],v,photos));
    for(const key of ['cursor','pair','all','first','blue','reach'])result[key]=mix(from[key],to[key],t);
    return result;
  }

  function paint(g){
    current=g;
    // The meeting photograph wipes in from the join only after the panels settle,
    // and stays until the returning panels have closed back over the join.
    if(g.pair>=.999)stage.classList.add('met');
    else if(g.pair<.2)stage.classList.remove('met');
    let sum=0;
    const closing=Math.max(g.pair,g.all);
    // Clear the previous words before the unit and status labels enter.
    const portraitText=clamp(1-g.all/.14);
    // Advance the two meeting portraits underneath the retiring speakers.
    // When the center masks dissolve they reveal the corridor, never a gap.
    const reveal=ease(clamp((g.pair-.19)/.31));
    const clinic=track==='rn'?3:4;
    const divide=Math.round(width*g.fractions.slice(0,clinic).reduce((a,b)=>a+b,0));
    cast.forEach(({panel,color,label,photo,arrival,wing,id},i)=>{
      const left=Math.round(sum*width);
      sum+=g.fractions[i];
      let w=Math.round(sum*width)-left;
      if(reveal){
        if(id==='manager')w=Math.round(mix(w,divide,reveal));
        if(id===track)w=Math.round(mix(w,width-left,reveal));
      }
      panel.style.width=w+'px';
      panel.style.transform='translate3d('+left+'px,0,0)';
      panel.style.visibility=w?'visible':'hidden';
      if(!w){label.style.opacity=0;return}
      panel.style.setProperty('--divider',left+w===width?0:clamp(1-closing*2.5));
      const retiring=id!=='manager' && id!==track;
      panel.style.zIndex=retiring?1:0;
      const retreat=retiring ? 1-reveal : 1;
      panel.style.opacity=retreat*clamp(w/Math.min(80,height*.2));
      color.style.opacity=g.light[i];
      // At a meeting, keep the subjects at life size and let only the corridor
      // extend outwards. The photographs meet on an integer pixel, even at 683px.
      if(panel.dataset.meet){
        const manager=id==='manager';
        const edge=Math.max(0,w-Math.round(height*1.47));
        label.style.transform='translateX('+(manager?1:-1)*Math.round(edge*g.pair/2)+'px)';
        photo.style.width=(w-edge)+'px';
        wing.style.width=edge?edge+Math.round(height*.11)+'px':'0';
        photo.style.setProperty('--feather',edge?Math.round(height*.105)+'px':'0px');
        photo.style.setProperty('--blend',Math.round(g.pair*(compact?7:height*.168))+'px');
        photo.style.height=(100+10.5*g.pair)+'%';
        photo.style.top=-g.pair*(manager?5.2:id==='rn'?3.6:3.3)+'%';
      }
      label.style.opacity=clamp((w-label.minimum)/11)*portraitText;
    });
    const paperWidth=width-Math.round(sum*width);
    proof.style.width=paperWidth+'px';
    proof.style.opacity=clamp(paperWidth/width*5)*(1-reveal);
    const open=paperWidth/width/(compact ? .51 : .306);
    proof.style.setProperty('--reveal',portraitText*(g.pair && !compact ? clamp((open-.55)*5) : clamp((open-.82)*6)));
    signal.style.left=mix(g.cursor*width,markX,g.all)+'px';
    signal.style.top=markY*g.all+'px';
    signal.style.width=g.all ? mix(markSize,Math.min(Math.max(width*(compact ? .12 : .07),compact?42:70),128),g.all)+'px' : '';
    $('.paths').style.opacity=clamp(1-g.all*3.6);
    base.setAttribute('d','M0 0H'+width);
    $('.request').setAttribute('d','M0 0H'+width*g.first);
    route.setAttribute('d','M'+width*g.first+' 0H'+width*g.blue);
    $('.covered').setAttribute('d','M'+width*g.blue+' 0H'+width*g.reach);
    network.style.opacity=clamp(g.all*3.6);
    network.style.setProperty('--labels',clamp((g.all-.14)*1.8));
    network.style.visibility=g.all?'visible':'hidden';
  }

  function progress(){
    const phase=(start,time)=>finishedDetail?1:clamp((position-start)/time);
    if(index===1){
      $('.band').style.strokeDashoffset=1-phase(650,550);
      $('.pin').style.opacity=phase(900,400);
      $('.pin').style.left=mix(28,56,ease(phase(900,700)))+'%';
    }
    if(index===3)marks.style.setProperty('--amount',ease(phase(300,duration()*.42)));
    if(index===5)ticks.forEach((tick,i)=>{
      const t=phase(850+i*410,350);
      tick.style.strokeDashoffset=1-t;
      tick.parentNode.style.setProperty('--check',t);
    });
    if(index===limit){
      if(!threads[0].length)weave();
      threads.forEach(({line,dot,s,u,length})=>{
        const t=phase(340+u*112+s*80,1310);
        line.style.strokeDashoffset=1-t;
        const place=.13+.059*((s*9+u*5)%13);
        const drift=phase(1000,3300);
        const p=line.getPointAtLength(length*t*(place-.07+.14*drift));
        dot.setAttribute('cx',p.x);dot.setAttribute('cy',p.y);
        dot.style.opacity=clamp(t*3);
      });
    }
  }
  function control() {
    const state=resting?'replay':playing&&!book.open?'pause':'play';
    const label=({pause:'Pause story',play:'Play story',replay:'Replay story'})[state];
    run.setAttribute('aria-label',label);
    run.title=label;
    run.querySelector('use').setAttribute('href','#'+state);
    stage.dataset.playback=state;
    document.body.classList.toggle('quiet',reduced.matches);
  }

  function setCaption(){
    captionPending=false;
    caption.replaceChildren(...Array.from(visibleStep().children,el=>el.cloneNode(true)));
  }
  function present(action='auto') {
    const item=visibleStep(),id=item.dataset.focus;
    const manual=action==='pick',jump=action==='track';
    stage.classList.toggle('meeting',id===track);
    stage.setAttribute('aria-label',index===limit?'Trio carries requests from med-surg, labor and delivery, ICU, imaging and dialysis. See which are requested, in progress or covered.':'Choose a person to see their part in the request');
    stage.classList.toggle('ensemble',index===limit);
    stage.dataset.scene=id;
    stage.dataset.track=track;
    stage.dataset.index=index;
    if([1,3,5].includes(index))proof.dataset.for=id;
    const target=layout();
    caption.setAttribute('aria-live',manual||jump?'polite':'off');
    captionPending=action==='auto' && !reduced.matches;
    if(!captionPending)setCaption();
    tracks.forEach(btn=>btn.setAttribute('aria-pressed',btn.dataset.track===track));
    cast.forEach(({panel,id:name,label},i)=>{
      panel.setAttribute('aria-pressed',name===id);
      panel.title='View '+label.textContent.trim();
    });
    access(target);
    finishedDetail=!playing || reduced.matches;
    if(action==='start'||reduced.matches){
      transition=null;paint(target);
    }else{
      const ms=manual||jump?480:target.pair?1390:target.all||current.pair?1080:810;
      transition={from:current,to:target,elapsed:0,ms,manual:manual||jump};
    }
    progress();control();schedule();
  }
  function access(target){
    cast.forEach(({panel},i)=>{
      const hidden=!target.fractions[i]||target.all;
      if(hidden&&panel===document.activeElement)$('#next').focus({preventScroll:true});
      panel.tabIndex=hidden?-1:0;
      panel.toggleAttribute('inert',!!hidden);
    });
  }
  function schedule(){
    if(!frame && visible && !document.hidden && !menu.open && !book.open && (playing || transition?.manual))
      frame=requestAnimationFrame(loop);
  }
  function loop(now){
    frame=0;
    if(!visible || document.hidden || menu.open || book.open){previous=0;return}
    const dt=previous ? Math.min(80,now-previous) : 0;
    previous=now;
    if(playing){
      position+=dt;
      if(position>=duration()){
        if(index===limit && selected){
          playing=false;resting=true;control();previous=0;return;
        }
        position=0;
        if(index===limit){index=0;track=track==='rn'?'ob':'rn'}
        else index++;
        present();
      }
    }
    if(transition && (playing || transition.manual)){
      transition.elapsed+=dt;
      const t=clamp(transition.elapsed/transition.ms);
      paint(interpolate(transition.from,transition.to,transition.manual?1-(1-t)**3:ease(t)));
      if(captionPending && t>=.5)setCaption();
      if(t===1)transition=null;
    }
    if(playing && [1,3,5,limit].includes(index) && position<=(index===limit?4450:2900))progress();
    schedule();
  }

  function pick(n,chosen=track,restart=false){
    selected=true;
    track=chosen;
    index=(n+limit+1)%(limit+1);
    position=previous=0;
    playing=restart && !reduced.matches;
    resting=!playing && index===limit;
    present(restart?'track':'pick');
  }
  function pause(){
    playing=false;
    // A paused photograph should never leave a face in a closing sliver.
    transition=null;
    if(captionPending)setCaption();
    finishedDetail=true;
    paint(layout());
    progress();
    previous=0;control();
  }
  function toggle(){
    userPaused=playing;
    if(playing){pause();return}
    if(resting){pick(0,track,true);return}
    playing=true;previous=0;control();schedule();
  }
  function resize(){
    width=stage.clientWidth;height=stage.clientHeight;
    if(width>960 && menu.open)menu.open=false;
    if(book.open)scrollCue();
    compact=width<=760;
    const target=loom.getBoundingClientRect(), wire=$('.thread').getBoundingClientRect();
    markX=target.left+target.width/2-wire.left;
    markY=target.top+target.height/2-wire.top;
    signal.style.width='';
    markSize=signal.offsetWidth;
    const context=document.createElement('canvas').getContext('2d');
    for(const {label} of cast){
      const style=getComputedStyle(label);
      context.font='730 '+style.fontSize+' '+style.fontFamily;
      label.minimum=width>760 && width<=850 ? 98 : Math.ceil(context.measureText(label.textContent).width)+(width>1100?22:0);
    }
    threads[0].length=0;
    if(current){
      transition=null;
      const target=layout();
      if(captionPending)setCaption();
      access(target);paint(target);progress();
    }
  }
  tracks.forEach(btn=>btn.addEventListener('click',()=>pick(0,btn.dataset.track,!userPaused)));
  $('#next').onclick=()=>pick(index+1);
  $('#prev').onclick=()=>pick(index-1);
  run.onclick=toggle;
  cast.forEach(({panel,id})=>{
    function choose(){
      const chosen=id==='ob'||id==='rn'?id:track;
      const target=visibleStep().dataset.focus===id ? index : stories[chosen].findIndex(item=>item.dataset.focus===id);
      pick(target,chosen);
    }
    panel.onclick=choose;
    panel.onkeydown=event=>{
      if(event.key==='Enter'||event.key===' '){event.preventDefault();choose()}
    };
    panel.onfocus=()=>{if(playing && panel.matches(':focus-visible'))pause()};
  });
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&menu.open){
      menu.open=false;menu.querySelector('summary').focus();
    }
    if(!e.target.closest('.controls,.choices,.person') || e.altKey || e.metaKey || e.ctrlKey)return;
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
      e.preventDefault();
      const diff=e.key==='ArrowRight'?1:-1;
      if(e.target.closest('.choices')){
        const other=tracks.find(btn=>btn.dataset.track!==track);
        other.focus();other.click();
      }else{
        if(e.target.closest('.person'))$(diff===1?'#next':'#prev').focus();
        pick(index+diff);
      }
    }
  });
  document.addEventListener('click',e=>{if(!menu.contains(e.target)||e.target.closest('a'))menu.open=false});
  menu.ontoggle=()=>{previous=0;schedule()};
  const reading=$('.stories');
  reading.tabIndex=0;
  reading.setAttribute('role','region');
  reading.setAttribute('aria-label','Nursing and physician journeys');
  book.append(reading);
  const pager=$('.page-reader');
  function scrollCue(){
    const more=reading.scrollHeight-reading.clientHeight-reading.scrollTop>2;
    reading.classList.toggle('continued',more);
    pager.hidden=reading.scrollHeight<=reading.clientHeight+2;
    pager.classList.toggle('back',!more);
    pager.querySelector('span').textContent=more?'More':'Top';
    pager.setAttribute('aria-label',more?'Read next part':'Return to the beginning');
  }
  pager.onclick=()=>{
    reading.scrollTop=reading.classList.contains('continued') ? reading.scrollTop+Math.round(reading.clientHeight*.82) : 0;
    scrollCue();
  };
  reading.addEventListener('scroll',scrollCue);
  $('.reading').onclick=()=>{
    book.showModal();control();
    reading.scrollTop=0;scrollCue();
    previous=0;
  };
  function closeReader(){
    book.close();control();
    previous=0;schedule();
  }
  $('.close-reader').onclick=closeReader;
  book.onclick=e=>{if(e.target===book)closeReader()};
  book.onclose=()=>{
    if(book.open)return;
    control();$('.reading').focus({preventScroll:true});
    previous=0;schedule();
  };
  reduced.addEventListener('change',()=>{
    if(reduced.matches)pick(index);
    else control();
  });
  document.addEventListener('visibilitychange',()=>{previous=0;schedule()});
  window.addEventListener('resize',resize);
  new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;previous=0;schedule()}).observe(stage);
  document.body.classList.add('ready');
  resize();
  present('start');
  document.fonts.ready.then(resize);
})();
