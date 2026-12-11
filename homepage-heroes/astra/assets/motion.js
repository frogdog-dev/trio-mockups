/* Open floor. One clock drives the player and the architectural plates.
   The two ordered lists remain the single source for the story. */
(() => {
  'use strict'
  const root = document.documentElement
  const $ = s => document.querySelector(s)
  const all = s => [...document.querySelectorAll(s)]
  const stories = $('#stories'), dialog = $('#reading')
  const menu = all('.mast details')
  function dismiss(event) {
    menu.forEach(el => {
      if (!el.open || el.contains(event.target) && event.type !== 'keydown') return
      el.open = false
      if (event.type === 'keydown') el.querySelector('summary').focus()
    })
  }
  document.addEventListener('keydown', e => {if (e.key === 'Escape') dismiss(e)})
  document.addEventListener('pointerdown',dismiss)
  document.addEventListener('focusin',dismiss)
  const reduce = matchMedia('(prefers-reduced-motion: reduce)')
  if (!dialog.showModal || !window.IntersectionObserver) return
  const book = {rn:all('#story-rn li'), ob:all('#story-ob li')}
  const tracks = all('[data-role]'), scope = $('.scope')
  const caption = $('#caption'), pause = $('.pause')
  const ward = $('.ward'), camera = $('.camera'), pin = $('.pin'), single = $('.single')
  const annexes = all('.annex'), paths = all('#lanes path')
  const arrivals = all('.arrival'), path = $('#inbound'), trace = $('.trace')
  const signal = $('.signal'), length = path.getTotalLength()
  const systemLabel = $('.system-label'), origin = $('.origin')
  const last = book.rn.length - 1
  const clamp = v => Math.max(0, Math.min(1,v))
  const smooth = v => {const t = clamp(v);return t*t*(3-2*t)}
  const out = v => 1 - (1-clamp(v))**3
  let role='rn', index=0, elapsed=0, frame=0, prev=0, visible=false
  let inView=false, onStage=false
  let running=true, chosen=false, reduced=reduce.matches, failed=false
  let cameraTime=0, targetTime=0, transition=false
  const duration = () => Number(book[role][index].dataset.seconds)
  const chapters = book.rn.map((li,i) => {
    const item=document.createElement('li'), button=document.createElement('button')
    button.innerText=li.dataset.title
    button.setAttribute('aria-controls','caption')
    button.append(document.createElement('b'))
    button.onclick=()=>seek(i)
    item.append(button)
    $('.chapters').append(item)
    return button
  })
  const bars=chapters.map(button=>button.lastChild)
  // Each callout identifies the evidence at the desk. The marks are qualitative.
  const tag=$('.tag-title'), meter=$('.meter b'), checks=$('.checks')
  const offers=all('.offers > path'), sources=all('.offers use')
  const work={
    rn:['Med-surg RN needed','Your rate range','Your suppliers','Credentials','RN on the unit','Timecard audit',''],
    ob:['OB/GYN needed','Market rate','Your partners','Credentials','OB/GYN on site','Expense review','']
  }
  let rows=[], prior=0
  const compact = matchMedia('(max-width: 650px)')
  const routes=$('.connections'), vacancy=$('.vacancy')
  const sites=$('.sites'), panels=[]
  const svg=(kind,cls,attrs)=>{
    const el=document.createElementNS('http://www.w3.org/2000/svg',kind)
    el.setAttribute('class',cls)
    for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v)
    routes.append(el)
    return el
  }
  // Sample the exact roadway once. No layout reads during the pull-back.
  const circuits=paths.map((path,i)=>{
    const len=path.getTotalLength()
    const points=Array.from({length:241},(_,n)=>path.getPointAtLength(n/240*len))
    // Reuse model.py's isometric projection to light windows, never the roof.
    const [x,y,w,d,h,floors]=[[-474,5,196,158,98,4],[275,-192,173,151,160,5],
      [308,213,164,148,94,3],[-526,-487,235,170,115,4]][i]
    const pitch=(h-7)/floors
    let windows=''
    for(const side of [false,true]){
      const span=side?d:w, count=Math.round(span/18), bay=(span-10)/count
      for(let j=side?0:3;j<count;j++){
        const a=side?x+w:x+7+j*bay, b=side?y+7+j*bay:y+d
        const width=(bay-3)*(side?-1:1), rise=(bay-3)*.43
        windows+='M'+(438+a-b)+' '+(454+.43*(a+b)-h+.34*pitch+1)+'l'+width+' '+rise+'v'+(.66*pitch-3)+'l'+(-width)+' '+(-rise)+'Z'
      }
    }
    const panel=svg('path','light',{d:windows})
    panels.push(panel)
    const dots=['need','covered'].map(c=>svg('circle','traffic',{r:10,fill:'var(--'+c+')'}))
    return {points,dots,panel}
  })
  function network(){
    const t=elapsed
    circuits.forEach(({points,dots,panel},i)=>{
      const delay=1.13+i*.33
      const age=t-delay
      const complete=age>2.42
      panel.style.opacity=(reduced || complete) ? .9 : 0
      dots.forEach((dot,k)=>{
        const u=(age-k*1.25)/1.17
        const show=!reduced && u>0 && u<1
        dot.style.display=show?'':'none'
        if(show){
          const pt=points[Math.round(240*(k?u:1-u))]
          dot.setAttribute('transform','translate('+pt.x+' '+pt.y+')')
        }
      })
    })
  }
  // Each pane follows the same projection as the hospital. Allow clear spans
  // for the atrium and mullions. Fifteen lights on each face of each floor.
  const lightbox=$('.evening'), windows=$('.windows')
  const panes=[], spans=[
    [[5,41,3],[109,212,7],[216,277,4],[281,299,1]],
    [[182,225,4],[100,177,5],[27,95,5],[4,22,1]]
  ]
  for(let floor=0;floor<4;floor++){
    spans.forEach((side,k)=>side.forEach(([start,end,count])=>{
      const pitch=(end-start)/count
      for(let j=0;j<count;j++){
        const pos=start+(k?count-1-j:j)*pitch+.8
        const x=k?147:-155+pos, y=k?-111+pos:117
        const u=438+x-y, v=454+(x+y)*.43-(126.1-32.75*floor)
        const w=(pitch-1.45)*(k?-1:1), rise=(pitch-1.45)*.43
        const pane=document.createElementNS('http://www.w3.org/2000/svg','path')
        pane.setAttribute('d','M'+u+' '+v+'l'+w+' '+rise+'v19.3l'+(-w)+' '+(-rise)+'Z')
        pane.setAttribute('fill',floor===3?'url(#extension)':k?'url(#warm-side)':'url(#warm-front)')
        panes.push(pane)
        windows.append(pane)
      }
    }))
  }
  // The workflow's calendar equivalent for the RN is about 25 to 29 days.
  // A softer edge marks the normal range. Hatching is the longer physician case.
  const soft=$('.soft'), striped=$('.striped'), firstPane=$('.key path')
  let previousCount=-1, priorRole=''
  function evening(){
    const day=index===3?clamp(elapsed/duration()):index===4?1:0
    const dim=index===3?smooth(elapsed/.78):index===4?1-smooth(elapsed/.83):0
    lightbox.style.opacity=windows.style.opacity=dim
    if(!dim)return
    const rn=role==='rn'
    const count=Math.round((rn?21:120)*smooth((day-.08)/.75))
    if(count===previousCount && role===priorRole)return
    firstPane.style.opacity=count>0?1:.22
    soft.style.opacity=count>(rn?18:60) ? .62 : .18
    striped.style.opacity=count>90 ? .92 : .18
    previousCount=count
    priorRole=role
    panes.forEach((pane,i)=>{
      const late=i>=90
      pane.style.opacity=i>=count?0:late ? .92:i<(rn?18:60)?1:.62
      
    })
  }
  // No hero JPEG on entry. Ask for the current pair when credentialing
  // starts. Slow or absent photography leaves a complete SVG arrival.
  const door=$('.handoff'), stills={}, requested=new Set()
  function prepare(){
    const key=role
    if(requested.has(key))return
    requested.add(key)
    const pair=all('#story-'+key+' img').map(source=>{
      const image=new Image()
      image.alt=''
      image.decoding='async'
      image.src=source.src
      return image
    })
    Promise.all(pair.map(img=>img.decode())).then(()=>{
      stills[key]=pair
      if(role===key && index===4 && (!running || reduced || elapsed<.22))paint()
    }).catch(()=>requested.delete(key))
  }
  let shown='', hasScene=false
  function reveal(){
    const pair=stills[role]
    if(index===4 && pair && (!running || elapsed<.22 || hasScene)){
      if(shown!==role){
        door.replaceChildren(...pair)
        shown=role
      }
      hasScene=true
    }
    if(index!==4 && index!==5)hasScene=false
    if(!hasScene)return 0
    return index===4?smooth(elapsed/.68):index===5?1-smooth(elapsed/.78):0
  }
  function handoff(){
    const open=reveal()
    if(!open){
      door.hidden=true
      if(index===5)hasScene=false
      return 0
    }
    door.hidden=false
    // Match the illustrated chart to the photographed hands. A diamond
    // opens on the two counter diagonals, then clears the whole room.
    const rn=role==='rn', x=rn?40:44, y=36
    const unfold=smooth((open-.4)/.6)
    const corners=[[0,34],[47,3],[100,34],[100,34],[47,70],[0,34]]
    const edge=[[0,50],[5,0],[100,0],[100,100],[5,100],[0,50]]
    door.style.clipPath='polygon('+corners.map(([a,b],i)=>{
      const u=a+(edge[i][0]-a)*unfold, v=b+(edge[i][1]-b)*unfold
      return (x+(u-x)*open)+'% '+(y+(v-y)*open)+'%'
    }).join(',')+')'
    const travel=1-smooth((open-.39)/.61)
    const move='translate('+((rn?13:-14)*travel)+'%,'+(-33*travel)+'%)'
    door.firstChild.style.transform=door.lastChild.style.transform=move
    // The registered room stays still. Only the far side of the desk changes.
    const swap=index===4 && elapsed<.94?0:1
    door.lastChild.style.opacity=swap
    return open
  }
  function evidence(){
    root.dataset.step=String(index)
    if(work[role][index])tag.textContent=work[role][index]
    const list=index===5?
      (role==='rn'?['Contract rate','Shift pay','Overtime']:['Rates','Travel','Other expenses']):[]
    rows=list.map(label=>{
      const row=document.createElement('span')
      row.textContent=label
      return row
    })
    checks.replaceChildren(...rows)
  }
  function controls() {
    const end = index===last && elapsed>=duration()
    const action=running?'Pause':end?'Replay':'Play'
    pause.setAttribute('aria-label',action+' story')
    pause.title=action+' story'
    pause.querySelector('use').setAttribute('href',running?'#pause':end?'#replay':'#play')
  }
  // Announce deliberate choices only. An unattended loop has no live region.
  function stage(announce=false) {
    root.dataset.track=role
    root.dataset.phase=index===0?'request':index<4?'working':index===last?'system':'covered'
    tracks.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.role===role)))
    chapters.forEach((b,i)=>{
      b.classList.toggle('past',i<index)
      if(i===index)b.setAttribute('aria-current','step')
      else b.removeAttribute('aria-current')
      bars[i].style.transform=''
    })
    caption.setAttribute('aria-live',announce?'polite':'off')
    caption.innerHTML=book[role][index].innerHTML
    if(index===last && !announce && prior===5)
      caption.innerHTML='<strong>That was one request. Trio runs them all.</strong> Compare spending and supplier performance across facilities.'
    if((index===3 && !reduced) || index===4)prepare()
    if(index===5 && elapsed>=duration())hasScene=false
    evidence()
    if(index!==last)prior=index
    scope.querySelector('span').textContent=index===last?'View unit':'View system'
    scope.querySelector('path').setAttribute('d',index===last?'M3 9H9V3M15 3V9H21M21 15H15V21M9 21V15H3':'M3 9V3H9M15 3H21V9M21 15V21H15M9 21H3V15')
    targetTime=index===last?1.65:0
    if(reduced)cameraTime=targetTime
    transition=cameraTime!==targetTime
    controls()
    paint()
  }
  // The same unit settles 54 SVG units down, then all sites come into view.
  function zoom() {
    const t=cameraTime, wide=smooth((t-.18)/1.25), drop=smooth(t/.78)
    const open=handoff()
    const push=index===4?smooth(elapsed/.85):index===5?1-smooth(elapsed/.78):0
    camera.style.transform='translateY('+(2.5*push+6*open)+'%) scale('+(1-.435*wide+.14*push+.36*open)+')'
    pin.style.transform='translate('+(-1.9*push)+'%,'+(-.2*push)+'%)'
    ward.style.transform='translateY('+8.18*drop+'%)'
    pin.style.opacity=(1-smooth(t/.36))*(1-smooth(open*2))
    single.style.opacity=1-smooth(t/.36)
    camera.style.opacity=1-smooth((open-.72)/.28)
    if(index===last && !targetTime)pin.style.opacity=single.style.opacity=0
    // Keep the signal, label and opening registered while the ward rises.
    const lift=index===0 && !reduced && !transition?1-out(elapsed/.74):0
    if(lift)ward.style.transform='translateY('+(8.18*lift)+'%)'
    single.setAttribute('transform','translate(0 '+54*lift+')')
    pin.style.translate='0 '+(8.18*lift)+'%'
    origin.style.scale=1+.28*wide
    annexes.forEach((el,i)=>{
      const a=out((t-.39-i*.12)/.65)
      el.style.opacity=a
      el.style.transform='translateY('+(1-a)*3+'%)'
    })
    routes.style.display=t>.69?'':'none'
    paths.forEach((el,i)=>{
      const a=smooth((t-.69-i*.12)/.6)
      el.style.visibility=a>0?'visible':'hidden'
      el.style.strokeDasharray='1'
      el.style.strokeDashoffset=1-a
    })
    sites.style.opacity=smooth((t-1.1)/.55)
    systemLabel.style.opacity=smooth((t-1.15)/.5)
  }
  function paint(tick=false) {
    if(!tick || transition || (index===4 && elapsed<1.35) || (index===5 && elapsed<1) || (index===0 && elapsed<1))zoom()
    if(index===last)network()
    else if(!tick){panels.forEach(panel=>panel.style.opacity=0);all('.traffic').forEach(dot=>dot.style.display='none')}
    vacancy.style.opacity=index<4?1:index===4?1-smooth(elapsed/.3):0
    const ratio=clamp(elapsed/duration())
    bars[index].style.transform='scaleX('+ratio+')'
    const fixed = reduced
    if(!tick || index===3 || (index===4 && elapsed<1))evening()
    if(index===1)meter.style.transform='scaleX('+out((elapsed-.1)/1.8)+')'
    if(index===2)offers.forEach((el,i)=>{
      const v=smooth((elapsed-.38*i)/1.38)
      sources[i].style.opacity=out((elapsed-.38*i)/.4)
      el.style.strokeDashoffset=1-v
    })
    rows.forEach((row,i)=>{
      const v=out((ratio-.02-.235*i)/.17)
      row.style.opacity=compact.matches ? Number(i===Math.min(2,Math.floor(ratio*3))):v
      row.style.transform=compact.matches?'none':'translateX('+(-6*(1-v))+'px)'
    })
    const arrived=index<4?0:index===last && prior<4?smooth((cameraTime-.55)/.55):index>4 || fixed?1:smooth((elapsed-.18)/.62)
    for(const el of arrivals)el.style.opacity=arrived
    // Orange request goes to Trio. Blue work returns to the unit at coverage.
    let u = index===0?out((elapsed-.12)/2.15):index===4?1-smooth(elapsed/1.05):1
    if(fixed)u=index===4?0:1
    const travel=index===0||index===4
    trace.style.strokeDashoffset=index===0?1-u:0
    signal.style.opacity=travel && u>.005 && u<.995?1:0
    if(travel && u>0 && u<1){
      const pt=path.getPointAtLength(length*u)
      signal.setAttribute('transform','translate('+(pt.x-328)+' '+(pt.y-196)+')')
    }
  }
  function schedule(){
    visible=inView || (onStage && chosen && (transition || index===last))
    const active=!failed && visible && !document.hidden && !dialog.open && !reduced && (running || transition)
    if(active && !frame)frame=requestAnimationFrame(tick)
    if(!active){cancelAnimationFrame(frame);frame=prev=0}
  }
  function tick(now) {
    try {
      frame=0
      const dt=prev?Math.min(.1,(now-prev)/1000):0
      prev=now
      if(running && visible) {
        elapsed+=dt
        if(elapsed+1e-7>=duration()){
          if(index===last && !chosen && cameraTime>0){
            elapsed=duration()
            targetTime=0
            transition=true
          }else if(index===last && chosen){
            elapsed=duration()
            running=false
            controls()
          }else{
            const oldDuration=duration()
            if(index===last){role=role==='rn'?'ob':'rn';index=0}
            else index++
            elapsed=index===0?0:Math.max(0,elapsed-oldDuration)
            stage()
          }
        }
      }
      if(transition) {
        cameraTime += Math.sign(targetTime-cameraTime)*Math.min(Math.abs(cameraTime-targetTime),dt*(targetTime?1:1.55))
      }
      paint(true)
      transition=cameraTime!==targetTime
      schedule()
    }catch(e){fallback(e)}
  }
  function seek(i) {
    chosen=true
    running=i===last && !reduced
    index=i
    elapsed=running?0:duration()
    stage(true)
    schedule()
  }
  function start(next=role){
    role=next
    chosen=true
    index=0
    running=!reduced
    elapsed=reduced?duration():0
    stage(true)
    schedule()
  }
  pause.onclick=()=>{
    if(!running && elapsed>=duration() && index===last){start();return}
    running=!running
    if(running) {
      chosen=true
      if(elapsed>=duration()){index++;elapsed=0;stage()}
      transition=targetTime!==cameraTime
    }else transition=false
    controls()
    schedule()
  }
  scope.onclick=()=>seek(index===last?prior:last)
  compact.addEventListener('change',()=>paint())
  tracks.forEach(b=>b.onclick=()=>{
    if(reduced || (index===3 && role!==b.dataset.role)){
      role=b.dataset.role
      seek(index===last?0:index)
    }else start(b.dataset.role)
  })
  $('.reader').onclick=()=>{
    for(const key of Object.keys(book))$('#story-'+key).hidden=role!==key
    $('#story-heading').textContent=$('#story-'+role+' h2').textContent
    dialog.showModal()
    stories.scrollTop=0
    schedule()
  }
  dialog.onclose=schedule
  dialog.onclick=e=>{
    if(e.target!==dialog)return
    const b=dialog.getBoundingClientRect()
    if(e.clientX<b.left || e.clientX>b.right || e.clientY<b.top || e.clientY>b.bottom)dialog.close()
  }
  function fallback(err) {
    failed=true
    schedule()
    root.classList.remove('ready')
    all('.traffic,.light').forEach(el=>el.remove())
    delete root.dataset.step
    root.dataset.track='rn'
    root.dataset.phase='system'
    door.hidden=true
    dialog.close()
    for(const attr of ['tabindex','role','aria-labelledby'])stories.removeAttribute(attr)
    $('.hero').append(stories)
    all('.art [style]').forEach(el=>el.removeAttribute('style'))
    all('article').forEach(el=>el.hidden=false)
    console.error(err)
  }
  try{
    const observer = new IntersectionObserver(entries=>{
      for(const entry of entries){
        if(entry.target===caption)inView=entry.isIntersecting
        else onStage=entry.isIntersecting
      }
      schedule()
    })
    observer.observe(caption)
    observer.observe($('.stage'))
    document.addEventListener('visibilitychange',schedule)
    reduce.addEventListener('change',e=>{
      reduced=e.matches
      if(reduced)seek(0)
      else schedule()
    })
    stories.tabIndex=0
    stories.setAttribute('role','region')
    stories.setAttribute('aria-labelledby','story-heading')
    dialog.append(stories)
    if(reduced)seek(0)
    else stage()
    root.classList.add('ready')
  }catch(e){fallback(e)}
})()
