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
var VIRTUAL={hob:1,range:1,washer:1,minif:1,cyl:1,fridge2:1,fridgebi:1,freezer:1,hoodbi:1,micro:1,open:1,window:1,door:1,drawers:1,sink:1,oven:1,dish:1,cshelf:1,tshelf:1,fridge:1,tower:1,udoor:1,flap:1,bifold:1,hood:1,gap:1};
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
function fill(len, plan){
  var out=[], left=len;
  plan.forEach(function(c){ for(var i=0;i<c.length;i++){ var o=c[i]; if(o[1]<=left+0.01){ out.push(M(o[0],o[1],o[2])); left-=o[1]; break; } } });
  var spare=[['door',90],['door',80],['drawers',60],['door',50],['door',45],['door',40],['door',30],['304099L',20],['304098L',15]];
  for(var j=0;j<spare.length;){ if(spare[j][1]<=left+0.01){ out.push(M(spare[j][0],spare[j][1])); left-=spare[j][1]; } else j++; }
  return out;
}
var STYLES={
 full:{name:'كل الإكسسوارات', corner:'101055', A:[[['sink',90],['sink',80],['sink',60]],[['303572',80],['303575',60],['drawers',45],['drawers',30]],[['304181',15]],[['306271',30],['304099L',20]]], tall:['205185',60], upper:'401333'},
 drawers:{name:'أدراج ومساحة تخزين', corner:'101081', A:[[['sink',80],['sink',60]],[['303955',90],['303954',80],['303575',60],['drawers',45]],[['drawers',60],['drawers',45],['drawers',30]]], tall:['202256',60], upper:'flap'},
 eco:{name:'اقتصادي', corner:'cshelf', A:[[['sink',80],['sink',60]],[['drawers',60],['drawers',45]],[['door',90],['door',60]]], tall:['tshelf',60], upper:'udoor'}
};
function generate(cfg, style){
  var S=STYLES[style], shape=cfg.shape, d={shape:shape, A:cfg.a, B:cfg.b, C:cfg.c, base:{A:[],B:[],C:[]}, up:{A:[],B:[],C:[]}};
  var lenA=cfg.a, left=[];
  if(shape!=='I'){ left.push(M(S.corner,90)); lenA-=90+CORNER_GAP; }
  var right=[];
  if(shape==='U' && cfg.a>=2*(90+CORNER_GAP)){ right.push(M(S.corner==='101055'?'101056':S.corner==='101081'?'101082':S.corner,90)); lenA-=90+CORNER_GAP; }
  var talls=[], room=shape==='U' ? cfg.c-SIDE_START : lenA-180;
  if(cfg.tall!==false){ if(room>=70){ talls.push(M('fridge',70)); room-=70; } if(room>=60) talls.push(M(S.tall[0],S.tall[1])); }
  var tw=talls.reduce(function(s,m){ return s+m.w; },0);
  if(shape!=='U') lenA-=tw;
  var withOven=lenA>=120, main=fill(withOven?lenA-60:lenA, S.A);
  if(withOven) main.splice(Math.min(2,main.length),0,M('oven',60));
  d.base.A = left.concat(main, shape!=='U'?talls:[], right);
  if(shape!=='I') d.base.B = fill(cfg.b-SIDE_START, [[['dish',60],['dish',45]],[['303575',60],['drawers',45]],[['304307',20]],[['drawers',60],['drawers',45]]]);
  if(shape==='U') d.base.C = fill(cfg.c-SIDE_START-tw, [[['drawers',60],['drawers',45]],[['cyl',40]],[['307013',45],['307013',40]]]).concat(talls);
  ['A','B','C'].forEach(function(r){ d.up[r]=uppersFor(d,r,S.upper); });
  var mw=false; runs(d).forEach(function(r){ d.up[r].forEach(function(m,i){ if(!mw && m.w===60 && (m.a==='udoor'||m.a==='401331')){ d.up[r][i]=M('micro',60); mw=true; } }); });
  return d;
}
function uppersFor(d,r,style){
  var out=[];
  d.base[r].forEach(function(m){
    var a=BY[m.a], w=footprint(m), t;
    if(a.where==='tall'){ out.push(M('gap',w)); return; }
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
      if(k==='base' && a.where!=='tall' && ['range','dish','washer','minif'].indexOf(m.a)<0) add('26021',4);
    }); });
  });
  if(d.rail) add('403194',1);
  return q;
}
root.MZK={BOARD:BOARD,ACC:ACC,BY:BY,VIRTUAL:VIRTUAL,ADDONS:ADDONS,addonsFor:addonsFor,TOP:TOP,topFor:topFor,APPL:APPL,appliances:appliances,inner:inner,M:M,generate:generate,STYLES:STYLES,
 footprint:footprint,used:used,runLen:runLen,runStart:runStart,runs:runs,bom:bom,CORNER_GAP:CORNER_GAP,SIDE_START:SIDE_START};
if(typeof module!=='undefined') module.exports=root.MZK;
})(typeof window!=='undefined'?window:globalThis);
