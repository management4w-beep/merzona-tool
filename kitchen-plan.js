/* ميرزونا - مسقط المطبخ: رسم الغرفة بمقاساتها وسحب الباب والشباك والمي والغاز عليها (بالسنتي) */
(function(){
'use strict';
var K=window.MZK, NS={door:'باب',window:'شباك',water:'مياه',gas:'غاز'}, COL={door:'#8a5a34',window:'#3b9fd6',water:'#2f7bd0',gas:'#d9822b'}, DW={door:90,window:120,water:15,gas:15};
var host, api, sel=-1, drag=null;
function depth(d){ return d.depth||Math.max(d.shape==='I'?300:d.B+90, d.shape==='U'?d.C+90:300); }
/* عرض الغرفة: إذا الحيطان مرسومة بكسرات، الحيط اليمين على طرفها الحقيقي (مو عند آخر الحيط الأساسي) */
function aW(d){ var ol=window.MZKDraw&&window.MZKDraw.outline?window.MZKDraw.outline(d):null; return ol?Math.max(ol.W,d.A):d.A; }
function len(d,w){ return (w==='A'||w==='D')?aW(d):depth(d); }
function rectOf(d,w,at,l,th){ var D=depth(d); return w==='A'?[at,-th/2,l,th]:w==='D'?[at,D-th/2,l,th]:w==='B'?[-th/2,at,th,l]:[aW(d)-th/2,at,th,l]; }
function R(r,fill,extra){ return '<rect x="'+r[0]+'" y="'+r[1]+'" width="'+r[2]+'" height="'+r[3]+'" fill="'+fill+'" '+(extra||'')+'/>'; }
function T(x,y,s,size,rot,color){ return '<text x="'+x+'" y="'+y+'" font-size="'+(size||12)+'" fill="'+(color||'#333')+'" text-anchor="middle" dominant-baseline="middle"'+(rot?' transform="rotate('+rot+' '+x+' '+y+')"':'')+' style="pointer-events:none">'+s+'</text>'; }
function svg(d, selected, selMod){
  var W=d.A, D=depth(d), s='', fs=Math.max(11,W/32), ol=window.MZKDraw&&window.MZKDraw.outline?window.MZKDraw.outline(d):null;
  /* 2026-12-20: إذا الحيطان مرسومة (مع كسرات وأعمدة) بتنرسم متل ما هي بدل المستطيل */
  s+=R([0,0,W,D],'#fbfaf7',ol?'':'stroke="#444" stroke-width="6"');
  if(ol) ol.segs.forEach(function(g){ var col=g.k==='door'?COL.door:g.k==='window'?COL.window:'#444';
    s+='<line x1="'+g.u0+'" y1="'+g.v0+'" x2="'+g.u1+'" y2="'+g.v1+'" stroke="'+col+'" stroke-width="'+(g.k==='wall'?6:4)+'" stroke-linecap="square"'+(g.k==='door'?' stroke-dasharray="6 4"':'')+' data-wall="1"/>';
    var len=Math.round(Math.hypot(g.u1-g.u0,g.v1-g.v0)*10)/10, vert=g.u0===g.u1, mx=(g.u0+g.u1)/2, my=(g.v0+g.v1)/2;
    s+=T(vert?mx-fs*1.1:mx, vert?my:my-fs*.9, len, fs*.75, vert?-90:0, '#555'); });
  K.runs(d).forEach(function(r){ var p=K.runStart(d,r); d.base[r].forEach(function(m,i){
    var w=K.footprint(m), id=r+':base:'+i, t=K.BY[m.a].where==='tall', dp=58;
    var rc=r==='A'?[p,0,w,dp]:r==='B'?[0,p,dp,w]:r==='D'?[p,K.dWall(d)-dp,w,dp]:[W-dp,p,dp,w];
    var fill=id===selMod?'#ff8c1a':m.a==='sink'?'#cfe8f7':/^(oven|hob|range)$/.test(m.a)?'#f6d5c2':t?'#d8cbb4':m.a==='filler'?'#bbb':'#ecdfc6';
    s+=R(rc,fill,'stroke="#6b5d45" stroke-width="1.5" data-mod="'+id+'" style="cursor:pointer"');
    if(w>=20) s+=T(rc[0]+rc[2]/2, rc[1]+rc[3]/2, Math.round(w)+(m.a==='sink'?' مغسلة':/^(oven|hob|range)$/.test(m.a)?' موقد':/^fridge|^freezer/.test(m.a)?' براد':''), fs*.85, r==='A'||r==='D'?0:-90);
    p+=w; }); });
  var nk=ol&&K.nook?K.nook(d,ol.segs):null; if(nk) s+=R([nk[0],nk[1],nk[2]-nk[0],nk[3]-nk[1]],'#e4ddd0','stroke="#6b5d45" stroke-width="1" data-nook="1"');
  ((d.room&&d.room.open)||[]).forEach(function(o,i){
    var WR=aW(d);
    if(o.t==='door'&&o.k!=='open'&&o.k!=='slide'){ var h=o.wall==='A'?[o.at,0]:o.wall==='B'?[0,o.at]:o.wall==='C'?[WR,o.at]:[o.at,D];
      var a=o.wall==='A'?[h[0],o.w, h[0]+o.w,0, 1]:o.wall==='B'?[o.w,h[1], 0,h[1]+o.w, 1]:o.wall==='C'?[WR-o.w,h[1], WR,h[1]+o.w, 0]:[h[0],D-o.w, h[0]+o.w,D, 1];
      s+='<path d="M'+h[0]+' '+h[1]+' L'+a[0]+' '+a[1]+' A'+o.w+' '+o.w+' 0 0 '+a[4]+' '+a[2]+' '+a[3]+'" fill="none" stroke="'+COL.door+'" stroke-width="2" stroke-dasharray="6 4"/>'; }
    var rc=rectOf(d,o.wall,o.at,o.w,i===selected?18:12);
    s+=R(rc,COL[o.t],'data-op="'+i+'" style="cursor:move"'+(i===selected?' stroke="#000" stroke-width="3"':''));
    var cx=rc[0]+rc[2]/2, cy=rc[1]+rc[3]/2, off=fs*1.1;
    s+=T(o.wall==='B'?cx+off:o.wall==='C'?cx-off:cx, o.wall==='A'?cy+off:o.wall==='D'?cy-off:cy, NS[o.t]+(o.t==='door'||o.t==='window'?' '+o.w+'×'+K.opH(o):''), fs*.8, 0, COL[o.t]);
  });
  if(!ol) s+=T(W/2,-fs*1.4,Math.round(W)+' سم',fs)+T(-fs*1.6,D/2,Math.round(D)+' سم',fs,-90);
  /* مقابض السحب: عرض الغرفة وعمقها وأطوال أضلاع الكباين */
  /* بالإصبع ما في نقط سحب: بتعلق مع تمرير الشاشة، والمقاسات بتنكتب بالخانات */
  function H(x,y,n){ return touch()?'':'<circle cx="'+x+'" cy="'+y+'" r="'+Math.max(11,W/28)+'" fill="#0a84ff" fill-opacity=".85" data-h="'+n+'" style="cursor:grab"/>'; }
  s+=H(W,D,'room'); if(d.shape!=='I') s+=H(58,d.B,'B'); if(d.shape==='U') s+=H(W-58,d.C,'C');
  var pad=Math.max(45,W/10), VW=ol?Math.max(W,ol.W):W, VD=ol?Math.max(D,ol.H):D;
  return '<svg viewBox="'+(-pad)+' '+(-pad)+' '+(VW+2*pad)+' '+(VD+2*pad)+'" style="width:100%;max-height:70vh;touch-action:none;background:#fff" direction="rtl">'+s+'</svg>';
}
function touch(){ return !!(window.matchMedia&&window.matchMedia('(pointer:coarse)').matches); }
function mid(d,o){ return clamp(snap(len(d,o.wall)/2-o.w/2),0,Math.max(0,len(d,o.wall)-o.w)); }
function move(d,o,by){ o.at=clamp(o.at+by,0,Math.max(0,len(d,o.wall)-o.w)); api.commit(true); }
/* لوحة وضع الفتحة بالكبس: الحيط، المكان، العرض */
function panel(o){
  var side=o.wall==='B'||o.wall==='C', n=NS[o.t];
  function B(attr,val,label,on){ return '<button '+attr+'="'+val+'"'+(on?' class="on"':'')+'>'+label+'</button>'; }
  var h='<div id="opBox" style="border:2px solid #0a84ff;border-radius:10px;padding:8px;margin-top:6px"><b>أين الـ'+n+'؟</b> <span class="muted">اضغط على الجدار في الرسم، أو اختر من هنا:</span>';
  h+='<div class="row chips" style="margin-top:6px">'+[['A','الجدار العلوي'],['C','الجدار الأيمن'],['B','الجدار الأيسر'],['D','الجدار السفلي']].map(function(w){ return B('data-wall',w[0],w[1],o.wall===w[0]); }).join('')+'</div>';
  h+='<div class="row chips" dir="ltr" style="margin-top:6px;justify-content:center">'+B('data-mv','-10',(side?'⬆':'⬅')+' 10')+B('data-mv','-5',(side?'⬆':'⬅')+' 5')+B('data-mid','1','في الوسط')+B('data-mv','5','5 '+(side?'⬇':'➡'))+B('data-mv','10','10 '+(side?'⬇':'➡'))+'</div>';
  if(o.t==='window'||o.t==='door'){ h+='<div class="row chips" style="margin-top:6px"><span class="muted">العرض:</span>'+(o.t==='window'?[60,90,120,150,180]:[70,80,90,100]).map(function(w){ return B('data-ww',w,w,o.w===w); }).join('')+'</div>';
    h+='<div class="row chips" style="margin-top:6px"><span class="muted">النوع:</span>'+K.OPK[o.t].map(function(k){ return B('data-ok',k[0],k[1],K.opK(o)===k[0]); }).join('')+'</div>'; }
  return h+'</div>';
}
function pt(e){ var el=host.querySelector('svg'), p=el.createSVGPoint(); p.x=e.clientX; p.y=e.clientY; return p.matrixTransform(el.getScreenCTM().inverse()); }
function snap(v){ return Math.round(v/5)*5; }
function clamp(v,a,b){ return Math.max(a,Math.min(b,v)); }
function place(d,o,p){ var D=depth(d), dist={A:Math.abs(p.y),D:Math.abs(p.y-D),B:Math.abs(p.x),C:Math.abs(p.x-aW(d))};
  var w=Object.keys(dist).sort(function(a,b){return dist[a]-dist[b];})[0], v=(w==='A'||w==='D')?p.x:p.y;
  o.wall=w; o.at=clamp(snap(v-o.w/2),0,Math.max(0,len(d,w)-o.w)); }
function draw(){
  var d=api.design(), op=d.room.open; if(sel>=op.length) sel=-1;
  var o=op[sel], tools=Object.keys(NS).map(function(k){ return '<button data-add="'+k+'">＋ '+NS[k]+'</button>'; }).join('');
  host.innerHTML='<div class="row" style="margin-bottom:6px">'+tools+'</div>'+svg(d,sel,api.selected())
   +(o?panel(o)+'<div class="g" style="margin-top:6px"><label>عرض الـ'+NS[o.t]+'<input type="number" id="opW" inputmode="decimal" step="0.5" value="'+o.w+'"></label>'
      +(o.t==='window'||o.t==='door'?'<label>ارتفاع الـ'+NS[o.t]+'<input type="number" id="opH" inputmode="decimal" step="0.5" value="'+K.opH(o)+'"></label>':'')
      +(o.t==='window'?'<label>ارتفاعه عن الأرض<input type="number" id="opY" inputmode="decimal" step="0.5" value="'+K.opY(o)+'"></label>':'')
      +'<label>بعده عن الزاوية<input type="number" id="opAt" value="'+o.at+'"></label><label>&nbsp;<button id="opDel">حذف</button></label></div>':'')
   +'<div class="g" style="margin-top:6px"><label>عمق الغرفة<input type="number" id="rD" value="'+depth(d)+'"></label></div>'
   +'<div class="muted">اضغط على الباب أو الشباك لاختياره، ثم اضغط على الجدار المطلوب. اضغط على أي خزانة لتعديلها.</div>';
  Array.prototype.forEach.call(host.querySelectorAll('[data-add]'),function(b){ b.onclick=function(){ var t=b.getAttribute('data-add');
    var o={t:t,wall:t==='door'?'D':'A',w:DW[t],at:snap(d.A*({door:.5,window:.5,water:.3,gas:.75})[t]-DW[t]/2)}; op.push(o); sel=op.length-1; api.commit(true); }; });
  if(o){ var each=function(a,f){ Array.prototype.forEach.call(host.querySelectorAll('['+a+']'),function(b){ b.onclick=function(){ f(b.getAttribute(a)); }; }); };
    each('data-wall',function(w){ o.wall=w; o.at=mid(d,o); api.commit(true); });
    each('data-mv',function(v){ move(d,o,+v); });
    each('data-mid',function(){ o.at=mid(d,o); api.commit(true); });
    each('data-ok',function(k){ o.k=k; api.commit(false); });
    each('data-ww',function(w){ var c=o.at+o.w/2; o.w=+w; o.at=clamp(snap(c-o.w/2),0,Math.max(0,len(d,o.wall)-o.w)); api.commit(true); }); }
  function r1(v){ return Math.round(v*10)/10; }
  if(o){ host.querySelector('#opW').onchange=function(){ o.w=r1(clamp(+this.value||o.w,10,600)); api.commit(true); };
    var hI=host.querySelector('#opH'), yI=host.querySelector('#opY');
    if(hI) hI.onchange=function(){ o.h=r1(clamp(+this.value||K.opH(o),20,350)); api.commit(false); };
    if(yI) yI.onchange=function(){ var v=this.value===''?100:+this.value; o.y=r1(clamp(isNaN(v)?100:v,0,300)); api.commit(false); };
    host.querySelector('#opAt').onchange=function(){ o.at=clamp(+this.value||0,0,len(d,o.wall)); api.commit(true); };
    host.querySelector('#opDel').onclick=function(){ op.splice(sel,1); sel=-1; api.commit(true); }; }
  host.querySelector('#rD').onchange=function(){ d.depth=clamp(+this.value||depth(d),150,900); api.commit(false); };
  var el=host.querySelector('svg');
  /* الإصبع عالرسمة بيمرّر الصفحة، إلا إذا عم تسحب باب أو نقطة زرقا */
  /* بس الفتحة المختارة بتنسحب بالإصبع - أي مطرح تاني بيمرّر الشاشة */
  el.addEventListener('touchstart',function(e){ var i=e.target.getAttribute('data-op'); if(i!==null&&+i===sel) e.preventDefault(); },{passive:false});
  el.onclick=function(e){
    var t=e.target, i=t.getAttribute('data-op'), m=t.getAttribute('data-mod');
    if(i!==null){ if(+i!==sel){ sel=+i; draw(); } return; }
    var p=pt(e), D=depth(api.design()), A=aW(api.design()), near=Math.min(Math.abs(p.y),Math.abs(p.y-D),Math.abs(p.x),Math.abs(p.x-A));
    if(o && near<=(m?20:45)){ place(api.design(),o,p); api.commit(true); return; }
    if(m) api.pick(m);
  };
  el.onpointerdown=function(e){ var t=e.target, i=t.getAttribute('data-op'), h=t.getAttribute('data-h');
    if(i!==null){ if(e.pointerType==='touch'&&+i!==sel) return; sel=+i; drag={op:sel}; } else if(h){ drag={h:h}; } else return;
    e.preventDefault();
    var moved=false, x0=e.clientX, y0=e.clientY;
    var move=function(ev){ if(!moved&&Math.hypot(ev.clientX-x0,ev.clientY-y0)<6) return; moved=true; var p=pt(ev), d=api.design();
      if(drag.op!==undefined) place(d,d.room.open[drag.op],p);
      else if(drag.h==='room'){ d.A=clamp(snap(p.x),120,900); d.depth=clamp(snap(p.y),150,900); }
      else d[drag.h]=clamp(snap(p.y),90,700);
      host.querySelector('svg').outerHTML=svg(d,sel,api.selected()); };
    var up=function(){ window.removeEventListener('pointermove',move); window.removeEventListener('pointerup',up); window.removeEventListener('pointercancel',up);
      var kind=drag; drag=null; if(!moved){ draw(); return; } api.commit(kind.op!==undefined?true:(kind.h?'size':false)); };
    window.addEventListener('pointermove',move); window.addEventListener('pointerup',up); window.addEventListener('pointercancel',up);
  };
}
window.MZKPlan={init:function(el,a){ host=el; api=a; }, draw:draw, depth:depth};
})();
