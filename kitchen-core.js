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
 A('oven','base',[60,90],'oven','موقد سطحي وتحته فرن بيلت إن',1,'مقاس الفرن والموقد حسب الجهاز'),
 A('hob','base',[60,90],'drawers','موقد سطحي وتحته أدراج',1,'مقاس فتحة الرخامة حسب الموقد'),
 A('range','base',[50,60,90],'oven','موقد مع فرن (قطعة واحدة)',1,'مقاس حسب الجهاز'),
 A('dish','base',[45,60],'dish','غسالة صحون',1,'تحتاج إلى تمديد مياه وتصريف وكهرباء'),
 A('washer','base',[60],'washer','غسالة ملابس',1,'تحتاج إلى تمديد مياه وتصريف'),
 A('minif','base',[60],'fridge','براد صغير تحت الرخامة',1,'يحتاج إلى فتحة تهوية'),
 A('filler','base',[5,10,15],'none','فيلر (حشوة)',1),
 A('cyl','base',[40,45],'door','خزانة أسطوانة الغاز',1,'تحتاج إلى فتحات تهوية وخرطوم معتمد'),
 A('303575','base',[60],'magic','درج طبقات',1), A('303574','base',[70],'magic','درج طبقات',1),
 A('303572','base',[80],'magic','درج طبقات',1), A('303571','base',[90],'magic','درج طبقات',1),
 A('303885','base',[60],'magic','درج طبقات (درج داخل درج)',0), A('303881','base',[90],'magic','درج طبقات (درج داخل درج)',0),
 A('303954','base',[80],'plates','درج بطبقتين مع حامل صحون',0), A('303955','base',[90],'plates','درج بطبقتين مع حامل صحون',0),
 A('303271','base',[60],'plates','درج شبك مقطع (طبقتين)',1),
 A('303725','base',[60,80,90],'flip','درج طبقات قلّاب',0,'يجب تأكيد عرض الخزانة وحركة القلب من المورّد'),
 A('301002','base',[45],'wire','درج شبك',0), A('301004','base',[60],'wire','درج شبك',0),
 A('301514','base',[80],'wire','درج شبك',0), A('301515','base',[90],'wire','درج شبك',0),
 A('301504','base',[80],'wire','درج شبك مع مقسّمات',0), A('301505','base',[90],'wire','درج شبك مع مقسّمات',0),
 A('304181','base',[15],'pull','بول أوت (يسار)',1), A('304182','base',[15],'pull','بول أوت (يمين)',1),
 A('304183','base',[20],'pull','بول أوت (يسار)',0), A('304184','base',[20],'pull','بول أوت (يمين)',0),
 A('304098L','base',[15],'pull','بول أوت شبك (يسار)',1), A('304098R','base',[15],'pull','بول أوت شبك (يمين)',1),
 A('304099L','base',[20],'pull','بول أوت شبك (يسار)',1), A('304099R','base',[20],'pull','بول أوت شبك (يمين)',1),
 A('304307','base',[20],'pull','بول أوت',0), A('306271','base',[30],'pull','بول أوت بهارات',1),
 A('306233','base',[40],'pull','بول أوت',0), A('306274','base',[45],'pull','بول أوت بهارات',1),
 A('306304','base',[45],'pull','بول أوت شبك',0),
 A('307013','base',[40,45,60],'waste','سلة قمامة',0,'عرض الخزانة غير مؤكد، وتحت المغسلة يجب الانتباه إلى السيفون'),
 A('420-20H','base',[40,45],'waste','سلة قمامة منزلقة 40 لتراً',0,'عرض الخزانة غير مؤكد'),
 A('420-20D','base',[40,45],'waste','سلة قمامة منزلقة 40 لتراً مع الدرفة',0,'تُثبَّت على الدرفة'),
 A('300-35H','base',[30],'waste','سلة غسيل منزلقة (غرفة الغسيل)',0), A('450-35H','base',[45],'waste','سلة غسيل مع درفة (غرفة الغسيل)',0),
 // ── زاوية
 A('cshelf','corner',[80,90],'door','زاوية برف عادي',1),
 A('101081','corner',[90],'swing','ماجيك كورنر دولف (يسار)',1,'يُؤكَّد اتجاه اليسار واليمين مع المورّد قبل الطلب'), A('101082','corner',[90],'swing','ماجيك كورنر دولف (يمين)',1,'يُؤكَّد اتجاه اليسار واليمين مع المورّد قبل الطلب'),
 A('101055','corner',[90],'lemans','ماجيك كورنر بوكسات (يسار)',1,'يُؤكَّد اتجاه اليسار واليمين مع المورّد قبل الطلب'), A('101056','corner',[90],'lemans','ماجيك كورنر بوكسات (يمين)',1,'يُؤكَّد اتجاه اليسار واليمين مع المورّد قبل الطلب'),
 A('101011','corner',[80,90],'lemans','ماجيك كورنر شبك',1), A('101148','corner',[80,90],'showhand','ماجيك كورنر سحب',1),
 /* 2026-12-21 (حمدي): رفوف الفاصولية (لومان) يلي بتطلع كلها لبرا وبترجع. مو بكتالوج المورد الحالي */
 A('lemans','corner',[90],'kidney','زاوية برفّين على شكل الفاصولياء (ينزلقان إلى الخارج)',0,'غير مدرجة في كتالوج المورّد الحالي: يُؤكَّد الكود والسعر مع المورّد قبل الطلب'),
 // ── طويل
 A('tshelf','tall',[30,40,45,60,90],'door','خزانة مونة برفوف',1),
 A('fridge','tall',[60,70,80],'fridge','براد (فريزر فوق)',1,'يُقاس البراد ويُترك فراغ للتهوية'),
 A('fridge2','tall',[90,100],'fridge2','براد ببابين متجاورين',1,'يُقاس البراد ويُترك فراغ للتهوية'),
 A('fridgebi','tall',[60],'fridge','براد مخفي (بيلت إن)',1,'مقاس حسب الجهاز'),
 A('freezer','tall',[60,70],'fridge','فريزر عمودي',1,'يُقاس الجهاز'),
 A('tower','tall',[60],'tower','عمود فرن وميكرويف',1,'مقاس حسب الأجهزة'),
 A('201192','tall',[15],'tpull','سوبر ماركت منزلق',0), A('201182','tall',[30],'tpull','سوبر ماركت منزلق',1),
 A('205185','tall',[60],'tpull','سوبر ماركت منزلق',1),
 A('202003','tall',[45],'topen','سوبر ماركت فتح شبك',0),
 A('202253','tall',[45],'topen','سوبر ماركت 12 سلة',1), A('202256','tall',[60],'topen','سوبر ماركت 12 سلة',1),
 A('202295','tall',[60],'trot','سوبر ماركت رفوف دوار',0,'تُؤكَّد زاوية فتح الدرفة المطلوبة من دليل التركيب'),
 A('303805','tall',[60],'tdrawer','أدراج داخلية في العمود',0),
 // ── علوي
 A('udoor','upper',ALL,'door','درفة ورف',1),
 A('flap','upper',[40,45,50,60,70,80,90],'flap','درفة قلّابة إلى الأعلى (ذراع رفع)',1),
 A('bifold','upper',[60,70,80,90],'bifold','درفتان ترتفعان إلى الأعلى',1),
 A('hood','upper',[60,90],'none','شفاط مدخنة',1,'يحتاج إلى فتحة طرد إلى الخارج أو فلتر كربون'),
 A('hoodbi','upper',[60,90],'hoodbi','شفاط مخفي داخل الخزانة',1,'يحتاج إلى فتحة طرد إلى الخارج أو فلتر كربون'),
 A('micro','upper',[60],'micro','ميكرويف في الخزانة العلوية',1,'يُقاس عمق الميكرويف'),
 A('open','upper',ALL,'none','رفوف مفتوحة',1),
 A('window','upper',ALL,'none','شباك (بلا خزانة)',1),
 A('401070','upper',[60],'rack','حامل تجفيف صحون ستانلس 304',1), A('401071','upper',[70],'rack','حامل تجفيف صحون ستانلس 304',1),
 A('401072','upper',[80],'rack','حامل تجفيف صحون ستانلس 304',1), A('401073','upper',[90],'rack','حامل تجفيف صحون ستانلس 304',1),
 A('401283','upper',[80],'lift','حامل هيدروليكي',1), A('401284','upper',[90],'lift','حامل هيدروليكي',1),
 A('401331','upper',[60],'lift','حامل صحون هيدروليكي',1,'ارتفاع داخلي 60 سم على الأقل'), A('401332','upper',[70],'lift','حامل صحون هيدروليكي',1,'ارتفاع داخلي 60 سم على الأقل'),
 A('401333','upper',[80],'lift','حامل صحون هيدروليكي',1,'ارتفاع داخلي 60 سم على الأقل'), A('401334','upper',[90],'lift','حامل صحون هيدروليكي',1,'ارتفاع داخلي 60 سم على الأقل'),
 A('401453','upper',[80],'elift','حامل كهربائي ينزل إلى الأسفل',0,'يحتاج إلى كهرباء'), A('401454','upper',[90],'elift','حامل كهربائي ينزل إلى الأسفل',0,'يحتاج إلى كهرباء'),
 A('401384','upper',[90],'elift','حامل كهربائي ينزل إلى الأسفل (أدوات)',0,'يحتاج إلى كهرباء'),
 A('401474','upper',[80],'elift','حامل صحون كهربائي ينزل إلى الأسفل',0,'يحتاج إلى كهرباء'), A('401473','upper',[90],'elift','حامل صحون كهربائي ينزل إلى الأسفل',0,'يحتاج إلى كهرباء'),
 A('gap','upper',ALL,'none','فراغ (بلا خزانة)',1)
];
var BY={}; ACC.forEach(function(a){BY[a.id]=a;});
var VIRTUAL={filler:1,hob:1,range:1,washer:1,minif:1,cyl:1,fridge2:1,fridgebi:1,freezer:1,hoodbi:1,micro:1,open:1,window:1,door:1,drawers:1,sink:1,oven:1,dish:1,cshelf:1,tshelf:1,fridge:1,tower:1,udoor:1,flap:1,bifold:1,hood:1,gap:1};
var ADDONS={ '400N':[40,'مقسّم ملاعق 40'],'450N':[45,'مقسّم ملاعق 45'],'500N':[50,'مقسّم ملاعق 50'],'600N':[60,'مقسّم ملاعق 60'],
 '700N':[70,'مقسّم ملاعق 70'],'800N':[80,'مقسّم ملاعق 80'],'900N':[90,'مقسّم ملاعق 90'],'26031':[0,'مقسّم سكاكين'],
 '26032':[60,'مقسّم صحون 60'],'26033':[90,'مقسّم صحون 90'],'301081':[60,'مقسّم خشبي 60'],'301084':[90,'مقسّم خشبي 90'] };
