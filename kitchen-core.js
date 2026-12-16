/* ميرزونا - بيانات ومنطق قسم المطابخ (بلا أي سعر: المستودع عام، والأسعار بملف خاص عند المالك) */
(function(root){
'use strict';
var BOARD = 1.8; // سماكة الخشب بالسم (حمدي 2026-12-16)
function A(id,where,ws,anim,name,sure,note){ return {id:id,where:where,ws:ws,anim:anim,name:name,sure:!!sure,note:note||''}; }
var ALL=[15,20,30,40,45,50,60,70,80,90,100];
var ACC=[
 // ── سفلي
 A('door','base',ALL,'door','درفة ورف',1),
 A('drawers','base',[30,40,45,50,60,70,80,90],'drawers','3 أدراج على سكة',1),
 A('sink','base',[60,80,90,100],'door','مغسلة (درف)',1),
 A('oven','base',[60,90],'oven','غاز سطحي وتحته فرن بيلت إن',1,'مقاس الفرن والغاز حسب الجهاز'),
 A('hob','base',[60,90],'drawers','غاز سطحي وتحته أدراج',1,'مقاس قصة الرخامة حسب الغاز'),
 A('range','base',[50,60,90],'oven','غاز مع فرن (قطعة وحدة)',1,'مقاس حسب الجهاز'),
 A('dish','base',[45,60],'dish','جلاية',1,'بدها تمديد مي وتصريف وكهربا'),
 A('washer','base',[60],'washer','غسالة',1,'بدها تمديد مي وتصريف'),
 A('minif','base',[60],'fridge','براد صغير تحت الرخامة',1,'بدو فتحة تهوية'),
 A('filler','base',[5,10,15],'none','فيلر (حشوة)',1),
 A('cyl','base',[40,45],'door','خزانة جرة الغاز',1,'بدها فتحات تهوية وخرطوم معتمد'),
 A('303575','base',[60],'magic','درج طبقات',1), A('303574','base',[70],'magic','درج طبقات',1),
 A('303572','base',[80],'magic','درج طبقات',1), A('303571','base',[90],'magic','درج طبقات',1),
 A('303885','base',[60],'magic','درج طبقات (درج جوا درج)',0), A('303881','base',[90],'magic','درج طبقات (درج جوا درج)',0),
 A('303954','base',[80],'plates','درج طبقتين مع شكاكة صحون',0), A('303955','base',[90],'plates','درج طبقتين مع شكاكة صحون',0),
 A('303271','base',[60],'plates','درج شبك مقطع (طبقتين)',1),
 A('303725','base',[60,80,90],'flip','درج طبقات قلاب',0,'عرض الكبينة وحركة القلب لازم يتأكدوا من المورد'),
 A('301002','base',[45],'wire','درج شبك',0), A('301004','base',[60],'wire','درج شبك',0),
 A('301514','base',[80],'wire','درج شبك',0), A('301515','base',[90],'wire','درج شبك',0),
 A('301504','base',[80],'wire','درج شبك مع تقطيعات',0), A('301505','base',[90],'wire','درج شبك مع تقطيعات',0),
 A('304181','base',[15],'pull','بول أوت (شمال)',1), A('304182','base',[15],'pull','بول أوت (يمين)',1),
 A('304183','base',[20],'pull','بول أوت (شمال)',0), A('304184','base',[20],'pull','بول أوت (يمين)',0),
 A('304098L','base',[15],'pull','بول أوت شبك (شمال)',1), A('304098R','base',[15],'pull','بول أوت شبك (يمين)',1),
 A('304099L','base',[20],'pull','بول أوت شبك (شمال)',1), A('304099R','base',[20],'pull','بول أوت شبك (يمين)',1),
 A('304307','base',[20],'pull','بول أوت',0), A('306271','base',[30],'pull','بول أوت بهارات',1),
 A('306233','base',[40],'pull','بول أوت',0), A('306274','base',[45],'pull','بول أوت بهارات',1),
 A('306304','base',[45],'pull','بول أوت شبك',0),
 A('307013','base',[40,45,60],'waste','سلة قمامة',0,'عرض الكبينة غير مؤكد، وتحت المغسلة انتبه للسيفون'),
 A('420-20H','base',[40,45],'waste','سطل قمامة 40 ليتر سحب',0,'عرض الكبينة غير مؤكد'),
 A('420-20D','base',[40,45],'waste','سطل قمامة 40 ليتر سحب مع الدرفة',0,'بيتثبت على الدرفة'),
 A('300-35H','base',[30],'waste','سلة غسيل سحب (غرفة الغسيل)',0), A('450-35H','base',[45],'waste','سلة غسيل مع درفة (غرفة الغسيل)',0),
 // ── زاوية
 A('cshelf','corner',[80,90],'door','زاوية برف عادي',1),
 A('101081','corner',[90],'swing','ماجيك كورنر دولف (شمال)',1,'اتجاه الشمال واليمين يتأكد من المورد قبل الطلب'), A('101082','corner',[90],'swing','ماجيك كورنر دولف (يمين)',1,'اتجاه الشمال واليمين يتأكد من المورد قبل الطلب'),
 A('101055','corner',[90],'lemans','ماجيك كورنر بوكسات (شمال)',1,'اتجاه الشمال واليمين يتأكد من المورد قبل الطلب'), A('101056','corner',[90],'lemans','ماجيك كورنر بوكسات (يمين)',1,'اتجاه الشمال واليمين يتأكد من المورد قبل الطلب'),
 A('101011','corner',[80,90],'lemans','ماجيك كورنر شبك',1), A('101148','corner',[80,90],'showhand','ماجيك كورنر سحب',1),
 // ── طويل
 A('tshelf','tall',[30,40,45,60,90],'door','خزانة مونة برفوف',1),
 A('fridge','tall',[60,70,80],'fridge','براد (فريزر فوق)',1,'قيس البراد وخلي فراغ تهوية'),
 A('fridge2','tall',[90,100],'fridge2','براد بابين جنب بعض',1,'قيس البراد وخلي فراغ تهوية'),
 A('fridgebi','tall',[60],'fridge','براد مخفي (بيلت إن)',1,'مقاس حسب الجهاز'),
 A('freezer','tall',[60,70],'fridge','فريزر عمودي',1,'قيس الجهاز'),
 A('tower','tall',[60],'tower','عمود فرن وميكرويف',1,'مقاس حسب الأجهزة'),
 A('201192','tall',[15],'tpull','سوبر ماركت سحب',0), A('201182','tall',[30],'tpull','سوبر ماركت سحب',1),
 A('205185','tall',[60],'tpull','سوبر ماركت سحب',1),
 A('202003','tall',[45],'topen','سوبر ماركت فتح شبك',0),
 A('202253','tall',[45],'topen','سوبر ماركت 12 سلة',1), A('202256','tall',[60],'topen','سوبر ماركت 12 سلة',1),
 A('202295','tall',[60],'trot','سوبر ماركت رفوف دوار',0,'زاوية فتح الدرفة المطلوبة تتأكد من ورقة التركيب'),
 A('303805','tall',[60],'tdrawer','أدراج داخلية بالعمود',0),
 // ── علوي
 A('udoor','upper',ALL,'door','درفة ورف',1),
 A('flap','upper',[40,45,50,60,70,80,90],'flap','درفة قلاب لفوق (زند)',1),
 A('bifold','upper',[60,70,80,90],'bifold','درفتين رفع',1),
 A('hood','upper',[60,90],'none','شفاط مدخنة',1,'بدو فتحة طرد لبرا أو فلتر كربون'),
 A('hoodbi','upper',[60,90],'hoodbi','شفاط مخفي جوا الخزانة',1,'بدو فتحة طرد لبرا أو فلتر كربون'),
 A('micro','upper',[60],'micro','ميكرويف بالعلوي',1,'قيس عمق الميكرويف'),
 A('open','upper',ALL,'none','رفوف مفتوحة',1),
 A('window','upper',ALL,'none','شباك (بلا كبينة)',1),
 A('401070','upper',[60],'rack','مصحنة ستانلس 304',1), A('401071','upper',[70],'rack','مصحنة ستانلس 304',1),
 A('401072','upper',[80],'rack','مصحنة ستانلس 304',1), A('401073','upper',[90],'rack','مصحنة ستانلس 304',1),
 A('401283','upper',[80],'lift','ستاند هيدروليك',1), A('401284','upper',[90],'lift','ستاند هيدروليك',1),
 A('401331','upper',[60],'lift','مشك هيدروليك',1,'ارتفاع داخلي 60 سم على الأقل'), A('401332','upper',[70],'lift','مشك هيدروليك',1,'ارتفاع داخلي 60 سم على الأقل'),
 A('401333','upper',[80],'lift','مشك هيدروليك',1,'ارتفاع داخلي 60 سم على الأقل'), A('401334','upper',[90],'lift','مشك هيدروليك',1,'ارتفاع داخلي 60 سم على الأقل'),
 A('401453','upper',[80],'elift','ستاند تنزيل كهربائي',0,'بدو كهربا'), A('401454','upper',[90],'elift','ستاند تنزيل كهربائي',0,'بدو كهربا'),
 A('401384','upper',[90],'elift','ستاند تنزيل كهربائي (أدوات)',0,'بدو كهربا'),
 A('401474','upper',[80],'elift','مشك تنزيل كهربائي',0,'بدو كهربا'), A('401473','upper',[90],'elift','مشك تنزيل كهربائي',0,'بدو كهربا'),
 A('gap','upper',ALL,'none','فراغ (بلا كبينة)',1)
];
var BY={}; ACC.forEach(function(a){BY[a.id]=a;});
var VIRTUAL={filler:1,hob:1,range:1,washer:1,minif:1,cyl:1,fridge2:1,fridgebi:1,freezer:1,hoodbi:1,micro:1,open:1,window:1,door:1,drawers:1,sink:1,oven:1,dish:1,cshelf:1,tshelf:1,fridge:1,tower:1,udoor:1,flap:1,bifold:1,hood:1,gap:1};
var ADDONS={ '400N':[40,'تقطيعات معالق 40'],'450N':[45,'تقطيعات معالق 45'],'500N':[50,'تقطيعات معالق 50'],'600N':[60,'تقطيعات معالق 60'],
 '700N':[70,'تقطيعات معالق 70'],'800N':[80,'تقطيعات معالق 80'],'900N':[90,'تقطيعات معالق 90'],'26031':[0,'تقطيعة سكاكين'],
 '26032':[60,'تقطيعة صحون 60'],'26033':[90,'تقطيعة صحون 90'],'301081':[60,'تقطيعات خشب 60'],'301084':[90,'تقطيعات خشب 90'] };
function addonsFor(m){
  var a=BY[m.a]; if(!a || a.where!=='base' || ['drawers','magic','plates','wire','flip'].indexOf(a.anim)<0) return [];
  return Object.keys(ADDONS).filter(function(k){ var w=ADDONS[k][0]; return w===0||w===m.w; });
}
/* أجهزة بتنحط على الرخامة أو تحت المغسلة */
var TOP={ t_micro:'ميكرويف عالرخامة', t_coffee:'مكنة قهوة', t_kettle:'غلاية', t_toaster:'محمصة خبز', t_mixer:'خلاط', t_water:'براد مي', t_air:'قلاية هوائية', t_filter:'فلتر مي تحت المغسلة' };
function topFor(m){ var a=BY[m.a]; if(!a||(a.where!=='base'&&a.where!=='corner')||['range','oven','hob'].indexOf(m.a)>=0) return [];
  return Object.keys(TOP).filter(function(k){ return k!=='t_filter'||m.a==='sink'; }); }
var APPL={oven:'غاز سطحي + فرن بيلت إن',hob:'غاز سطحي',range:'غاز مع فرن',dish:'جلاية',washer:'غسالة',minif:'براد صغير',fridge:'براد',fridge2:'براد بابين',fridgebi:'براد مخفي',freezer:'فريزر',tower:'فرن + ميكرويف بالعمود',hood:'شفاط مدخنة',hoodbi:'شفاط مخفي',micro:'ميكرويف',sink:'مغسلة'};
function appliances(d){ var q={}; runs(d).forEach(function(r){ ['base','up'].forEach(function(k){ d[k][r].forEach(function(m){
  var add=function(n){ q[n]=(q[n]||0)+1; }; if(APPL[m.a]) add(APPL[m.a]+' '+m.w); (m.x||[]).forEach(function(c){ if(TOP[c]) add(TOP[c]); }); }); }); }); return q; }
function inner(w){ return Math.round((w-2*BOARD)*10)/10; }
function M(a,w,extra){ var m={a:a,w:w,x:[]}; if(extra) for(var k in extra) m[k]=extra[k]; return m; }
function kindOfRun(a){ return a.where==='upper'?'upper':'base'; }
/* عرض كل ضلع المتاح للكباين: الزاوية بتاخد 105 من الضلع A (15 فراغ ميت + كبينة 90)، والضلع الجانبي بيبلّش من 60 */
var CORNER_GAP=15, SIDE_START=60;
function footprint(m){ return BY[m.a].where==='corner' ? m.w+CORNER_GAP : m.w; }
/* قواعد التوزيع: المغسلة ← سطح تحضير (40+) ← الغاز ← 30 سم على الأقل ← البراد. الجلاية لزق المغسلة، وفيلر 5 سم بعد الزاوية */
var STYLES={
 full:{name:'كل الإكسسوارات', corner:'101055', prep:{80:'303572',70:'303574',60:'303575'}, side:{45:'306274',40:'306233',30:'306271'}, tall:'205185', upper:'401333'},
 drawers:{name:'أدراج ومساحة تخزين', corner:'101081', prep:{90:'303955',80:'303954',60:'303575'}, side:{}, tall:'202256', upper:'flap'},
 eco:{name:'اقتصادي', corner:'cshelf', prep:{}, side:{}, tall:'tshelf', upper:'udoor'}
};
var FILLER=5;
function sum(l){ return l.reduce(function(s,m){ return s+footprint(m); },0); }
function cab(S,w){ if(w<30) return M(w>=20?'304099L':'304098L', w>=20?20:15); var id=S.side[w]||(w>=60||w===50||w===45||w===40?'drawers':'door'); return M(id,w); }
function prep(S,w){ return S.prep[w]?M(S.prep[w],w):M(w<=90?'drawers':'door',w); }
/* بيعبي الطول المتبقي بكباين بعروض نظامية */
function rest(S,len){ var out=[], W=[90,80,70,60,50,45,40,30,20,15]; for(var i=0;i<W.length;){ if(W[i]<=len+0.01){ out.push(cab(S,W[i])); len-=W[i]; } else i++; } return out; }
/* مجموعة المغسلة + التحضير + الغاز + جنبه، على قد الطول */
function work(S,len,withSink,withDish){
  var dish=withDish && len>=(withSink?60:0)+40+60+30+60, sink=withSink?60:0, p=40, side=30;
  var free=len-sink-p-60-side-(dish?60:0); if(free<0) return null;
  function grow(cur,list){ for(var i=0;i<list.length;i++){ if(list[i]>cur && list[i]-cur<=free+0.01){ free-=list[i]-cur; return list[i]; } } return cur; }
  p=grow(p,[80,70,60,50,45]); if(withSink) sink=grow(sink,[90,80]); side=grow(side,[45,40]);
  return {dish:dish?[M('dish',60)]:[], sink:withSink?[M('sink',sink)]:[], prep:[prep(S,p)], hob:[M('oven',60)], side:[cab(S,side)], more:rest(S,free)};
}
function talls(S,cfg,room,cyl){ var out=[]; if(cfg.tall===false) return out; if(room>=70){ out.push(M('fridge',70)); room-=70; } if(room>=60) out.push(M(S.tall,S.tall==='tshelf'?60:S.tall==='205185'?60:60)); return out; }
function generate(cfg, style){
  var S=STYLES[style], shape=cfg.shape, d={shape:shape, A:cfg.a, B:cfg.b, C:cfg.c, base:{A:[],B:[],C:[]}, up:{A:[],B:[],C:[]}};
  var mirror=S.corner==='101055'?'101056':S.corner==='101081'?'101082':S.corner;
  if(shape==='I'){
    var t=talls(S,cfg,cfg.a-240), w=work(S,cfg.a-sum(t),true,true);
    /* البراد عالطرف وبعده 30 سم قبل الغاز */
    d.base.A = w ? t.filter(function(m){return m.a==='fridge';}).concat(w.side,w.hob,w.prep,w.sink,w.dish,w.more,t.filter(function(m){return m.a!=='fridge';}))
                 : [M('sink',60)].concat(rest(S,cfg.a-120),[M('oven',60)]);
  } else {
    var endRun=shape==='L'?'B':'C', lenEnd=(shape==='L'?cfg.b:cfg.c)-SIDE_START-FILLER;
    var T=talls(S,cfg,lenEnd-45), lenA=cfg.a-90-CORNER_GAP, right=[];
    if(shape==='U' && lenA>=90+CORNER_GAP+60){ right.push(M(mirror,90)); lenA-=90+CORNER_GAP; }
    var w1=shape==='L'?work(S,lenA,true,true):null;
    if(w1){ d.base.A=[M(S.corner,90)].concat(w1.dish,w1.sink,w1.prep,w1.hob,w1.side,w1.more);
      d.base.B=[M('filler',FILLER)].concat(rest(S,lenEnd-sum(T)),T); }
    else {
      var sw=[90,80,60].filter(function(x){return x<=lenA;})[0]||60, hasDish=lenA>=sw+60;
      d.base.A=[M(S.corner,90)].concat(hasDish?[M('dish',60)]:[],[M('sink',sw)],rest(S,lenA-sw-(hasDish?60:0)),right);
      var cook=cfg.b-SIDE_START-FILLER, pw=cook>=40+60+30?40:0, sd=cook-pw-60>=30?30:0, extra=cook-pw-60-sd;
      var ex=[80,70,60,50,45].filter(function(x){return pw && x-pw<=extra;})[0]; if(ex){ extra-=ex-pw; pw=ex; }
      var cookRun=[M('filler',FILLER)].concat(pw?[prep(S,pw)]:[], cook>=60?[M('oven',60)]:[], sd?[cab(S,sd)]:[], rest(S,extra));
      if(shape==='L'){ d.base.B=cookRun; }
      else { d.base.B=cookRun; d.base.C=[M('filler',FILLER)].concat(rest(S,lenEnd-sum(T)),T); }
    }
  }
  ['A','B','C'].forEach(function(r){ d.up[r]=uppersFor(d,r,S.upper); });
  var mw=false; runs(d).forEach(function(r){ d.up[r].forEach(function(m,i){ if(!mw && m.w===60 && (m.a==='udoor'||m.a==='401331')){ d.up[r][i]=M('micro',60); mw=true; } }); });
  return d;
}
/* رسمة المطبخ لعرض السعر والطباعة: المسقط من فوق + واجهة كل حيط بعروض الكباين (سم) */
function sheetSVG(d){
  var parts=[], W=Math.max(d.A,300), y=0, RN={A:'واجهة الحيط الأساسي',B:'واجهة الضلع التاني',C:'واجهة الضلع التالت'};
  function R(x,yy,w,h,f){ parts.push('<rect x="'+x+'" y="'+yy+'" width="'+w+'" height="'+h+'" fill="'+f+'" stroke="#444" stroke-width="1"/>'); }
  function T(x,yy,s,z){ parts.push('<text x="'+x+'" y="'+yy+'" font-size="'+(z||10)+'" text-anchor="middle" fill="#111" direction="rtl">'+String(s).replace(/[&<>]/g,'')+'</text>'); }
  function nm(m){ return m.a==='filler'||m.a==='gap'?'':m.a==='sink'?'مغسلة':/^(oven|hob|range)$/.test(m.a)?'غاز':/^fridge|^freezer/.test(m.a)?'براد':m.a==='dish'?'جلاية':m.a==='washer'?'غسالة':m.a==='micro'?'ميكرويف':/^hood/.test(m.a)?'شفاط':BY[m.a].where==='corner'?'زاوية':VIRTUAL[m.a]?'':m.a; }
  runs(d).forEach(function(r){
    T(W/2,y+12,RN[r]+' - '+Math.round(r==='A'?d.A:r==='B'?d.B:d.C)+' سم',12); y+=34;
    var floor=y+217, p=runStart(d,r);
    d.base[r].forEach(function(m){ var w=footprint(m), tall=BY[m.a].where==='tall', h=tall?214:72;
      R(p,floor-10-h,w,h,m.a==='sink'?'#cfe8f7':/^(oven|hob|range)$/.test(m.a)?'#f6d5c2':tall?'#d8cbb4':'#f1e6d0'); if(!tall) R(p,floor-86,w,4,'#999');
      if(w>=15){ T(p+w/2,floor-10-h/2,nm(m)); T(p+w/2,floor+12,Math.round(w)); } p+=w; });
    p=runStart(d,r);
    d.up[r].forEach(function(m){ var w=footprint(m); if(m.a!=='gap'&&m.a!=='window'){ R(p,floor-217,w,72,'#f7f1e4'); if(w>=15){ T(p+w/2,floor-181,nm(m)); T(p+w/2,floor-222,Math.round(w),9); } } p+=w; });
    parts.push('<line x1="0" y1="'+floor+'" x2="'+W+'" y2="'+floor+'" stroke="#000" stroke-width="2"/>');
    y=floor+30;
  });
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="-10 -6 '+(W+20)+' '+(y+6)+'" width="100%"><rect x="-10" y="-6" width="'+(W+20)+'" height="'+(y+6)+'" fill="#fff"/>'+parts.join('')+'</svg>';
}

/* ── المسقط: فتحات الغرفة (باب/شباك/مي/غاز) على الحيطان A (الأساسي) B (الشمال) C (اليمين) D (القدام).
   المسافة at بتنقاس من زاوية الحيط الأساسي (B و C) أو من الزاوية الشمال (A و D) */
function openings(d){ return (d.room&&d.room.open)||[]; }
function cross(a0,a1,b0,b1){ return Math.min(a1,b1)-Math.max(a0,b0); }
function occupied(d,wall){
  if(wall==='A') return d.base.A.length?[0,used(d.base.A)]:null;
  if(wall==='B'){ if(d.shape!=='I') return [0,SIDE_START+used(d.base.B)]; return d.base.A.length?[0,SIDE_START]:null; }
  if(wall==='C'){ if(d.shape==='U') return [0,SIDE_START+used(d.base.C)]; return d.base.A.length && used(d.base.A)>d.A-5?[0,SIDE_START]:null; }
  return null;
}
/* الباب بيقصّر ضلع الكباين لقبله */
function fitCfg(cfg,room){ var o={}; for(var k in cfg) o[k]=cfg[k];
  ((room&&room.open)||[]).forEach(function(x){ if(x.t!=='door') return;
    if(x.wall==='A' && x.at>=120) o.a=Math.min(o.a,x.at); if(x.wall==='B' && x.at>=90) o.b=Math.min(o.b,x.at); if(x.wall==='C' && x.at>=90) o.c=Math.min(o.c,x.at); });
  return o; }
/* ما في خزانة علوية قدام شباك */
function applyRoom(d){
  openings(d).forEach(function(x){ if(x.t!=='window'||!d.up[x.wall]) return; var p=runStart(d,x.wall);
    d.up[x.wall]=d.up[x.wall].map(function(m){ var w=footprint(m), hit=cross(p,p+w,x.at,x.at+x.w)>1; p+=w; return hit?M('gap',w):m; }); });
  return d;
}
function checkRoom(d,add){
  var RN={A:'الحيط الأساسي',B:'الحيط الشمال',C:'الحيط اليمين'};
  openings(d).forEach(function(x){
    var occ=occupied(d,x.wall);
    if(x.t==='door' && occ && cross(occ[0],occ[1],x.at,x.at+x.w)>0.5) add('bad','الباب ('+RN[x.wall]+') مسكّر بالكباين: قصّر الضلع أو انقل الباب');
    if(x.t==='window' && RN[x.wall]){
      var p=runStart(d,x.wall); (d.base[x.wall]||[]).forEach(function(m,i){ var w=footprint(m); if(BY[m.a].where==='tall' && cross(p,p+w,x.at,x.at+x.w)>1) add('bad',BY[m.a].name+' قدام الشباك',x.wall+':base:'+i); p+=w; });
      p=runStart(d,x.wall); (d.up[x.wall]||[]).forEach(function(m,i){ var w=footprint(m); if(['gap','window','filler'].indexOf(m.a)<0 && m.a!=='hood' && cross(p,p+w,x.at,x.at+x.w)>1) add('bad','خزانة علوية قدام الشباك',x.wall+':up:'+i); if(['oven','hob','range'].length && m.a==='hood' && cross(p,p+w,x.at,x.at+x.w)>1) add('bad','الغاز والشفاط تحت الشباك: الهوا بيطفي النار',x.wall+':up:'+i); p+=w; });
    }
  });
  var water=openings(d).filter(function(x){return x.t==='water';})[0];
  if(water){ var pos=function(w,v){ return w==='B'?-v:w==='C'?d.A+v:v; }, wp=pos(water.wall,water.at+water.w/2);
    runs(d).forEach(function(r){ var p=runStart(d,r); d.base[r].forEach(function(m,i){ var w=footprint(m); if(m.a==='sink' && Math.abs(pos(r,p+w/2)-wp)>150) add('warn','المغسلة بعيدة عن نقطة المي '+Math.round(Math.abs(pos(r,p+w/2)-wp))+' سم: بدها تمديد',r+':base:'+i); p+=w; }); }); }
}

/* فحص منطقي للتصميم: bad = غلط لازم يتصلّح، warn = انتبه */
function check(d){
  var out=[], add=function(sev,msg,id){ out.push({sev:sev,msg:msg,id:id||null}); };
  var HOB={oven:1,hob:1,range:1}, RN={A:'الحيط الأساسي',B:'الضلع التاني',C:'الضلع التالت'};
  var items=[], ups=[];
  runs(d).forEach(function(r){
    [['base',items],['up',ups]].forEach(function(k){ var p=runStart(d,r); d[k[0]][r].forEach(function(m,i){ var f=footprint(m); k[1].push({m:m,a:BY[m.a],r:r,i:i,s:p,e:p+f,id:r+':'+k[0]+':'+i}); p+=f; }); });
    ['base','up'].forEach(function(k){ var over=used(d[k][r])-runLen(d,r); if(over>0.01) add('bad',RN[r]+(k==='up'?' (فوق)':'')+': الكباين أطول من الحيط بـ '+Math.round(over*10)/10+' سم'); });
  });
  var gap=function(x,y){ return Math.max(x.s,y.s)-Math.min(x.e,y.e); };
  var same=function(x){ return items.filter(function(y){ return y.r===x.r && y!==x; }); };
  var hobs=items.filter(function(x){return HOB[x.m.a];}), sinks=items.filter(function(x){return x.m.a==='sink';}), fridges=items.filter(function(x){return /^(fridge|fridge2|fridgebi|freezer)$/.test(x.m.a);});
  if(!sinks.length) add('warn','ما في مغسلة بالتصميم');
  if(!hobs.length) add('warn','ما في غاز بالتصميم');
  if(!fridges.length) add('warn','ما في مكان براد، إذا البراد جوا المطبخ لازم نحجزله مكان');
  hobs.forEach(function(h){
    sinks.forEach(function(s){ if(s.r===h.r && gap(h,s)<40) add('bad','الغاز قريب من المغسلة: لازم 40 سم سطح شغل بيناتهم عالأقل',h.id); });
    same(h).forEach(function(t){ if(t.a.where==='tall' && gap(h,t)<30) add('bad','الغاز لزق '+t.a.name+': لازم 30 سم عالأقل (حرارة وفتحة الدرفة)',h.id);
      if(t.a.where==='corner' && gap(h,t)<15) add('warn','الغاز لزق الزاوية: ما في مكان لإيد الطنجرة',h.id);
      if(t.m.a==='cyl' && gap(h,t)<20) add('bad','جرة الغاز لزق الفرن: لازم تبعد عن الحرارة',t.id); });
    if((h.r==='A' && h.s<15) || (h.e>runStart(d,h.r)+runLen(d,h.r)-15 && (d.shape==='U'&&h.r==='A'))) add('warn','الغاز لزق الحيط: خلي 15 سم عالأقل',h.id);
    var hood=false; ups.forEach(function(u){ if(u.r!==h.r || gap(h,u)>=-5) return;
      if(u.a.anim==='hoodbi' || u.m.a==='hood') hood=true;
      else if(u.m.a==='window') add('bad','شباك فوق الغاز: الهوا بيطفي النار، غيّر مكان واحد منهم',u.id);
      else if(u.m.a==='micro') add('bad','ميكرويف فوق الغاز: خطر، انقله',u.id);
      else if(['lift','elift','rack','flap','bifold'].indexOf(u.a.anim)>=0) add('bad',u.a.name+' فوق الغاز: ما بيصير، حط شفاط',u.id); });
    if(!hood) add('warn','ما في شفاط فوق الغاز',h.id);
  });
  ups.forEach(function(u){ if(u.a.anim==='rack' && !sinks.some(function(s){return s.r===u.r && gap(s,u)<-5;})) add('warn','المصحنة مو فوق المغسلة: المي بتنقط على الرخامة',u.id); });
  items.forEach(function(x){
    if((x.m.a==='dish'||x.m.a==='washer') && !sinks.some(function(s){return s.r===x.r && gap(s,x)<=(x.m.a==='dish'?10:120);})) add('warn',x.a.name+' بعيدة عن المغسلة: تمديد المي والتصريف بيصير أصعب',x.id);
    if(x.r!=='A' && x.s<SIDE_START+FILLER-0.01 && x.m.a!=='filler') add('bad',RN[x.r]+': أول كبينة لزق الزاوية، الدرف والأدراج بتخبط. حط فيلر 5 سم قبلها',x.id);
    if(x.a.where==='tall'){ var l=same(x).filter(function(y){return y.a.where!=='tall'&&y.m.a!=='filler';}); if(l.some(function(y){return y.s<x.s;}) && l.some(function(y){return y.s>x.s;})) add('warn',x.a.name+' بنص الضلع بيقطع الرخامة، الأحسن عالطرف',x.id); }
    if(x.m.a==='sink' && (x.m.x||[]).some(function(c){return ['t_micro','t_coffee','t_kettle','t_toaster','t_mixer','t_air'].indexOf(c)>=0;})) add('warn','جهاز كهربا عالمغسلة: انقله لكبينة تانية',x.id);
  });
  if(d.shape!=='I' && !items.some(function(x){return x.r==='A'&&x.i===0&&x.a.where==='corner';})) add('warn','ما في كبينة زاوية: الزاوية رايحة أو الكباين بتتخانق فيها');
  if(d.shape==='U'){ var pass=d.A-2*60; if(pass<90) add('bad','الممر بين الضلعين '+pass+' سم بس: ضيق، لازم 90 عالأقل'); else if(pass<110) add('warn','الممر '+pass+' سم: مقبول بس ضيق مع باب الفرن والجلاية'); }
  checkRoom(d,add);
  return out;
}
function uppersFor(d,r,style){
  var out=[];
  d.base[r].forEach(function(m){
    var a=BY[m.a], w=footprint(m), t;
    if(a.where==='tall'){ out.push(M('gap',w)); return; }
    if(m.a==='filler'){ out.push(M('filler',w)); return; }
    if(['oven','hob','range'].indexOf(m.a)>=0) t=w<60?'udoor':'hood';
    else if(m.a==='sink') t={60:'401070',70:'401071',80:'401072',90:'401073'}[w]||'udoor';
    else if(a.where==='corner'){ if(r==='A' && out.length) out.push(M('udoor',60),M('udoor',45)); else out.push(M('udoor',45),M('udoor',60)); return; }
    else if(style==='401333') t={60:'401331',70:'401332',80:'401333',90:'401334'}[w]||'udoor';
    else if(style==='flap' && w>=40 && w<=90) t='flap';
    else t='udoor';
    out.push(M(t,w));
  });
  return out;
}
/* ✨ التصميم الذكي: رد Claude بيتفحص قطعة قطعة قبل ما ينعرض */
var UPPER={lift:'401333', flap:'flap', door:'udoor'};
function smartCatalog(){ return ACC.filter(function(a){ return ['base','corner','tall'].indexOf(a.where)>=0 && a.id!=='filler' && a.id!=='gap'; }).map(function(a){ return {id:a.id, where:a.where, ws:a.ws, name:a.name}; }); }
function fromAI(cfg,room,r){
  var d={shape:cfg.shape, A:cfg.a, B:cfg.b, C:cfg.c, base:{A:[],B:[],C:[]}, up:{A:[],B:[],C:[]}, room:room, style:'full', smart:true}, errors=[];
  var RN={A:'wall A',B:'wall B',C:'wall C'};
  runs(d).forEach(function(k){
    ((r.base&&r.base[k])||[]).forEach(function(m){
      var w=Number(m.w);
      if(m.a==='filler'){ d.base[k].push(M('filler',Math.max(3,Math.min(15,w||FILLER)))); return; }
      if(m.a==='gap'){ d.base[k].push(M('gap',Math.max(5,Math.min(120,w||5)))); return; }
      var a=Object.prototype.hasOwnProperty.call(BY,m.a)?BY[m.a]:null;
      if(!a||['base','corner','tall'].indexOf(a.where)<0){ errors.push(RN[k]+': unknown id '+m.a); return; }
      if(a.ws.indexOf(w)<0) errors.push(RN[k]+': '+m.a+' is not made in width '+w+' (allowed '+a.ws.join('/')+')');
      d.base[k].push(M(m.a,a.ws.indexOf(w)>=0?w:a.ws[0]));
    });
    var over=used(d.base[k])-runLen(d,k);
    if(over>0.01) errors.push(RN[k]+': too long by '+Math.round(over)+' cm');
    else if(over<=-20) errors.push(RN[k]+': '+Math.round(-over)+' cm left empty, fill it');
    d.up[k]=uppersFor(d,k,UPPER[r.upper]||'401333');
  });
  applyRoom(d);
  check(d).forEach(function(x){ if(x.sev==='bad') errors.push(x.msg); });
  return {design:d, errors:errors};
}
/* بلا إنترنت أو لرابط الزبون: منجرّب التقسيمات التلاتة ومنختار الأقل ملاحظات */
function score(d){ return check(d).reduce(function(s,x){ return s+(x.sev==='bad'?100:1); },0); }
function smart(cfg,room){
  var best=null; Object.keys(STYLES).forEach(function(st){ var d=generate(fitCfg(cfg,room),st); d.room=room; d.style=st; applyRoom(d); var s=score(d); if(!best||s<best.s) best={s:s,d:d}; });
  return best.d;
}
function runStart(d,r){ return r==='A'?0:SIDE_START; }
function runLen(d,r){ return (r==='A'?d.A:r==='B'?d.B:d.C)-runStart(d,r); }
function used(list){ return list.reduce(function(s,m){ return s+footprint(m); },0); }
function runs(d){ return d.shape==='I'?['A']:d.shape==='L'?['A','B']:['A','B','C']; }
/* قائمة القطع. hw = مفصلات/سكك/أرجل (الكمية تقديرية حسب القاعدة العامة) */
function bom(d, opt){
  var q={}, add=function(c,n){ q[c]=(q[c]||0)+n; };
  var hinge=opt.hinge||'813034', side=opt.side||'821054', slide=opt.slide||'811627';
  runs(d).forEach(function(r){
    ['base','up'].forEach(function(k){ d[k][r].forEach(function(m){
      var a=BY[m.a]; if(!a||m.a==='gap') return;
      if(!VIRTUAL[m.a]) add(m.a,1);
      (m.x||[]).forEach(function(c){ if(ADDONS[c]) add(c,1); });
      var leaves=m.w>60?2:1;
      if(a.anim==='door' && m.a!=='sink') add(hinge, leaves*(a.where==='tall'?5:2));
      if(m.a==='sink') add(hinge, leaves*2);
      if(['101081','101082','101055','101056','101011','101148'].indexOf(m.a)>=0) add(hinge,2);
      if(a.anim==='topen'||a.anim==='trot'||a.anim==='tdrawer') add(hinge,5);
      if(m.a==='flap'){ add(hinge,2); add('817111', m.w>60?2:1); }
      if(m.a==='bifold'){ add('817121',1); }
      if(m.a==='drawers'){ add(slide,3); add(side,3); }
      if(m.a==='hob'){ add(slide,2); add(side,2); }
      if(m.a==='cyl'||m.a==='hoodbi') add(hinge,2);
      if(k==='base' && a.where!=='tall' && ['range','dish','washer','minif','filler'].indexOf(m.a)<0) add('26021',4);
    }); });
  });
  if(d.rail) add('403194',1);
  return q;
}
root.MZK={fromAI:fromAI, smart:smart, smartCatalog:smartCatalog, uppersFor:uppersFor, sheetSVG:sheetSVG,check:check,checkRoom:checkRoom,applyRoom:applyRoom,fitCfg:fitCfg,occupied:occupied,BOARD:BOARD,ACC:ACC,BY:BY,VIRTUAL:VIRTUAL,ADDONS:ADDONS,addonsFor:addonsFor,TOP:TOP,topFor:topFor,APPL:APPL,appliances:appliances,inner:inner,M:M,generate:generate,STYLES:STYLES,
 footprint:footprint,used:used,runLen:runLen,runStart:runStart,runs:runs,bom:bom,CORNER_GAP:CORNER_GAP,SIDE_START:SIDE_START};
if(typeof module!=='undefined') module.exports=root.MZK;
})(typeof window!=='undefined'?window:globalThis);
