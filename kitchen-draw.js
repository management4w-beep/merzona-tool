/* ميرزونا - رسم حيطان المطبخ متل مسقط الهاندريل: طول + سهم (أو سحب بالإصبع)، وتعليم الحيطان يلي عليها كباين */
(function(root){
'use strict';
var V={0:[1,0],90:[0,1],180:[-1,0],'-90':[0,-1]};
function points(sides){ var p=[[0,0]]; sides.forEach(function(s){ var l=p[p.length-1]; p.push([l[0]+V[s.dir][0]*s.len, l[1]+V[s.dir][1]*s.len]); }); return p; }
/* الرسمة → شكل المطبخ: A الحيط الأساسي، B يلي عشماله، C يلي عيمينه (وإنت واقف مقابيل A) */
function toKitchen(sides){
  var n=sides.length, p=points(sides), on=[], i;
  for(i=0;i<n;i++) if(sides[i].cab) on.push(i);
  if(!n) return {error:'ارسم حيط واحد عالأقل'};
  if(!on.length) return {error:'علّم حيط واحد عالأقل عليه كباين'};
  if(on.length>3) return {error:'الكباين بتكون على 3 حيطان بالأكتر: كبوس عالحيط يلي بلا كباين وشيلها منه'};
  var closed=n>2 && Math.abs(p[n][0])<1 && Math.abs(p[n][1])<1, chain=null;
  for(var s=0;s<on.length && !chain;s++){ var c=[on[s]];
    while(c.length<on.length){ var nx=c[c.length-1]+1; if(closed) nx%=n; if(on.indexOf(nx)<0||c.indexOf(nx)>=0) break; c.push(nx); }
    if(c.length===on.length) chain=c; }
  if(!chain) return {error:'الحيطان يلي عليها كباين لازم تكون ورا بعض'};
  function a(i){ return p[i]; } function b(i){ return p[i+1]; }
  function sub(x,y){ return [x[0]-y[0],x[1]-y[1]]; } function dot(x,y){ return x[0]*y[0]+x[1]*y[1]; }
  function unit(x){ var l=Math.hypot(x[0],x[1])||1; return [Math.round(x[0]/l),Math.round(x[1]/l)]; }
  var out;
  if(chain.length===1){ var k=chain[0], e=unit(sub(b(k),a(k))), nn=[e[1],-e[0]], ext=0;
    p.forEach(function(q){ ext=Math.max(ext,Math.abs(dot(sub(q,a(k)),nn))); });
    out={shape:'I', A:sides[k].len, B:0, C:0, depth:ext}; }
  else if(chain.length===2){ var i1=chain[0], i2=chain[1], corner=b(i1), u=sub(a(i1),corner), v=sub(b(i2),corner);
    if(dot(u,v)!==0) return {error:'حيطين الكباين لازم يكونوا بزاوية'};
    var uFirst=(u[0]*v[1]-u[1]*v[0])<0, A=uFirst?sides[i1]:sides[i2], B=uFirst?sides[i2]:sides[i1], down=unit(uFirst?v:u), depth=0;
    p.forEach(function(q){ depth=Math.max(depth,dot(sub(q,corner),down)); });
    out={shape:'L', A:A.len, B:B.len, C:0, depth:depth>B.len?depth:0}; }
  else { var s1=chain[0], m=chain[1], s3=chain[2], p1=a(m), p2=b(m), a1=sub(a(s1),p1), a2=sub(b(s3),p2), n1=unit(a1), n2=unit(a2);
    if(n1[0]!==n2[0]||n1[1]!==n2[1]) return {error:'الحيطان التلاتة لازم يعملوا شكل U'};
    var e3=[-n1[1],n1[0]], first=dot(sub(p2,p1),e3)>0, Bs=first?sides[s1]:sides[s3], Cs=first?sides[s3]:sides[s1], dp=0;
    p.forEach(function(q){ dp=Math.max(dp,dot(sub(q,p1),n1)); });
    out={shape:'U', A:sides[m].len, B:Bs.len, C:Cs.len, depth:dp>Math.max(Bs.len,Cs.len)?dp:0}; }
  if(out.A<120||out.A>900) return {error:'الحيط الأساسي لازم يكون بين 120 و 900 سم (مكتوب '+out.A+')'};
  if(out.shape!=='I' && (out.B<90||out.B>700)) return {error:'الحيط الجانبي لازم يكون بين 90 و 700 سم'};
  if(out.shape==='U' && (out.C<90||out.C>700)) return {error:'الحيط الجانبي لازم يكون بين 90 و 700 سم'};
  out.depth=out.depth?Math.max(150,Math.min(900,out.depth)):0;
  return out;
}
if(typeof document==='undefined'){ module.exports={toKitchen:toKitchen, points:points}; return; }

var ov, st={sides:[],sel:-1,buf:'',undo:[]}, view=null, done=null, drag=null;
var ARROWS=[['⬆',90],['⬅',180],['⬇',-90],['➡',0]];
function ensure(){
  if(ov) return;
  var css=document.createElement('style');
  css.textContent='#kdOv{position:fixed;inset:0;z-index:50;background:#f4f5f7;display:flex;flex-direction:column;height:100dvh}#kdOv .top{display:flex;gap:6px;align-items:center;padding:8px;background:#fff;border-bottom:1px solid #e3e5e9}'
   +'#kdStage{flex:1;min-height:150px;touch-action:none;background:#fff}#kdStage svg{width:100%;height:100%;display:block}#kdPad{padding:8px;background:#f4f5f7;max-height:58%;overflow:auto}'
   +'#kdKeys{display:grid;grid-template-columns:repeat(3,1fr);gap:5px;direction:ltr}#kdArrows{display:grid;grid-template-columns:repeat(4,1fr);gap:5px;direction:ltr;margin-top:6px}#kdKeys button{padding:8px;font-size:18px}#kdArrows button{padding:10px;font-size:22px;background:#16181c;color:#fff;border-color:#16181c}'
   +'#kdInfo{font-size:13.5px;margin-bottom:6px;min-height:20px}@media(min-width:801px){#kdPad{max-width:520px;width:100%;margin:0 auto}}';
  document.head.appendChild(css);
  ov=document.createElement('div'); ov.id='kdOv';
  ov.innerHTML='<div class="top"><b style="flex:1">✏️ ارسم حيطان المطبخ (سم)</b><button id="kdUndo">↶ تراجع</button><button id="kdClear">امسح</button><button id="kdX">✕</button></div>'
   +'<div id="kdStage"></div><div id="kdPad"><div id="kdInfo"></div><div class="row" id="kdSide" style="margin-bottom:6px"></div>'
   +'<div id="kdKeys">'+['1','2','3','4','5','6','7','8','9','00','0','⌫'].map(function(k){return '<button data-k="'+k+'">'+k+'</button>';}).join('')+'</div>'
   +'<div id="kdArrows">'+ARROWS.map(function(a){return '<button data-d="'+a[1]+'">'+a[0]+'</button>';}).join('')+'</div>'
   +'<button class="p" id="kdOk" style="width:100%;margin-top:8px;padding:11px;font-weight:700">التالي: الباب والشباك والمي ←</button></div>';
  document.body.appendChild(ov);
  Array.prototype.forEach.call(ov.querySelectorAll('[data-k]'),function(b){ b.onclick=function(){ var k=b.getAttribute('data-k'); if(k==='⌫') st.buf=st.buf.slice(0,-1); else if((st.buf+k).length<=4) st.buf=(st.buf+k).replace(/^0+/,''); render(); }; });
  Array.prototype.forEach.call(ov.querySelectorAll('[data-d]'),function(b){ b.onclick=function(){ arrow(+b.getAttribute('data-d')); }; });
  q('kdUndo').onclick=function(){ if(st.undo.length){ st.sides=JSON.parse(st.undo.pop()); st.sel=-1; view=null; render(); } };
  q('kdClear').onclick=function(){ if(!st.sides.length) return; push(); st.sides=[]; st.sel=-1; view=null; render(); };
  q('kdX').onclick=close;
  q('kdOk').onclick=function(){ var r=toKitchen(st.sides); if(r.error){ flash(r.error); return; } var f=done; close(); f(r, st.sides.map(function(s){return {len:s.len,dir:s.dir,cab:s.cab};})); };
  var el=q('kdStage');
  el.onpointerdown=function(e){ var t=e.target.getAttribute('data-s'); if(t!==null){ st.sel=st.sel===+t?-1:+t; render(); return; }
    if(!view) return; drag={x:e.clientX,y:e.clientY,to:null}; try{ el.setPointerCapture(e.pointerId); }catch(x){} };
  el.onpointermove=function(e){ if(!drag) return; var dx=e.clientX-drag.x, dy=drag.y-e.clientY; if(Math.hypot(dx,dy)<14){ drag.to=null; return; }
    var dir=Math.abs(dx)>=Math.abs(dy)?(dx>0?0:180):(dy>0?90:-90), len=Math.round(Math.abs(dir%180?dy:dx)/view.s/5)*5; drag.to=len>=20?{len:len,dir:dir}:null; render(); };
  el.onpointerup=el.onpointercancel=function(){ if(!drag) return; var t=drag.to; drag=null; if(t) add(t.len,t.dir); else render(); };
}
function q(id){ return document.getElementById(id); }
function push(){ st.undo.push(JSON.stringify(st.sides)); }
function add(len,dir){ len=Math.min(900,len); push(); var last=st.sides[st.sides.length-1];
  if(last && last.dir===dir) last.len=Math.min(900,last.len+len); else st.sides.push({len:len,dir:dir,cab:st.sides.length<3});
  st.sel=-1; view=null; render(); }
function arrow(dir){
  var v=+st.buf;
  if(st.sel>=0){ push(); if(v>=20) st.sides[st.sel].len=Math.min(900,v); st.sides[st.sel].dir=dir; st.buf=''; view=null; render(); return; }
  if(!(v>=20)){ flash('اكتب طول الحيط أول (بالسنتي)، وبعدين كبوس السهم'); return; }
  st.buf=''; add(v,dir);
}
function flash(m){ q('kdInfo').innerHTML='<span style="background:#fff3e0;color:#e65100;padding:3px 8px;border-radius:6px">'+m+'</span>'; }
function render(){
  var el=q('kdStage'), W=el.clientWidth||360, H=el.clientHeight||260, sides=st.sides.slice();
  if(drag&&drag.to) sides.push({len:drag.to.len,dir:drag.to.dir,cab:false,ghost:1});
  var p=points(sides);
  if(!drag||!view){ var xs=p.map(function(a){return a[0];}), ys=p.map(function(a){return a[1];}), x0=Math.min.apply(null,xs), x1=Math.max.apply(null,xs), y0=Math.min.apply(null,ys), y1=Math.max.apply(null,ys);
    var s=Math.min((W-90)/Math.max(x1-x0,500),(H-70)/Math.max(y1-y0,350)); view={s:s, ox:W/2-(x0+x1)/2*s, oy:H/2+(y0+y1)/2*s}; }
  function X(a){ return view.ox+a[0]*view.s; } function Y(a){ return view.oy-a[1]*view.s; }
  var h='';
  sides.forEach(function(sd,i){ var a=p[i], b=p[i+1], c=i===st.sel?'#0a84ff':sd.cab?'#ff7a00':'#555';
    h+='<line x1="'+X(a)+'" y1="'+Y(a)+'" x2="'+X(b)+'" y2="'+Y(b)+'" stroke="'+c+'" stroke-width="'+(sd.cab?11:5)+'" stroke-linecap="round"'+(sd.ghost?' stroke-dasharray="8 6"':'')+'/>';
    var mx=(X(a)+X(b))/2, my=(Y(a)+Y(b))/2, vert=sd.dir%180!==0;
    h+='<text x="'+(mx+(vert?22:0))+'" y="'+(my+(vert?0:-14))+'" font-size="15" font-weight="700" text-anchor="middle" fill="'+c+'"'+(vert?' transform="rotate(-90 '+(mx+22)+' '+my+')"':'')+'>'+sd.len+'</text>';
    if(!sd.ghost) h+='<line x1="'+X(a)+'" y1="'+Y(a)+'" x2="'+X(b)+'" y2="'+Y(b)+'" stroke="transparent" stroke-width="30" data-s="'+i+'"/>'; });
  var e=p[p.length-1]; h+='<circle cx="'+X(e)+'" cy="'+Y(e)+'" r="6" fill="#16181c"/>';
  el.innerHTML='<svg viewBox="0 0 '+W+' '+H+'">'+h+'</svg>';
  var sel=st.sides[st.sel];
  q('kdInfo').innerHTML=st.buf?'الطول: <b style="font-size:20px">'+st.buf+'</b> سم ← كبوس سهم الاتجاه'
    : sel?'حيط '+sel.len+' سم مختار: اكتب طول جديد وكبّس «غيّر الطول»'
    : st.sides.length?'كمّل الحيط التاني، أو كبوس عأي حيط لتعدّله. <b style="color:#ff7a00">البرتقالي عليه كباين</b>.'
    : 'اكتب طول أول حيط وكبوس سهم، أو اسحب بإصبعك عالرسمة.';
  q('kdSide').innerHTML=sel?'<button id="kdCab" class="'+(sel.cab?'on':'')+'">'+(sel.cab?'✓ عليه كباين':'بلا كباين')+'</button><button id="kdLen">غيّر الطول</button><button id="kdDel">شيل الحيط</button>':'';
  if(sel){ q('kdCab').onclick=function(){ push(); sel.cab=!sel.cab; render(); };
    q('kdLen').onclick=function(){ var v=+st.buf; if(!(v>=20)){ flash('اكتب الطول الجديد أول'); return; } push(); st.sides[st.sel].len=Math.min(900,v); st.buf=''; view=null; render(); };
    q('kdDel').onclick=function(){ push(); st.sides.splice(st.sel,1); st.sel=-1; view=null; render(); }; }
}
function close(){ if(ov) ov.style.display='none'; }
root.MZKDraw={ toKitchen:toKitchen, points:points, open:function(sides,cb){ ensure(); done=cb; st={sides:(sides||[]).map(function(s){return {len:s.len,dir:s.dir,cab:!!s.cab};}),sel:-1,buf:'',undo:[]}; view=null; ov.style.display='flex'; render(); } };
})(typeof window!=='undefined'?window:this);