function addonsFor(m){
  var a=BY[m.a]; if(!a || a.where!=='base' || ['drawers','magic','plates','wire','flip'].indexOf(a.anim)<0) return [];
  return Object.keys(ADDONS).filter(function(k){ var w=ADDONS[k][0]; return w===0||w===m.w; });
}
/* أجهزة بتنحط على الرخامة أو تحت المغسلة */
var TOP={ t_micro:'ميكرويف على الرخامة', t_coffee:'آلة قهوة', t_kettle:'غلاية', t_toaster:'محمصة خبز', t_mixer:'خلاط', t_water:'مبرّد مياه', t_air:'قلاية هوائية', t_filter:'فلتر مياه تحت المغسلة' };
function topFor(m){ var a=BY[m.a]; if(!a||(a.where!=='base'&&a.where!=='corner')||['range','oven','hob'].indexOf(m.a)>=0) return [];
  return Object.keys(TOP).filter(function(k){ return k!=='t_filter'||m.a==='sink'; }); }
var APPL={oven:'موقد سطحي + فرن بيلت إن',hob:'موقد سطحي',range:'موقد مع فرن',dish:'غسالة صحون',washer:'غسالة ملابس',minif:'براد صغير',fridge:'براد',fridge2:'براد ببابين',fridgebi:'براد مخفي',freezer:'فريزر',tower:'فرن + ميكرويف في العمود',hood:'شفاط مدخنة',hoodbi:'شفاط مخفي',micro:'ميكرويف',sink:'مغسلة'};
function appliances(d){ var q={}; runs(d).forEach(function(r){ ['base','up'].forEach(function(k){ d[k][r].forEach(function(m){
  var add=function(n){ q[n]=(q[n]||0)+1; }; if(APPL[m.a]) add(APPL[m.a]+' '+m.w); (m.x||[]).forEach(function(c){ if(TOP[c]) add(TOP[c]); }); }); }); }); return q; }
