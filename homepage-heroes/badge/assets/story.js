(() => {
  'use strict';
  const $ = (query, node = document) => node.querySelector(query);
  const $$ = (query, node = document) => Array.from(node.querySelectorAll(query));
  const scene = $('.scene'), rig = $('.rig'), swivel = $('.swivel'), badge = $('.badge'), flip = $('.flip');
  const tab = $('.turn-tab',flip);
  const sheet = $('.paper'), portrait = $('.portrait'), scanner = $('.scanner'), exception = $('.exception');
  const fan = $('.fan'), forms = $$('.proposal'), meeting = $('.meeting');
  const route = $('.route'), rates = $('.rates'), dates = $('.dates'), audit = $('.audit');
  const marker = $('.gauge span'), checks = $$('.audit div');
  const routeArrows = $('svg',route), routeEnd = $('span',route);
  const toggle = $('.run'), chooser = $('select'), tracks = $$('.tracks button');
  const reader = $('dialog'), transcript = $('.transcript'), fallback = $('.text-story');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const labels = ['Intake','Sent','Proposed','Offer made','Credentials','Covered','Flagged','All requests'];
  const start = [0, 1.7, 4, 5.75, 7.35, 10.05, 12.2, 15.05, 19.8];
  const duration = start.at(-1);
  // The reader supplies the actual headlines for the film as well.
  const closeLine = 'Trio shows coverage across your system. ';
  const cuts = {
    rn: [
      ['Trio reviews an RN request for an upcoming assignment.', 'Open request'],
      ['You choose the suppliers and set the rate ranges.', 'Request sent'],
      ['Your team reviews RN candidates in Trio.', 'Candidate'],
      ['After the interview, your team makes an offer.', 'Offer made'],
      ['The nurse accepts. You track credentials in Trio.', 'Credentialing'],
      ['Trio works with the supplier during the assignment.', 'Request covered'],
      ['You can check the timecard before you pay.', 'Review needed'],
      ['Trio shows every request across your system, and what still needs your review.', 'Request covered']
    ],
    ob: [
      ['Labor and delivery requests coverage. Trio checks the specialty and dates.', 'Open request'],
      ['Your suppliers get the request. Trio compares the rate with the market.', 'Request sent'],
      ['Your team reviews OB/GYN candidates in Trio.', 'Candidate'],
      ['After the interview, your team makes an offer.', 'Offer made'],
      ['The physician accepts. You track credentials in Trio.', 'Credentialing'],
      ['Trio works with the supplier during the assignment.', 'Request covered'],
      ['Your team checks the rate, travel and other expenses against the contract.', 'Review needed'],
      ['Trio shows every request across your system, and what still needs your review.', 'Request covered']
    ]
  };
  const states = [['open','clock'],['active','send'],['active','papers'],['active','send'],['active','clock'],['ready','check'],['open','flag'],['ready','check']];
  const clamp = v => Math.max(0,Math.min(1,v));
  const out = v => 1 - Math.pow(1 - clamp(v),3);
  const smooth = v => { const f = clamp(v); return f*f*(3-2*f); };
  const setIcon = (node, name) => $('use', node).setAttribute('href','#'+name);
  function setState(card,text,[tone,icon]){
    card.dataset.tone = tone;
    $('.state span',card).textContent = text;
    setIcon($('.state',card),icon);
  }
  let track = 'rn', chapter = -1, elapsed = 0, lastTick, raf, visible = false;
  let playing = !reduced.matches, held = false, suspended = false, failed = false;
  let bars, extras, reviewing, manualTurn = false, flat = false;

  function prepareRack(){
    return ['Imaging tech','Dialysis RN','ICU RN',''].map(role => {
      const item = rig.cloneNode(true);
      item.classList.add('rack');
      item.hidden = true;
      item.setAttribute('aria-hidden','true');
      $('.head b',item).textContent = role;
      $$('.print > :not(.blank), .ticks, .flip, .fan, .exception',item).forEach(el=>el.remove());
      const seal = $('.state svg',item).cloneNode(true);
      seal.classList.add('seal');
      setIcon(seal,'check');
      $('.print',item).append(seal);
      scene.append(item);
      return item;
    });
  }
  function photo(el,url){
    if(el.getAttribute('src')!==url){
      el.classList.add('missing');
      el.src=url;
    }
    if(el.complete) el.classList.toggle('missing',!el.naturalWidth);
  }
  function populate(){
    const nurse = track==='rn';
    tracks.forEach(button=>button.setAttribute('aria-pressed',button.dataset.track===track));
    photo(portrait,'assets/img/'+track+'.webp');
    photo(meeting,'assets/img/meet-'+track+'.webp');
    $('.head b',rig).textContent = nurse?'Med-surg RN':'OB/GYN';
    [$('.blank',rig), ...forms].forEach(el=>setIcon(el,nurse?'vacancy':'physician'));
    $('strong',dates).textContent = nurse?'18 to 21':'60 to 90';
    $('b',dates).textContent = nurse?'business days':'days';
    $('span',dates).textContent = nurse?'':'Sometimes up to 120';
    $('b',exception).textContent=nurse?'Review overtime':'Review travel';
    $('b',audit).textContent = nurse?'Timecard review':'Invoice review';
    const rows = nurse?['Contract rate','Shift differential','Overtime']:['Contract rate','Other expenses','Travel'];
    $$('span',audit).forEach((span,i)=>span.textContent=rows[i]);
    $('.head b',extras[3]).textContent = nurse?'OB/GYN':'Med-surg RN';
    setIcon($('.blank',extras[3]),nurse?'physician':'vacancy');
    chapter = -1;
  }
  function enter(index){
    chapter = index;
    const [line, status] = cuts[track][index];
    const title = $$('#'+track+' dt')[index];
    $('h1').replaceChildren(...title.cloneNode(true).childNodes);
    $('h1').classList.toggle('long',index===2&&track==='ob');
    $('.caption p').textContent = line;
    setState(badge,status,states[index]);
    reviewing=false;
    bars.forEach((el,i)=>el.classList.toggle('punched',i<=index));
    chooser.value=String(index);
    [route,rates,sheet,scanner,dates,meeting,audit].forEach(node=>node.classList.remove('show'));
    if(index===1) (track==='rn'?route:rates).classList.add('show');
    if([2,3,7].includes(index)) sheet.classList.add('show');
    exception.hidden=index!==7;
    if(index===4) dates.classList.add('show');
    if(index===5) meeting.classList.add('show');
    if(index===6) audit.classList.add('show');
    extras.forEach((item,k)=>{
      item.hidden=index!==7&&index!==0;
      if(!item.hidden){
        const covered = index===7&&k!==3;
        setState($('.badge',item),covered?'Covered':'Open',states[covered?5:0]);
      }
    });
    rig.classList.toggle('landscape',index===5);
    flip.setAttribute('aria-label',index===7?'Flip back to the first step':'Flip badge to the next step');
    $('span',tab).textContent=index===7?'Flip back':'Flip badge';
    tab.classList.toggle('return',index===7);
    portrait.style.transform = sheet.style.transform = '';
    fan.hidden=true;
  }

  // The strap pivots above the card. Compensate for scale to keep its center in place.
  function hang(node,x,y,angle,scale=1){
    node.style.transform = 'translate('+x+'%,'+(y+(1-scale)*89)+'%) rotate('+angle+'deg) scale('+scale+')';
  }
  const rack = [[-70,-32,0],[70,-32,0],[-70,27,0],[70,27,0]];
  function stageRack(opening,u){
    const pick = smooth((u-.065)/.735);
    const r = opening ? 1-pick : smooth(u/.64);
    const swing = opening ? -5*pick - 3*Math.sin(Math.PI*pick) : 3*(1-r);
    hang(rig,0,opening?0:-5*r,swing,1-.31*r);
    // Draw the pending review tab out from behind the green strip as the ID seats.
    if(!opening){
      const reveal=smooth((u-.23)/.31);
      exception.style.visibility=reveal?'visible':'hidden';
      exception.style.transform='translateY('+(-126*(1-reveal))+'%)';
    }
    rack.forEach(([x,y,angle],k)=>{
      // On return the longer straps descend first, behind the upper pair.
      const f=opening ? 1-smooth((u-.18-.04*k)/.49) : smooth((u-.08-.046*[2,3,0,1][k])/.52);
      const item=extras[k];
      item.hidden=f===0;
      if(!item.hidden) hang(item,x,y-145*(1-f)+2*Math.sin(Math.PI*f),angle,.455);
    });
  }
  function proposal(index,u){
    const amount = index===2 ? 1 : 1-smooth(u/.32);
    fan.hidden = !amount;
    if(amount) forms.forEach((el,k)=>{
      const dir=k?1:-1;
      const f=index===2?out((u-.04-k*.09)/.48):amount;
      el.style.transform='translate('+(dir*50*f)+'%,'+((1-f)*11)+'%) rotate('+(dir*16*f)+'deg)';
    });
    if(index===2){
      const print = smooth(u/.56);
      sheet.style.transform='translateY('+(print-1)*100+'%)';
      portrait.style.transform='translateY('+(1-print)*100+'%)';
      scanner.classList.toggle('show',print<1&&!portrait.classList.contains('missing'));
      scanner.style.transform='translateY('+print*6500+'%)';
    }
  }
  const angles = [-5,3,0,-4,4,-3,3,0];
  const turns = [1,4,5,6,7];
  function draw(){
    const i = Math.min(labels.length-1,start.findLastIndex(time=>time<=elapsed));
    if(i!==chapter){
      if(chapter!==-1)manualTurn=false;
      flat=false;
      enter(i);
    }
    const t=elapsed-start[i], span=start[i+1]-start[i], still=held||reduced.matches;
    const u=still?span:t;
    // The woven tab unrolls from the reel on the two holds. Use the story clock
    // so the opening, reduced motion and pauses never need a separate timer.
    const manual = still || !playing;
    const pull = manual ? 1 : i===1 ? out((t-.66)/.26)*smooth((span-t)/.18)
                            : i===7 ? out((t-1.35)/.26) : 0;
    flip.classList.toggle('discoverable',still || (i===0 ? t>1 : i!==7 || t>=.8));
    tab.style.setProperty('--fold',(100*(1-pull))+'%');
    let twist=0;
    // A pause at a turn presents the face. Resuming keeps that face until the next cut.
    const exiting = turns.includes(i+1)&&span-t<.19;
    const entering = (manualTurn||turns.includes(i))&&t<.27;
    if(!playing&&(exiting||entering))flat=true;
    if(!exiting&&!entering)flat=false;
    if(playing&&!still&&!flat){
      if(entering)twist=-89.8*(1-out(t/.27));
      if(exiting)twist=89.8*Math.pow(1-(span-t)/.19,2);
    }
    swivel.style.transform=twist?'perspective(1500cqw) rotateY('+twist+'deg)':'';
    if(i===0||i===7) stageRack(i===0,u);
    else hang(rig,0,0,angles[i]+(angles[i-1]-angles[i])*(1-out(u/.58)));
    if(i===0){
      const active=!still&&u>=.80;
      if(active!==reviewing){
        reviewing=active;
        setState(badge,active?'In review':cuts[track][0][1],states[active?2:0]);
      }
    }
    if(i===1&&track==='rn'){
      routeArrows.style.transform='scaleY('+out((u-.08)/.38)+')';
      routeEnd.style.opacity=out((u-.23)/.3);
    }
    if(i===1&&track==='ob')marker.style.transform='translateX('+(-25*(1-out((u-.1)/.49)))+'%)';
    if(i===2||i===3)proposal(i,u);
    if(i===6){const early=!still&&u<.70; if(early!==reviewing){reviewing=early; setState(badge,early?(track==='rn'?'Timecard review':'Invoice review'):cuts[track][6][1],states[early?2:6]);}}
    if(i===6)checks.forEach((el,k)=>{
      const f=out((u-.10-k*.30)/.24);
      el.style.transform='translateY('+28*(1-f)+'%)';
      el.style.opacity=f;
    });
  }
  function transport(){
    const end=elapsed>=duration;
    const active=playing&&!suspended;
    const verb=end?'Replay':active?'Pause':'Play';
    toggle.setAttribute('aria-label',verb+' story');
    $('span',toggle).textContent=verb;
    setIcon(toggle,end?'again':active?'pause':'play');
  }
  function sync(){
    cancelAnimationFrame(raf);
    lastTick=undefined;
    transport();
    if(!failed&&playing&&!suspended&&visible&&!document.hidden&&!reduced.matches&&document.body.classList.contains('ready'))
      raf=requestAnimationFrame(tick);
  }
  function tick(now){
    try{
      if(lastTick!==undefined)elapsed=Math.min(duration,Math.round((elapsed+(now-lastTick)/1000)*1e9)/1e9);
      lastTick=now;
      if(elapsed>=duration){
        playing=false;
        transport();
      }
      draw();
      if(playing)raf=requestAnimationFrame(tick);
    }catch(error){restore(error)}
  }
  function jump(index,turn=false){
    // Scrubbing selects a complete still. Turning the real badge lets playback continue.
    playing=turn&&playing;
    held=!playing;
    manualTurn=turn&&playing;
    elapsed=start[index];
    chapter=-1;
    draw();sync();announce();
  }
  function select(name){
    playing=!reduced.matches&&(playing||elapsed===duration);
    track=name;
    elapsed=0;
    held=!playing;
    manualTurn=false;
    populate();draw();sync();announce();
  }
  function announce(){
    const timing=chapter===7?' '+exception.textContent+'.':chapter===4?(track==='rn'?' 18 to 21 business days.':' 60 to 90 days, sometimes up to 120.'):'';
    $('[role=status]').textContent=$('h1').textContent+' '+cuts[track][chapter][0]+timing;
  }
  function motionChanged(){
    toggle.hidden=reduced.matches;
    jump(chapter);
  }
  function restore(error){
    failed=true;
    cancelAnimationFrame(raf);
    document.body.classList.remove('ready');
    document.documentElement.classList.remove('js');
    if(reader.open)reader.close();
    fallback.append(transcript);
    fallback.hidden=false;
    scene.replaceChildren(initial);
    $('.caption').replaceChildren(...opening.childNodes);
    console.error(error);
  }
  const initial=rig.cloneNode(true), opening=$('.caption').cloneNode(true);
  try{
    if(!reader.showModal||!window.IntersectionObserver||!Array.prototype.findLastIndex){document.documentElement.classList.remove('js');return;}
    for(const image of [meeting,portrait]){
      image.addEventListener('error',()=>image.classList.add('missing'));
      image.addEventListener('load',()=>image.classList.remove('missing'));
    }
    bars=labels.map((label,i)=>{
      chooser.add(new Option(label,String(i)));
      return $('.ticks').appendChild(document.createElement('i'));
    });
    extras=prepareRack();
    populate();draw();
    tracks.forEach(button=>button.addEventListener('click',()=>select(button.dataset.track)));
    $('.prev').addEventListener('click',()=>jump((chapter+7)%8));
    $('.next').addEventListener('click',()=>jump((chapter+1)%8));
    chooser.addEventListener('change',()=>jump(Number(chooser.value)));
    flip.addEventListener('click',()=>jump((chapter+1)%8,true));
    const keys=e=>{
      if(e.target===chooser||!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
      e.preventDefault();
      jump({Home:0,End:7,ArrowLeft:Math.max(0,chapter-1),ArrowRight:Math.min(7,chapter+1)}[e.key]);
    };
    flip.addEventListener('keydown',keys);
    $('.transport').addEventListener('keydown',keys);
    toggle.hidden=reduced.matches;
    toggle.addEventListener('click',()=>{
      if(elapsed===duration){
        select(track);
        return;
      }
      playing=!playing;
      if(!playing&&turns.includes(chapter)&&elapsed-start[chapter]<.27)held=true;
      if(playing&&held){
        // Skip the incoming animation of a manually selected still.
        elapsed=start[chapter]+[0.79,.63,.68,.62,.62,.62,1,.8][chapter];
        held=false;
        manualTurn=false;
      }
      draw();sync();
      if(!playing)announce();
    });
    const close=$('.dialog-bar button');
    $('.read').addEventListener('click',()=>{
      suspended=true;
      sync();
      reader.showModal();
      const region=$('.reader');
      region.scrollTop=0;
      if(matchMedia('(max-width:800px)').matches&&track==='ob'){
        region.scrollTop=$('#ob').getBoundingClientRect().top-region.getBoundingClientRect().top;
      }
      close.focus();
    });
    close.addEventListener('click',()=>reader.close());
    reader.addEventListener('click',e=>{if(e.target===reader)reader.close()});
    reader.addEventListener('close',()=>{suspended=false;sync()});
    const menu=$('.mobile');
    document.addEventListener('keydown',e=>{
      if(e.key==='Escape'&&menu.open){menu.open=false;$('summary',menu).focus()}
    });
    document.addEventListener('click',e=>{if(!e.target.closest('.mobile summary'))menu.open=false});
    menu.addEventListener('focusout',e=>{if(!menu.contains(e.relatedTarget))menu.open=false});
    reduced.addEventListener('change',motionChanged);
    document.addEventListener('visibilitychange',sync);
    new IntersectionObserver(([entry])=>{
      visible=entry.isIntersecting&&entry.intersectionRatio>=.18;
      sync();
    },{threshold:[0,.18]}).observe(scene);
    // Keep the badge immediately after the two journey choices in keyboard order.
    $('.tracks').after(scene);
    const narrow=matchMedia('(max-width:800px)');
    const order=()=>{
      if(narrow.matches)$('.transport').after($('.actions'));
      else $('.transport').before($('.actions'));
    };
    narrow.addEventListener('change',order);
    order();
    $('.reader').append(transcript);
    fallback.hidden=true;
    // Start the opening only once the type and the reel marks are in, capped at 800 ms.
    const go=()=>{if(go.done||failed)return;go.done=true;document.body.classList.add('ready');sync();};
    const loaded=src=>new Promise(done=>{const im=new Image();im.onload=im.onerror=done;im.src=src;});
    Promise.race([Promise.all([document.fonts?document.fonts.ready:null,loaded('assets/trio-mark.png'),loaded('assets/clip.svg')]),new Promise(done=>setTimeout(done,800))]).then(go,go);
  }catch(error){restore(error)}
})();
