(() => {
  'use strict';
  const $ = (query, node = document) => node.querySelector(query);
  const $$ = (query, node = document) => Array.from(node.querySelectorAll(query));
  const scene = $('.scene'), rig = $('.rig'), swivel = $('.swivel'), badge = $('.badge');
  const sheet = $('.paper'), portrait = $('.portrait'), scanner = $('.scanner');
  const meeting = $('.meeting'), rates = $('.rates'), dates = $('.dates'), audit = $('.audit');
  const toggle = $('.run'), tracks = $$('.tracks button'), navigation = $('.chapters');
  const reader = $('dialog'), transcript = $('.transcript'), fallback = $('.text-story');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const labels = ['Request','Suppliers','Candidates','Offer','Credentials','Start','Billing','All requests'];
  const start = [0, 2.35, 4.18, 6.22, 8.28, 11.34, 13.75, 16.8, 19.8];
  const duration = start.at(-1);
  // A scene has a headline break, a single action, then the words on the badge.
  const cuts = {
    rn: [
      ['Med-surg needs|a nurse.', 'Trio reviews your unit manager’s request for an RN.', 'Open shift'],
      ['Trio contacts|your suppliers.', 'You choose the suppliers and set the rate ranges.', 'Request sent'],
      ['Suppliers|propose nurses.', 'Your team reviews RN candidates in Trio.', 'Candidate'],
      ['You choose|the nurse.', 'After the interview, your team makes an offer.', 'Offer made'],
      ['Credentialing|begins.', 'The nurse accepts. You track credentials in Trio.', 'Credentialing'],
      ['The nurse|joins the unit.', 'The manager welcomes the nurse. Trio helps manage the assignment.', 'Shift covered'],
      ['Trio flags an|overtime charge.', 'You can check the timecard before you pay.', 'Review needed'],
      ['Every request.|One platform.', 'Trio shows you coverage, spend and supplier performance across your health system.', 'Shift covered']
    ],
    ob: [
      ['Labor and delivery|needs an OB/GYN.', 'Your hospital requests coverage. Trio checks the specialty and dates.', 'Open request'],
      ['Trio contacts|your suppliers.', 'Trio sends the approved request and compares the rate to the market.', 'Request sent'],
      ['Suppliers propose|physicians.', 'Each name is checked for duplicate submissions.', 'Candidate'],
      ['You choose|the physician.', 'Your team reviews candidates, conducts interviews and makes an offer.', 'Offer made'],
      ['Credentialing|begins.', 'The physician accepts. You track credentials in Trio.', 'Credentialing'],
      ['The OB/GYN|arrives.', 'Travel is arranged. The physician starts and Trio helps manage the assignment.', 'Shift covered'],
      ['A travel charge|needs review.', 'Your team checks the rate, travel and other expenses against the contract.', 'Review needed'],
      ['Every request.|One platform.', 'Trio shows you coverage, spend and supplier performance across your health system.', 'Shift covered']
    ]
  };
  const states = [['open','clock'],['active','send'],['active','papers'],['active','check'],['active','clock'],['ready','check'],['open','flag'],['ready','check']];
  const clamp = v => Math.max(0,Math.min(1,v));
  const out = v => 1 - Math.pow(1 - clamp(v),3);
  const smooth = v => { const f = clamp(v); return f*f*(3-2*f); };
  const setIcon = (node, name) => $('use', node).setAttribute('href','#'+name);
  const setState = (card, text, [tone,icon]) => {
    card.dataset.tone = tone;
    $('.state span',card).textContent = text;
    setIcon($('.state',card),icon);
  };
  let track = 'rn', chapter = -1, elapsed = 0, lastTick, raf, visible = false;
  let playing = !reduced.matches, automatic = true, held = false, suspended = false;
  let bars, buttons, extras, failed = false;
  const chooser = $('.compact select'), route = $('.route'), small = matchMedia('(max-width:900px)');
  let carry = false;
  const preload = [];
  function prepareRack() {
    return ['Imaging','Dialysis','ICU','',''].map((role,i) => {
      const item = rig.cloneNode(true);
      item.classList.add('rack');
      item.hidden = true;
      $('.head b',item).textContent = role;
      $$('.print > :not(.blank):not(.paper)',item).forEach(el=>el.remove());
      if(i<4){
        $('.paper',item).remove();
        setState($('.badge',item),['Open','In review','Open','Open'][i],states[i===1 ? 2 : 0]);
      } else {
        $('.paper',item).classList.add('show');
        setState($('.badge',item),'Shift covered',states[5]);
      }
      scene.append(item);
      return item;
    });
  }
  function populate() {
    const nurse = track==='rn';
    scene.dataset.track = track;
    tracks.forEach(button=>button.setAttribute('aria-pressed',button.dataset.track===track));
    portrait.src = 'assets/img/'+track+'.webp';
    meeting.src = 'assets/img/meet-'+track+'.jpeg';
    $('.head b',rig).textContent = nurse?'Med-surg RN':'OB/GYN';
    setIcon($('.blank',rig),nurse?'vacancy':'physician');
    $('strong',dates).textContent = nurse?'18 to 21':'60 to 90';
    $('b',dates).textContent = nurse?'business days':'days';
    $('span',dates).textContent = nurse?'':'Sometimes up to 120';
    $('b',audit).textContent = nurse?'Timecard review':'Contract review';
    const rows = nurse?['Contract rate','Shift differential','Overtime']:['Contract rate','Other expenses','Travel'];
    $$('span',audit).forEach((span,i)=>span.textContent=rows[i]);
    $('.head b',extras[3]).textContent = nurse?'OB/GYN':'Med-surg RN';
    setIcon($('.blank',extras[3]),nurse?'physician':'vacancy');
    setIcon($('.blank',extras[1]),'physician');
    $('.portrait',extras[4]).src = nurse?'assets/img/ob.webp':'assets/img/rn.webp';
    $('.head b',extras[4]).textContent = nurse?'OB/GYN':'Med-surg RN';
    chapter = -1;
  }
  function enter(index) {
    chapter = index;
    const [headline, line, status] = cuts[track][index];
    const [a,b] = headline.split('|');
    $('h1').replaceChildren(a,document.createElement('br'),b);
    $('h1').classList.toggle('long',Math.max(a.length,b.length)>16);
    $('.caption p').textContent = line;
    setState(badge,status,states[index]);
    buttons.forEach((el,i)=>{
      if(i===index) el.setAttribute('aria-current','step');
      else el.removeAttribute('aria-current');
      bars[i].style.transform = 'scaleX('+(i<index?1:0)+')';
    });
    chooser.value = String(index);
    [route,rates,sheet,scanner,dates,meeting,audit].forEach(node=>node.classList.remove('show'));
    if(index===1) (track==='rn'?route:rates).classList.add('show');
    if([2,3,7].includes(index)) sheet.classList.add('show');
    if(index===4) dates.classList.add('show');
    if(index===5) meeting.classList.add('show');
    if(index===6) audit.classList.add('show');
    extras.forEach((item,k)=>item.hidden=index!==7 || k===4);
    if(index!==0) carry = false;
    rig.classList.toggle('landscape',index===5);
    portrait.style.transform = sheet.style.transform = '';
  }

  // Pendulum about the strap anchor. An initial fall catches at the buckle.
  function hang(node,x,y,angle,scale=1) {
    node.style.transform = 'translate('+x+'%,'+y+'%) rotate('+angle+'deg) scale('+scale+')';
  }
  const marker = $('.gauge span'), checks = $$('.audit div');
  const routeArrows = $('svg',route), routeEnd = $('span',route);
  const rack = [[-82,20,-3,.44],[82,20,3,.44],[-55,-36,2,.40],[55,-36,-2,.40]];
  // Each extra ID scales about its own center, then hangs from its top.
  function arrange(item,[x,y,angle,size],lift=0){
    hang(item,x,y-lift+(1-size)*89,angle,size);
  }
  function draw() {
    let i = start.findLastIndex(time=>time<=elapsed);
    i = Math.min(labels.length-1,i);
    if(i!==chapter) enter(i);
    const t = elapsed-start[i], span = start[i+1]-start[i], still = held || reduced.matches;
    const u = still ? span : t;
    bars[i].style.transform = 'scaleX('+clamp(u/span)+')';
    const angle = [5,-3,-5,-2,4,-3,3,0][i];
    let twist = 0, swing = angle, y = 0;
    if(i===0 && carry){
      // Take the next vacancy straight from the rack, keeping the old hire in place.
      const r = smooth(u/.78);
      extras.forEach((item,k)=>{
        item.hidden = k===3 || r===1;
        if(item.hidden) return;
        const away = 155*smooth((u-k*.024)/.57);
        if(k===4) hang(item,0,33-away,0,.64);
        else arrange(item,rack[k],away);
      });
      if(r<1){
        const [x,dy,angle,size]=rack[3];
        arrange(rig,[x*(1-r),dy*(1-r),angle+(5-angle)*r,size+(1-size)*r]);
        swivel.style.transform='';
        return;
      }
      carry=false;
    }
    if(i===0 && !still){
      const fall = clamp(t/.39);
      y = -13*(1-fall*fall);
      swing = t<.39 ? -14+14*fall*fall : 5+Math.exp(-4.2*(t-.39))*(-5*Math.cos(8*(t-.39))+6*Math.sin(8*(t-.39)));
      twist = 38*(1-out(t/.67));
    }
    if(i>0 && !still) swing += ([5,-3,-5,-2,4,-3,3][i-1]-angle)*(1-out(t/.76));
    // Turn about the clip. The content changes at the edge, never through a face.
    const turnIn = [1,4,5,6,7].includes(i), turnOut = [0,3,4,5,6].includes(i);
    if(turnIn && !still && t<.32) twist = -89.8*(1-out(t/.32));
    if(turnOut && !still && span-t<.22) twist = 89.8*Math.pow(1-(span-t)/.22,2);
    swivel.style.transform = twist ? 'perspective(1500cqw) rotateY('+twist+'deg)' : '';
    // Printed photograph advances under a fixed aperture.
    if(i===2){
      const print = smooth(u/.60);
      sheet.style.transform = 'translateY('+(print-1)*100+'%)';
      portrait.style.transform = 'translateY('+(1-print)*100+'%)';
      scanner.classList.toggle('show',print<1);
      scanner.style.transform = 'translateY('+print*6500+'%)';
    }
    if(i===1 && track==='rn'){
      const r = out((u-.12)/.5);
      routeArrows.style.transform='scaleY('+r+')';
      routeEnd.style.opacity=out((u-.34)/.38);
    }
    if(i===1 && track==='ob') marker.style.transform = 'translateX('+(-25*(1-out((u-.2)/.9)))+'%)';
    if(i===6) checks.forEach((el,k)=>{
      const f = out((u-.18-k*.32)/.32);
      el.style.transform = 'translateY('+20*(1-f)+'%)';
      el.style.opacity = f;
    });
    if(i!==7){
      hang(rig,0,y,swing);
    } else {
      // The first badge stays. The others arrive on their own straps.
      const r = smooth(u/.73);
      hang(rig,0,r*33,swing,1-.36*r);
      rack.forEach((pose,k)=>{
        const f = clamp((u-.10-.115*k)/.55);
        const bounce = Math.sin(Math.PI*f);
        arrange(extras[k],pose,128*(1-smooth(f*f)) - 2*bounce);
      });
    }
  }
  function transport() {
    const end = elapsed>=duration;
    const active = playing && !suspended;
    toggle.setAttribute('aria-label',end?'Replay story':active?'Pause story':'Play story');
    setIcon(toggle,end?'again':active?'pause':'play');
  }
  function sync() {
    cancelAnimationFrame(raf);
    lastTick = undefined;
    transport();
    if(!failed && playing && !suspended && visible && !document.hidden && !reduced.matches)
      raf=requestAnimationFrame(tick);
  }
  function tick(now) {
    try {
      if(lastTick!==undefined) elapsed += (now-lastTick)/1000;
      lastTick = now;
      if(elapsed>=duration){
        if(automatic){
          carry = true;
          track = track==='rn'?'ob':'rn';
          elapsed -= duration;
          populate();
        } else {
          elapsed = duration;
          playing = false;
          transport();
        }
      }
      draw();
      if(playing) raf = requestAnimationFrame(tick);
    } catch (error) { restore(error); }
  }
  function jump(index) {
    playing = false;
    automatic = false;
    held = true;
    carry = false;
    chapter=-1;
    elapsed = start[index];
    draw();sync();
    announce();
  }
  function select(name) {
    carry = false;
    track = name;
    automatic = false;
    elapsed = 0;
    held = !playing;
    populate();draw();sync();
    announce();
  }
  function announce(){
    const [title,line] = cuts[track][chapter];
    const timing = chapter===4 ? (track==='rn'?' 18 to 21 business days.':' 60 to 90 days, sometimes up to 120.') : '';
    $('[role=status]').textContent = title.replace('|',' ')+' '+line+timing;
  }
  function motionChanged() {
    playing=false;
    held=true;
    elapsed=start[chapter];
    carry=false;
    chapter=-1;
    toggle.hidden = reduced.matches;
    draw();sync();
  }
  function restore(error) {
    failed=true;
    cancelAnimationFrame(raf);
    document.body.classList.remove('ready');
    if(reader.open) reader.close();
    fallback.append(transcript);
    fallback.hidden=false;
    scene.replaceChildren(initial);
    $('.caption').replaceChildren(...opening.childNodes);
    console.error(error);
  }
  const initial = rig.cloneNode(true), opening = $('.caption').cloneNode(true);
  try {
    // Default HTML is also the complete, script-free reader.
    if(!reader.showModal || !window.IntersectionObserver || !Array.prototype.findLastIndex) return;
    buttons = labels.map((label,i)=>{
      chooser.add(new Option(label,String(i)));
      const button=document.createElement('button');
      button.innerHTML='<b><i></i></b><span>'+label+'</span>';
      button.setAttribute('aria-label',label);
      button.title = label;
      button.addEventListener('click',()=>jump(i));
      navigation.append(button);
      return button;
    });
    bars=buttons.map(el=>$('i',el));
    extras=prepareRack();
    populate();draw();
    for(const file of ['rn.webp','ob.webp','meet-rn.jpeg','meet-ob.jpeg']){
      const img=new Image();
      img.src='assets/img/'+file;
      preload.push(img);
    }
    tracks.forEach(button=>button.addEventListener('click',()=>select(button.dataset.track)));
    const resize = () => {
      navigation.inert = small.matches;
      // Keep the keyboard order identical to the visual order.
      const actions = $('.actions');
      const parent = small.matches ? $('.stage') : $('.copy');
      if(actions.parentNode!==parent) parent.append(actions);
    };
    resize();
    small.addEventListener('change',resize);
    $('.prev').addEventListener('click',()=>jump((chapter+7)%8));
    $('.next').addEventListener('click',()=>jump((chapter+1)%8));
    chooser.addEventListener('change',()=>jump(Number(chooser.value)));
    navigation.addEventListener('keydown',e=>{
      if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key)) return;
      e.preventDefault();
      const here = buttons.indexOf(e.target);
      const next = {Home:0,End:7,ArrowLeft:Math.max(0,here-1),ArrowRight:Math.min(7,here+1)}[e.key];
      buttons[next].focus();
      jump(next);
    });
    toggle.hidden = reduced.matches;
    toggle.addEventListener('click',()=>{
      if(elapsed>=duration){elapsed=0;automatic=false}
      playing=!playing;
      if(playing) held=false;
      draw();sync();
      if(!playing) announce();
    });
    const close=$('.dialog-bar button');
    $('.read').addEventListener('click',()=>{
      suspended=true;
      sync();
      reader.showModal();
      const region=$('.reader');
      region.scrollTop = 0;
      if(small.matches && track==='ob'){
        region.scrollTop = $('#ob').getBoundingClientRect().top-region.getBoundingClientRect().top;
      }
      close.focus();
    });
    close.addEventListener('click',()=>reader.close());
    reader.addEventListener('click',e=>{if(e.target===reader) reader.close()});
    reader.addEventListener('close',()=>{suspended=false;sync()});
    const menu=$('.mobile');
    document.addEventListener('keydown',e=>{
      if(e.key==='Escape'&&menu.open){menu.open=false;$('summary',menu).focus()}
    });
    document.addEventListener('click',e=>{if(!e.target.closest('.mobile summary')) menu.open=false});
    menu.addEventListener('focusout',e=>{if(!menu.contains(e.relatedTarget)) menu.open=false});
    reduced.addEventListener('change',motionChanged);
    document.addEventListener('visibilitychange',sync);
    new IntersectionObserver(([entry])=>{
      visible = entry.isIntersecting && entry.intersectionRatio>=.18;
      sync();
    },{threshold:[0,.18]}).observe(scene);
    $('.reader').append(transcript);
    fallback.hidden=true;
    document.body.classList.add('ready');
    sync();
  } catch(error){restore(error)}
})();
