(() => {
  'use strict';
  const scene = document.querySelector('#terrainScene');
  if (!scene) return;
  const el = id => document.getElementById(id);
  const canvas = el('terrainCanvas'), range = el('terrainRange'), screen = el('terrainScreen');
  const media = matchMedia('(prefers-reduced-motion: reduce)');
  const phone = matchMedia('(max-width: 520px)');
  const copy = {
    kk: {
      link:'3D көрініс', tag:'01 / ЖЕР БЕДЕРІ', title:'Таудың етегінде өскен қала',
      intro:'Алдымен Алматының жер бедерін 3D форматта көр. Сосын 1975 пен 2014 жылғы спутниктік карталарды салыстыр: құрылыс батысқа және солтүстікке қалай таралған?',
      dem:'SRTM / БИІКТІК ДЕРЕКТЕРІ', view:'Солтүстіктен көрініс', flat:'Солтүстік жоғарыда',
      note:'Нақты биіктік деректері. Бедерді анық көрсету үшін биіктік шамамен 1,6 есе үлкейтілді. Құрылыс картасы бөлек берілген.',
      noteFlat:'Алматы мен тау бөктерінің жазық бедер картасы. Ашық реңк биік жерді білдіреді.',
      maps:'LANDSAT / GHS-BUILT', compare:'1975 пен 2014: не өзгерді?', slider:'1975 және 2014 карталарын салыстыру',
      instruction:'Жүгірткіні жылжыт: 1975 солда, 2014 оңда. Күлгін реңк қоюланған сайын салынған аумақтың үлесі артады.',
      replay:'Көріністі ойнату', reset:'Қалпына келтіру', mode3:'3D ашу', mode2:'2D-ге ауысу', city:'Алматы', mountain:'Іле Алатауы',
      sources:'Деректер: ', and:' және ', crop:' (1a-сурет, қиылған үзінді, CC BY 4.0).'
    },
    ru: {
      link:'3D-сцена', tag:'01 / РЕЛЬЕФ', title:'Город, выросший у подножия гор',
      intro:'Сначала посмотри на рельеф Алматы в 3D. Затем сравни спутниковые карты 1975 и 2014 годов: как застройка продвинулась на запад и север?',
      dem:'SRTM / ДАННЫЕ ВЫСОТ', view:'Вид с севера', flat:'Север сверху',
      note:'Реальные данные высот. Вертикальный масштаб увеличен примерно в 1,6 раза для наглядности. Карта застройки показана отдельно.',
      noteFlat:'Плоская карта рельефа Алматы и предгорий. Светлые участки соответствуют большим высотам.',
      maps:'LANDSAT / GHS-BUILT', compare:'1975 и 2014: что изменилось?', slider:'Сравнить карты 1975 и 2014 годов',
      instruction:'Двигай ползунок: 1975 слева, 2014 справа. Чем темнее фиолетовый, тем выше доля застроенной площади.',
      replay:'Проиграть сцену', reset:'Сбросить сцену', mode3:'Открыть 3D', mode2:'Перейти к 2D', city:'Алматы', mountain:'Заилийский Алатау',
      sources:'Данные: ', and:' и ', crop:' (рис. 1a, обрезанный фрагмент, CC BY 4.0).'
    }
  };
  let ctx, grid;
  const W = 57, H = 45, extent = [76.66, 43.04, 77.16, 43.40];
  try {
    ctx = canvas.getContext('2d', {alpha:true});
    const raw = atob(window.ALMA_TERRAIN_GRID);
    if (raw.length !== W * H * 2) throw Error('Invalid terrain grid');
    grid = Uint16Array.from({length: W*H}, (_,i) => raw.charCodeAt(i*2) | raw.charCodeAt(i*2+1)<<8);
  } catch (e) {
    ctx = null;
    screen.hidden = true;
    el('terrainMode').hidden = true;
  }
  let flat = phone.matches || !ctx, anim, tilt = 1, hasPlayed = false;
  const current = () => copy[document.documentElement.lang === 'ru' ? 'ru' : 'kk'];
  const clamp = (v,a,b) => Math.min(b,Math.max(a,v));
  const H0 = 600, zScale = 1.6 / 39900;
  const rgb = (a,b,f) => a.map((c,i) => c+(b[i]-c)*f);
  const color = (h,shade) => {
    const a=[46,89,69], b=[130,147,108], c=[232,225,192];
    const p=h<2200?rgb(a,b,clamp((h-640)/1560,0,1)):rgb(b,c,clamp((h-2200)/1750,0,1));
    return 'rgb('+p.map(v=>Math.round(clamp(v*shade,0,255))).join(',')+')';
  };
  const shades=[], hCell=[];
  const point = (x,y) => grid[y*W+x];
  if (ctx) for(let y=0;y<H-1;y++) for(let x=0;x<W-1;x++){
    const a=point(x,y),b=point(x+1,y),c=point(x+1,y+1),d=point(x,y+1);
    shades.push(clamp(.90+(a-b)*.0025+(d-a)*.0019,.59,1.39));
    hCell.push((a+b+c+d)/4);
  }
  const labels = [[76.948,43.257,'city'],[77.015,43.099,'mountain']];
  function render() {
    if(!ctx || !screen.clientWidth) return;
    const w=screen.clientWidth, h=screen.clientHeight, dpr=Math.min(window.devicePixelRatio||1,1.75);
    const dw=Math.round(w*dpr), dh=Math.round(h*dpr);
    if(canvas.width!==dw || canvas.height!==dh){canvas.width=dw;canvas.height=dh;}
    ctx.setTransform(dpr,0,0,dpr,0,0);
    ctx.clearRect(0,0,w,h);
    const scale = Math.min(w,h*1.55);
    const angle=tilt;
    function project(i,j,alt) {
      const x=i/(W-1)-.5, y=j/(H-1)-.5;
      if(flat) return [w*.5+x*scale*.83,h*.51-y*h*.77];
      const u=-x*Math.cos(.17)-y*Math.sin(.17), v=y*Math.cos(.17)-x*Math.sin(.17);
      const z=(alt-H0)*zScale;
      const p=1/(1.24-v*.36);
      return [w*.5+u*scale*.96*p,h*.54+(v*(.50-.15*angle)-z*(.35+.64*angle))*scale*p];
    }
    const mesh=Array.from({length:W*H},(_,i)=>project(i%W,Math.floor(i/W),grid[i]));
    function poly(pts,fill){
      ctx.beginPath();pts.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();
      ctx.fillStyle=ctx.strokeStyle=fill;ctx.lineWidth=.78;ctx.fill();ctx.stroke();
    }
    if(!flat){
      for(let j=0;j<H-1;j++) {
        let a=j*W, b=(j+1)*W;
        poly([mesh[a],mesh[b],project(0,j+1,250),project(0,j,250)],'#314738');
      }
      for(let i=0;i<W-1;i++) {
        let j=H-1,a=j*W+i;
        poly([mesh[a],mesh[a+1],project(i+1,j,250),project(i,j,250)],i%2?'#37493a':'#394c3e');
      }
    }
    for(let y=0;y<H-1;y++)for(let x=W-2;x>=0;x--){
      const i=y*W+x,j=y*(W-1)+x;
      poly([mesh[i],mesh[i+1],mesh[i+W+1],mesh[i+W]],color(hCell[j],shades[j]));
    }
    const t=current();
    ctx.font='700 '+(w<440?'11':'13')+'px system-ui,sans-serif';
    for(const [lon,lat,key] of labels) {
      const i=Math.round((lon-extent[0])/(extent[2]-extent[0])*(W-1));
      const j=Math.round((lat-extent[1])/(extent[3]-extent[1])*(H-1));
      const [x,y]=project(i,j,point(i,j));
      const dy=key==='city'?-23:-14, tw=ctx.measureText(t[key]).width;
      const tx=clamp(x-tw/2-6,3,w-tw-15);
      ctx.strokeStyle='#ffe5aa';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x,y+dy+5);ctx.stroke();
      ctx.fillStyle='#163329';ctx.fillRect(tx,y+dy-14,tw+12,18);
      ctx.fillStyle='#ffedc8';ctx.fillText(t[key],tx+6,y+dy-1);
      ctx.beginPath();ctx.arc(x,y,3,0,Math.PI*2);ctx.fill();
    }
  }
  function reveal(v) {
    range.value=String(v);
    el('terrainCompare').style.setProperty('--reveal',v+'%');
    range.setAttribute('aria-valuetext','1975: '+v+'%; 2014: '+(100-v)+'%');
  }
  function stop() { if(anim) cancelAnimationFrame(anim);anim=0;tilt=1; render(); }
  function replay() {
    stop();
    if(media.matches) {reveal(50);return;}
    const begin=performance.now();
    const frame=now=>{
      const t=clamp((now-begin)/1750,0,1), ease=1-Math.pow(1-t,3);
      tilt=.10+.90*ease;
      reveal(Math.round(91-41*ease));
      render();
      if(t<1)anim=requestAnimationFrame(frame);else anim=0;
    };
    anim=requestAnimationFrame(frame);
  }
  function language(){
    const t=current();
    for(const e of document.querySelectorAll('[data-terrain]'))e.textContent=t[e.dataset.terrain];
    range.setAttribute('aria-label',t.slider);
    canvas.setAttribute('aria-label',t.dem+' · '+t.city+' · '+t.mountain);
    el('terrainReplay').textContent=media.matches?t.reset:t.replay;
    el('terrainMode').textContent=flat?t.mode3:t.mode2;
    el('terrainView').textContent=flat?t.flat:t.view;
    el('terrainNote').textContent=ctx?(flat?t.noteFlat:t.note):(document.documentElement.lang==='ru'?'Рельеф недоступен, но карты можно сравнивать.':'Бедерді көрсету мүмкін емес, бірақ карталарды салыстыруға болады.');
    el('terrainEarly').alt='1975 · '+t.slider;
    el('terrainLate').alt='2014 · '+t.slider;
    render();
  }
  range.addEventListener('input',()=>{stop();reveal(Number(range.value));});
  el('terrainReplay').addEventListener('click',replay);
  el('terrainMode').addEventListener('click',()=>{flat=!flat;stop();language();});
  el('heroTerrain').addEventListener('click',()=>{if(!hasPlayed){hasPlayed=true;replay();}});
  media.addEventListener('change',()=>{stop();language();});
  new MutationObserver(language).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  new ResizeObserver(render).observe(screen);
  reveal(50);language();
})();