/* القطع يلي عرضها حسب الجهاز أو بتنعمل عالطلب: بتقبل أي مقاس (البراد 92 مثلاً) */
var FREE_W={fridge:1,fridge2:1,fridgebi:1,freezer:1,tower:1,minif:1,washer:1,dish:1,door:1,udoor:1,tshelf:1,drawers:1,cshelf:1,flap:1,gap:1};
function fridgeW(v){ v=Math.round(Number(v)*10)/10; return v>=40&&v<=150?v:0; }
function freeW(id){ return !!FREE_W[id]; }
/* 2026-12-20 (حمدي): الشباك والباب إلهم طول (ارتفاع) ونوع، والشباك ارتفاعه عن الأرض */
var OPK={window:[['slide','سحّاب'],['hummer','همر سحّاب'],['hinge','مفصلي'],['tilt','قلّاب'],['fixed','ثابت']], door:[['hinge','مفصلي'],['slide','سحّاب'],['open','فتحة بلا باب']]};
function opH(o){ return o.h>0?o.h:o.t==='door'?215:o.t==='window'?120:8; }
function opY(o){ return o.t==='window'?(o.y>=0&&o.y!==null&&o.y!==undefined&&o.y!==''?+o.y:100):o.t==='door'?0:40; }
function opK(o){ var l=OPK[o.t]; return l?(l.some(function(k){return k[0]===o.k;})?o.k:l[0][0]):''; }
function inner(w){ return Math.round((w-2*BOARD)*10)/10; }
function M(a,w,extra){ var m={a:a,w:w,x:[]}; if(extra) for(var k in extra) m[k]=extra[k]; return m; }
function kindOfRun(a){ return a.where==='upper'?'upper':'base'; }
/* عرض كل ضلع المتاح للكباين: الزاوية بتاخد 105 من الضلع A (15 فراغ ميت + كبينة 90)، والضلع الجانبي بيبلّش من 60 */
var CORNER_GAP=15, SIDE_START=60;
/* ng: زاوية عمياء عالحيط المقابل (الجزء الأعمى ورا كباين الضلع، بلا فراغ 15) */
function footprint(m){ return BY[m.a].where==='corner' && !m.ng ? m.w+CORNER_GAP : m.w; }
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
  var parts=[], W=Math.max(d.A,300), y=0, RN={A:'واجهة الجدار الأساسي',B:'واجهة الضلع الثاني',C:'واجهة الضلع الثالث',D:'واجهة الجدار المقابل'};
  function R(x,yy,w,h,f){ parts.push('<rect x="'+x+'" y="'+yy+'" width="'+w+'" height="'+h+'" fill="'+f+'" stroke="#444" stroke-width="1"/>'); }
  function T(x,yy,s,z){ parts.push('<text x="'+x+'" y="'+yy+'" font-size="'+(z||10)+'" text-anchor="middle" fill="#111" direction="rtl">'+String(s).replace(/[&<>]/g,'')+'</text>'); }
  function nm(m){ return m.a==='filler'||m.a==='gap'?'':m.a==='sink'?'مغسلة':/^(oven|hob|range)$/.test(m.a)?'موقد':/^fridge|^freezer/.test(m.a)?'براد':m.a==='dish'?'غسالة صحون':m.a==='washer'?'غسالة ملابس':m.a==='micro'?'ميكرويف':/^hood/.test(m.a)?'شفاط':BY[m.a].where==='corner'?'زاوية':VIRTUAL[m.a]?'':m.a; }
  runs(d).forEach(function(r){
    T(W/2,y+12,RN[r]+' - '+Math.round((r==='A'?d.A:r==='B'?d.B:r==='C'?d.C:d.D.len)*10)/10+' سم',12); y+=34;
    var h2=tierH(d), tf=tier(d,r); y+=h2; var floor=y+217, p=runStart(d,r);
    d.base[r].forEach(function(m){ var w=footprint(m), tall=BY[m.a].where==='tall', h=tall?214:72;
      R(p,floor-10-h,w,h,m.a==='sink'?'#cfe8f7':/^(oven|hob|range)$/.test(m.a)?'#f6d5c2':tall?'#d8cbb4':'#f1e6d0'); if(!tall) R(p,floor-86,w,4,'#999');
      if(w>=15){ T(p+w/2,floor-10-h/2,nm(m)); T(p+w/2,floor+12,Math.round(w)); } p+=w; });
    p=runStart(d,r);
    d.up[r].forEach(function(m,i){ var w=footprint(m); if(tf[i]) R(p,floor-217-h2,w,m.a==='gap'?h2-7:h2,'#efe6d6'); if(m.a!=='gap'&&m.a!=='window'){ R(p,floor-217,w,72,'#f7f1e4'); if(w>=15){ T(p+w/2,floor-181,nm(m)); T(p+w/2,floor-222-(tf[i]?h2-14:0),Math.round(w),9); } } p+=w; });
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
  if(wall==='D' && hasD(d) && d.base.D.length) return [d.D.at,d.D.at+used(d.base.D)];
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
  return fixCornerUp(d);
}
function checkRoom(d,add){
  var RN={A:'الجدار الأساسي',B:'الجدار الأيسر',C:'الجدار الأيمن',D:'الجدار المقابل'};
  openings(d).forEach(function(x){
    var occ=occupied(d,x.wall);
    if(x.t==='door' && occ && cross(occ[0],occ[1],x.at,x.at+x.w)>0.5) add('bad','الباب ('+RN[x.wall]+') تسدّه الخزائن: قصّر الضلع أو انقل الباب');
    if(x.t==='window' && RN[x.wall]){
      var p=runStart(d,x.wall); (d.base[x.wall]||[]).forEach(function(m,i){ var w=footprint(m); if(BY[m.a].where==='tall' && cross(p,p+w,x.at,x.at+x.w)>1) add('bad',BY[m.a].name+' أمام الشباك',x.wall+':base:'+i); p+=w; });
      p=runStart(d,x.wall); (d.up[x.wall]||[]).forEach(function(m,i){ var w=footprint(m); if(['gap','window','filler'].indexOf(m.a)<0 && m.a!=='hood' && cross(p,p+w,x.at,x.at+x.w)>1) add('bad','خزانة علوية أمام الشباك',x.wall+':up:'+i); if(['oven','hob','range'].length && m.a==='hood' && cross(p,p+w,x.at,x.at+x.w)>1) add('bad','الموقد والشفاط تحت الشباك: الهواء يطفئ النار',x.wall+':up:'+i); p+=w; });
    }
  });
  var water=openings(d).filter(function(x){return x.t==='water';})[0];
  if(water){ var pos=function(w,v){ return w==='B'?-v:w==='C'?d.A+v:v; }, wp=pos(water.wall,water.at+water.w/2);
    runs(d).forEach(function(r){ var p=runStart(d,r); d.base[r].forEach(function(m,i){ var w=footprint(m); if(m.a==='sink' && Math.abs(pos(r,p+w/2)-wp)>150) add('warn','المغسلة بعيدة عن نقطة المياه '+Math.round(Math.abs(pos(r,p+w/2)-wp))+' سم: تحتاج إلى تمديد',r+':base:'+i); p+=w; }); }); }
}

/* فحص منطقي للتصميم: bad = غلط لازم يتصلّح، warn = انتبه */
/* 2026-12-21 (حمدي): كل درفة مفردة بتفتح لجهة منطقية:
   - فوق: إذا جنبها حيط أو شباك أو فراغ، المفصلة من الجهة التانية (ما بتفتح عالحيط أو عالشباك)
   - تحت عالضلع: الدرفة جنب الزاوية الداخلية مفصلتها لجهة الزاوية (بتفتح لبعيد عنها، ما بتخبط بباب الزاوية أو بالصف التاني)
   بترجع 'S' (المفصلة لجهة أول الضلع) أو 'E' (لجهة آخره)، أو null إذا القطعة مو درفة مفردة */
function single(m){ var a=BY[m.a]; return !!a && a.anim==='door' && a.where!=='corner' && m.w<=60; }
function isGap(m){ return !m || m.a==='gap' || m.a==='window'; }
function hingeSide(d,lvl,r,i){
  var list=(d[lvl]||{})[r]||[], m=list[i]; if(!m || !single(m)) return null; if(m.h==='S'||m.h==='E') return m.h;
  if(lvl==='up'){
    var real=function(x){ return x && x.a!=='filler'; }, prev=null, next=null, j;
    for(j=i-1;j>=0;j--) if(real(list[j])){ prev=list[j]; break; }
    for(j=i+1;j<list.length;j++) if(real(list[j])){ next=list[j]; break; }
    var startOpen=isGap(prev)&&!(i===0&&upCornerAt(d,r,'S')), endOpen=isGap(next)&&!(next===null&&upCornerAt(d,r,'E'));
    if(startOpen&&!endOpen) return 'E'; if(endOpen&&!startOpen) return 'S'; return 'S';
  }
  if(r==='B'||r==='C'){ var k0=firstReal(list), k1=lastReal(list);
    if(i===k0) return 'S';
    if(i===k1 && r==='B' && hasD(d) && d.D.at<SIDE_START) return 'E'; }
  return 'S';
}
function firstReal(l){ for(var i=0;i<l.length;i++) if(l[i].a!=='filler'&&l[i].a!=='gap') return i; return -1; }
function lastReal(l){ for(var i=l.length-1;i>=0;i--) if(l[i].a!=='filler'&&l[i].a!=='gap') return i; return -1; }
/* في كبينة فوق بتلتقي معها بالزاوية؟ (أول الحيط الأساسي مع أول الضلع، أو أول الضلع مع أول الحيط الأساسي) */
function upCornerAt(d,r,end){
  var nearUp=function(rr,fromStart,lim){ var l=(d.up||{})[rr]||[], p=0, ok=false; (fromStart?l:l.slice().reverse()).some(function(m){ if(p>=lim) return true; if(m.a!=='gap'&&m.a!=='window'&&m.a!=='filler') ok=true; p+=footprint(m); return false; }); return ok; };
  if(r==='A'&&end==='S') return d.shape!=='I' && nearUp('B',true,40);
  if(r==='A'&&end==='E') return d.shape==='U' && nearUp('C',true,40);
  if((r==='B'||r==='C')&&end==='S') return nearUp('A',r==='B',SIDE_START+5);
  return false;
}
function check(d){
  var out=[], add=function(sev,msg,id){ out.push({sev:sev,msg:msg,id:id||null}); };
  var HOB={oven:1,hob:1,range:1}, RN={A:'الجدار الأساسي',B:'الضلع الثاني',C:'الضلع الثالث',D:'الجدار المقابل'};
  var items=[], ups=[];
  runs(d).forEach(function(r){
    [['base',items],['up',ups]].forEach(function(k){ var p=runStart(d,r); d[k[0]][r].forEach(function(m,i){ var f=footprint(m); k[1].push({m:m,a:BY[m.a],r:r,i:i,s:p,e:p+f,id:r+':'+k[0]+':'+i}); p+=f; }); });
    ['base','up'].forEach(function(k){ var over=used(d[k][r])-runLen(d,r); if(over>0.01) add('bad',RN[r]+(k==='up'?' (الخزائن العلوية)':'')+': الخزائن أطول من الجدار بمقدار '+Math.round(over*10)/10+' سم'); });
  });
  var gap=function(x,y){ return Math.max(x.s,y.s)-Math.min(x.e,y.e); };
  var same=function(x){ return items.filter(function(y){ return y.r===x.r && y!==x; }); };
  var hobs=items.filter(function(x){return HOB[x.m.a];}), sinks=items.filter(function(x){return x.m.a==='sink';}), fridges=items.filter(function(x){return /^(fridge|fridge2|fridgebi|freezer)$/.test(x.m.a);});
  if(!sinks.length) add('warn','لا توجد مغسلة في التصميم');
  if(!hobs.length) add('warn','لا يوجد موقد في التصميم');
  if(!fridges.length) add('warn','لا يوجد مكان للبراد، وإذا كان البراد داخل المطبخ فيجب تخصيص مكان له');
  hobs.forEach(function(h){
    sinks.forEach(function(s){ if(s.r===h.r && gap(h,s)<40) add('bad','الموقد قريب من المغسلة: يلزم سطح عمل بينهما لا يقل عن 40 سم',h.id); });
    same(h).forEach(function(t){ if(t.a.where==='tall' && gap(h,t)<30) add('bad','الموقد ملاصق لـ «'+t.a.name+'»: يلزم 30 سم على الأقل (الحرارة وفتحة الدرفة)',h.id);
      if(t.a.where==='corner' && gap(h,t)<15) add('warn','الموقد ملاصق للزاوية: لا يوجد مكان لمقبض القدر',h.id);
      if(t.m.a==='cyl' && gap(h,t)<20) add('bad','أسطوانة الغاز ملاصقة للفرن: يجب إبعادها عن الحرارة',t.id); });
    if((h.r==='A' && h.s<15) || (h.e>runStart(d,h.r)+runLen(d,h.r)-15 && (d.shape==='U'&&h.r==='A'))) add('warn','الموقد ملاصق للجدار: اترك 15 سم على الأقل',h.id);
    var hood=false; ups.forEach(function(u){ if(u.r!==h.r || gap(h,u)>=-5) return;
      if(u.a.anim==='hoodbi' || u.m.a==='hood') hood=true;
      else if(u.m.a==='window') add('bad','شباك فوق الموقد: الهواء يطفئ النار، غيّر مكان أحدهما',u.id);
      else if(u.m.a==='micro') add('bad','ميكرويف فوق الموقد: خطر، انقله',u.id);
      else if(['lift','elift','rack','flap','bifold'].indexOf(u.a.anim)>=0) add('bad',u.a.name+' فوق الموقد: غير ممكن، ضع شفاطاً',u.id); });
    if(!hood) add('warn','لا يوجد شفاط فوق الموقد',h.id);
  });
  ups.forEach(function(u){ if(u.a.anim==='rack' && !sinks.some(function(s){return s.r===u.r && gap(s,u)<-5;})) add('warn','حامل تجفيف الصحون ليس فوق المغسلة: يقطر الماء على الرخامة',u.id); });
  items.forEach(function(x){
    /* 2026-12-21 (حمدي): نقطة مي وتصريف ورا الغسالة نفسها بتكفي */
    if((x.m.a==='dish'||x.m.a==='washer') && !sinks.some(function(s){return s.r===x.r && gap(s,x)<=(x.m.a==='dish'?10:120);}) && !openings(d).some(function(o){ return o.t==='water' && o.wall===x.r && cross(x.s-30,x.e+30,o.at,o.at+o.w)>0; })) add('warn',x.a.name+' بعيدة عن المغسلة: يصبح تمديد المياه والتصريف أصعب',x.id);
    if((x.r==='B'||x.r==='C') && x.s<SIDE_START+FILLER-0.01 && x.m.a!=='filler') add('bad',RN[x.r]+': أول خزانة ملاصقة للزاوية، فتتصادم الدرف والأدراج. ضع فيلر 5 سم قبلها',x.id);
    if(x.a.where==='tall'){ var l=same(x).filter(function(y){return y.a.where!=='tall'&&y.m.a!=='filler';}); if(l.some(function(y){return y.s<x.s;}) && l.some(function(y){return y.s>x.s;})) add('warn',x.a.name+' في وسط الضلع يقطع الرخامة، والأفضل أن يكون في الطرف',x.id); }
    if(x.m.a==='sink' && (x.m.x||[]).some(function(c){return ['t_micro','t_coffee','t_kettle','t_toaster','t_mixer','t_air'].indexOf(c)>=0;})) add('warn','جهاز كهربائي على المغسلة: انقله إلى خزانة أخرى',x.id);
  });
  if(d.shape!=='I' && !items.some(function(x){return x.r==='A'&&x.i===0&&x.a.where==='corner';})) add('warn','لا توجد خزانة زاوية: الزاوية غير مستغلّة أو تتعارض الخزائن فيها');
  /* 2026-12-21 (حمدي): باب الزاوية لازم يبلش بعد وش كباين الضلع (60 سم)، وإلا بيخبط فيها وما بيفتح */
  items.forEach(function(x){ if(x.a.where!=='corner'||x.m.ng||x.r!=='A') return;
    var atStart=x.i===0 && d.shape!=='I', atEnd=d.shape==='U' && x.i===d.base.A.length-1;
    if(atStart && footprint(x.m)-45<SIDE_START-0.01) add('bad','باب الزاوية يبدأ خلف خزائن الضلع ('+Math.round((SIDE_START-(footprint(x.m)-45))*10)/10+' سم): لن يفتح وسيصطدم بها. اجعل الزاوية 90',x.id);
    if(atEnd && d.A-(x.s+45)<SIDE_START-0.01) add('bad','باب الزاوية يبدأ خلف خزائن الضلع الثالث: لن يفتح. اجعل الزاوية 90',x.id); });
  /* الدرف المفردة: ما بتفتح عالحيط أو الشباك، والدرفة جنب الزاوية بتفتح لبعيد عنها */
  runs(d).forEach(function(r){ ['up','base'].forEach(function(lvl){ (d[lvl][r]||[]).forEach(function(m,i){ if(!single(m)||(m.h!=='S'&&m.h!=='E')) return;
    var mm=JSON.parse(JSON.stringify(m)); delete mm.h; var dd={shape:d.shape,A:d.A,B:d.B,C:d.C,D:d.D,base:d.base,up:{}}; dd.up=d.up; dd[lvl]=JSON.parse(JSON.stringify(d[lvl])); dd[lvl][r][i]=mm;
    var want=hingeSide(dd,lvl,r,i); if(want!==m.h) add('warn',(lvl==='up'?'درفة علوية':'درفة')+' '+m.w+': مفصلتها في الجهة الخاطئة، تفتح '+(lvl==='up'?'نحو الجدار أو الشباك':'نحو الزاوية')+'. اقلب جهة الفتح',r+':'+lvl+':'+i); }); }); });
  runs(d).forEach(function(r){ (d.up[r]||[]).forEach(function(m,i){ if(loneCornerUp(d,r,i)) add('warn','درفة علوية '+m.w+' منفردة عند الزاوية: إذا فتحت نحو الزاوية اصطدمت بالشباك أو الجدار، وإذا فتحت نحو الجهة الأخرى حجبت الواقف أمامها. اجعلها قلّابة إلى الأعلى',r+':up:'+i); }); });
  /* 2026-12-20: كباين عالحيط المقابل (مطبخ ممر): الممر بين الصفين */
  if(hasD(d) && d.base.D.length && d.base.A.length && cross(0,used(d.base.A),d.D.at,d.D.at+used(d.base.D))>0){ var gw=dWall(d)-2*60; if(gw<90) add('bad','الممر بين الخزائن والجدار المقابل '+Math.round(gw*10)/10+' سم فقط: ضيّق، يلزم 90 على الأقل'); else if(gw<110) add('warn','الممر '+Math.round(gw*10)/10+' سم: مقبول لكنه ضيّق مع باب الفرن وغسالة الصحون'); }
  if(d.shape==='U'){ var pass=d.A-2*60; if(pass<90) add('bad','الممر بين الضلعين '+pass+' سم فقط: ضيّق، يلزم 90 على الأقل'); else if(pass<110) add('warn','الممر '+pass+' سم: مقبول لكنه ضيّق مع باب الفرن وغسالة الصحون'); }
  /* 2026-12-21 (حمدي، أبو محمد): الضلع والصف المقابل بيلتقوا بزاوية جوّا: آخر كبينة عالضلع لازم تبعد 5 سم عن الصف المقابل، وباب زاوية الصف المقابل لازم يكون بالممر مو ورا كباين الضلع */
  if(hasD(d) && d.shape!=='I' && d.D.at<SIDE_START && d.base.D.length){
    var bl=d.base.B||[], bEnd=SIDE_START+used(bl), lim=dWall(d)-60, li=bl.length-1;
    if(li>=1){ if(bEnd>lim+0.01) add('bad','الضلع الثاني متداخل مع الصف المقابل بمقدار '+Math.round((bEnd-lim)*10)/10+' سم: قصّر الضلع','B:base:'+li);
      else if(bl[li].a!=='filler'){ if(lim-bEnd<FILLER-0.01) add('bad','آخر خزانة على الضلع ملاصقة للصف المقابل: يتصادم الدرج مع باب الزاوية. اترك 5 سم فيلر','B:base:'+li);
        else add('bad','بين آخر الضلع والصف المقابل فراغ '+Math.round((lim-bEnd)*10)/10+' سم مكشوف: أغلقه بفيلر زاوية','B:base:'+li); }
      else if(lim-bEnd>0.5) add('bad','بين فيلر الضلع والصف المقابل فراغ '+Math.round((lim-bEnd)*10)/10+' سم مكشوف: كبّر الفيلر حتى وجه الصف المقابل','B:base:'+li); }
    var dFree=runLen(d,'D')-used(d.base.D); if(dFree>=3-0.01 && dFree<=15+0.01) add('warn','آخر الصف المقابل فراغ '+Math.round(dFree*10)/10+' سم ملاصق للجدار: أغلقه بفيلر');
    var c0=d.base.D[0];
    if(BY[c0.a].where==='corner'){ if(d.D.at+footprint(c0)-45<SIDE_START+FILLER-0.01) add('bad','زاوية الجدار المقابل بابها خلف خزائن الضلع: لن تفتح','D:base:0'); }
    else add('bad','أول خزانة على الجدار المقابل خلف خزائن الضلع: لن تفتح. ضع زاوية عمياء','D:base:0');
  }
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
    else if(a.where==='corner' && !m.ng){ if(r==='A' && out.length) out.push(M('udoor',60),M('udoor',45)); else out.push(M('udoor',45),M('udoor',60)); return; }
    else if(style==='401333') t={60:'401331',70:'401332',80:'401333',90:'401334'}[w]||'udoor';
    else if(a.where==='corner') t='udoor';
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
      var free=/^(fridge|fridge2|fridgebi|freezer)$/.test(m.a)&&fridgeW(w)===w;
      if(!free&&a.ws.indexOf(w)<0) errors.push(RN[k]+': '+m.a+' is not made in width '+w+' (allowed '+a.ws.join('/')+')');
      d.base[k].push(M(m.a,free||a.ws.indexOf(w)>=0?w:a.ws[0]));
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
/* ═════ 🧠 المصمم الذكي المجاني (2026-12-17) - بيشتغل جوا الصفحة بلا أي تكلفة:
   بيجرّب آلاف التوزيعات على مقاسات الزبون، وبيعطي كل وحدة علامة حسب قواعد المصممين، وبيرجّع أحسن 3 مختلفين */
var RUNAR={A:'الجدار الأساسي',B:'الجدار الأيسر',C:'الجدار الأيمن',D:'الجدار المقابل'};
var SPLIT=[0,30,45,60,80,90,120,150,180];
function prefs(p){ var o={dish:true, washer:false, tower:false, pantry:true, micro:true, fridge:'std', style:'full'}; for(var k in (p||{})) o[k]=p[k]; if(!STYLES[o.style]) o.style='full'; return o; }
/* مكان نقطة على الأرض (سم): x على طول الحيط الأساسي، y لبعيد عنه */
function xy(d,r,s){ return r==='A'?[s,30]:r==='B'?[30,s]:r==='D'?[s,dWall(d)-30]:[d.A-30,s]; }
function wallPoint(d,o){ var m=o.at+o.w/2; return o.wall==='A'?[m,0]:o.wall==='B'?[0,m]:o.wall==='C'?[d.A,m]:[m,(d.depth||300)]; }
function dist(a,b){ return Math.hypot(a[0]-b[0],a[1]-b[1]); }
function find(d,test){ var out=null; runs(d).forEach(function(r){ var p=runStart(d,r); d.base[r].forEach(function(m){ var w=footprint(m); if(!out&&test(m)) out={m:m, r:r, s:p, e:p+w, p:xy(d,r,p+w/2)}; p+=w; }); }); return out; }
var isCook=function(m){ return m.a==='oven'||m.a==='hob'||m.a==='range'; };
var isFridge=function(m){ return /^(fridge|fridge2|fridgebi|freezer)$/.test(m.a); };
function facts(d){
  var f={sink:find(d,function(m){return m.a==='sink';}), hob:find(d,isCook), fridge:find(d,isFridge)};
  var op=openings(d); f.water=op.filter(function(o){return o.t==='water';})[0]; f.gas=op.filter(function(o){return o.t==='gas';})[0];
  f.window=op.filter(function(o){return o.t==='window'&&o.wall!=='D';})[0];
  if(f.sink&&f.water) f.dw=Math.round(dist(f.sink.p,wallPoint(d,f.water)));
  if(f.hob&&f.gas) f.dg=Math.round(dist(f.hob.p,wallPoint(d,f.gas)));
  if(f.sink&&f.window&&f.window.wall===f.sink.r) f.under=cross(f.sink.s,f.sink.e,f.window.at,f.window.at+f.window.w)>=(f.sink.e-f.sink.s)*0.7;
  if(f.sink&&f.hob) f.prep=Math.round(f.sink.r===f.hob.r ? Math.max(f.sink.s,f.hob.s)-Math.min(f.sink.e,f.hob.e) : dist(f.sink.p,f.hob.p)-60);
  if(f.sink&&f.hob&&f.fridge) f.tri=Math.round(dist(f.sink.p,f.hob.p)+dist(f.sink.p,f.fridge.p)+dist(f.hob.p,f.fridge.p));
  return f;
}
function rate(d,want){
  var f=facts(d), s=want.miss*250;
  check(d).forEach(function(x){ s+=x.sev==='bad'?1000:25; });
  runs(d).forEach(function(r){ var free=runLen(d,r)-used(d.base[r]); if(free>0) s+=free*2; d.base[r].forEach(function(m){ if(m.a!=='filler'){ s+=4; if(m.w<30) s+=10; } }); });
  if(f.prep!==undefined){ s+=f.prep<60?(60-f.prep)*3:0; s+=f.prep>130?(f.prep-130)*0.8:0; }
  if(f.dw!==undefined) s+=f.dw*0.4;
  if(f.dg!==undefined) s+=f.dg*0.3;
  if(f.window&&f.sink){ if(f.under) s-=60; else if(f.window.wall===f.sink.r) s+=15; else s+=30; }
  if(f.tri!==undefined){ s+=f.tri<400?(400-f.tri)*0.5:0; s+=f.tri>800?(f.tri-800)*0.3:0; }
  if(f.hob){ var n=d.base[f.hob.r], i=n.indexOf(f.hob.m), l=n[i-1], rr=n[i+1]; if(!l||l.a==='filler') s+=30; if(!rr||rr.a==='filler') s+=30; }
  return s;
}
function smartTalls(S,o){
  var list=[]; if(o.pantry) list.push(M(S.tall,60)); if(o.tower) list.push(M('tower',60));
  /* 2026-12-20: مقاس براد خاص (متل 92) بيمشي على التصميم */
  var fw=fridgeW(o.fridgeW);
  if(o.fridge!=='none') list.push(o.fridge==='two'?M('fridge2',fw||90):o.fridge==='bi'?M('fridgebi',fw||60):M('fridge',fw||70));
  return list;
}
/* كل التوزيعات الممكنة لمقاس وتفضيلات */
function candidates(cfg,room,o){
  var S=STYLES[o.style], shape=cfg.shape, R=shape==='I'?['A']:shape==='L'?['A','B']:['A','B','C'], out=[];
  var len={A:cfg.a, B:cfg.b-SIDE_START, C:cfg.c-SIDE_START};
  var head={A:[],B:[M('filler',FILLER)],C:[M('filler',FILLER)]}, tailA=[];
  if(shape!=='I') head.A=[M(S.corner,90)];
  if(shape==='U'){ head.C=[M('filler',FILLER)]; if(cfg.a-2*(90+CORNER_GAP)>=60) tailA=[M(S.corner==='101055'?'101056':S.corner==='101081'?'101082':S.corner,90)]; }
  var free={}; R.forEach(function(r){ free[r]=len[r]-used(head[r])-(r==='A'?used(tailA):0); });
  var all=smartTalls(S,o), sets=[all];
  /* إذا ما وسع الكل: بلا مونة، بعدين بلا عمود */
  if(o.pantry) sets.push(smartTalls(S,{pantry:false,tower:o.tower,fridge:o.fridge,fridgeW:o.fridgeW}));
  if(o.tower) sets.push(smartTalls(S,{pantry:false,tower:false,fridge:o.fridge,fridgeW:o.fridgeW}));
  var spots=shape==='I'?[['A','end'],['A','start']]:shape==='L'?[['B','end']].concat(tailA.length?[]:[['A','end']]):[['B','end'],['C','end']];
  sets.forEach(function(T,ti){
    var miss=all.length-T.length, hasTower=T.some(function(m){return m.a==='tower';});
    (T.length?spots:[['A','end']]).forEach(function(sp){
      var tr=sp[0], tw=used(T); if(tw>free[tr]) return;
      var block=sp[1]==='start'?T.slice().reverse():T;
      var sinks=[90,80,60];
      [true,false].forEach(function(withDish){
        if(withDish&&!o.dish) return;
        sinks.forEach(function(sw){ [false,true].forEach(function(dishFirst){
          if(dishFirst&&!withDish) return;
          var wet=[M('sink',sw)]; var ap=[]; if(withDish) ap.push(M('dish',60)); if(o.washer) ap.push(M('washer',60));
          wet=dishFirst?ap.concat(wet):wet.concat(ap);
          var cook=[M(hasTower?'hob':'oven',60)];
          var m2=miss+(o.dish&&!withDish?1:0);
          R.forEach(function(rs){ R.forEach(function(rh){
            var spare=function(r){ return free[r]-(r===tr?tw:0); };
            var need={}; need[rs]=used(wet); need[rh]=(need[rh]||0)+60;
            if(R.some(function(r){ return (need[r]||0)>spare(r)+0.01; })) return;
            var orders=rs===rh?[[wet,cook],[cook,wet]]:[null];
            orders.forEach(function(ord){
              var combos=[];
              if(ord){ var fr=spare(rs)-used(wet)-60; SPLIT.forEach(function(b){ SPLIT.forEach(function(m){ if(b+m<=fr) combos.push([b,m,fr-b-m]); }); }); }
              else SPLIT.forEach(function(a){ SPLIT.forEach(function(c){ if(a<=spare(rs)-used(wet) && c<=spare(rh)-60) combos.push([a,c]); }); });
              combos.forEach(function(k){
                out.push({miss:m2, spec:{o:o,S:S,R:R,head:head,tailA:tailA,free:free,block:block,tr:tr,spot:sp[1],rs:rs,rh:rh,ord:ord,wet:wet,cook:cook,k:k}, cfg:cfg, shape:shape});
              });
            });
          }); });
        }); });
      });
    });
  });
  return out;
}
function copy(l){ return l.map(function(m){ return M(m.a,m.w); }); }
function build(c,room){
  var x=c.spec, S=x.S, d={shape:c.shape, A:c.cfg.a, B:c.cfg.b, C:c.cfg.c, base:{A:[],B:[],C:[]}, up:{A:[],B:[],C:[]}, room:room, style:x.o.style};
  if(room&&room.depth) d.depth=room.depth;
  x.R.forEach(function(r){
    var spare=x.free[r]-(r===x.tr?used(x.block):0), mid=[];
    var fill=function(n){ return n>0?rest(S,n):[]; };
    var pfill=function(n){ if(n<40) return fill(n); var w=[90,80,70,60,50,45,40].filter(function(v){return v<=n;})[0]; return [prep(S,w)].concat(fill(n-w)); };
    if(x.ord && r===x.rs){ mid=fill(x.k[0]).concat(copy(x.ord[0]),pfill(x.k[1]),copy(x.ord[1]),fill(x.k[2])); }
    else if(!x.ord && r===x.rs){ mid=pfill(x.k[0]).concat(copy(x.wet),fill(spare-used(x.wet)-x.k[0])); }
    else if(!x.ord && r===x.rh){ mid=pfill(x.k[1]).concat(copy(x.cook),fill(spare-60-x.k[1])); }
    else mid=fill(spare);
    var t=r===x.tr?copy(x.block):[];
    d.base[r]=copy(x.head[r]).concat(x.spot==='start'?t.concat(mid):mid.concat(t), r==='A'?copy(x.tailA):[]);
    d.up[r]=uppersFor(d,r,S.upper);
  });
  if(x.o.micro && !x.block.some(function(m){return m.a==='tower';})){ var done=false; x.R.forEach(function(r){ d.up[r].forEach(function(m,i){ if(!done && m.w===60 && (m.a==='udoor'||m.a==='401331')){ d.up[r][i]=M('micro',60); done=true; } }); }); }
  return applyRoom(d);
}
function whyOf(d,o,miss){
  var f=facts(d), w=[];
  if(f.sink){ var t='المغسلة على '+RUNAR[f.sink.r]; if(f.under) t+=' تحت الشباك (إضاءة طبيعية)'; if(f.dw!==undefined) t+=f.dw<=100?'، وقريبة من نقطة المياه':'، وبعيدة '+f.dw+' سم عن نقطة المياه (تحتاج إلى تمديد)'; w.push(t+'.'); }
  if(f.hob){ var g='الموقد على '+RUNAR[f.hob.r]; if(f.dg!==undefined) g+=f.dg<=120?'، قريب من نقطة الغاز':'، بعيد '+f.dg+' سم عن نقطة الغاز'; w.push(g+'.'); }
  if(f.prep!==undefined) w.push('مساحة التحضير بين المغسلة والموقد '+f.prep+' سم'+(f.prep>=60?' (مريحة).':' (ضيّقة قليلاً).'));
  if(f.fridge) w.push('البراد في طرف '+RUNAR[f.fridge.r]+' حتى لا يقطع الرخامة.');
  if(f.tri) w.push('مجموع المسافة بين البراد والمغسلة والموقد '+(Math.round(f.tri/10)/10)+' متر'+(f.tri>=400&&f.tri<=800?' (ممتاز).':f.tri<400?' (متقاربة).':' (طويلة قليلاً).'));
  if(find(d,function(m){return m.a==='dish';})) w.push('غسالة الصحون ملاصقة للمغسلة.');
  var gone=[]; if(o.dish&&!find(d,function(m){return m.a==='dish';})) gone.push('غسالة الصحون'); if(o.pantry&&!find(d,function(m){return m.a===STYLES[o.style].tall;})) gone.push('خزانة المونة'); if(o.tower&&!find(d,function(m){return m.a==='tower';})) gone.push('عمود الفرن'); if(o.fridge!=='none'&&!f.fridge) gone.push('البراد');
  if(gone.length) w.push('⚠️ لم يتّسع المكان لـ: '+gone.join('، ')+'.');
  return w;
}
function smartOptions(cfg,room,p){
  var o=prefs(p), c=fitCfg(cfg,room), list=candidates(c,room,o);
  if(!list.length){ var d=generate(c,o.style); d.room=room; d.style=o.style; applyRoom(d); return [{design:d, why:['المساحة صغيرة بالنسبة إلى الطلبات، وهذا تقسيم مبسّط: راجع الملاحظات في فحص التصميم.']}]; }
  var scored=list.map(function(k){ var d=build(k,room); return {d:d, s:rate(d,k), miss:k.miss}; }).sort(function(a,b){ return a.s-b.s; });
  /* 3 خيارات مختلفين فعلاً: مكان المغسلة أو الغاز أو البراد أو ترتيبهم */
  function sig(d){ var f=facts(d); function z(x){ return x?x.r+Math.round(x.s/70):'-'; } return [z(f.sink),z(f.hob),z(f.fridge)]; }
  var picked=[];
  scored.some(function(x){
    var g=sig(x.d); if(picked.every(function(q){ return q.g.filter(function(v,i){return v!==g[i];}).length>=(picked.length?1:0); }) && (!picked.length || x.s<picked[0].x.s+600)) picked.push({g:g, x:x});
    return picked.length>=3;
  });
  return picked.map(function(q){ var bin=o.style!=='eco'&&addBin(q.x.d); return {design:q.x.d, why:whyOf(q.x.d,o,q.x.miss).concat(bin?['سلة قمامة منزلقة بجانب المغسلة (للتقشير والتخلص من البقايا في المكان نفسه).']:[]), score:Math.round(q.x.s)}; });
}
/* 2026-12-21: سلة قمامة سحب لزق المغسلة إذا ما في وحدة: بتاخد مكان الكبينة الجنب (40/45/60)، أو بتنقسم كبينة 80/90 لسلة 40/45 وبول أوت */
function addBin(d){
  var all=[]; runs(d).forEach(function(r){ all=all.concat(d.base[r]); }); if(all.some(function(m){ return BY[m.a].anim==='waste'; })) return false;
  var f=find(d,function(m){ return m.a==='sink'; }); if(!f) return false;
  var l=d.base[f.r], i=l.indexOf(f.m), ok=function(m){ return m && ['drawers','door'].indexOf(m.a)>=0 || (m && ['magic','pull','wire','plates'].indexOf(BY[m.a].anim)>=0 && m.w>=40); };
  var sides=[i-1,i+1].filter(function(j){ return ok(l[j]); });
  /* إذا الجلاية لزق المغسلة، السلة بتيجي بعدها */
  [-1,1].forEach(function(s2){ if(l[i+s2]&&l[i+s2].a==='dish'&&ok(l[i+2*s2])) sides.push(i+2*s2); });
  for(var k=0;k<sides.length;k++){ var j=sides[k], m=l[j];
    if(m.w===40||m.w===45){ l[j]=M('420-20H',m.w); return true; }
    if(m.w===60){ l[j]=M('307013',60); return true; }
    if(m.w===80||m.w===90){ var bw=m.w===90?45:40, bin=M('420-20H',bw), rest2=M('drawers',m.w-bw); l.splice.apply(l,[j,1].concat(j<i?[rest2,bin]:[bin,rest2])); return true; }
  }
  /* 2026-12-21: المغسلة بأول الضلع لزق الزاوية: السلة بأول كبينة بعد الزاوية عالحيط الأساسي */
  if(f.r==='B' && l.slice(0,i).every(function(m){ return m.a==='filler'; }) && d.base.A[0] && BY[d.base.A[0].a].where==='corner'){ var n=d.base.A[1];
    if(n && ok(n)){ if(n.w===40||n.w===45){ d.base.A[1]=M('420-20H',n.w); return true; } if(n.w===60){ d.base.A[1]=M('307013',60); return true; }
      if(n.w===80||n.w===90){ var bw2=n.w===90?45:40; d.base.A.splice(1,1,M('420-20H',bw2),M('drawers',n.w-bw2)); return true; } } }
  return false;
}
/* 2026-12-21 (حمدي، أبو محمد اليمامة): صف علوي تاني لعند السقف (متل الفيديو يلي بعته الزبون): فوق كل خزانة علوية وفوق البراد والعمود،
   مو فوق الشباك ولا فوق شفاط المدخنة ولا الرفوف المفتوحة. الارتفاع النهائي حسب السقف بعد القياس */
var TIER_H=[30,35,40,45];
function tierH(d){ var v=Number(d&&d.top2); return TIER_H.indexOf(v)>=0?v:0; }
function tier(d,r){ var up=(d&&d.up&&d.up[r])||[], base=(d&&d.base&&d.base[r])||[]; if(!tierH(d)) return up.map(function(){ return false; });
  var p0=runStart(d,r), tall=[], p=p0; base.forEach(function(m){ var w=footprint(m); if(BY[m.a]&&BY[m.a].where==='tall') tall.push([p,p+w]); p+=w; });
  p=p0; var f=up.map(function(m){ var w=footprint(m), s=p; p+=w; if(m.a==='filler') return null; if(m.a==='window'||m.a==='open'||m.a==='hood') return false;
    if(m.a==='gap') return tall.some(function(t){ return cross(s,s+w,t[0],t[1])>1; }); return true; });
  return f.map(function(v,i){ return v===null?!!(f[i-1]||f[i+1]):v; }); }
/* 2026-12-22 (تفاصيل التصنيع): فيلر بين عمودين (متل بين عمود الفرن والبراد) بيطلع لفوق لـ 224 متلهم، والفيلر العلوي يلي فوقه بينشال */
function tallFill(d,r,i){ var l=(d.base&&d.base[r])||[], m=l[i]; if(!m||m.a!=='filler') return false;
  var t=function(x){ return !!x && !!BY[x.a] && BY[x.a].where==='tall'; }, a=l[i-1], b=l[i+1];
  return (t(a)&&t(b)) || (t(a)&&!b) || (!a&&t(b)); }
function upOverTallFill(d,r,i){ var u=(d.up&&d.up[r])||[], m=u[i]; if(!m||m.a!=='filler') return false;
  var p=runStart(d,r); for(var k=0;k<i;k++) p+=footprint(u[k]); var s=p, e=p+footprint(m), q=runStart(d,r), hit=false;
  ((d.base&&d.base[r])||[]).forEach(function(b,j){ var w=footprint(b); if(tallFill(d,r,j) && cross(s,e,q,q+w)>0.5) hit=true; q+=w; }); return hit; }
/* القطع يلي بالصف التاني (لقائمة القطع والرسمة) */
function tierPieces(d){ var out=[]; if(!tierH(d)) return out; runs(d).forEach(function(r){ var f=tier(d,r); (d.up[r]||[]).forEach(function(m,i){ if(f[i]&&m.a!=='filler') out.push({r:r,i:i,w:footprint(m)}); }); }); return out; }
/* درفة زجاج بإطار ألمنيوم (فيترين) للخزانة العلوية بدرفة أو بقلاب لفوق */
function glassOk(m){ return !!m && (m.a==='udoor'||m.a==='flap'); }
/* 2026-12-21 (حمدي): الصف التاني درف بمفصلات عالجنب (القلاب لفوق بيعلق عالسقف وما بتطالو وانت واقف):
   أعرض من 60 = درفتين، والدرفة المفردة مفصلتها من الطرف المفتوح (أول الصف أو جنب شفاط أو شباك) فبتفتح لبرا وما بتسكّر على يلي جنبها */
function tierLeaves(w){ return w>60?2:1; }
function tierHinge(d,r,i){ var f=tier(d,r), l=(d.up&&d.up[r])||[], j, prevT, nextT;
  for(j=i-1;j>=0&&l[j].a==='filler';j--); prevT=j<0?upCornerAt(d,r,'S'):!!f[j];
  for(j=i+1;j<l.length&&l[j].a==='filler';j++); nextT=j>=l.length?upCornerAt(d,r,'E'):!!f[j];
  return !prevT?'S':!nextT?'E':'S'; }
/* 2026-12-21 (حمدي، أبو محمد اليمامة): درفة فوق لحالها عند زاوية ما فيها خزانة فوق (متل يلي يمين المغسلة تحت الشباك):
   إذا فتحت عالزاوية بتجي عالشباك أو الحيط، وإذا فتحت للجهة التانية بتصير حيط قدام يلي واقف بالزاوية. الحل قلاب لفوق */
function loneCornerUp(d,r,i){ var l=(d.up||{})[r]||[], m=l[i]; if(!m||m.a!=='udoor'||!single(m)) return false;
  var sum=function(a){ return a.reduce(function(s,x){ return s+footprint(x); },0); }, isEnd=function(a){ return sum(a)<=10.01 && a.every(function(x){ return x.a==='filler'||x.a==='gap'; }); };
  var atS=(r!=='A'||d.shape!=='I') && isEnd(l.slice(0,i)) && !upCornerAt(d,r,'S'), atE=r==='A' && d.shape==='U' && isEnd(l.slice(i+1)) && !upCornerAt(d,r,'E');
  return atS||atE; }
function fixCornerUp(d){ runs(d).forEach(function(r){ (d.up[r]||[]).forEach(function(m,i){ if(loneCornerUp(d,r,i) && BY.flap.ws.indexOf(m.w)>=0){ var n=M('flap',m.w); if(m.g) n.g=1; d.up[r][i]=n; } }); }); return d; }
function runStart(d,r){ return r==='A'?0:r==='D'?d.D.at:SIDE_START; }
function runLen(d,r){ return r==='D'?d.D.len:(r==='A'?d.A:r==='B'?d.B:d.C)-runStart(d,r); }
function used(list){ return list.reduce(function(s,m){ return s+footprint(m); },0); }
/* 2026-12-20 (حمدي): كباين تحت وفوق عالحيط المقابل للأساسي (مطبخ ممر). D={at: من شمال الحيط الأساسي, len, v: بعده عن الحيط الأساسي} */
function hasD(d){ return !!(d&&d.D&&d.D.len>=30&&d.base&&Array.isArray(d.base.D)&&d.up&&Array.isArray(d.up.D)); }
function dWall(d){ return (d.D&&d.D.v)||d.depth||300; }
/* تعبية الحيط المقابل، 3 طرق (وحدة لكل خيار). الميكرويف بيروح عالعلوي هون إذا ما في واحد بالمطبخ (بعيد عن الغاز وعلى قد الإيد) */
var D_WAYS=['أدراج طبقات مع حامل صحون، وفي الأعلى حامل صحون هيدروليكي','أدراج شبك، وفي الأعلى درفتان ترتفعان','ركن قهوة: رفوف مفتوحة في الأعلى وأدراج في الأسفل','خزانة مونة طويلة سوبر ماركت'];
function fillD(d,style,way,micro){ if(!d.D||!(d.D.len>=30)){ delete d.D; if(d.base) delete d.base.D; if(d.up) delete d.up.D; return d; }
  var S=STYLES[style]||STYLES.full, L=d.D.len, eco=style==='eco', w=(way|0)%3, base, others=[];
  ['A','B','C'].forEach(function(r){ ['base','up'].forEach(function(k){ others=others.concat((d[k]&&d[k][r])||[]); }); });
  var pantry=others.some(function(m){ return BY[m.a].where==='tall' && !isFridge(m) && m.a!=='tower'; });
  var big=function(x){ return eco?M('drawers',x):w===1?M(x===90?'301515':x===80?'301514':x===60?'301004':'drawers',x):x===90?M('303955',90):prep(S,x); };
  /* 2026-12-21 (حمدي، أبو محمد): الصف المقابل بيبلّش ورا كباين الضلع الشمال (L) = زاوية عمياء بأول الصف، بابها لجهة الممر */
  var blind=d.shape!=='I' && d.D.at<SIDE_START && L>=90+30;
  if(blind){ var cid=eco?'cshelf':['101056','101082','101148'][w], R=L-90; base=[M(cid,90,{ng:1})]; if(R>=60){ var b2=big(R>=90?90:R>=80?80:60); base.push(b2); R-=b2.w; } base=base.concat(rest(S,R)); closeB(d,S); }
  else if(w===1 && !pantry && L>=90){ w=3; var tall=eco?M('tshelf',60):M(style==='drawers'?'202256':'205185',60); base=(L-60>=60?[big(L-60>=90?90:L-60>=80?80:60)]:[]); base=base.concat(rest(S,L-60-sum(base)),[tall]); }
  else if(L>=150){ base=[big(90),big(60)].concat(rest(S,L-150)); }
  else base=rest(S,L);
  /* 2026-12-21 (حمدي): الباقي آخر الصف (أقل من 15) لزق الحيط بيبين فراغ: بيتسكّر بفيلر */
  var tail=L-used(base); if(tail>=3-0.01 && tail<=15+0.01) base.push(M('filler',Math.round(tail*10)/10));
  d.base.D=base; d.up.D=[]; d.up.D=uppersFor(d,'D',S.upper);
  var mw=micro!==false && !others.some(function(m){ return m.a==='micro'||m.a==='tower'; });
  d.up.D=d.up.D.map(function(m){ if(m.a==='gap'||m.a==='filler') return m;
    if(mw && m.w===60){ mw=false; return M('micro',60); }
    if(w===2) return M('open',m.w);
    if(w===1 && !eco && BY.bifold.ws.indexOf(m.w)>=0) return M('bifold',m.w);
    return m; });
  d.dWay=w; d.dCorner=blind?base[0].a:''; if(!blind) delete d.dCorner; return d; }
/* وصف الصف المقابل من قطعه الحقيقية (لما يبلّش بزاوية عمياء، الطرق الجاهزة ما بتنطبق حرفياً) */
/* 2026-12-21 (حمدي، أبو محمد): لما الصف المقابل بيبلّش بزاوية عمياء ورا الضلع، الضلع بيوصل لوش الصف المقابل وبيتسكّر بفيلر زاوية (متل المسقط الأصلي)، مو بيوقف قبله ويبين فراغ */
function closeB(d,S){ var bl=d.base&&d.base.B; if(!bl||bl.length<2) return; var lim=dWall(d)-60;
  if(d.B<lim && d.B>=lim-FILLER-0.01) d.B=lim;
  var plain=function(m){ return m && m.a!=='filler' && BY[m.a].where==='base' && !/^(sink|dish|oven|hob|range|washer)$/.test(m.a); };
  if(bl[bl.length-1].a==='filler' && bl.length>1){ var g0=lim-SIDE_START-used(bl); if(Math.abs(g0)<0.05) return; bl.pop(); }
  var gap=lim-SIDE_START-used(bl);
  if(gap<FILLER-0.01){ var j=-1; for(var i=bl.length-1;i>0;i--) if(plain(bl[i])){ j=i; break; }
    if(j>0){ var r0=rest(S,footprint(bl[j])+gap-FILLER); bl.splice.apply(bl,[j,1].concat(r0)); gap=lim-SIDE_START-used(bl); } }
  if(gap<FILLER-0.01) return;
  if(gap>15+0.01){ var r=rest(S,gap-FILLER); r.forEach(function(m){ bl.push(m); }); gap-=sum(r); }
  if(gap>15+0.01){ bl.push(M('filler',10)); gap-=10; }
  bl.push(M('filler',Math.round(gap*10)/10));
  var ub=d.up&&d.up.B; if(ub){ var du=used(bl)-used(ub); if(du>0.01) ub.push(M('gap',Math.round(du*10)/10)); } }
/* الفتحة الصغيرة بين آخر الضلع وكسرة الحيط (ورا فيلر الزاوية): بتنغطى برخامة. [x0,y0,x1,y1] أو null */
function nook(d,segs){ if(!hasD(d) || d.shape==='I' || !(d.D.at<SIDE_START) || !segs) return null; var lim=dWall(d)-60, best=null;
  segs.forEach(function(g){ if(g.k!=='wall' || g.side || g.v0!==g.v1) return; var lo=Math.min(g.u0,g.u1), hi=Math.max(g.u0,g.u1);
    if(lo<1 && Math.abs(hi-d.D.at)<1.5 && g.v0>lim+0.5 && g.v0<lim+60) best=[0,lim,d.D.at,g.v0]; });
  return best; }
function dText(d){ var nm=function(l){ return l.filter(function(m){ return m.a!=='gap'&&m.a!=='filler'; }).map(function(m){ return BY[m.a].name; }).filter(function(x,i,a){ return a.indexOf(x)===i; }).join('، '); };
  var up=nm(d.up.D||[]); return 'الجدار المقابل ('+d.D.len+' سم): '+nm(d.base.D||[])+(up?'، وفي الأعلى: '+up:'')+'.'; }
function runs(d){ var l=d.shape==='I'?['A']:d.shape==='L'?['A','B']:['A','B','C']; if(hasD(d)) l.push('D'); return l; }
/* قائمة القطع. hw = مفصلات/سكك/أرجل (الكمية تقديرية حسب القاعدة العامة) */
function bom(d, opt){
  var q={}, add=function(c,n){ q[c]=(q[c]||0)+n; };
  var hinge=opt.hinge||'813034', side=opt.side||'821054', slide=opt.slide||'811627';
  runs(d).forEach(function(r){
    ['base','up'].forEach(function(k){ d[k][r].forEach(function(m){
      var a=BY[m.a]; if(!a||m.a==='gap') return;
      if(!VIRTUAL[m.a]) add(m.a,1);
      (m.x||[]).forEach(function(c){ if(ADDONS[c]) add(c,1); });
      var leaves=a.where==='corner'?1:m.w>60?2:1; /* الزاوية إلها درفة وحدة 45 */
      if(a.anim==='door' && m.a!=='sink') add(hinge, leaves*(a.where==='tall'?5:2));
      if(m.a==='sink') add(hinge, leaves*2);
      if(['101081','101082','101055','101056','101011','101148','lemans'].indexOf(m.a)>=0) add(hinge,2);
      if(a.anim==='topen'||a.anim==='trot'||a.anim==='tdrawer') add(hinge,5);
      if(m.a==='flap'){ add(hinge,2); add('817111', m.w>60?2:1); }
      if(m.a==='bifold'){ add('817121',1); }
      if(m.a==='drawers'){ add(slide,3); add(side,3); }
      if(m.a==='hob'){ add(slide,2); add(side,2); }
      if(m.a==='cyl'||m.a==='hoodbi') add(hinge,2);
      if(k==='base' && a.where!=='tall' && ['range','dish','washer','minif','filler'].indexOf(m.a)<0) add('26021',4);
      /* 2026-12-22 (تفاصيل التصنيع): عمود الفرن إلو درفتين (4 مفصلات)، والخزاين الطويلة إلها رجول متل السفلي */
      if(m.a==='tower') add(hinge,4);
      if(k==='base' && a.where==='tall' && !/^(fridge|fridge2|freezer)$/.test(m.a)) add('26021',4);
    }); });
  });
  if(d.rail) add('403194',1);
  /* الصف التاني: كل قطعة 40 وأكتر درفة قلاب لفوق (مفصلتين وزند)، الأضيق درفة بمفصلتين، والأعرض من 90 درفتين */
  tierPieces(d).forEach(function(t){ var leaves=tierLeaves(t.w); for(var i=0;i<leaves;i++) add(hinge,2); });
  return q;
}
root.MZK={tallFill:tallFill,upOverTallFill:upOverTallFill,tier:tier,tierLeaves:tierLeaves,tierHinge:tierHinge,loneCornerUp:loneCornerUp,fixCornerUp:fixCornerUp,tierH:tierH,tierPieces:tierPieces,TIER_H:TIER_H,glassOk:glassOk,hingeSide:hingeSide,D_WAYS:D_WAYS, hasD:hasD, dWall:dWall, fillD:fillD, OPK:OPK, opH:opH, opY:opY, opK:opK, fridgeW:fridgeW, freeW:freeW, fromAI:fromAI, smartOptions:smartOptions, facts:facts, smartCatalog:smartCatalog, uppersFor:uppersFor, sheetSVG:sheetSVG,check:check,checkRoom:checkRoom,applyRoom:applyRoom,fitCfg:fitCfg,occupied:occupied,BOARD:BOARD,ACC:ACC,BY:BY,VIRTUAL:VIRTUAL,ADDONS:ADDONS,addonsFor:addonsFor,TOP:TOP,topFor:topFor,APPL:APPL,appliances:appliances,inner:inner,M:M,generate:generate,STYLES:STYLES,
 footprint:footprint,dText:dText,closeB:closeB,nook:nook,used:used,runLen:runLen,runStart:runStart,runs:runs,bom:bom,CORNER_GAP:CORNER_GAP,SIDE_START:SIDE_START};
if(typeof module!=='undefined') module.exports=root.MZK;
})(typeof window!=='undefined'?window:globalThis);
