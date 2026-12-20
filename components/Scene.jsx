'use client';
import { useEffect, useRef } from 'react';
import * as THREE from 'three';

// Fixed full screen 3D court. The camera flies along a path as the page scrolls.
export default function Scene({ onFrame }) {
  const ref = useRef(null);
  useEffect(() => {
    const T = THREE, cv = ref.current;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let raf = 0, alive = true, sent = false, R = null, sc = null;
    const cleanups = [];
    try {
    R=new T.WebGLRenderer({canvas:cv,antialias:true});R.setPixelRatio(Math.min(devicePixelRatio,innerWidth<760?1.5:2));R.shadowMap.enabled=innerWidth>760;R.shadowMap.type=T.PCFSoftShadowMap;
    sc=new T.Scene();sc.background=new T.Color(0x050913);sc.fog=new T.Fog(0x050913,28,95);
    var cam=new T.PerspectiveCamera(50,1,.1,220);
    sc.add(new T.HemisphereLight(0x9bb8ff,0x0a1030,.5));
    var dl=new T.DirectionalLight(0xffffff,.7);dl.position.set(6,20,8);dl.castShadow=true;dl.shadow.mapSize.set(1024,1024);var sh_=dl.shadow.camera;sh_.left=-14;sh_.right=14;sh_.top=14;sh_.bottom=-14;sh_.far=60;sc.add(dl);
    [[0,9,-6],[0,9,6]].forEach(function(p){var l=new T.PointLight(0xd6e4ff,.55,42);l.position.set(p[0],p[1],p[2]);sc.add(l)});
    var M=function(c,r,m){return new T.MeshStandardMaterial({color:c,roughness:r==null?.8:r,metalness:m||0})};
    var gr=new T.Mesh(new T.PlaneGeometry(260,260),M(0x070d1f,1));gr.rotation.x=-Math.PI/2;gr.position.y=-.03;sc.add(gr);
    var ap=new T.Mesh(new T.PlaneGeometry(16,28),M(0x0d1a3d,.9));ap.rotation.x=-Math.PI/2;ap.position.y=-.01;sc.add(ap);
    var fl=new T.Mesh(new T.PlaneGeometry(10,20),M(0x13359a,.7,.05));fl.rotation.x=-Math.PI/2;fl.receiveShadow=true;sc.add(fl);
    var wm=new T.MeshBasicMaterial({color:0xffffff});
    function ln(w,l,x,z){var m=new T.Mesh(new T.PlaneGeometry(w,l),wm);m.rotation.x=-Math.PI/2;m.position.set(x,.012,z);sc.add(m)}
    ln(.1,20,-5,0);ln(.1,20,5,0);ln(10,.1,0,-10);ln(10,.1,0,10);ln(10,.1,0,6.95);ln(10,.1,0,-6.95);ln(.1,6.95,0,3.475);ln(.1,6.95,0,-3.475);
    var em=new T.LineBasicMaterial({color:0xffffff,transparent:true,opacity:.6});
    function wall(w,h,x,z,ry){var m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshStandardMaterial({color:0xbfdcff,transparent:true,opacity:.09,side:T.DoubleSide,roughness:.1}));m.position.set(x,h/2,z);m.rotation.y=ry;m.add(new T.LineSegments(new T.EdgesGeometry(m.geometry),em));sc.add(m)}
    wall(10,3,0,10,0);wall(10,3,0,-10,0);wall(20,3,5,0,Math.PI/2);wall(20,3,-5,0,Math.PI/2);
    var net=new T.Mesh(new T.PlaneGeometry(10,.9,50,5),new T.MeshBasicMaterial({color:0xffffff,wireframe:true,transparent:true,opacity:.35}));net.position.y=.5;sc.add(net);
    var tape=new T.Mesh(new T.BoxGeometry(10,.07,.05),wm);tape.position.y=.95;sc.add(tape);
    [-5.1,5.1].forEach(function(x){var p=new T.Mesh(new T.BoxGeometry(.1,1,.1),M(0x222a44));p.position.set(x,.5,0);sc.add(p)});
    [[-7,-11],[7,-11],[-7,11],[7,11]].forEach(function(p){var po=new T.Mesh(new T.CylinderGeometry(.1,.14,9,8),M(0x1a2240,.5,.6));po.position.set(p[0],4.5,p[1]);sc.add(po);var hd=new T.Mesh(new T.BoxGeometry(1.6,.25,.5),new T.MeshBasicMaterial({color:0xfff6dd}));hd.position.set(p[0],9.1,p[1]);hd.lookAt(0,0,0);sc.add(hd)});
    /* ball */
    var c=document.createElement('canvas');c.width=c.height=128;var x=c.getContext('2d');x.fillStyle='#e4f04a';x.fillRect(0,0,128,128);for(var i=0;i<500;i++){x.fillStyle='rgba(120,140,0,'+Math.random()*.25+')';x.fillRect(Math.random()*128,Math.random()*128,2,2)}
    x.strokeStyle='rgba(255,255,255,.9)';x.lineWidth=3;x.beginPath();x.moveTo(0,40);x.bezierCurveTo(40,100,90,0,128,70);x.stroke();
    var ball=new T.Mesh(new T.SphereGeometry(.17,32,24),new T.MeshStandardMaterial({map:new T.CanvasTexture(c),roughness:.9,emissive:0x3a4200,emissiveIntensity:.5}));ball.castShadow=true;sc.add(ball);
    var halo=new T.PointLight(0xe4f04a,.9,6);ball.add(halo);
    /* racket */
    var sh=new T.Shape();sh.absellipse(0,0,.5,.58,0,Math.PI*2,false);
    for(var a=-3;a<=3;a++)for(var b=-3;b<=3;b++){if(Math.hypot(a*.12,b*.13)<.38){var h=new T.Path();h.absarc(a*.12,b*.13,.03,0,Math.PI*2,true);sh.holes.push(h)}}
    var rk=new T.Group(),hd=new T.Mesh(new T.ExtrudeGeometry(sh,{depth:.08,bevelEnabled:true,bevelSize:.03,bevelThickness:.03,bevelSegments:2,curveSegments:40}),M(0x3452c9,.35,.5));
    rk.add(hd);
    var bc=document.createElement('canvas');bc.width=256;bc.height=96;var b2=bc.getContext('2d');b2.fillStyle='#e4f04a';b2.font='900 80px Impact,"Arial Black",sans-serif';b2.textAlign='center';b2.textBaseline='middle';b2.fillText('PNC',128,52);
    var bm=new T.MeshBasicMaterial({map:new T.CanvasTexture(bc),transparent:true});
    [[.116,0],[-.036,Math.PI]].forEach(function(o){var b=new T.Mesh(new T.PlaneGeometry(.52,.195),bm);b.position.set(0,.04,o[0]);b.rotation.y=o[1];rk.add(b)});var hl=new T.Mesh(new T.CylinderGeometry(.055,.06,.7,16),M(0x0a0f20,.6));hl.position.set(0,-.92,.04);rk.add(hl);
    var gp=new T.Mesh(new T.CylinderGeometry(.065,.065,.4,16),M(0xe4f04a,.7));gp.position.set(0,-1.05,.04);rk.add(gp);
    var YA=new T.Vector3(0,1,0),L1=.36;
    function seg(m,a,b){var d=b.clone().sub(a),l=d.length();m.position.copy(a).add(b).multiplyScalar(.5);m.scale.y=Math.max(l,.001);m.quaternion.setFromUnitVectors(YA,d.divideScalar(l||1))}
    function ik(S,H,pole,up,fo,hn){var d=H.clone().sub(S),l=Math.min(d.length(),.7),n=d.normalize(),Hc=S.clone().add(n.clone().multiplyScalar(l)),a=l/2,h=Math.sqrt(Math.max(L1*L1-a*a,0)),p=pole.clone();p.sub(n.clone().multiplyScalar(p.dot(n))).normalize();var E=S.clone().add(n.clone().multiplyScalar(a)).add(p.multiplyScalar(h));seg(up,S,E);seg(fo,E,Hc);hn.position.copy(Hc)}
    var K={R:[-.3,1.05,.3,.35,.15],A:[-.5,1.2,-.15,-.55,.55],C:[-.4,1,.42,.9,0],F:[.1,1.15,.45,1.25,-.35]};
    function mix(a,b,s){s=s*s*(3-2*s);return a.map(function(v,i){return v+(b[i]-v)*s})}
    function pose(f,rec){if(rec){if(f<.6)return K.R;if(f<.85)return mix(K.R,K.A,(f-.6)/.25);return mix(K.A,K.C,(f-.85)/.15)}if(f<.1)return mix(K.C,K.F,f/.1);if(f<.34)return mix(K.F,K.R,(f-.1)/.24);return K.R}
    function mkP(skin,top,bot,hair,z,rot){
    var G=new T.Group(),Pm=function(c,r){return new T.MeshStandardMaterial({color:c,roughness:r==null?.65:r})},sk=Pm(skin,.55),tp=Pm(top,.5),bt=Pm(bot,.7),hr=Pm(hair,.9),wh=Pm(0xf4f6ff,.5);
    var Cy=function(a,b,h,m,p){var q=new T.Mesh(new T.CylinderGeometry(a,b,h,18),m);q.position.set(p[0],p[1],p[2]);return q},Sp=function(r,m,p,s){var q=new T.Mesh(new T.SphereGeometry(r,20,16),m);q.position.set(p[0],p[1],p[2]);if(s)q.scale.set(s[0],s[1],s[2]);return q};
    function leg(x){var L=new T.Group();L.position.set(x,.95,0);L.add(Cy(.095,.075,.46,bt,[0,-.23,0]));var Kn=new T.Group();Kn.position.y=-.46;Kn.add(Cy(.07,.055,.42,sk,[0,-.21,0]));Kn.add(Sp(.085,wh,[0,-.45,.05],[1,.6,1.8]));L.add(Kn);G.add(L);return[L,Kn]}
    var l1=leg(-.1),l2=leg(.1);G.add(Cy(.17,.16,.2,bt,[0,1,0]));
    var ch=Cy(.2,.16,.52,tp,[0,1.32,0]);ch.scale.z=.7;G.add(ch);G.add(Sp(.07,sk,[0,1.6,0],[1,1.3,1]));
    [-.22,.22].forEach(function(x){G.add(Sp(.075,tp,[x,1.5,0]))});
    var hd=new T.Group();hd.position.y=1.74;G.add(hd);hd.add(Sp(.11,sk,[0,0,0],[.88,1.1,1]));hd.add(Sp(.115,hr,[0,.045,-.012],[.95,.85,1.02]));
    var hb=new T.Mesh(new T.TorusGeometry(.105,.012,8,24),Pm(0xe4f04a,.6));hb.rotation.x=Math.PI/2;hb.position.y=.045;hd.add(hb);
    [-.04,.04].forEach(function(x){hd.add(Sp(.012,Pm(0x111111),[x,.01,.098]))});
    function lim(r){var m=new T.Mesh(new T.CylinderGeometry(r,r*.85,1,12),sk);G.add(m);return m}
    var A={ru:lim(.05),rf:lim(.045),lu:lim(.05),lf:lim(.045),rh:Sp(.05,sk,[0,0,0]),lh:Sp(.05,sk,[0,0,0])};G.add(A.rh,A.lh);
    var rg=new T.Group(),rc=rk.clone();rc.scale.setScalar(.62);rc.position.y=.65;rg.add(rc);G.add(rg);
    G.scale.setScalar(.9);G.position.z=z;G.rotation.y=rot;sc.add(G);G.traverse(function(o){if(o.isMesh)o.castShadow=true});
    var Sr=new T.Vector3(-.22,1.5,0),Sl=new T.Vector3(.22,1.5,0),H=new T.Vector3(),Hl=new T.Vector3(),pR=new T.Vector3(-.6,-1,-.4),pL=new T.Vector3(.6,-1,-.4);
    return{g:G,u:function(t,tx,p){var px=G.position.x;G.position.x+=(Math.max(-3.8,Math.min(3.8,tx))-px)*.06;var v=Math.min(Math.abs(G.position.x-px)*70,1),sw=Math.sin(t*10)*.55*v;
    l1[0].rotation.x=sw;l2[0].rotation.x=-sw;l1[1].rotation.x=Math.abs(sw)*.9+.14;l2[1].rotation.x=Math.abs(sw)*.9+.14;
    G.rotation.y=rot-p[4];H.set(p[0],p[1],p[2]);rg.position.copy(H);rg.rotation.x=p[3];Hl.set(H.x+.28,H.y+.1,H.z-.05);
    ik(Sr,H,pR,A.ru,A.rf,A.rh);ik(Sl,Hl,pL,A.lu,A.lf,A.lh);hd.rotation.y=-p[4]*.4}}}
    var pA=mkP(0xc68863,0xe4f04a,0x14205c,0x1a1209,-8.65,0),pB=mkP(0x8d5a3b,0xf2f5ff,0x1a2a66,0x0d0d0d,8.65,Math.PI);
    
    
    
    /* dust */
    var N=350,pa=new Float32Array(N*3);for(var i=0;i<N;i++){pa[i*3]=(Math.random()-.5)*50;pa[i*3+1]=Math.random()*14;pa[i*3+2]=(Math.random()-.5)*50}
    var pg=new T.BufferGeometry();pg.setAttribute('position',new T.BufferAttribute(pa,3));var pts=new T.Points(pg,new T.PointsMaterial({color:0xbcd0ff,size:.08,transparent:true,opacity:.5}));sc.add(pts);
    /* camera path */
    var V=function(a){return new T.Vector3(a[0],a[1],a[2])};
    var cp=new T.CatmullRomCurve3([[0,22,24],[-13,8,15],[7.5,2.6,1],[-14,10,-6],[0,12,-17],[11,6,9],[0,30,.01]].map(V)),
    ct=new T.CatmullRomCurve3([[0,0,0],[0,1,0],[0,1.2,-1],[0,1,2],[0,1,4],[0,1,0],[0,0,0]].map(V));
    function rs(){var w=innerWidth,h=innerHeight;R.setSize(w,h,false);cam.aspect=w/h;cam.fov=w/h<1?72:50;cam.updateProjectionMatrix()}
    addEventListener('resize',rs);cleanups.push(function(){removeEventListener('resize',rs)});rs();
    var cur=0,pmx=0,pmy=0,mx=0,my=0,t0=performance.now(),last=cur;
    var pm=function(e){pmx=e.clientX/innerWidth-.5;pmy=e.clientY/innerHeight-.5};addEventListener('pointermove',pm);cleanups.push(function(){removeEventListener('pointermove',pm)});
    function fr(now){if(!alive)return;var t=(now-t0)/1000,H=document.documentElement.scrollHeight-innerHeight,tg=H>0?Math.min(Math.max(scrollY/H,0),1):0;
    cur+=(tg-cur)*(reduce?1:.06);
    mx+=(pmx-mx)*.05;my+=(pmy-my)*.05;
    var p=cp.getPoint(cur);p.x+=mx*.9;p.y+=-my*.5;cam.position.copy(p);cam.lookAt(ct.getPoint(cur));
    var u=reduce?.5:t/2.3,k=Math.floor(u),f=u-k,dir=k%2?-1:1;
    var ex=function(n){return Math.sin(n*1.7)*2.2},bx=ex(k)+(ex(k+1)-ex(k))*f,by=f<.8?.17+1.08*(1-f/.8)+2.5*Math.sin(Math.PI*f/.8):.17+1.08*Math.sin((f-.8)/.2*Math.PI/2);
    ball.position.set(bx,by,dir*(-7.9+15.8*f));ball.rotation.x+=.12;ball.rotation.z+=.05;
    if(!reduce){pts.rotation.y=t*.01}
    halo.intensity=.9+Math.max(0,1-Math.min(f,1-f)*14)*2.2;var rA=dir===-1;pA.u(t,bx+.4,pose(f,rA));pB.u(t,bx-.4,pose(f,!rA));
    R.render(sc,cam);if(!sent){sent=true;if(onFrame)onFrame()}raf=requestAnimationFrame(fr)}
    raf=requestAnimationFrame(fr);
    } catch (err) {
      console.warn('WebGL scene failed', err);
      cv.style.display = 'none';
      if (onFrame) onFrame();
    }
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      cleanups.forEach((f) => f());
      if (sc) sc.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) [].concat(o.material).forEach((m) => { if (m.map) m.map.dispose(); m.dispose(); });
      });
      if (R) R.dispose();
    };
  }, []);
  return <canvas id="gl" ref={ref} aria-hidden="true" />;
}
