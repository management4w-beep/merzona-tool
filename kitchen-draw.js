/* ميرزونا - رسم حيطان المطبخ متل مسقط الهاندريل: طول + سهم (أو سحب بالإصبع) من أي نقطة، مع باب وشباك، وتعليم الحيطان يلي عليها كباين */
(function(root){
'use strict';
/* الإحداثيات متل الشاشة (y لتحت). كل قطعة إلها بدايتها: {x,y,len,dir,kind:'wall'|'door'|'window',cab} */
var V={0:[1,0],90:[0,-1],180:[-1,0],'-90':[0,1]};
function end(s){ return [Math.round((s.x+V[s.dir][0]*s.len)*10)/10, Math.round((s.y+V[s.dir][1]*s.len)*10)/10]; }
function place(sides){ var at=[0,0]; return sides.map(function(s){ var o={x:typeof s.x==='number'?s.x:at[0], y:typeof s.y==='number'?s.y:at[1], len:s.len, dir:s.dir, kind:s.kind==='door'||s.kind==='window'?s.kind:'wall', cab:!!s.cab&&s.kind!=='door'}; at=end(o); return o; }); }
var EDGES=['top','right','bottom','left'], TOL=15;
/* الرسمة → شكل المطبخ: A الحيط الأساسي، B يلي عشماله، C يلي عيمينه (وإنت واقف مقابيل A) + الأبواب والشبابيك
   2026-12-20 (حمدي: مطبخ أبو محمد فيه كسرات وأعمدة و90.5): الحيطان يلي بلا كباين بتنرسم وين ما كانت (كسرة، عمود، درجة)
   وبتطلع بالمسقط والثري دي بمكانها الحقيقي. بس الحيطان يلي عليها كباين لازم تكون على أطراف الغرفة. والأطوال بتقبل نص سنتي. */
function r1(v){ return Math.round(v*10)/10; }
function analyze(sides){
  var list=place(sides);
  if(!list.length) return {error:'ارسم جداراً واحداً على الأقل'};
  if(!list.some(function(s){return s.cab;})) return {error:'حدّد جداراً واحداً على الأقل عليه خزائن'};
  var xs=[], ys=[]; list.forEach(function(s){ var e=end(s); xs.push(s.x,e[0]); ys.push(s.y,e[1]); });
  var x0=Math.min.apply(null,xs), x1=Math.max.apply(null,xs), y0=Math.min.apply(null,ys), y1=Math.max.apply(null,ys);
  function edgeOf(s){ if(s.dir%180===0) return Math.abs(s.y-y0)<=TOL?'top':Math.abs(s.y-y1)<=TOL?'bottom':null; return Math.abs(s.x-x0)<=TOL?'left':Math.abs(s.x-x1)<=TOL?'right':null; }
  var cab={}, clen={}, bad=false;
  list.forEach(function(s){ s.edge=edgeOf(s); if(s.edge&&s.cab){ cab[s.edge]=true; clen[s.edge]=(clen[s.edge]||0)+s.len; } else if(!s.edge&&s.cab) bad=true; });
  if(bad) return {error:'يجب أن يكون الجدار الذي عليه خزائن على طرف الغرفة. اترك الكسرات والأعمدة الداخلية بلا خزائن'};
  var galley=false, on=EDGES.filter(function(e){return cab[e];}), nxt=function(e,k){ return EDGES[(EDGES.indexOf(e)+k+4)%4]; }, a;
  if(on.length===4) return {error:'تكون الخزائن على 3 جدران كحد أقصى: اضغط على الجدار الذي لا تريد عليه خزائن وأزلها منه'};
  if(on.length===1) a=on[0];
  else if(on.length===2){ a=on.filter(function(e){ return cab[nxt(e,-1)]; })[0];
    /* 2026-12-20 (حمدي): حيطين مقابيل بعض = مطبخ ممر: الأطول هو الأساسي والتاني صف كباين مقابله */
    if(!a){ a=(clen[on[1]]||0)>(clen[on[0]]||0)?on[1]:on[0]; galley=true; } }
  else { a=on.filter(function(e){ return cab[nxt(e,-1)]&&cab[nxt(e,1)]; })[0];
    /* 2026-12-21 (حمدي، أبو محمد): التلات حيطان والنص فيه درجة (الصف المقابل بيبلّش بعدها) = شكل L مع صف مقابل:
       الأساسي هو الطويل، الحيط يلي بالنص ضلع شمال (B) لحد قدّام الصف المقابل، والتالت صف مقابل (D) بزاوية عمياء */
    var mid=a, spanMid=mid==='top'||mid==='bottom'?x1-x0:y1-y0, main=nxt(mid,1);
    if((clen[mid]||0)<spanMid-TOL && (clen[main]||0)>=(clen[nxt(mid,-1)]||0)){ a=main; galley=true; } }
  /* u على طول A من شماله، v لبعيد عنه */
  function uv(x,y){ return a==='top'?[x-x0,y-y0]:a==='right'?[y-y0,x1-x]:a==='bottom'?[x1-x,y1-y]:[y1-y,x-x0]; }
  var W=a==='top'||a==='bottom'?x1-x0:y1-y0, H=a==='top'||a==='bottom'?y1-y0:x1-x0;
  var B=nxt(a,-1), C=nxt(a,1), ln={B:0,C:0}, open=[], segs=[], aHi=0, dLo=Infinity, dHi=-Infinity;
  list.forEach(function(s){
    var p=uv(s.x,s.y), e=end(s), q=uv(e[0],e[1]);
    segs.push({k:s.kind, u0:r1(p[0]), v0:r1(p[1]), u1:r1(q[0]), v1:r1(q[1]), side:!s.edge?'':s.edge===a?'A':s.edge===B?'B':s.edge===C?'C':'D'});
    if(!s.edge) return;
    var letter=s.edge===a?'A':s.edge===B?'B':s.edge===C?'C':'D';
    var along=letter==='A'||letter==='D'?0:1, lo=Math.min(p[along],q[along]), hi=Math.max(p[along],q[along]);
    if(letter==='A') aHi=Math.max(aHi,hi);
    if(galley && letter==='D' && s.cab){ dLo=Math.min(dLo,lo); dHi=Math.max(dHi,hi); }
    if(cab[s.edge] && (letter==='B'||letter==='C')) ln[letter]=Math.max(ln[letter],hi);
    if(s.kind!=='wall') open.push({t:s.kind, wall:letter, at:r1(lo), w:r1(hi-lo)});
  });
  /* الحيط الأساسي بيوقف وين بيوقف آخر شي عليه (مثلاً عمود بالزاوية)، إلا بشكل U لأنو الضلع التالت عالطرف التاني */
  var lD=galley&&on.length===3, out={shape:on.length===1||galley&&!lD?'I':on.length===2||lD?'L':'U', A:r1(on.length===3&&!lD?W:Math.min(W,aHi||W)), B:on.length>1?r1(lD?Math.min(ln.B,H-60):ln.B):0, C:on.length>2&&!lD?r1(ln.C):0, open:open};
  if(out.A<120||out.A>900) return {error:'يجب أن يكون الجدار الأساسي بين 120 و900 سم (المقاس الحالي '+out.A+')'};
  if(out.shape!=='I' && (out.B<90||out.B>700)) return {error:'يجب أن يكون الجدار الجانبي بين 90 و700 سم'};
  if(out.shape==='U' && (out.C<90||out.C>700)) return {error:'يجب أن يكون الجدار الجانبي بين 90 و700 سم'};
  if(galley){ if(dHi-dLo<30) return {error:'الجدار المقابل قصير: يلزم 30 سم على الأقل للخزائن'}; out.D={at:r1(dLo), len:r1(dHi-dLo), v:r1(H)}; }
  var dp=on.length===1||galley?H:(H>Math.max(out.B,out.C)?H:0);
  if(lD) out.C=0;
  out.depth=dp>0?Math.max(150,Math.min(900,r1(dp))):0;
  return {out:out, segs:segs, W:r1(W), H:r1(H)};
}
function toKitchen(sides){ var r=analyze(sides); return r.error?{error:r.error}:r.out; }
/* الحيطان المرسومة بإحداثيات المطبخ (u على طول A، v لبعيد عنه) - للمسقط والثري دي. بترجع null إذا الرسمة مو هي تبع هالتصميم */
function outline(d){
  if(!d||!Array.isArray(d.walls)||!d.walls.length) return null;
  var r; try{ r=analyze(d.walls); }catch(e){ return null; }
  if(r.error||r.out.shape!==d.shape||Math.abs(r.out.A-d.A)>0.05) return null;
  return {segs:r.segs, W:r.W, H:r.H};
}
if(typeof document==='undefined'){ module.exports={toKitchen:toKitchen, place:place, outline:outline}; return; }

var ov, st={sides:[],sel:-1,buf:'',undo:[],pen:[0,0],kind:'wall'}, view=null, done=null, drag=null;
var ARROWS=[['⬆',90],['⬅',180],['⬇',-90],['➡',0]];
var KN={wall:'جدار', door:'باب / فتحة', window:'شباك'};
function ensure(){
  if(ov) return;
  var css=document.createElement('style');
  css.textContent='#kdOv{position:fixed;inset:0;z-index:50;background:#f4f5f7;display:flex;flex-direction:column;height:100dvh}#kdOv .top{display:flex;gap:6px;align-items:center;padding:8px;background:#fff;border-bottom:1px solid #e3e5e9}'
   +'#kdStage{flex:1;min-height:150px;touch-action:none;background:#fff}#kdStage svg{width:100%;height:100%;display:block}#kdPad{padding:8px;background:#f4f5f7;max-height:58%;overflow:auto}'
   +'#kdKeys{display:grid;grid-template-columns:repeat(7,1fr);gap:5px;direction:ltr}#kdArrows{display:grid;grid-template-columns:repeat(4,1fr);gap:5px;direction:ltr;margin-top:6px}#kdKeys button{padding:9px 4px;font-size:18px}#kdArrows button{padding:10px;font-size:22px;background:#16181c;color:#fff;border-color:#16181c}'
   +'#kdInfo{font-size:13.5px;margin-bottom:6px;min-height:20px}@media(min-width:801px){#kdPad{max-width:520px;width:100%;margin:0 auto}}';
  document.head.appendChild(css);
  ov=document.createElement('div'); ov.id='kdOv';
  ov.innerHTML='<div class="top"><b style="flex:1">✏️ ارسم المطبخ (سم)</b><button id="kdUndo">↶ تراجع</button><button id="kdClear">مسح</button><button id="kdX">✕</button></div>'
   +'<div id="kdStage"></div><div id="kdPad"><div id="kdInfo"></div><div class="row chips" id="kdKind" style="margin-bottom:6px"></div><div class="row" id="kdSide" style="margin-bottom:6px"></div>'
   +'<div id="kdKeys">'+['1','2','3','4','5','6','⌫','7','8','9','0','00','.'].map(function(k){return '<button data-k="'+k+'">'+k+'</button>';}).join('')+'</div>'
   +'<div id="kdArrows">'+ARROWS.map(function(a){return '<button data-d="'+a[1]+'">'+a[0]+'</button>';}).join('')+'</div>'
   +'<button class="p" id="kdOk" style="width:100%;margin-top:8px;padding:11px;font-weight:700">التالي ←</button></div>';
  document.body.appendChild(ov);
  Array.prototype.forEach.call(ov.querySelectorAll('[data-k]'),function(b){ b.onclick=function(){ var k=b.getAttribute('data-k'); if(k==='⌫') st.buf=st.buf.slice(0,-1); else st.buf=key(st.buf,k); render(); }; });
  Array.prototype.forEach.call(ov.querySelectorAll('[data-d]'),function(b){ b.onclick=function(){ arrow(+b.getAttribute('data-d')); }; });
  q('kdUndo').onclick=function(){ if(st.undo.length){ var u=JSON.parse(st.undo.pop()); st.sides=u.sides; st.pen=u.pen; st.sel=-1; view=null; render(); } };
  q('kdClear').onclick=function(){ if(!st.sides.length) return; push(); st.sides=[]; st.pen=[0,0]; st.sel=-1; view=null; render(); };
  q('kdX').onclick=close;
  q('kdOk').onclick=function(){ var r=toKitchen(st.sides); if(r.error){ flash(r.error); return; } var f=done; close(); f(r, place(st.sides)); };
  var el=q('kdStage');
  /* كبسة = اختيار حيط أو نقطة بداية جديدة؛ سحب = رسم من مطرح ما بلّشت */
  el.onpointerdown=function(e){ if(!view) return; var t=e.target.getAttribute('data-s'); if(t===null) t=e.target.getAttribute('data-t'); var w=world(e);
    drag={x:e.clientX, y:e.clientY, from:snapPoint(w), hit:t===null?-1:+t, to:null}; try{ el.setPointerCapture(e.pointerId); }catch(x){} };
  el.onpointermove=function(e){ if(!drag) return; var dx=e.clientX-drag.x, dy=e.clientY-drag.y; if(Math.hypot(dx,dy)<14){ drag.to=null; return; }
    var w=world(e), hor=Math.abs(dx)>=Math.abs(dy), dir=hor?(dx>0?0:180):(dy>0?-90:90), i=hor?0:1, stop=w[i];
    ends().forEach(function(p){ if(Math.abs(p[i]-w[i])<=20) stop=p[i]; });
    var len=Math.round(Math.abs(stop-drag.from[i])/5)*5; drag.to=len>=20?{x:drag.from[0],y:drag.from[1],len:Math.min(900,len),dir:dir}:null; render(); };
  el.onpointerup=el.onpointercancel=function(e){ if(!drag) return; var d=drag; drag=null;
    if(d.to){ st.pen=[d.to.x,d.to.y]; add(d.to.len,d.to.dir); return; }
    if(e.type==='pointercancel'){ render(); return; }
    if(d.hit>=0) st.sel=st.sel===d.hit?-1:d.hit; else { st.sel=-1; st.pen=d.from; }
    render(); };
}
function q(id){ return document.getElementById(id); }
/* لوحة الأرقام: نص سنتي برقم واحد بعد الفاصلة (90.5) */
function key(b,k){ var dot=b.indexOf('.');
  if(k==='.') return dot<0&&b.length&&b.length<=3?b+'.':b;
  if(dot>=0) return b.length-dot-1<1?b+k.charAt(0):b;
  return (b+k).length<=4?(b+k).replace(/^0+/,''):b; }
function push(){ st.undo.push(JSON.stringify({sides:st.sides,pen:st.pen})); }
function world(e){ var r=q('kdStage').getBoundingClientRect(); return [(e.clientX-r.left-view.ox)/view.s, (e.clientY-r.top-view.oy)/view.s]; }
function ends(){ var out=[]; st.sides.forEach(function(s){ out.push([s.x,s.y], end(s)); }); return out; }
/* البداية بتلزق بأقرب طرف حيط، أو بتنصفّ على خطه */
function snapPoint(w){
  var best=null, bd=Math.max(30, 22/(view?view.s:1));
  ends().forEach(function(p){ var d=Math.hypot(p[0]-w[0],p[1]-w[1]); if(d<bd){ bd=d; best=p; } });
  if(best) return best.slice();
  var out=[Math.round(w[0]/5)*5, Math.round(w[1]/5)*5];
  ends().forEach(function(p){ if(Math.abs(p[0]-w[0])<=20) out[0]=p[0]; if(Math.abs(p[1]-w[1])<=20) out[1]=p[1]; });
  return out;
}
function add(len,dir){
  len=Math.min(900,len); push();
  /* القطع القصيرة (أقل من 60) غالباً كسرة أو عمود: بلا كباين من الأول */
  var s={x:st.pen[0], y:st.pen[1], len:len, dir:dir, kind:st.kind, cab:st.kind!=='door' && len>=60 && st.sides.filter(function(z){return z.cab;}).length<3};
  st.sides.push(s); st.pen=end(s); st.kind='wall'; st.sel=-1; view=null; render();
}
/* تغيير طول قطعة بيسحب معها كل شي موصول بآخرها */
function resize(i,len,dir){
  var s=st.sides[i], old=end(s), moved={}; s.len=len; s.dir=dir; var now=end(s), dx=now[0]-old[0], dy=now[1]-old[1];
  (function follow(pt){ st.sides.forEach(function(z,j){ if(j===i||moved[j]) return; if(Math.hypot(z.x-pt[0],z.y-pt[1])<1){ moved[j]=1; var e=end(z); z.x+=dx; z.y+=dy; follow(e); } }); })(old);
  if(Math.hypot(st.pen[0]-old[0],st.pen[1]-old[1])<1) st.pen=now;
}
function arrow(dir){
  var v=+st.buf;
  if(st.sel>=0){ push(); resize(st.sel, v>=20?Math.min(900,v):st.sides[st.sel].len, dir); st.buf=''; view=null; render(); return; }
  if(!(v>=20)){ flash('اكتب الطول أولاً (بالسنتيمتر)، ثم اضغط السهم'); return; }
  st.buf=''; add(v,dir);
}
function flash(m){ q('kdInfo').innerHTML='<span style="background:#fff3e0;color:#e65100;padding:3px 8px;border-radius:6px">'+m+'</span>'; }
function render(){
  var el=q('kdStage'), W=el.clientWidth||360, H=el.clientHeight||260, sides=st.sides.slice();
  if(drag&&drag.to) sides.push({x:drag.to.x,y:drag.to.y,len:drag.to.len,dir:drag.to.dir,kind:st.kind,ghost:1});
  if(!drag||!view){
    var pts=ends().concat([st.pen]), xs=pts.map(function(a){return a[0];}), ys=pts.map(function(a){return a[1];}), x0=Math.min.apply(null,xs), x1=Math.max.apply(null,xs), y0=Math.min.apply(null,ys), y1=Math.max.apply(null,ys);
    var sc=Math.min((W-70)/Math.max(x1-x0+160,600),(H-50)/Math.max(y1-y0+120,420)); view={s:sc, ox:W/2-(x0+x1)/2*sc, oy:H/2-(y0+y1)/2*sc};
  }
  function X(v){ return view.ox+v*view.s; } function Y(v){ return view.oy+v*view.s; }
  var h='', hit='';
  sides.forEach(function(sd,i){
    var e=end(sd), c=i===st.sel?'#0a84ff':sd.kind==='door'?'#8d6e63':sd.kind==='window'?'#0288d1':sd.cab?'#ff7a00':'#555', ln='x1="'+X(sd.x)+'" y1="'+Y(sd.y)+'" x2="'+X(e[0])+'" y2="'+Y(e[1])+'"';
    h+='<line '+ln+' stroke="'+c+'" stroke-width="'+(sd.kind==='door'?4:sd.cab?11:6)+'"'+(sd.kind==='door'?' stroke-dasharray="3 7"':sd.ghost?' stroke-dasharray="8 6"':' stroke-linecap="round"')+'/>';
    if(sd.kind==='window') h+='<line '+ln+' stroke="#fff" stroke-width="3"/>';
    var mx=(X(sd.x)+X(e[0]))/2, my=(Y(sd.y)+Y(e[1]))/2, vert=sd.dir%180!==0, label=(sd.kind==='door'?'باب ':sd.kind==='window'?'شباك ':'')+sd.len;
    h+='<text x="'+(mx+(vert?22:0))+'" y="'+(my+(vert?0:-14))+'" font-size="15" font-weight="700" text-anchor="middle" fill="'+c+'"'+(vert?' transform="rotate(-90 '+(mx+22)+' '+my+')"':'')+(sd.ghost?'':' data-t="'+i+'" style="cursor:pointer"')+'>'+label+'</text>';
    if(!sd.ghost) hit+='<line '+ln+' stroke="transparent" stroke-width="28" data-s="'+i+'" role="button" aria-label="'+label+(sd.cab?' عليه خزائن':'')+'"/>';
  });
  ends().forEach(function(p){ h+='<circle cx="'+X(p[0])+'" cy="'+Y(p[1])+'" r="4" fill="#999"/>'; });
  h+=hit+'<circle cx="'+X(st.pen[0])+'" cy="'+Y(st.pen[1])+'" r="9" fill="none" stroke="#16181c" stroke-width="2.5"/><circle cx="'+X(st.pen[0])+'" cy="'+Y(st.pen[1])+'" r="3.5" fill="#16181c"/>';
  el.innerHTML='<svg viewBox="0 0 '+W+' '+H+'">'+h+'</svg>';
  var sel=st.sides[st.sel];
  q('kdInfo').innerHTML=st.buf?'الطول: <b style="font-size:20px">'+st.buf+'</b> سم ← اضغط سهم الاتجاه'
    : sel?KN[sel.kind]+' '+sel.len+' سم (محدّد)'
    : st.sides.length?'يُستكمل الرسم من الدائرة ◎. اضغط على أي مكان لنقلها، أو اسحب منه.'
    : 'اكتب طول أول جدار ثم اضغط سهماً، أو اسحب بإصبعك على الرسم.';
  var cur=sel?sel.kind:st.kind;
  q('kdKind').innerHTML='<span class="muted">'+(sel?'نوعه:':'نوع الرسم:')+'</span>'+['wall','door','window'].map(function(k){ return '<button data-kind="'+k+'"'+(k===cur?' class="on"':'')+'>'+KN[k]+'</button>'; }).join('');
  Array.prototype.forEach.call(q('kdKind').querySelectorAll('[data-kind]'),function(b){ b.onclick=function(){ var k=b.getAttribute('data-kind'); if(sel){ push(); sel.kind=k; if(k==='door') sel.cab=false; } else st.kind=k; render(); }; });
  q('kdSide').innerHTML=sel?(sel.kind==='door'?'':'<button id="kdCab" class="'+(sel.cab?'on':'')+'">'+(sel.cab?'✓ عليه خزائن':'بلا خزائن')+'</button>')+'<button id="kdLen">تغيير الطول</button><button id="kdDel">🗑 حذف</button>':'';
  if(sel){ if(q('kdCab')) q('kdCab').onclick=function(){ push(); sel.cab=!sel.cab; render(); };
    q('kdLen').onclick=function(){ var v=+st.buf; if(!(v>=20)){ flash('اكتب الطول الجديد أولاً'); return; } push(); resize(st.sel,Math.min(900,v),sel.dir); st.buf=''; view=null; render(); };
    q('kdDel').onclick=function(){ push(); st.pen=[sel.x,sel.y]; st.sides.splice(st.sel,1); st.sel=-1; view=null; render(); }; }
}
function close(){ if(ov) ov.style.display='none'; }
root.MZKDraw={ toKitchen:toKitchen, place:place, outline:outline, open:function(sides,cb){ ensure(); done=cb; var list=place(sides||[]); st={sides:list,sel:-1,buf:'',undo:[],pen:list.length?end(list[list.length-1]):[0,0],kind:'wall'}; view=null; ov.style.display='flex'; render(); } };
})(typeof window!=='undefined'?window:this);
