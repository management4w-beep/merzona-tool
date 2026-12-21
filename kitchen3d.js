/* ميرزونا - رسم المطبخ ثلاثي الأبعاد وحركة فتح كل قطعة (three.js r128) */
(function(){
'use strict';
var K=window.MZK, T, scene, cam, ren, ctl, rootG, mods=[], dirty=true, selId=null, outline=null;
var LOOK={door:'alg', color:'anthracite'};
var TOPS={marble:0xcfccc6, black:0x26272a, beige:0xcbb896, wood:0xa9794a, grey:0x8b8d90};
var SPLASH={white:0xf2f0ea, grey:0xa9adb2, black:0x2c2e33, beige:0xd9c7a3, blue:0x7d9bb0};
function glow(c){ var k='g'+c; if(!mat[k]) mat[k]=new T.MeshBasicMaterial({color:c}); return mat[k]; }
var TOPMAT=function(){ return std(TOPS[LOOK.top]||TOPS.marble,0.3,0.15,1); }, APL=function(){ return LOOK.appl==='black'?std(0x1c1d20,0.2,0.7,1):LOOK.appl==='white'?std(0xf1f1ee,0.35,0.1,1):std(0xb9bec4,0.3,0.85,1); };
var BLK=function(){ return std(0x17181a,0.12,0.6,1); };
function cyl(p,r,h,x,y,z,m,r2){ var c=new T.Mesh(new T.CylinderGeometry(r/100,(r2||r)/100,h/100,24),m); c.position.set(x/100,(y+h/2)/100,z/100); c.castShadow=true; p.add(c); return c; }
/* باب بينزل لقدام (فرن / جلاية) */
function drop(g,parts,x,y,w,h,z,face){ var dg=group(g,x,y,z); face(dg); parts.push(function(t){ dg.rotation.x=1.5*ph(t,0,.6); }); return dg; }
function ovenUnit(g,parts,x,y,w,h,z){ box(g,w,h,2,x,y,z-22,DARK()); basket(g,x+3,y+10,z-40,w-6,32,true,0);
  box(g,w,9,3,x,y+h-9,z-2,APL()); for(var i=0;i<3;i++){ var k=cyl(g,1.6,2,x+w*.3+i*w*.2,y+h-5.5,z+1.6,DARK()); k.rotation.x=Math.PI/2; k.position.y=(y+h-4.5)/100; }
  drop(g,parts,x,y,w,h-9,z,function(d){ box(d,w,h-9,2,0,0,-2,APL()); box(d,w-8,h-24,.6,4,6,0,BLK()); box(d,w-14,1.6,2,7,h-15,1,STEEL()); }); }
function microUnit(g,parts,x,y,w,h,z){ box(g,w,h,1,x,y,z-34,DARK()); var pl=cyl(g,w*.25,1,x+w*.4,y+4,z-18,std(0xdfe8ea,.1,.2,.7));
  var dg=group(g,x,0,z); box(dg,w*.76,h,2,0,y,-1,APL()); box(dg,w*.6,h-10,.5,w*.08,y+5,1,BLK()); box(dg,1.4,h-8,2,w*.71,y+4,1.6,STEEL());
  box(g,w*.24,h,2,x+w*.76,y,z-1,BLK()); box(g,w*.14,4,.5,x+w*.81,y+h-9,z+1,glow(0x4fd1c5));
  parts.push(function(t){ dg.rotation.y=-1.7*ph(t,0,.7); }); }
function fridgeDoor(g,parts,x,y,w,h,z,side,m){ var dg=group(g,side<0?x:x+w,0,z), ox=side<0?0:-w;
  box(dg,w-.4,h-.4,5,ox+.2,y+.2,0,m); box(dg,1.6,Math.min(60,h*.6),2.4,side<0?w-6:-w+4.4,y+h/2-Math.min(60,h*.6)/2,5,STEEL());
  for(var i=0;i<Math.floor((h-20)/32);i++) basket(dg,ox+4,y+12+i*32,-10,w-8,9,false,1);
  parts.push(function(t){ dg.rotation.y=(side<0?-1:1)*1.8*ph(t,0,.8); }); }
function inside(g,x,y,w,h,d){ box(g,2,h,d,x,y,0,APL()); box(g,2,h,d,x+w-2,y,0,APL()); box(g,w-4,2,d,x+2,y,0,APL()); box(g,w-4,2,d,x+2,y+h-2,0,APL()); box(g,w-4,h-4,1,x+2,y+2,0,std(0xf4f7f8,.4,.05,1));
  for(var i=1;i<Math.floor(h/28);i++){ var sy=y+i*h/Math.floor(h/28); box(g,w-4,.6,d-12,x+2,sy,2,std(0xbfe3ee,.05,.2,.45)); basket(g,x+4,sy+.6,6,w-8,d-20,false,1); } }
function burners(g,x,w,y,d){ if(LOOK.hob==='electric'){ box(g,w-6,1,48,x+3,y,8,BLK()); [[.3,20],[.7,20],[.3,43],[.7,43]].forEach(function(p){ var r=new T.Mesh(new T.TorusGeometry(.08,.0025,6,30),glow(0xb4432f)); r.rotation.x=Math.PI/2; r.position.set((x+w*p[0])/100,(y+1.2)/100,p[1]/100); g.add(r); }); }
  else { box(g,w-6,.8,48,x+3,y,8,w>70?STEEL():BLK()); var pts=[[.28,20],[.72,20],[.28,43],[.72,43]]; if(w>70) pts.push([.5,32]);
    pts.forEach(function(p){ var cx=x+w*p[0]; cyl(g,4,1.6,cx,y+.8,p[1],DARK()); box(g,15,.9,1,cx-7.5,y+2.8,p[1]-.5,BLK()); box(g,1,.9,15,cx-.5,y+2.8,p[1]-7.5,BLK()); });
    for(var i=0;i<4;i++) cyl(g,1.5,2,x+w*.3+i*w*.13,y+.8,52,STEEL()); } }
/* أغراض على الرخامة */
function counterItems(g,m,w){ var y=H.plinth+H.base+H.top, list=(m.x||[]).filter(function(c){ return K.TOP[c] && c!=='t_filter'; }), n=list.length; if(!n) return;
  var area=m.a==='sink'?[0,w*.2]:[0,w], step=(area[1]-area[0])/n;
  list.forEach(function(c,i){ var cx=area[0]+step*(i+.5), s=Math.min(1,step/(c==='t_micro'?46:22)), h=new T.Group(); h.position.set(cx/100,y/100,.24); h.scale.set(s,s,s); g.add(h);
    if(c==='t_micro'){ box(h,44,26,32,-22,0,-12,APL()); box(h,28,18,.6,-19,4,20,BLK()); box(h,8,18,.6,12,4,20,DARK()); }
    else if(c==='t_coffee'){ box(h,18,30,10,-9,0,-12,BLK()); box(h,18,3,22,-9,0,-2,BLK()); box(h,18,9,22,-9,26,-6,STEEL()); cyl(h,4,8,0,3,8,std(0xf4f4f0,.3,.1,1)); }
    else if(c==='t_kettle'){ cyl(h,7,3,0,0,4,BLK()); cyl(h,5.5,18,0,3,4,STEEL(),7.5); box(h,2,13,3,8,6,2.5,BLK()); }
    else if(c==='t_toaster'){ box(h,22,14,14,-11,1,-3,STEEL()); box(h,16,.6,3,-8,15,0,BLK()); box(h,16,.6,3,-8,15,6,BLK()); }
    else if(c==='t_mixer'){ cyl(h,7,10,0,0,4,BLK(),8); cyl(h,6.5,18,0,10,4,std(0xbfe3ee,.05,.2,.5),4.5); cyl(h,6.8,2,0,28,4,BLK()); }
    else if(c==='t_water'){ box(h,20,24,20,-10,0,-6,std(0xf1f1ee,.35,.1,1)); cyl(h,9,26,0,24,4,std(0x6fb4e8,.1,.1,.55)); box(h,3,3,3,-6,14,14,std(0xc0392b,.4,.1,1)); box(h,3,3,3,3,14,14,std(0x2f62b0,.4,.1,1)); }
    else if(c==='t_air'){ cyl(h,11,24,0,0,3,BLK(),12); box(h,8,3,6,-4,10,13,STEEL()); } }); }
function splash(g,x,w){ box(g,w,H.wallY-(H.plinth+H.base+H.top),.8,x,H.plinth+H.base+H.top,0,std(SPLASH[LOOK.splash]||SPLASH.white,0.15,0.1,1)); }
var COLORS={white:0xe8e6e1, anthracite:0x45494f, black:0x222327, champagne:0xb29a70, oak:0xb98a58, walnut:0x6d4a30};
var H={plinth:10, base:72, top:4, wallY:145, wall:72, wd:35, bd:58, tall:214};
var mat={};
function std(c,r,m,o){ var k=c+'|'+r+'|'+m+'|'+o; if(!mat[k]) mat[k]=new T.MeshStandardMaterial({color:c,roughness:r,metalness:m,transparent:o<1,opacity:o}); return mat[k]; }
var WOOD=function(){return std(0xd9c39c,0.75,0,1);}, STEEL=function(){return std(0xb9bec4,0.3,0.85,1);}, DARK=function(){return std(0x55595f,0.45,0.6,1);};
function box(p,w,h,d,x,y,z,m){ var g=new T.Mesh(new T.BoxGeometry(w/100,h/100,d/100),m); g.position.set((x+w/2)/100,(y+h/2)/100,(z+d/2)/100); g.castShadow=true; g.receiveShadow=true; p.add(g); return g; }
function group(p,x,y,z){ var g=new T.Group(); g.position.set(x/100,y/100,z/100); p.add(g); return g; }
/* درفة: ألمنيوم بزجاج / ألمنيوم مصمت / خشب */
function front(p,x,y,w,h,z){
  var c=COLORS[LOOK.color];
  if(LOOK.door==='wood'){ box(p,w-.3,h-.3,1.8,x+.15,y+.15,z,std(c,0.6,0.05,1)); }
  else { var fm=std(c,0.35,0.75,1), f=Math.min(4.5,w/4);
    box(p,f,h-.3,2,x+.15,y+.15,z,fm); box(p,f,h-.3,2,x+w-f-.15,y+.15,z,fm);
    box(p,w-2*f-.3,f,2,x+f+.15,y+.15,z,fm); box(p,w-2*f-.3,f,2,x+f+.15,y+h-f-.15,z,fm);
    box(p,w-2*f-.3,h-2*f-.3,.5,x+f+.15,y+f+.15,z+.7, LOOK.door==='alg'? std(0x9fc3cc,0.05,0.2,0.28) : std(c,0.3,0.6,1)); }
}
function handleH(p,x,y,w,z){ box(p,Math.min(w*.5,24),1,1.6,x+w/2-Math.min(w*.5,24)/2,y,z+2,STEEL()); }
function carcass(p,w,h,d,y){
  var t=K.BOARD;
  box(p,t,h,d,0,y,0,WOOD()); box(p,t,h,d,w-t,y,0,WOOD()); box(p,w-2*t,t,d,t,y,0,WOOD());
  box(p,w-2*t,t,d,t,y+h-t,0,WOOD()); box(p,w-2*t,h-2*t,.6,t,y+t,.2,WOOD());
}
/* سلة/صينية مع أغراض */
function basket(p,x,y,z,w,d,wire,items){
  var m=wire?STEEL():DARK(), h=7;
  if(wire){ for(var i=0;i<=8;i++) box(p,.4,.4,d,x+i*(w-.4)/8,y,z,m); for(var j=0;j<=1;j++){ box(p,w,.6,.6,x,y+h*j,z,m); box(p,w,.6,.6,x,y+h*j,z+d-.6,m); box(p,.6,.6,d,x,y+h*j,z,m); box(p,.6,.6,d,x+w-.6,y+h*j,z,m);} }
  else { box(p,w,.8,d,x,y,z,m); box(p,w,h*.6,.7,x,y,z,m); box(p,w,h*.6,.7,x,y,z+d-.7,m); box(p,.7,h*.6,d,x,y,z,m); box(p,.7,h*.6,d,x+w-.7,y,z,m); }
  if(items!==0){ var cols=[0xc9a15a,0xd8d8d2,0x8c5b3c,0xaebfc6,0x7d8a5a], n=Math.max(1,Math.floor((w-3)/10)), k=Math.max(1,Math.floor((d-6)/16));
    for(var a=0;a<n;a++) for(var b=0;b<k;b++){ var r=Math.min(3.6,(w-3)/n/2.4), hh=8+((a*3+b*5)%4)*3;
      var cyl=new T.Mesh(new T.CylinderGeometry(r/100,r/100,hh/100,14), std(cols[(a+2*b)%5],0.5,0.1,1)); cyl.position.set((x+1.5+(a+.5)*(w-3)/n)/100,(y+hh/2+1)/100,(z+3+(b+.5)*(d-6)/k)/100); p.add(cyl); } }
}
function plates(p,x,y,z,n){ for(var i=0;i<n;i++){ var c=new T.Mesh(new T.CylinderGeometry(.11,.11,.006,24),std(0xf4f4f0,0.25,0.1,1)); c.rotation.x=Math.PI/2; c.position.set((x)/100,(y+11)/100,(z+i*3)/100); p.add(c);} }
function smooth(t){ return t*t*(3-2*t); }
function ph(t,a,b){ return smooth(Math.max(0,Math.min(1,(t-a)/(b-a)))); }
/* درفة مفصلية. side: -1 المفصلة شمال، 1 يمين */
function hinged(p,parts,x,y,w,h,z,side,ang,t0,t1){
  var g=group(p, side<0?x:x+w, 0, z); front(g, side<0?0:-w, y, w, h, 0);
  box(g,1,Math.min(16,h/3),1.6, side<0?w-5:-w+4, h>100? y+h/2-8 : y+h/2-Math.min(16,h/3)/2, 2, STEEL());
  parts.push(function(t){ g.rotation.y=(side<0?-1:1)*ang*ph(t,t0,t1); }); return g;
}
/* بناء وحدة واحدة بإحداثيات محلية: x على طول الحيط، z من الحيط لقدام */
function build(m,level){
  var a=K.BY[m.a], g=new T.Group(), parts=[], w=m.w, t=K.BOARD;
  var isUp=level==='up', isTall=a.where==='tall';
  var y0=isUp?H.wallY:H.plinth, h=isUp?H.wall:(isTall?H.tall:H.base), d=isUp?H.wd:H.bd, iw=w-2*t, z=d;
  var mirror=/R$/.test(m.a)||['101082','101056','304182','304184'].indexOf(m.a)>=0;
  if(a.where==='corner'){ var gp=m.ng?0:K.CORNER_GAP; splash(g,0,w+gp); var gx=m.flip?w:0, cx=m.flip||m.ng?0:K.CORNER_GAP; if(gp){ box(g,gp,h,1.8,gx,y0,d-1.8,WOOD()); box(g,gp,H.top,d+3,gx,H.plinth+H.base,0,TOPMAT()); }
    var c=new T.Group(); c.position.x=cx/100; g.add(c); corner(m,a,c,parts,w,h,d,y0); deco(m,c,w,y0,h,d); return {g:g,parts:parts}; }
  var done={g:g,parts:parts};
  if(!isUp && !isTall) splash(g,0,w);
  if(m.a==='filler' && isUp){ box(g,w,H.wall,1.8,0,y0,d-1,std(COLORS[LOOK.color],.45,.4,1)); return done; }
  if(m.a==='filler'){ box(g,w,H.plinth+H.base,1.8,0,0,d-1,std(COLORS[LOOK.color],.45,.4,1)); box(g,w,H.top,d+3,0,H.plinth+H.base,0,TOPMAT()); return done; }
  if(m.a==='gap') return done;
  if(m.a==='fridge'||m.a==='fridge2'||m.a==='freezer'){ var fm=APL(), fh=186; inside(g,2,3,w-4,fh,d-6);
    if(m.a==='fridge2'){ fridgeDoor(g,parts,2,3,(w-4)*.42,fh,d-6,-1,fm); fridgeDoor(g,parts,2+(w-4)*.42,3,(w-4)*.58,fh,d-6,1,fm); }
    else if(m.a==='freezer') fridgeDoor(g,parts,2,3,w-4,fh,d-6,-1,fm);
    else { fridgeDoor(g,parts,2,3,w-4,122,d-6,-1,fm); fridgeDoor(g,parts,2,125,w-4,64,d-6,-1,fm); }
    carcass(g,w,H.plinth+H.tall-195,d,195); front(g,0,195,w,H.plinth+H.tall-195,d); return done; }
  if(m.a==='range'){ var top=H.plinth+H.base; box(g,w,8,d-6,0,0,0,DARK()); box(g,.8,top-8,d,0,8,0,APL()); box(g,.8,top-8,d,w-.8,8,0,APL()); box(g,w,3,d,0,top,0,APL()); box(g,w,12,4,0,top+3,0,APL());
    ovenUnit(g,parts,1,24,w-2,top-24,d); box(g,w-2,15,2,1,8,d-2,APL()); burners(g,0,w,top+3,d); return done; }
  if(m.a==='hood'){ box(g,w-2,9,d+10,1,y0,0,APL()); box(g,22,H.wall-9,20,w/2-11,y0+9,0,APL()); box(g,w-12,.4,30,6,y0-.4,8,glow(0xfff3c4)); return done; }
  if(m.a==='window'){ var am=std(COLORS[LOOK.color],.35,.75,1); box(g,w-10,H.wall-4,1,5,y0+2,0,glow(0xbfe0f5)); [5,w/2-2,w-9].forEach(function(x){ box(g,4,H.wall-4,3,x,y0+2,0,am); }); [y0+2,y0+H.wall-6].forEach(function(y){ box(g,w-10,4,3,5,y,0,am); }); return done; }
  if(isUp && LOOK.led) box(g,w-4,.6,2,2,y0-.6,d-8,glow(0xfff1b8));
  if(m.a==='open'){ for(var os=0;os<3;os++){ box(g,w,2,24,0,y0+os*30,0,WOOD()); basket(g,3,y0+os*30+2,3,w-6,18,false,1); } return done; }
  if(!isUp) box(g,w,H.plinth,d-6,0,0,0,std(0x2b2d31,0.6,0.3,1));
  if(['dish','washer','fridge'].indexOf(a.anim)<0||m.a==='fridgebi') carcass(g,w,h,d,y0);
  var an=a.anim, two=w>60;
  function doors(ang){ if(two){ hinged(g,parts,0,y0,w/2,h,z,-1,ang,0,.8); hinged(g,parts,w/2,y0,w/2,h,z,1,ang,0,.8);} else hinged(g,parts,0,y0,w,h,z,mirror?1:-1,ang,0,.8); }
  function slider(){ var s=new T.Group(); g.add(s); return s; }
  if(m.a==='oven'){ ovenUnit(g,parts,2,y0+12,w-4,h-12,d); front(g,0,y0,w,12,z); }
  else if(m.a==='tower'){ front(g,0,y0,w,75,z); box(g,w-4,1.8,d-4,2,85,2,WOOD()); ovenUnit(g,parts,2,87,w-4,56,d); microUnit(g,parts,2,145,w-4,36,d); front(g,0,183,w,H.plinth+H.tall-183,z); }
  else if(m.a==='dish'){ box(g,.8,h,d-2,0,y0,0,STEEL()); box(g,.8,h,d-2,w-.8,y0,0,STEEL()); box(g,w-1.6,h,1,.8,y0,0,DARK());
    for(var dr=0;dr<2;dr++){ (function(dr){ var rk=new T.Group(); g.add(rk); basket(rk,3,y0+14+dr*30,6,w-6,d-12,true,0); plates(rk,w*.35,y0+14+dr*30,16,9); plates(rk,w*.68,y0+14+dr*30,16,9); parts.push(function(t){ rk.position.z=ph(t,.55+dr*.1,.9+dr*.1)*(d-14)/100; }); })(dr); }
    drop(g,parts,0,y0,w,h,d,function(dg){ front(dg,0,0,w,h,0); box(dg,w-2,h-2,1,1,1,-1,STEEL()); handleH(dg,0,h-7,w,0); }); }
  else if(an==='washer'){ box(g,w-1,h-1,d-6,.5,y0,0,APL()); box(g,w-6,10,.5,3,y0+h-14,d-6,DARK()); var drum=cyl(g,19,3,w/2,y0+30,d-5,DARK()); drum.rotation.x=Math.PI/2; drum.position.y=(y0+32)/100;
    var wd=group(g,w/2-21,0,d-3), ring=new T.Mesh(new T.TorusGeometry(.18,.03,10,32),STEEL()); ring.position.set(.21,(y0+32)/100,0); wd.add(ring); var gl=cyl(wd,15,1,21,y0+31.5,0,std(0x9fc3cc,.05,.2,.45)); gl.rotation.x=Math.PI/2; parts.push(function(t){ wd.rotation.y=-1.9*ph(t,0,1); }); }
  else if(m.a==='minif'){ inside(g,1,y0,w-2,h,d-6); fridgeDoor(g,parts,1,y0,w-2,h,d-6,-1,APL()); }
  else if(m.a==='fridgebi'){ inside(g,2,y0+2,w-4,h-4,d-4); hinged(g,parts,0,y0,w,125,z,-1,1.8,0,.8); hinged(g,parts,0,y0+125,w,h-125,z,-1,1.8,0,.8); }
  else if(m.a==='micro'){ box(g,iw,1.6,d-2,t,y0+32,0,WOOD()); microUnit(g,parts,t,y0+t,iw,32-t,d); front(g,0,y0+34,w,h-34,z); }
  else if(m.a==='hoodbi'){ box(g,w-4,8,d-6,2,y0,2,APL()); var vz=new T.Group(); g.add(vz); box(vz,w-4,2,d-6,2,y0-1,3,APL()); box(vz,w-4,3,1,2,y0-2,d-3,STEEL()); box(vz,w-14,.4,8,7,y0-1.4,d-16,glow(0xfff3c4)); front(g,0,y0+9,w,h-9,z); parts.push(function(t){ vz.position.z=ph(t,0,1)*16/100; }); }
  else if(m.a==='cyl'){ cyl(g,15,38,w/2,y0+t,d/2,std(0x9aa0a6,.4,.6,1)); cyl(g,8,6,w/2,y0+t+38,d/2,std(0x9aa0a6,.4,.6,1),15); cyl(g,3,6,w/2,y0+t+44,d/2,STEEL()); box(g,iw-8,1,1,t+4,y0+h-10,d-4,DARK()); doors(1.75); }
  else if(m.a==='hob'){ for(var hk=0;hk<2;hk++){ (function(hk){ var s=slider(), dh=(h-10)/2, y=y0+hk*dh; front(s,0,y,w,dh,z); handleH(s,0,y+dh-6,w,z); basket(s,t+1,y+3,6,iw-2,d-10,false,1); parts.push(function(t){ s.position.z=ph(t,(1-hk)*.2,(1-hk)*.2+.6)*(d-12)/100; }); })(hk); } box(g,w,10,1.8,0,y0+h-10,d,std(COLORS[LOOK.color],.4,.5,1)); }
  else if(an==='door'){ for(var i=1;i<(isTall?5:2);i++) box(g,iw,1.6,d-6,t,y0+i*h/(isTall?5:2),2,WOOD()); if(m.a==='sink'){ box(g,8,30,8,w/2-4,y0+h-32,20,std(0xe0e0dc,0.5,0.1,1)); } doors(1.75); }
  else if(an==='drawers'||an==='magic'||an==='plates'||an==='wire'){
    var n=an==='drawers'?3:2, dh=h/n;
    for(var k=0;k<n;k++){ (function(k){ var s=slider(), y=y0+k*dh, top=k===n-1;
      front(s,0,y,w,dh,z); handleH(s,0,y+dh-6,w,z);
      var bx=t+1, bw=iw-2, bd=d-8;
      if(an==='drawers'){ box(s,bw,1,bd,bx,y+3,6,WOOD()); box(s,1.2,10+k*0,bd,bx,y+3,6,DARK()); box(s,1.2,10,bd,bx+bw-1.2,y+3,6,DARK()); box(s,bw,10,1.2,bx,y+3,6,DARK()); }
      else if(an==='wire'){ basket(s,bx,y+4,6,bw,bd,true,0); plates(s,bx+bw/4,y+4,14,9); plates(s,bx+bw*.72,y+4,14,9); }
      else if(an==='plates'){ basket(s,bx,y+3,6,bw,bd,false,0); plates(s,bx+bw*.3,y+3,12,11); basket(s,bx+bw*.58,y+4,8,bw*.4,bd-4,false,1); }
      else { basket(s,bx,y+3,6,bw,bd,false,1); if(top){ var tr=new T.Group(); s.add(tr); basket(tr,bx+2,y+16,6,bw-4,bd*.55,false,0); parts.push(function(t){ tr.position.z=-ph(t,.65,1)*bd*.42/100; }); } }
      parts.push(function(t){ s.position.z=ph(t,(n-1-k)*.12,(n-1-k)*.12+.6)*(d-10)/100; });
    })(k); }
  }
  else if(an==='flip'){ var s=slider(); front(s,0,y0+h-30,w,30,z); handleH(s,0,y0+h-6,w,z); basket(s,t+1,y0+h-27,6,iw-2,d-8,false,0);
    var lid=group(s,0,y0+h-12,8); box(lid,iw-6,1,(d-10)*.55,t+3,0,0,STEEL()); box(lid,iw-10,3,8,t+5,1,6,DARK());
    parts.push(function(t){ s.position.z=ph(t,0,.6)*(d-10)/100; lid.rotation.x=-1.25*ph(t,.6,1); }); front(g,0,y0,w,h-30,z); }
  else if(an==='pull'||an==='waste'){ var s2=slider(); front(s2,0,y0,w,h,z); handleH(s2,0,y0+h-7,w,z); var bw2=iw-1.5;
    if(an==='pull'){ var lv=w>=30?3:2; for(var q=0;q<lv;q++) basket(s2,t+.7,y0+5+q*(h-14)/lv,6,bw2,d-9,/^30409|^306304/.test(m.a),1); box(s2,1,h-10,1.5,t+.7,y0+5,d-4,STEEL()); box(s2,1,h-10,1.5,t+.7,y0+5,6,STEEL()); }
    else { var two2=!/^300/.test(m.a); for(var u=0;u<(two2?2:1);u++){ box(s2,bw2,h*.62,two2?(d-12)/2:d-12,t+.7,y0+6,6+u*(d-10)/2, std(/^300|^450/.test(m.a)?(u?0x2f62b0:0xeeeeea):0x3a3d42,0.55,0.1,1)); } }
    parts.push(function(t){ s2.position.z=ph(t,0,1)*(d-9)/100; }); }
  else if(an==='tpull'){ var s3=slider(); front(s3,0,y0,w,h,z); box(s3,1.6,60,1.8,w/2-.8,y0+h/2-30,d+2,STEEL());
    for(var r=0;r<5;r++) basket(s3,t+.7,y0+8+r*39,5,iw-1.4,d-8,false,1); box(s3,1.2,h-12,1.2,w/2-.6,y0+5,6,STEEL()); box(s3,1.2,h-12,1.2,w/2-.6,y0+5,d-5,STEEL());
    parts.push(function(t){ s3.position.z=ph(t,0,1)*(d-8)/100; }); }
  else if(an==='topen'){ var dg=hinged(g,parts,0,y0,w,h,z,-1,1.92,0,.55), inr=slider();
    for(var r2=0;r2<6;r2++){ basket(dg,3,y0+10+r2*32,-13,w-7,11,m.a==='202003',1); basket(inr,t+1,y0+10+r2*32,8,iw-2,24,m.a==='202003',1); }
    parts.push(function(t){ inr.position.z=ph(t,.45,1)*18/100; }); }
  else if(an==='trot'){ hinged(g,parts,0,y0,w,h,z,-1,1.83,0,.45); var col=group(g,w/2,0,d/2), slide=col.position.z;
    for(var r3=0;r3<5;r3++){ var tr3=group(col,-iw/2+3,0,-20); basket(tr3,0,y0+10+r3*39,0,iw-6,38,false,1); }
    parts.push(function(t){ col.position.z=slide+ph(t,.4,.7)*.36; col.rotation.y=-Math.PI*.55*ph(t,.7,1); }); }
  else if(an==='tdrawer'){ hinged(g,parts,0,y0,w,h,z,-1,1.92,0,.4);
    for(var r4=0;r4<5;r4++){ (function(r4){ var s4=slider(); basket(s4,t+1,y0+12+r4*38,5,iw-2,d-9,false,1); parts.push(function(t){ s4.position.z=ph(t,.4+r4*.08,.75+r4*.06)*(d-18)/100; }); })(r4); } }
  else if(an==='flap'){ var fg=group(g,0,y0+h,d); front(fg,0,-h,w,h,0); handleH(fg,0,-h+3,w,0); box(g,iw,1.6,d-4,t,y0+h/2,2,WOOD());
    var arm=group(g,t+.5,y0+h-22,d-14); box(arm,1,1.4,20,0,0,0,STEEL());
    parts.push(function(t){ fg.rotation.x=-1.75*ph(t,0,1); arm.rotation.x=-.75*ph(t,0,1); }); }
  else if(an==='bifold'){ var up=group(g,0,y0+h,d); front(up,0,-h/2,w,h/2,0); var low=group(up,0,-h/2,2); front(low,0,-h/2,w,h/2,-2); handleH(low,0,-h/2+3,w,-2);
    box(g,iw,1.6,d-4,t,y0+h/2,2,WOOD()); parts.push(function(t){ var k=ph(t,0,1); up.rotation.x=-1.45*k; low.rotation.x=2.6*k; }); }
  else if(an==='rack'){ var rg=group(g,0,y0+h,d); front(rg,0,-h,w,h,0); handleH(rg,0,-h+3,w,0);
    for(var v=0;v<2;v++){ basket(g,t+.8,y0+6+v*28,4,iw-1.6,d-9,true,0); for(var p2=0;p2<Math.floor((iw-8)/4.5);p2++){ var pl=new T.Mesh(new T.CylinderGeometry(v?.1:.07,v?.1:.07,.005,20),std(0xf4f4f0,.25,.1,1)); pl.rotation.z=Math.PI/2; pl.position.set((t+5+p2*4.5)/100,(y0+6+v*28+(v?11:8))/100,(d/2)/100); g.add(pl); } }
    parts.push(function(t){ rg.rotation.x=-1.75*ph(t,0,1); }); }
  else if(an==='lift'||an==='elift'){
    if(an==='lift'){ var lg=group(g,0,y0+h,d); front(lg,0,-h,w,h,0); handleH(lg,0,-h+3,w,0); parts.push(function(t){ lg.rotation.x=-1.9*ph(t,0,.3); }); }
    else front(g,0,y0+h*.86,w,h*.14,z);
    var car=slider(); for(var v2=0;v2<2;v2++) basket(car,t+1.2,y0+5+v2*27,3,iw-2.4,d-8,/^4013[3]|^40147/.test(m.a),!/^4013[3]|^40147/.test(m.a));
    if(/^4013[3]|^40147/.test(m.a)) for(var v3=0;v3<2;v3++) plates(car,w/2,y0+5+v3*27,8,8);
    box(car,1,56,2,t+.3,y0+5,d/2,DARK()); box(car,1,56,2,w-t-1.3,y0+5,d/2,DARK()); box(car,iw*.5,1.4,1.4,w/2-iw*.25,y0+4,d-3,STEEL());
    if(an==='lift') parts.push(function(t){ var k=ph(t,.3,1); car.position.set(0,-k*.40+Math.sin(k*Math.PI)*.04,(Math.min(1,k*1.8))*.30); });
    else parts.push(function(t){ car.position.y=-ph(t,0,1)*.50; }); }
  deco(m,g,w,y0,h,d);
  return {g:g,parts:parts};
}
/* رخامة + مغسلة + غاز */
function deco(m,g,w,y0,h,d){
  var a=K.BY[m.a]; if(a.where!=='base'&&a.where!=='corner') return;
  var y=H.plinth+H.base; box(g,w,H.top,d+3,0,y,0,TOPMAT());
  if(m.a==='sink'){ box(g,w*.6,.6,38,w*.2,y+H.top,12,STEEL()); if(LOOK.sink==='double'){ box(g,w*.25,.3,30,w*.23,y+H.top+.5,16,DARK()); box(g,w*.25,.3,30,w*.52,y+H.top+.5,16,DARK()); } else box(g,w*.5,.3,30,w*.25,y+H.top+.5,16,DARK()); if((m.x||[]).indexOf('t_filter')>=0){ [0,1,2].forEach(function(i){ cyl(g,3.5,26,w*.2+i*8,H.plinth+4,18,std(0xe8f1f5,.3,.1,1)); }); } box(g,2.4,22,2.4,w/2-1.2,y+H.top,6,STEEL()); box(g,2.4,2.4,14,w/2-1.2,y+H.top+20,6,STEEL()); }
  if(m.a==='oven'||m.a==='hob') burners(g,0,w,y+H.top,d);
  counterItems(g,m,w);
}
/* الزاوية العمياء: الدرفة 45 سم على اليمين (أو الشمال بالضلع C)، والباقي ورا الضلع التاني */
function corner(m,a,g,parts,w,h,d,y0){
  var t=K.BOARD, flip=!!m.flip, dw=45, dx=flip?0:w-dw, bx=flip?dw:0;
  box(g,w,H.plinth,d-6,0,0,0,std(0x2b2d31,0.6,0.3,1)); carcass(g,w,h,d,y0);
  box(g,w-dw,h,1.8,bx,y0,d-1.8,WOOD());
  hinged(g,parts,dx,y0,dw,h,d,flip?-1:1,1.75,0,.35);
  var sg=flip?1:-1, tw=dw-5, rows=[y0+6,y0+38];
  if(a.anim==='door'){ box(g,w-2*t,1.6,d-6,t,y0+h/2,2,WOOD()); return; }
  rows.forEach(function(y,i){
    var dl=i*.06;
    if(a.anim==='swing'){ var piv=group(g,flip?dw-2:w-dw+2,0,d-7); var tr=new T.Group(); piv.add(tr); basket(tr,flip?-34:-2,y,-44,36,40,false,1);
      parts.push(function(t){ var k=ph(t,.3+dl,.95+dl); piv.rotation.y=-sg*1.15*k; piv.position.z=(d-7+k*12)/100; piv.position.x=((flip?dw-2:w-dw+2)-sg*k*14)/100; }); }
    else if(a.anim==='showhand'){ var s=new T.Group(); g.add(s); basket(s,dx+2.5,y,5,tw,d-10,false,1); var back=new T.Group(); g.add(back); basket(back,flip?dw+2:w-dw-tw-2,y,5,tw,d-10,false,1);
      parts.push(function(t){ s.position.z=ph(t,.3+dl,.62+dl)*(d-4)/100; back.position.x=-sg*ph(t,.6,.78)*(tw+2)/100*1; back.position.z=ph(t,.76+dl,1)*(d-4)/100; }); }
    else { var fr=new T.Group(); g.add(fr); basket(fr,dx+2.5,y,8,tw,d-14,a.id==='101011',1); var bk=new T.Group(); g.add(bk); basket(bk,flip?dw+3:w-dw-tw-3,y,6,tw,d-12,a.id==='101011',1);
      parts.push(function(t){ fr.position.z=ph(t,.3+dl,.65+dl)*(d-6)/100; bk.position.x=-sg*ph(t,.62,1)*(tw+3)/100; }); }
  });
}
/* 2026-12-20 (حمدي): الشباك والباب بطولهم ونوعهم (سحاب، مفصلي، قلاب، ثابت / مفصلي، سحاب، فتحة بلا باب) */
function opening(o,w){
  var h=new T.Group(), y=K.opY(o), ht=K.opH(o), k=K.opK(o);
  if(o.t==='water'||o.t==='gas'){ box(h,w,8,1,0,40,0,std(o.t==='water'?0x2f7bd0:0xd9822b,.6,.1,1)); return h; }
  if(o.t==='window'){ var fm=std(0x45494f,.4,.6,1), hd=STEEL();
    box(h,w,ht,1,0,y,0,glow(0xbfe0f5)); box(h,w,3,2,0,y,0,fm); box(h,w,3,2,0,y+ht-3,0,fm);
    var xs=k==='fixed'||k==='tilt'?[0,w-3]:[0,w/2-1.5,w-3]; xs.forEach(function(x){ box(h,3,ht,2,x,y,0,fm); });
    if(k==='tilt'){ box(h,w,3,2,0,y+ht/2,0,fm); box(h,8,2,3,w/2-4,y+ht-10,1,hd); }
    if(k==='hinge'){ box(h,2,10,3,w/2-6,y+ht/2-5,1,hd); box(h,2,10,3,w/2+4,y+ht/2-5,1,hd); }
    if(k==='slide'||k==='hummer'){ box(h,w/2,ht-6,1.5,w/2-1.5,y+3,1.2,glow(0xa9d3ee)); box(h,2,12,3,w/2+3,y+ht/2-6,2,hd); }
    return h; }
  var wood=std(0x8a5a34,.6,.1,1);
  if(k==='open'){ box(h,4,ht,8,0,0,0,wood); box(h,4,ht,8,w-4,0,0,wood); box(h,w,4,8,0,ht-4,0,wood); return h; }
  if(k==='slide'){ box(h,w/2+2,ht,1,0,0,0,wood); box(h,w/2+2,ht,1,w/2-2,0,1.5,wood); box(h,2,20,3,w/2-8,100,2,STEEL()); box(h,2,20,3,w/2+6,100,3,STEEL()); return h; }
  box(h,w,ht,1,0,0,0,wood); box(h,3,3,4,w-10,100,1,STEEL()); return h;
}
/* 2026-12-20: الحيطان المرسومة (مع كسرات وأعمدة وأطوال بنص سنتي) بتنبني بمكانها الحقيقي بدل المستطيل.
   حيط على طرف الغرفة بيطلع لبرّا (متل قبل) وحيط جوّا (كسرة/عمود) سماكته عالخط نفسه. */
function roomOutline(d,ol){
  var A=d.A, Wd=Math.max(ol.W,A), Hd=Math.max(ol.H,d.depth||0,150), T6=6, op=(d.room&&d.room.open)||[];
  var fl=new T.Mesh(new T.PlaneGeometry(Wd/100+2.4,Hd/100+1.6),std(0xbfb6a8,0.85,0,1)); fl.rotation.x=-Math.PI/2; fl.position.set(Wd/200,-.001,Hd/200); fl.receiveShadow=true; rootG.add(fl);
  var wm=std(0xece9e3,0.95,0,1), walls=ol.segs.filter(function(g){ return g.k==='wall'; });
  function near(a,b){ return Math.abs(a[0]-b[0])<0.6&&Math.abs(a[1]-b[1])<0.6; }
  function perpAt(g,pt){ var hor=g.v0===g.v1; return walls.some(function(o){ return o!==g && (o.v0===o.v1)!==hor && (near([o.u0,o.v0],pt)||near([o.u1,o.v1],pt)); }); }
  /* 2026-12-21 (حمدي): حيط الصف المقابل والكسرات يلي حواليه بطول السقف (عليه خزاين فوق)، الحيطان القدام الباقية مقصوصة */
  var tall=walls.filter(function(g){ return g.side==='A'||g.side==='B'||g.side==='C'||(g.side==='D'&&K.hasD(d)); });
  function ends(g){ return [[g.u0,g.v0],[g.u1,g.v1]]; } function touch(g,list){ return ends(g).map(function(p){ return list.some(function(o){ return o!==g && ends(o).some(function(q){ return near(p,q); }); }); }); }
  if(K.hasD(d)){ var dw=walls.filter(function(g){ return g.side==='D'; }); walls.forEach(function(g){ if(!g.side && touch(g,dw).some(Boolean)) tall.push(g); });
    walls.forEach(function(g){ if(!g.side && tall.indexOf(g)<0 && touch(g,tall).every(Boolean)) tall.push(g); }); }
  walls.forEach(function(g){
    var hor=g.v0===g.v1, out=g.side==='A'||g.side==='B'?-1:g.side==='C'||g.side==='D'?1:0, off=out<0?-T6-.3:out>0?.3:-T6/2, ext=out?T6+.3:T6/2;
    var lo=hor?Math.min(g.u0,g.u1):Math.min(g.v0,g.v1), len=Math.abs(hor?g.u1-g.u0:g.v1-g.v0);
    var p0=hor?(g.u0<g.u1?[g.u0,g.v0]:[g.u1,g.v1]):(g.v0<g.v1?[g.u0,g.v0]:[g.u1,g.v1]), p1=hor?(g.u0<g.u1?[g.u1,g.v1]:[g.u0,g.v0]):(g.v0<g.v1?[g.u1,g.v1]:[g.u0,g.v0]);
    var e0=perpAt(g,p0)?ext:0, e1=perpAt(g,p1)?ext:0;
    /* الحيطان يلي قدّام (مو ورا الكباين) مقصوصة لـ 100 سم متل المخططات، مشان ما تسكّر الشوفة عالمطبخ */
    var ht=tall.indexOf(g)>=0?260:100;
    if(hor) box(rootG,len+e0+e1,ht,T6,lo-e0,0,g.v0+off,wm); else box(rootG,T6,ht,len+e0+e1,g.u0+off,0,lo-e0,wm);
  });
  /* 2026-12-21 (حمدي): الفتحة بين آخر الضلع وكسرة الحيط ورا فيلر الزاوية بتتغطى بالرخامة */
  var nk=K.nook&&K.nook(d,ol.segs); if(nk) box(rootG,nk[2]-nk[0],H.top,nk[3]-nk[1],nk[0],H.plinth+H.base,nk[1],TOPMAT());
  ol.segs.forEach(function(g){ if(g.k==='wall') return; var hor=g.v0===g.v1, w=Math.abs(hor?g.u1-g.u0:g.v1-g.v0), lo=hor?Math.min(g.u0,g.u1):Math.min(g.v0,g.v1);
    var h=new T.Group(), y={door:0,window:100}[g.k], ht={door:215,window:120}[g.k], c={door:0x8a5a34,window:0xbfe0f5}[g.k];
    box(h,w,ht,1,0,y,0,g.k==='window'?glow(c):std(c,.6,.1,1));
    if(g.k==='window'){ var fm=std(0x45494f,.4,.6,1); [0,w/2-1.5,w-3].forEach(function(x){ box(h,3,ht,2,x,y,0,fm); }); box(h,w,3,2,0,y,0,fm); box(h,w,3,2,0,y+ht-3,0,fm); }
    if(g.k==='door') box(h,3,3,4,w-10,100,1,STEEL());
    if(hor) h.position.set(lo/100,0,g.v0/100+.004); else { h.rotation.y=Math.PI/2; h.position.set(g.u0/100+.004,0,(lo+w)/100); }
    rootG.add(h); });
  /* الباب والشباك والمي والغاز يلي انحطوا عالمسقط (الحيط اليمين عطرف الغرفة الحقيقي) */
  op.forEach(function(o){ if(o.wall==='D') return; var h=opening(o,o.w);
    if(o.wall==='A') h.position.set(o.at/100,0,.004); else if(o.wall==='B'){ h.rotation.y=Math.PI/2; h.position.set(.004,0,(o.at+o.w)/100); } else { h.rotation.y=-Math.PI/2; h.position.set(Wd/100-.004,0,o.at/100); }
    rootG.add(h); });
}
function room(d){
  var ol=window.MZKDraw&&window.MZKDraw.outline?window.MZKDraw.outline(d):null; if(ol) return roomOutline(d,ol);
  var fw=d.A/100, depth=Math.max(d.shape==='I'?260:d.B+60, d.shape==='U'?d.C+60:0, K.hasD(d)?K.dWall(d):0)/100;
  var fl=new T.Mesh(new T.PlaneGeometry(fw+2.4,depth+1.6),std(0xbfb6a8,0.85,0,1)); fl.rotation.x=-Math.PI/2; fl.position.set(fw/2,-.001,depth/2); fl.receiveShadow=true; rootG.add(fl);
  var wm=std(0xece9e3,0.95,0,1); box(rootG,d.A+12,260,6,-6,0,-6.3,wm);
  var op=(d.room&&d.room.open)||[], dep=Math.max(d.depth||0,depth*100);
  if(d.shape!=='I' || op.some(function(o){return o.wall==='B';})) box(rootG,6,260,Math.max(d.B,dep,120),-6.3,0,-.3,wm);
  if(d.shape==='U' || op.some(function(o){return o.wall==='C';})) box(rootG,6,260,Math.max(d.C||0,dep,120),d.A+.3,0,-.3,wm);
  op.forEach(function(o){ if(o.wall==='D') return; var h=opening(o,o.w);
    if(o.wall==='A') h.position.set(o.at/100,0,.004); else if(o.wall==='B'){ h.rotation.y=Math.PI/2; h.position.set(.004,0,(o.at+o.w)/100); } else { h.rotation.y=-Math.PI/2; h.position.set(d.A/100-.004,0,o.at/100); }
    rootG.add(h); });
}
function rebuild(design, look){
  LOOK=look||LOOK; var open={}; mods.forEach(function(o){ open[o.id]=[o.t,o.target]; });
  if(rootG){ scene.remove(rootG); rootG.traverse(function(o){ if(o.geometry) o.geometry.dispose(); }); }
  rootG=new T.Group(); scene.add(rootG); mods=[]; room(design);
  K.runs(design).forEach(function(r){
    ['base','up'].forEach(function(level){
      var pos=K.runStart(design,r);
      design[level][r].forEach(function(m,i){
        var fp=K.footprint(m), mm=m;
        if(K.BY[m.a].where==='corner') mm={a:m.a,w:m.w,x:m.x,ng:m.ng,flip: r==='D' || r==='A' && design.shape==='U' && i===design.base.A.length-1};
        var b=build(mm,level), holder=new T.Group(); holder.add(b.g);
        if(r==='A'){ holder.position.set(pos/100,0,0); }
        else if(r==='B'){ holder.rotation.y=Math.PI/2; holder.position.set(0,0,(pos+fp)/100); }
        else if(r==='D'){ holder.rotation.y=Math.PI; holder.position.set((pos+fp)/100,0,K.dWall(design)/100); }
        else { holder.rotation.y=-Math.PI/2; holder.position.set(design.A/100,0,pos/100); }
        rootG.add(holder);
        var id=r+':'+level+':'+i, o={id:id,holder:holder,parts:b.parts,t:0,target:0};
        holder.userData.id=id; if(open[id]){ o.t=open[id][0]; o.target=open[id][1]; }
        o.parts.forEach(function(f){ f(o.t); }); mods.push(o); pos+=fp;
      });
    });
  });
  select(selId); dirty=true;
}
function find(id){ return mods.filter(function(o){return o.id===id;})[0]; }
var tinted=[];
/* القطعة المختارة كلها بتتلون برتقالي حتى ما يصير خربطة */
function tint(o){ tinted.forEach(function(x){ x[0].material=x[1]; }); tinted=[]; if(!o) return; var cache=new Map();
  o.holder.traverse(function(n){ if(!n.isMesh||!n.material.emissive) return; var m=cache.get(n.material); if(!m){ m=n.material.clone(); m.color.lerp(new T.Color(0xff7a00),.6); m.emissive.set(0x3a1a00); cache.set(n.material,m); } tinted.push([n,n.material]); n.material=m; }); }
function select(id){ selId=id; if(outline){ scene.remove(outline); outline=null; } var o=id&&find(id); tint(o||null);
  if(o){ scene.updateMatrixWorld(true); var b=new T.Box3().setFromObject(o.holder); if(!b.isEmpty()){ outline=new T.Box3Helper(b,0xff7a00); scene.add(outline); } } dirty=true; }
function toggle(id,v){ var o=find(id); if(!o) return; o.target=v===undefined?(o.target?0:1):v; dirty=true; }
function openAll(v){ mods.forEach(function(o){ o.target=v; }); dirty=true; }
function frame(design, id){
  var W=design.A/100, o=id&&find(id);
  var aspect=cam.aspect, fov=cam.fov*Math.PI/360;
  if(o){ scene.updateMatrixWorld(true); var b=new T.Box3().setFromObject(o.holder), c=b.getCenter(new T.Vector3()), s=b.getSize(new T.Vector3());
    var n=new T.Vector3(0,0,1).applyQuaternion(o.holder.quaternion), side=new T.Vector3(1,0,0).applyQuaternion(o.holder.quaternion);
    var dist=Math.max(1.9, Math.max(s.y, Math.max(s.x,s.z)/aspect)/(2*Math.tan(fov))*1.5);
    /* الصف المقابل: الكاميرا بالممر (قبل كباين الحيط الأساسي) وبتميل لجوّا الغرفة مو لورا الحيط الجانبي */
    if(id.charAt(0)==='D'){ dist=Math.max(.8,Math.min(dist,c.z-.75)); if(c.x<W/2) side.negate(); }
    cam.position.copy(c).addScaledVector(n,dist).addScaledVector(side,dist*.45); cam.position.y=c.y+dist*.55; ctl.target.copy(c).addScaledVector(n,.25); }
  else { var zc=design.shape==='I'?0.3:Math.max(design.B,design.C||0)/250; var dist2=Math.max(3.2,(W+.5)/(2*Math.tan(fov)*aspect));
    ctl.target.set(W/2,1.05,zc*.6); cam.position.set(W/2+(design.shape==='L'?dist2*.25:0),2.3,zc*.6+dist2);
    /* مطبخ ممر: الكاميرا أعلى شوي حتى تشوف فوق كباين الحيط المقابل */
    if(K.hasD(design)){ var zd=K.dWall(design)/100, dc=(design.D.at+design.D.len/2)/100, sx=dc<W/2?W*.71:W*.29;
      /* الكاميرا من الطرف البعيد عن الصف المقابل حتى ما تخبّي خزايِنو الحيط الأساسي */
      ctl.target.set(W/2+(sx-W/2)*.2,0.95,zd*.08); cam.position.set(sx,2.6,zd+Math.max(2.4,dist2*.75)); } }
  ctl.update(); dirty=true;
}
/* 2026-12-20: إذا الجهاز ما بيشغّل ثري دي (WebGL) أو ما نزلت مكتبته، الصفحة بتضل شغالة: المسقط والرسم والحفظ بالعرض */
var ok=false;
function init(el,onPick){
  try{ init3d(el,onPick); ok=true; }
  catch(e){ console.warn('kitchen 3d off', e); ren=null; var m=document.createElement('div'); m.className='mz3dOff'; m.style.cssText='padding:24px;text-align:center;color:#555'; m.textContent='الثري دي ما اشتغل على هالجهاز. المسقط والرسم والحفظ بالعرض شغالين عادي.'; el.insertBefore(m,el.firstChild); }
}
function init3d(el,onPick){
  T=window.THREE;
  ren=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true}); ren.setPixelRatio(Math.min(2,window.devicePixelRatio||1)); ren.shadowMap.enabled=true; ren.outputEncoding=T.sRGBEncoding; el.appendChild(ren.domElement);
  scene=new T.Scene(); scene.background=new T.Color(0xdfe3e8);
  cam=new T.PerspectiveCamera(42,1,.05,60); ctl=new T.OrbitControls(cam,ren.domElement); ctl.maxPolarAngle=1.55; ctl.addEventListener('change',function(){dirty=true;});
  scene.add(new T.HemisphereLight(0xffffff,0x8a8175,.72)); var sun=new T.DirectionalLight(0xffffff,.55); sun.position.set(3,5,4); sun.castShadow=true; sun.shadow.mapSize.set(1024,1024); sun.shadow.bias=-.0008; ['left','bottom'].forEach(function(k){sun.shadow.camera[k]=-6;}); ['right','top'].forEach(function(k){sun.shadow.camera[k]=6;}); scene.add(sun);
  var fill=new T.DirectionalLight(0xffffff,.22); fill.position.set(-4,2,3); scene.add(fill);
  function size(){ var w=el.clientWidth,h=el.clientHeight; ren.setSize(w,h); cam.aspect=w/h; cam.updateProjectionMatrix(); dirty=true; }
  window.addEventListener('resize',size); size();
  var down=null, ray=new T.Raycaster();
  ren.domElement.addEventListener('pointerdown',function(e){ down=[e.clientX,e.clientY]; });
  ren.domElement.addEventListener('pointerup',function(e){ if(!down||Math.hypot(e.clientX-down[0],e.clientY-down[1])>7) return;
    var r=ren.domElement.getBoundingClientRect(); ray.setFromCamera({x:(e.clientX-r.left)/r.width*2-1,y:-(e.clientY-r.top)/r.height*2+1},cam);
    var hit=ray.intersectObjects(mods.map(function(o){return o.holder;}),true)[0]; if(!hit) return; var o=hit.object; while(o&&!o.userData.id) o=o.parent; if(o) onPick(o.userData.id); });
  var last=0;
  (function loop(now){ requestAnimationFrame(loop); var dt=Math.min(.05,(now-last)/1000||0); last=now;
    mods.forEach(function(o){ if(o.t!==o.target){ o.t=o.target>o.t?Math.min(o.target,o.t+dt/1.8):Math.max(o.target,o.t-dt/1.8); o.parts.forEach(function(f){f(o.t);}); dirty=true; } });
    if(dirty){ ren.render(scene,cam); dirty=false; } })(0);
}
function on(f){ return function(){ if(!ok) return; return f.apply(null,arguments); }; }
window.MZK3D={init:init,rebuild:on(rebuild),select:on(select),toggle:on(toggle),openAll:on(openAll),frame:on(frame),
  setOpen:function(id,t){ if(!ok) return; var o=find(id); o.t=o.target=t; o.parts.forEach(function(f){f(t);}); ren.render(scene,cam); },
  isTinted:function(){ return tinted.length; },
  /* كاميرا على نقطة محددة (بالمتر) - لصور العرض للزبون */
  view:function(p,t,fov){ if(!ok) return; if(fov){ cam.fov=fov; cam.updateProjectionMatrix(); } cam.position.set(p[0],p[1],p[2]); ctl.target.set(t[0],t[1],t[2]); ctl.update(); dirty=true; },
  isOpen:function(id){ var o=find(id); return !!(o&&o.target); }, ids:function(){ return mods.map(function(o){return o.id;}); } };
})();
