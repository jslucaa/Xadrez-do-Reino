/* Cenário: perspectiva do tabuleiro, peças andando, luz por período, velas, drama no xeque e olhos flamejantes. */
const Cena=(()=>{
  const W=1344,H=756;
  const S1=420/1062, YN=614.2, YH=(387.2-YN*S1)/(1-S1);
  const cv=document.getElementById('cena'), ctx=cv.getContext('2d');
  const mk=(w,h)=>{ const c=document.createElement('canvas'); c.width=w; c.height=h; return [c,c.getContext('2d')]; };
  const [lm,lx]=mk(W/2,H/2);           // mapa de luz
  const [em,ex]=mk(W,H);               // brilho dos olhos
  const [ceu,cx2]=mk(W,300);           // nuvens
  const img={}; let K=1;

  const escala=v=>1/(1+(v/8)*(1/S1-1));
  function proj(u,v){
    const s=escala(v), centro=672.25+(674.9-672.25)*(s-S1)/(1-S1);
    return {x:centro+(u-4)*132.75*s, y:YH+(YN-YH)*s, c:132.75*s};
  }
  function inv(x,y){
    const s=(y-YH)/(YN-YH); if(s<=0) return null;
    const v=(1/s-1)/(1/S1-1)*8, centro=672.25+(674.9-672.25)*(s-S1)/(1-S1);
    return {u:(x-centro)/(132.75*s)+4, v};
  }

  function carrega(){
    const um=(k,src)=>new Promise((ok,er)=>{ const i=new Image(); i.onload=()=>{img[k]=i;ok();}; i.onerror=er; i.src=src; });
    return Promise.all([um('bg',ASSETS.bg),um('sky',ASSETS.sky),...Object.entries(ASSETS.pecas).map(([k,p])=>um(k,p.src)),...Object.entries(ASSETS.extras||{}).map(([k,p])=>um(k,p.src))]).then(()=>{ img.mask=img.sky; });
  }
  function ajusta(){
    const r=cv.getBoundingClientRect(), w=Math.min(2016,Math.max(672,Math.round(r.width*(window.devicePixelRatio||1))));
    if(cv.width!==w){ cv.width=w; cv.height=Math.round(w*H/W); }
    K=cv.width/W;
  }

  /* ---------- peças ---------- */
  let viraAtacante=null;   // cor que está dando xeque
  const pecas=new Map();   // id -> peça visual
  let jogador='w';
  const padrao=p=>p.casa<0 ? (p.u<4?'right':'left') : (p.cor===jogador?'back':'front');
  function posCasa(casa){ let f=casa&7,r=casa>>3; if(jogador==='b'){f=7-f;r=7-r;} return {u:f+0.5,v:r+0.5}; }
  /* Lugar de origem de cada peça ao lado do tabuleiro: as do jogador à esquerda, as do adversário à direita. */
  function lar(id){
    const cor=id[0], n=+id.slice(1), esq=cor===jogador;
    const peca=n<8; let i=n%8; if(jogador==='b') i=7-i;
    const dist=peca?0.8:1.65;
    return {u:esq?-dist:8+dist, v:0.95+i*0.9};
  }
  function limpa(){ pecas.clear(); viraAtacante=null; rep=null; anj=null; brilhos.length=0; pend.length=0; fx.length=0; fumaca.length=0; raios.length=0; festa=null; }
  function cria(id,tipo){
    const h=lar(id);
    pecas.set(id,{id,cor:id[0],tipo,casa:-1,u:h.u,v:h.v,anim:null,vista:null});
  }
  /* Move uma peça (casa<0 = volta ao lugar de origem). */
  function envia(id,casa,{atraso=0,dur,salto=0,aoSair,aoChegar}={}){
    const p=pecas.get(id); if(!p) return 0;
    esquece(id);
    const destino=casa<0?lar(id):posCasa(casa);
    const dist=Math.hypot(destino.u-p.u,destino.v-p.v);
    const d=dur!==undefined?dur:Math.min(2.4,0.45+dist*0.2);
    p.casa=casa;
    if(dist<0.01&&!atraso){ p.u=destino.u; p.v=destino.v; p.anim=null; aoChegar&&aoChegar(); return 0; }
    p.anim={u0:p.u,v0:p.v,u1:destino.u,v1:destino.v,t:-atraso,d,salto,aoSair,aoChegar,saiu:false};
    return atraso+d;
  }
  function passoPecas(dt){
    for(const p of pecas.values()){
      const a=p.anim; if(!a) continue;
      a.t+=dt; if(a.t<0) continue;
      if(!a.saiu){ a.saiu=true; a.aoSair&&a.aoSair(); }
      const k=Math.min(1,a.t/a.d), e=k<0.5?2*k*k:1-Math.pow(-2*k+2,2)/2;
      p.u=a.u0+(a.u1-a.u0)*e; p.v=a.v0+(a.v1-a.v0)*e;
      if(k>=1){ p.anim=null; a.aoChegar&&a.aoChegar(); }
    }
  }
  const movendo=()=>[...pecas.values()].some(p=>p.anim);
  function vistaDe(p,drama){
    const a=p.anim;
    if(a&&a.t<0&&p.vista) return p.vista;
    if(a&&a.t>=0){
      const du=a.u1-a.u0, dv=a.v1-a.v0;
      if(Math.abs(du)>Math.abs(dv)*0.8) return du<0?'left':'right';
      return dv>0?'back':'front';
    }
    // Quem dá xeque se volta de lado para mostrar os olhos (de costas eles não aparecem).
    if(p.casa>=0&&p.cor===viraAtacante&&p.cor===jogador&&drama>0.35) return p.u<4?'right':'left';
    return padrao(p);
  }
  function retangulo(p){
    const vista=p.vista||padrao(p), sp=ASSETS.pecas[`${p.cor}${p.tipo}_${vista}`], q=proj(p.u,p.v);
    const k=q.c*1.34/346;
    let pulo=0, incl=0;
    const a=p.anim;
    if(a&&a.t>=0){
      const f=Math.min(1,a.t/a.d);
      if(a.salto) pulo=Math.sin(f*Math.PI)*a.salto*q.c;
      else if(p.tipo!=='r'){ const n=Math.max(2,Math.round(a.d*(p.tipo==='n'?4:3.2))); pulo=Math.abs(Math.sin(f*Math.PI*n))*q.c*0.09; incl=Math.sin(f*Math.PI*n)*0.045; }
      else incl=Math.sin(a.t*40)*0.008;
    }
    const base=q.y+q.c*0.17;
    return {sp,vista,q,k,x:q.x-sp.ax*k,y:base-sp.h*k-pulo,w:sp.w*k,h:sp.h*k,base,incl,pulo};
  }
  function acerta(x,y){
    const lista=[...pecas.values()].filter(p=>p.casa>=0&&!p.oculta).sort((a,b)=>a.v-b.v);
    for(const p of lista){ const r=retangulo(p); if(x>r.x+r.w*0.18&&x<r.x+r.w*0.82&&y>r.y+r.h*0.06&&y<r.y+r.h) return p.casa; }
    return -1;
  }
  function casaEm(x,y){
    const i=inv(x,y); if(!i||i.u<0||i.u>=8||i.v<0||i.v>=8) return -1;
    let f=Math.floor(i.u), r=Math.floor(i.v); if(jogador==='b'){f=7-f;r=7-r;}
    return r*8+f;
  }

  /* ---------- luz ---------- */
  const PERIODOS=[
    {nome:'Manhã',      luz:[255,240,222], tinta:[255,205,150,0.10], noite:0.00, ceu:[255,214,170,0.20]},
    {nome:'Tarde',      luz:[255,255,252], tinta:[255,255,255,0.00], noite:0.00, ceu:[130,185,255,0.14]},
    {nome:'Fim de tarde',luz:[232,180,150], tinta:[255,135,65,0.11], noite:0.50, ceu:[255,116,66,0.60]},
    {nome:'Noite',      luz:[66,80,128],   tinta:[30,50,120,0.12],  noite:1.00, ceu:[12,18,46,0.93]},
  ];
  const mistura=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
  function ambiente(fase){ // fase contínua 0..4
    const i=Math.floor(fase)%4, j=(i+1)%4;
    let t=fase-Math.floor(fase); t=Math.max(0,(t-0.7)/0.3); t=t*t*(3-2*t);
    const a=PERIODOS[i], b=PERIODOS[j];
    return {luz:mistura(a.luz,b.luz,t),tinta:mistura(a.tinta,b.tinta,t),noite:a.noite+(b.noite-a.noite)*t,ceu:mistura(a.ceu,b.ceu,t),indice:t>0.5?j:i};
  }
  // janelas e portas das construções (coordenadas do cenário)
  const JANELAS=[[47,252,22,30],[130,363,16,22],[175,273,14,24],[257,273,14,24],[365,272,16,22],[345,347,12,22],[565,262,13,17],[485,325,14,18],
    [815,268,18,20],[798,325,14,18],[961,277,22,13],[929,331,13,16],[969,337,12,17],[1255,241,32,36],[1205,353,18,26],[632,133,5,13],[791,117,5,13],[657,181,5,12]];
  const TOCHAS=[[672,274],[715,276],[723,262]];
  const VELAS=[[452,385],[894,385],[92,628],[1252,628]];
  const CHAMINES=[[207,133],[890,172],[1118,185]];
  const velaVis=i=>{ if(!festa) return 1; const some=festa.frente?i>=2:i<2; return some?Math.max(0,1-(festa.t-0.3)/1.2):1; };
  const rgb=(c,a=1)=>`rgba(${c[0]|0},${c[1]|0},${c[2]|0},${a})`;
  function foco(c,x,y,r,cor,a){
    const g=c.createRadialGradient(x,y,0,x,y,r); g.addColorStop(0,rgb(cor,a)); g.addColorStop(0.45,rgb(cor,a*0.4)); g.addColorStop(1,rgb(cor,0));
    c.fillStyle=g; c.fillRect(x-r,y-r,r*2,r*2);
  }
  const tremor=(t,i)=>0.86+0.08*Math.sin(t*9+i*2.1)+0.05*Math.sin(t*23+i*5.3)+0.03*Math.random();

  function chama(c,x,y,alt,t,i,a){
    const f=tremor(t,i), h=alt*f, dx=Math.sin(t*6+i)*alt*0.08;
    const g=c.createRadialGradient(x,y-h*0.35,0,x,y-h*0.35,h*0.7);
    g.addColorStop(0,`rgba(255,250,215,${a})`); g.addColorStop(0.4,`rgba(255,180,60,${a*0.95})`); g.addColorStop(1,'rgba(230,80,10,0)');
    c.fillStyle=g; c.beginPath(); c.moveTo(x+dx,y-h);
    c.quadraticCurveTo(x+h*0.34,y-h*0.25,x,y); c.quadraticCurveTo(x-h*0.34,y-h*0.25,x+dx,y-h); c.fill();
  }
  function vela(x,y,esc,t,i,acesa){
    ctx.fillStyle='#d9c9a0'; ctx.fillRect(x-4*esc,y-18*esc,8*esc,18*esc);
    ctx.fillStyle='#b9a678'; ctx.fillRect(x+1*esc,y-18*esc,3*esc,18*esc);
    ctx.fillStyle='#4a4038'; ctx.beginPath(); ctx.ellipse(x,y,9*esc,3*esc,0,0,7); ctx.fill();
    if(acesa>0.03){ ctx.globalAlpha=acesa; chama(ctx,x,y-18*esc,22*esc,t,i,1); ctx.globalAlpha=1; }
  }

  /* ---------- olhos ---------- */
  function olhos(r,cor,forca,t,semente){
    const pts=ASSETS.olhos[`${r.vista}`]?.[`${cor}`]; if(!pts) return;
    const branco=cor[0]==='w';
    const nucleo=branco?[225,245,255]:[255,225,215], halo=branco?[40,130,255]:[255,10,15], toque=branco?[255,190,40]:[140,35,255];
    ex.globalCompositeOperation='lighter';
    pts.forEach(([px,py],i)=>{
      const x=r.x+px*r.k, y=r.y+py*r.k, u=r.k*346/200, f=tremor(t,semente+i)*forca;
      foco(ex,x,y,8.5*u,halo,0.55*f);
      foco(ex,x,y-5*u,5*u,toque,0.6*f);
      // labareda subindo do olho, com a segunda cor nas pontas
      for(let j=0;j<4;j++){
        const fase=(t*1.5+j/4+i*0.2+semente*0.13)%1;
        foco(ex,x+(i?1:-1)*fase*3.5*u+Math.sin(t*7+j*2)*1.4*u*fase,y-fase*13*u,(3.4-fase*1.9)*u,fase>0.3?toque:halo,(1-fase)*f);
      }
      foco(ex,x,y,2.5*u,nucleo,Math.min(1,f*1.1));
    });
    ex.globalCompositeOperation='source-over';
  }

  /* ---------- quadro ---------- */
  const nuvens=Array.from({length:46},(_,i)=>({x:(i*137)%1500,y:(i*53)%170,r:50+(i*29)%70,v:6+(i%5)*3,tom:i%3}));
  const folhas=Array.from({length:130},(_,i)=>({x:(i*211)%W,y:(i*97)%H,v:520+(i%7)*40}));
  let proxRaio=3, raio=0, tempo=0;
  const marcas={sel:-1,destinos:[],dica:null,ultimo:null,xeque:-1};

  function quadroDoChao(casa,cor,borda){
    const f=casa&7,r=casa>>3, pf=jogador==='b'?7-f:f, pr=jogador==='b'?7-r:r;
    const a=proj(pf+0.06,pr+0.06),b=proj(pf+0.94,pr+0.06),c=proj(pf+0.94,pr+0.94),d=proj(pf+0.06,pr+0.94);
    ctx.beginPath(); ctx.moveTo(a.x,a.y); ctx.lineTo(b.x,b.y); ctx.lineTo(c.x,c.y); ctx.lineTo(d.x,d.y); ctx.closePath();
    if(cor){ ctx.fillStyle=cor; ctx.fill(); }
    if(borda){ ctx.strokeStyle=borda; ctx.lineWidth=2.5; ctx.stroke(); }
  }


  /* ---------- extras: ceifador (capturas), anjo (voltar jogada), festa (fim da partida) ---------- */
  const fx=[], fumaca=[], raios=[];
  let festa=null;
  const rnd=(a,b)=>a+Math.random()*(b-a);
  const facil=k=>k<0.5?2*k*k:1-Math.pow(-2*k+2,2)/2;
  const escY=y=>Math.max(0.2,(y-YH)/(YN-YH));
  const desenhaExtra=(c,chave,x,yBase,altura,{inc=0,alfa=1}={})=>{
    const im=img[chave], sp=ASSETS.extras[chave]; if(!im) return;
    const k=altura/sp.h; c.save(); c.globalAlpha*=alfa; c.translate(x,yBase); c.rotate(inc); c.drawImage(im,-sp.ax*k,-sp.h*k,sp.w*k,sp.h*k); c.restore();
  };
  /* ---------- Ceifador: um só, patrulha em círculo sobre o tabuleiro e colhe as peças capturadas ---------- */
  const TORRE={x:632,y:150};
  const pend=[];          // capturas: {id,casa,quando,morta,pega}
  let rep=null;           // estado do ceifador
  const clamp01=v=>Math.max(0,Math.min(1,v));
  function orbita(th){
    const u=4+3.4*Math.cos(th), v=3.6+5.4*Math.sin(th), q=proj(u,v), k=clamp01((4-v)/5.5), alt=3.0+0.7*k*k;
    return {x:q.x,y:q.y-alt*q.c,h:3.2*q.c};
  }
  function vistaOrbita(th){
    const dv=5.4*Math.cos(th), du=-3.4*Math.sin(th);
    if(Math.abs(dv)>Math.abs(du)*1.1) return dv>0?1:0;   // afastando: de costas; aproximando: de frente
    return du<0?2:3;
  }
  function vai(est,dur,para){ rep.est=est; rep.t=0; rep.dur=dur; rep.de={x:rep.x,y:rep.y,h:rep.h}; rep.para=para; }
  function ceifadorLiga(){
    if(rep&&rep.est!=='fora') return;
    const o=orbita(Math.PI/2);
    rep={est:'volta',t:0,dur:3.6,th:Math.PI/2,x:TORRE.x,y:TORRE.y,h:o.h*0.04,a:1,vista:0,carrega:[],saindo:null,de:{x:TORRE.x,y:TORRE.y,h:o.h*0.04},para:o};
  }
  function ceifadorFim(cb){
    if(!rep||rep.est==='fora'){ setTimeout(cb,1200); return; }
    rep.saindo=cb;
  }
  function capturada(id,casa,atraso){ pend.push({id,casa,quando:tempo+atraso,morta:false,pega:false}); }
  function solta(c){   // a peça fica com o ceifador: só volta numa nova partida (ou ao desfazer o lance)
    const p=pecas.get(c.id); if(p){ p.oculta=true; p.casa=-1; }
    const i=pend.indexOf(c); if(i>=0) pend.splice(i,1);
  }
  /* ---------- Anjo da nova partida: devolve as peças levadas pelo ceifador, uma a uma, ao lado do tabuleiro ---------- */
  let anj=null; const brilhos=[];
  const levadas=()=>[...pecas.values()].filter(p=>p.oculta).map(p=>p.id);
  const ocultar=id=>{ const p=pecas.get(id); if(p) p.oculta=true; };
  function anjoTraz(ids,cb){
    const ord=ids.slice().sort((a,b)=>proj(lar(a).u,lar(a).v).x-proj(lar(b).u,lar(b).v).x);
    anj={est:'chega',x:TORRE.x,y:TORRE.y,h:12,vx:0,vy:0,vh:0,a:0,tx:672,ty:335,th:300,w:2.4,lista:ord,carrega:ord.slice(),cb,i:0,
         vista:0,vistaAnt:0,vistaAlvo:0,candT:0,mix:1,inc:0};
    Som.anjo();
  }
  function mola(r,dt){   // mola criticamente amortecida: a velocidade nunca dá salto, então o voo não "pula"
    const n=Math.max(1,Math.ceil(dt/0.016)), d=dt/n, w=r.w;
    for(let i=0;i<n;i++){
      r.vx+=(w*w*(r.tx-r.x)-2*w*r.vx)*d; r.vy+=(w*w*(r.ty-r.y)-2*w*r.vy)*d; r.vh+=(w*w*(r.th-r.h)-2*w*r.vh)*d;
      r.x+=r.vx*d; r.y+=r.vy*d; r.h=Math.max(8,r.h+r.vh*d);
    }
  }
  function passoAnjo(dt){
    const r=anj; if(!r) return; dt=Math.min(dt,0.05);
    mola(r,dt);
    const perto=Math.hypot(r.tx-r.x,r.ty-r.y)<46&&Math.abs(r.th-r.h)<34;
    const alvoPeca=()=>{ const id=r.lista[r.i], h=lar(id), q=proj(h.u,h.v); r.tx=q.x; r.ty=q.y-q.c*1.2; r.th=Math.max(190,2.7*q.c); r.w=6.2; };
    if(r.est==='chega'){ r.a=clamp01((r.h-12)/50); if(perto){ r.est=r.lista.length?'voa':'parte'; if(r.est==='voa') alvoPeca(); else { r.tx=TORRE.x; r.ty=TORRE.y; r.th=12; r.w=2; } } }
    else if(r.est==='voa'){
      r.a=1;
      if(perto){
        const id=r.lista[r.i], p=pecas.get(id), hh=lar(id), q=proj(hh.u,hh.v);
        if(p){ p.oculta=false; p.casa=-1; p.u=hh.u; p.v=hh.v; p.anim=null; }
        r.carrega=r.carrega.filter(x=>x!==id);
        for(let j=0;j<22;j++) brilhos.push({x:q.x+rnd(-0.3,0.3)*q.c,y:q.y-rnd(0,1.4)*q.c,vx:rnd(-20,20),vy:rnd(-70,-20),t:0,d:rnd(0.7,1.4),r:rnd(2,6)});
        brilhos.push({x:q.x,y:q.y-q.c*0.6,vx:0,vy:0,t:0,d:0.8,r:q.c*1.6,luz:true});
        r.i++;
        if(r.i<r.lista.length) alvoPeca(); else { r.est='parte'; r.tx=TORRE.x; r.ty=TORRE.y; r.th=12; r.w=1.9; Som.anjo(); }
      }
    }
    else if(r.est==='parte'){ r.a=clamp01((r.h-14)/70); if(r.h<18&&Math.hypot(r.x-TORRE.x,r.y-TORRE.y)<20){ const cb=r.cb; anj=null; cb&&cb(); return; } }
    // vista pelo sentido do voo, com histerese e fusão suave entre os quadros
    const cand=r.est==='parte'?1:(Math.abs(r.vx)>80?(r.vx<0?2:3):0);
    if(cand!==r.vistaAlvo){ r.vistaAlvo=cand; r.candT=0; } else r.candT+=dt;
    if(cand!==r.vista&&r.candT>0.25){ r.vistaAnt=r.vista; r.vista=cand; r.mix=0; }
    r.mix=Math.min(1,r.mix+dt/0.4);
    r.inc+=((Math.max(-0.07,Math.min(0.07,r.vx*0.00018)))-r.inc)*Math.min(1,dt*4);
  }
  const brandura=(c,x,y,rad,al)=>foco(c,x,y,rad,[255,248,226],al);
  function desenhaAnjoTraz(dt,t){
    for(let i=brilhos.length-1;i>=0;i--){
      const b=brilhos[i]; b.t+=dt; if(b.t>=b.d){ brilhos.splice(i,1); continue; } b.x+=b.vx*dt; b.y+=b.vy*dt; const k=1-b.t/b.d;
      ctx.globalCompositeOperation='lighter'; foco(ctx,b.x,b.y,b.luz?b.r*(1.2-k*0.4):b.r*2,[255,250,232],(b.luz?0.6:0.85)*k); ctx.globalCompositeOperation='source-over';
    }
    const r=anj; if(!r||r.a<=0.02) return;
    const by=r.y+Math.sin(t*2.1)*r.h*0.012;
    ctx.globalCompositeOperation='lighter';
    brandura(ctx,r.x,by-r.h*0.55,r.h*1.15,0.34*r.a);
    brandura(ctx,r.x,by-r.h*0.6,r.h*0.6,0.22*r.a);
    if(r.est==='voa'&&r.i<r.lista.length){            // luz suave caindo sobre a próxima peça: várias manchas difusas, sem borda
      const hh=lar(r.lista[r.i]), q=proj(hh.u,hh.v), n=16;
      for(let j=0;j<=n;j++){ const f=j/n, x=r.x+(q.x-r.x)*f, y=(by-r.h*0.2)+((q.y-q.c*0.4)-(by-r.h*0.2))*f;
        brandura(ctx,x,y,r.h*0.17*(1-f)+q.c*0.7*f+8,(0.05+0.06*f)*r.a); }
    }
    ctx.globalCompositeOperation='source-over';
    const n=r.carrega.length, lista=r.carrega.map((id,j)=>{ const ang=t*0.9+j*6.283/Math.max(1,n); return {id,ang,prof:Math.sin(ang)}; }).sort((a,b)=>a.prof-b.prof);
    for(const o of lista){
      const p=pecas.get(o.id); if(!p) continue; const chave=`${p.cor}${p.tipo}_front`, sp=ASSETS.pecas[chave], im=img[chave]; if(!im) continue;
      const k=r.h*(0.15+0.03*o.prof)/sp.h, px=r.x+Math.cos(o.ang)*r.h*0.5, py=by-r.h*0.42+o.prof*r.h*0.07;
      ctx.save(); ctx.globalAlpha=r.a; ctx.drawImage(im,px-sp.ax*k,py-sp.h*k*0.5,sp.w*k,sp.h*k); ctx.restore();
    }
    desenhaExtra(ctx,`anjo_${r.vista}`,r.x,by,r.h,{alfa:r.a,inc:r.inc});
    ctx.globalCompositeOperation='lighter'; brandura(ctx,r.x,by-r.h*0.9,r.h*0.12,0.45*r.a); ctx.globalCompositeOperation='source-over';
  }
  function esquece(id){ const i=pend.findIndex(c=>c.id===id); if(i>=0) pend.splice(i,1); if(rep) rep.carrega=rep.carrega.filter(c=>c.id!==id); const p=pecas.get(id); if(p) p.oculta=false; }
  function passoCeifador(dt){
    for(const c of pend) if(!c.morta&&c.quando<=tempo){ c.morta=true; const p=pecas.get(c.id); if(p) p.oculta=true; Som.captura(); }
    if(!rep){ for(const c of pend.filter(c=>c.morta)) solta(c); return; }
    const r=rep; r.t+=dt;
    const prontas=()=>pend.filter(c=>c.morta&&!c.pega);
    const ataca=c=>{ const q=proj(posCasa(c.casa).u,posCasa(c.casa).v); r.alvo=c; r.zap=false; vai('ataque',1.05,{x:q.x,y:q.y-q.c*0.9,h:3*q.c}); };
    const leva=()=>vai('leva',3.8,{x:TORRE.x,y:TORRE.y,h:12});
    const px=r.x,py=r.y; const f=clamp01(r.t/r.dur), e=facil(f);
    const ir=()=>{ r.x=r.de.x+(r.para.x-r.de.x)*e; r.y=r.de.y+(r.para.y-r.de.y)*e; r.h=r.de.h+(r.para.h-r.de.h)*e; };
    if(r.est==='patrulha'){
      r.th+=0.16*dt; const o=orbita(r.th); r.x=o.x; r.y=o.y; r.h=o.h; r.vista=vistaOrbita(r.th); r.a=1;
      if(r.saindo) leva(); else if(prontas().length) ataca(prontas()[0]);
    } else if(r.est==='ataque'){
      ir(); r.vista=0;
      if(f>0.7&&!r.zap){ r.zap=true; const q=proj(posCasa(r.alvo.casa).u,posCasa(r.alvo.casa).v); for(let j=0;j<3;j++) lampejo(rnd(r.x-280,r.x+280),-20,q.x+rnd(-12,12),q.y-q.c*0.5,0); Som.ceifador(); }
      if(f>=1){ r.alvo.pega=true; r.carrega.push(r.alvo); r.est='colhe'; r.t=0; r.dur=1.3; r.de={x:r.x,y:r.y,h:r.h}; }
    } else if(r.est==='colhe'){
      r.vista=0; r.y=r.de.y+Math.sin(r.t*5)*r.h*0.02;
      if(r.saindo) leva(); else if(prontas().length) ataca(prontas()[0]); else if(r.t>=r.dur) leva();
    } else if(r.est==='leva'){
      ir(); const dx=r.x-px, dy=r.y-py; r.vista=Math.abs(dx)>Math.abs(dy)*1.6?(dx<0?2:3):1;
      r.a=f>0.85?1-(f-0.85)/0.15:1;
      if(f<0.45&&!r.saindo&&prontas().length) ataca(prontas()[0]);
      else if(f>=1){
        for(const c of r.carrega) solta(c); r.carrega=[]; for(const c of pend.filter(c=>c.morta&&!c.pega&&r.saindo)) solta(c);
        r.est='fora'; r.t=0; r.dur=1.8; r.a=0;
        if(r.saindo){ const cb=r.saindo; r.saindo=null; r.terminou=true; cb(); }
      }
    } else if(r.est==='fora'){
      r.a=0; if(r.t>=r.dur&&!r.terminou){ const o=orbita(Math.PI/2); r.x=TORRE.x; r.y=TORRE.y; r.h=12; vai('volta',3.6,o); }
    } else if(r.est==='volta'){
      ir(); r.vista=0; r.a=Math.min(1,f*5); if(f>=1){ r.est='patrulha'; r.th=Math.PI/2; }
    }
    if(r.a>0.02&&r.est!=='colhe'){ r.dx=r.x-px; }
    if(r.est!=='fora'&&r.a>0.05&&r.h>20) for(let j=0;j<(r.est==='patrulha'?1:2);j++) fumaca.push({x:r.x+rnd(-0.3,0.3)*r.h*0.4,y:r.y-r.h*rnd(0.05,0.5),vx:rnd(-10,10),vy:rnd(-20,-4),r:rnd(0.06,0.14)*r.h,t:0,d:rnd(0.9,1.5)});
  }
  function desenhaCeifador(t){
    const r=rep; if(!r||r.a<=0.02||r.est==='fora') return;
    foco(ctx,r.x,r.y-r.h*0.45,r.h*0.8,[70,10,110],0.3*r.a);
    desenhaExtra(ctx,`ceifador_${r.vista}`,r.x,r.y,r.h,{alfa:r.a,inc:Math.sin(t*1.5)*0.02});
    r.carrega.forEach((c,i)=>{
      const p=pecas.get(c.id); if(!p) return; const chave=`${p.cor}${p.tipo}_front`, sp=ASSETS.pecas[chave], im=img[chave]; if(!im) return;
      const hh=r.h*0.28*(r.est==='leva'?Math.max(0.2,r.a):1), k=hh/sp.h, off=(i-(r.carrega.length-1)/2)*r.h*0.22+Math.sin(t*3+i)*r.h*0.02;
      ctx.save(); ctx.globalAlpha=r.a; ctx.drawImage(im,r.x+off-sp.ax*k,r.y-r.h*0.03,sp.w*k,sp.h*k); ctx.restore();
    });
    ctx.globalCompositeOperation='lighter'; foco(ctx,r.x,r.y-r.h*0.72,r.h*0.1,[190,90,255],0.25*r.a); ctx.globalCompositeOperation='source-over';
  }
  function anjo(){
    const q=proj(4,4.4); fx.push({tipo:'anjo',t:0,dur:5,x:q.x,y:q.y,c:q.c});
  }
  const PORTAS=[1,5,7,9,11,12,14,4];
  const JAN_USO=[0,1,2,3,4,5,6,7,8,9,10,11,12,13,14];
  /* lado 'esq' = o jogador venceu: o povo ocupa a frente da tela; 'dir' = o oponente venceu: ocupa o fundo, de ponta a ponta. */
  function iniciaFesta(lado){
    const frente=lado==='esq', gente=[];
    const porta=x=>JANELAS[PORTAS.reduce((m,k)=>Math.abs(JANELAS[k][0]-x)<Math.abs(JANELAS[m][0]-x)?k:m,PORTAS[0])];
    let n=0;
    const poe=(x,y,fh,extra={})=>{
      const d=porta(x), i=(n*5+(extra.perto?3:0))%12;
      gente.push({i,flip:Math.random()<0.5,x0:d[0],y0:d[1]+d[3]*0.5,hd:d[3],wd:d[2],x1:x,y1:y,fh,atraso:0.2+n*0.13,anda:3.2+rnd(0,0.8),fase:rnd(0,6),...extra}); n++;
    };
    const fila=(y,qt,x0,x1,fh,jy)=>{ for(let j=0;j<qt;j++) poe(x0+(j+rnd(-0.3,0.3))*((x1-x0)/(qt-1)),y+rnd(-jy,jy),fh*rnd(0.93,1.08)); };
    if(frente){
      fila(642,7,30,W-30,0.44,6);            // fundo da multidão, mais recuado
      fila(690,9,40,W-40,0.55,10);           // meio
      // multidão colada na câmera: cortada na altura do joelho (fila A) e da canela (fila B)
      const colado=(qt,x0,x1,h,corte,deslocaX)=>{ for(let j=0;j<qt;j++) poe(x0+(j+deslocaX+rnd(-0.18,0.18))*((x1-x0)/(qt-0.5)),H+corte*h*rnd(0.94,1.06),h*rnd(0.94,1.08)/205.8,{perto:true}); };
      colado(9,70,W-70,300,0.17,0.5);   // até as canelas
      colado(8,60,W-60,335,0.30,0);     // até os joelhos
      for(const x of [70,200,1150,1280,330,1010]) poe(x,rnd(590,630),0.42,{});
      for(const [x,y] of [[28,470],[75,515],[40,560],[95,600],[30,640],[W-28,470],[W-75,515],[W-40,560],[W-95,600],[W-30,640]]) poe(x+rnd(-10,10),y+rnd(-8,8),0.52,{});   // laterais, um pouco mais recuados
      for(const [x,fh] of [[95,2.2],[1245,2.0],[700,1.75]]) poe(x+rnd(-30,30),H+rnd(130,170),fh,{perto:true}); // colados na câmera, da cintura para cima
    } else {
      const chao=(x,y)=>y+95*Math.pow(Math.min(1,Math.abs(x-672)/620),2.2);   // nas laterais o chão fica mais perto da câmera
      const filaF=(y,qt,x0,x1,fh,jy)=>{ for(let j=0;j<qt;j++){ const x=x0+(j+rnd(-0.3,0.3))*((x1-x0)/(qt-1)); poe(x,chao(x,y+rnd(-jy,jy)),fh*rnd(0.93,1.08)); } };
      filaF(338,11,90,W-90,1,5); filaF(366,13,60,W-60,1,6); filaF(396,6,70,W-70,1.1,4);
      for(const x of [250,520,820,1100]) poe(x,chao(x,rnd(405,425)),1.15,{});
    }
    [...gente].sort((p,q)=>q.y1-p.y1).forEach((g,r)=>{ g.atraso=0.2+r*0.14; });
    const VISTAS_JAN=['s4','s3','s4','s1','s4','s2','s3','s4'];
    const janelas=JAN_USO.map((k,j)=>({i:(j*7+3)%12,janela:JANELAS[k],vista:VISTAS_JAN[j%VISTAS_JAN.length],atraso:0.5+j*0.3,fase:rnd(0,6)})).filter(g=>g.janela[2]>=12&&g.janela[3]>=14);
    const conf=Array.from({length:90},()=>({x:rnd(0,W),y:rnd(-300,H),v:rnd(40,90),s:rnd(0.5,1.5),h:rnd(0,360),f:rnd(0,6)}));
    festa={t:0,lado,gente:gente.concat(janelas),conf,frente};
  }
  function lampejo(x,y,alvoX,alvoY,cor){
    const pts=[[x,y]]; const n=9;
    for(let i=1;i<=n;i++){ const f=i/n; pts.push([x+(alvoX-x)*f+(i<n?rnd(-26,26):0),y+(alvoY-y)*f]); }
    raios.push({pts,t:0,cor});
  }
  /* aldeões: sólidos, sem transparência. Os do chão saem das portas; os das janelas mostram só a parte de cima. */
  function desenhaFesta(dt,t,quando){
    if(!festa) return; if(quando==='antes') festa.t+=dt; const ft=festa.t;
    if(quando==='antes'){
    // janelas: busto de costas encaixado na abertura, com batente e sombra interna
    for(const g of festa.gente.filter(g=>g.janela)){
      const [x,y,w,h]=g.janela, k=Math.min(1,Math.max(0,(ft-g.atraso)/0.9)); if(k<=0) continue;
      const e=facil(k), chave=`v${g.i}_${g.vista||'s3'}`, sp=ASSETS.extras[chave], im=img[chave]; if(!im) continue;
      const corte=0.42, ks=Math.min(w/(0.6*sp.w),h*0.98/(corte*sp.h)), dw=sp.w*ks, dh=sp.h*corte*ks;
      const bx=x-w/2, by=y-h/2;
      ctx.save(); ctx.beginPath(); ctx.rect(bx,by,w,h); ctx.clip();
      ctx.fillStyle='#120b06'; ctx.fillRect(bx,by,w,h);
      const sobe=(1-e)*h, bal=Math.sin(ft*2.5+g.fase)*0.8;
      ctx.drawImage(im,0,0,sp.w,sp.h*corte,x-sp.ax*ks+bal,by+h-dh+sobe,dw,dh);
      const sh=ctx.createLinearGradient(0,by,0,by+h*0.35); sh.addColorStop(0,'rgba(0,0,0,0.45)'); sh.addColorStop(1,'rgba(0,0,0,0)'); ctx.fillStyle=sh; ctx.fillRect(bx,by,w,h*0.35);
      ctx.restore();
      ctx.strokeStyle='#2a190d'; ctx.lineWidth=Math.max(1.2,w*0.07); ctx.strokeRect(bx,by,w,h);
      ctx.fillStyle='#4a3220'; ctx.fillRect(bx-w*0.08,by+h,w*1.16,Math.max(1.5,h*0.07));
    }
    }
    if((quando==='antes')===festa.frente) return;
    const chao=chaoFesta();
    pintaChao(ctx,chao,ft,false);
  }
  function pintaChao(c,chao,ft,mascara){
    for(const {g,k,e,x,y} of chao){
      const hFinal=g.perto?g.fh*132.75*1.55:132.75*escY(g.y1)*1.55*(g.fh||1), h0=Math.max(18,g.hd*0.95), h=h0+(hFinal-h0)*e;
      const dancando=k>=1, quica=Math.abs(Math.sin(ft*(dancando?5.5:9)+g.fase))*h*(dancando?0.07:0.035);
      const quadro=!dancando?'s4':['s4','s1','s4','s2'][Math.floor((ft*2.6+g.fase)%4)];
      const emerge=ft-g.atraso<0.7?facil((ft-g.atraso)/0.7):1;
      c.save();
      if(emerge<1){ c.beginPath(); c.rect(g.x0-g.wd*0.7,g.y0-g.hd*1.1,g.wd*1.4,g.hd*1.1+g.hd*0.5); c.clip(); }
      if(!mascara) foco(c,x,y,h*0.3,[0,0,0],0.5);
      const chave=`v${g.i}_${quadro}`, im=img[chave], sp=ASSETS.extras[chave];
      if(im){
        const kk=h/sp.h, inc=Math.sin(ft*5.5+g.fase)*(dancando?0.07:0.03);
        c.translate(x,y-quica+(1-emerge)*h0); c.rotate(inc); if(g.flip) c.scale(-1,1);
        c.drawImage(im,-sp.ax*kk,-sp.h*kk,sp.w*kk,sp.h*kk);
      }
      c.restore();
    }
  }
  const chaoFesta=()=>{ const ft=festa.t; return festa.gente.filter(g=>!g.janela&&ft>g.atraso).map(g=>{
      const k=Math.min(1,(ft-g.atraso)/g.anda), e=facil(k);
      return {g,k,e,x:g.x0+(g.x1-g.x0)*e,y:g.y0+(g.y1-g.y0)*e};
    }).sort((a,b)=>a.y-b.y); };
  const [gm,gj]=mk(W,H);   // brilho das janelas, recortado pelos aldeões
  function mascaraFesta(c){
    c.globalCompositeOperation='destination-out'; c.globalAlpha=1;
    pintaChao(c,chaoFesta(),festa.t,true);
    c.fillStyle='#000';
    for(const g of festa.gente) if(g.janela&&festa.t>g.atraso){ const [x,y,w,h]=g.janela; c.fillRect(x-w/2-1,y-h/2-1,w+2,h+2); }
    c.globalCompositeOperation='lighter';
  }
  function desenhaConfete(dt,t){
    if(!festa||festa.t<0.6) return;
    const a=Math.min(1,(festa.t-0.6)/1.5);
    for(const p of festa.conf){
      p.y+=p.v*dt; if(p.y>H+10){ p.y=-10; }
      const x=p.x+Math.sin(t*1.6+p.f)*18;
      ctx.fillStyle=`hsla(${p.h},75%,62%,${0.85*a})`; ctx.save(); ctx.translate(x,p.y); ctx.rotate(t*2+p.f); ctx.fillRect(-3*p.s,-1.5*p.s,6*p.s,3*p.s); ctx.restore();
    }
  }
  /* ceifador e anjo: desenhados depois da luz (brilham por conta própria) */
  function desenhaSobrenatural(dt,t){
    for(let i=fx.length-1;i>=0;i--){
      const e=fx[i]; e.t+=dt; const f=e.t/e.dur; if(f>=1){ fx.splice(i,1); continue; }
    }
    // fumaça
    for(let i=fumaca.length-1;i>=0;i--){
      const p=fumaca[i]; p.t+=dt; if(p.t>=p.d){ fumaca.splice(i,1); continue; }
      p.x+=p.vx*dt; p.y+=p.vy*dt; const k=p.t/p.d;
      foco(ctx,p.x,p.y,p.r*(1+k*1.3),[10,6,16],0.5*(1-k));
    }
    desenhaCeifador(t); desenhaAnjoTraz(dt,t);
    // raios roxos
    ctx.globalCompositeOperation='lighter';
    for(let i=raios.length-1;i>=0;i--){
      const r=raios[i]; r.t+=dt; if(r.t>0.28){ raios.splice(i,1); continue; }
      const a=1-r.t/0.28, flick=(Math.floor(r.t*60)%2)?0.55:1;
      ctx.lineJoin='round';
      for(const [w,c] of [[9,`rgba(120,30,220,${0.25*a*flick})`],[4,`rgba(190,110,255,${0.7*a*flick})`],[1.6,`rgba(245,230,255,${a*flick})`]]){
        ctx.strokeStyle=c; ctx.lineWidth=w; ctx.beginPath(); r.pts.forEach(([x,y],j)=>j?ctx.lineTo(x,y):ctx.moveTo(x,y)); ctx.stroke();
      }
      if(r.t<0.08){ ctx.fillStyle=`rgba(140,60,230,${0.16*(1-r.t/0.08)})`; ctx.fillRect(0,0,W,H); }
    }
    ctx.globalCompositeOperation='source-over';
    // anjo
    for(const e of fx) if(e.tipo==='anjo'){
      const f=e.t/e.dur, luz=Math.pow(Math.sin(Math.PI*Math.min(1,f)),0.7);
      const subida=f<0.3?facil(f/0.3):1, saida=f>0.72?facil((f-0.72)/0.28):0;
      const alvoY=e.y-e.c*1.4, y=alvoY-e.c*3.8*(1-subida)-e.c*3*saida+Math.sin(t*2.2)*e.c*0.06, x=e.x;
      const alfa=Math.min(1,f/0.12)*(1-saida*0.9);
      ctx.globalCompositeOperation='lighter';
      // coluna de luz
      for(let j=0;j<=18;j++){ const f=j/18, yy=f*(e.y+e.c*0.3); foco(ctx,x+(e.x-x)*f,yy,e.c*(0.8+1.3*f),[255,248,228],0.035+0.05*f*luz*0+0.04*f*luz); }
      foco(ctx,x,y,e.c*3.6,[255,248,225],0.5*luz);
      foco(ctx,x,e.y+e.c*0.1,e.c*2.6,[255,255,255],0.5*luz);
      ctx.fillStyle=`rgba(255,248,230,${0.16*luz})`; ctx.fillRect(0,0,W,H);
      ctx.globalCompositeOperation='source-over';
      desenhaExtra(ctx,`anjo_0`,x,y+e.c*1.7,e.c*3.5,{alfa});
      ctx.globalCompositeOperation='lighter';
      foco(ctx,x,y-e.c*1.45,e.c*0.5,[255,240,170],0.5*alfa);
      for(let j=0;j<5;j++){ const sx=x+rnd(-1.6,1.6)*e.c, sy=e.y+e.c*0.4-rnd(0,3.5)*e.c; foco(ctx,sx,sy,rnd(3,9),[255,252,235],0.7*luz); }
      ctx.globalCompositeOperation='source-over';
    }
  }

  function desenha(dt,{fase,drama,atacante}){
    tempo+=dt; const t=tempo;
    passoPecas(dt); passoCeifador(dt); passoAnjo(dt); ajusta();
    viraAtacante=atacante;
    const amb=ambiente(fase), escuro=Math.max(amb.noite,drama);
    ctx.setTransform(K,0,0,K,0,0); ctx.globalCompositeOperation='source-over'; ctx.globalAlpha=1;
    ctx.imageSmoothingQuality='high';
    ctx.drawImage(img.bg,0,0,W,H);

    // céu do período e nuvens do drama, recortados pela máscara
    cx2.globalCompositeOperation='source-over'; cx2.clearRect(0,0,W,300);
    cx2.fillStyle=rgb(amb.ceu,amb.ceu[3]); cx2.fillRect(0,0,W,300);
    if(amb.noite>0.5&&drama<0.8){ cx2.fillStyle=`rgba(255,250,225,${(amb.noite-0.5)*2*(1-drama)})`;
      for(let i=0;i<90;i++){ const x=430+(i*89)%560, y=(i*47)%160; cx2.globalAlpha=0.5+0.5*Math.sin(t*2+i); cx2.fillRect(x,y,1.6,1.6); }
      cx2.globalAlpha=1; foco(cx2,540,46,34,[220,230,255],0.9); }
    if(drama>0.01){
      cx2.fillStyle=`rgba(42,46,58,${0.9*drama})`; cx2.fillRect(0,0,W,300);
      for(const n of nuvens) foco(cx2,((n.x+t*n.v)%1500)-80,n.y,n.r,[[18,20,28],[75,80,95],[38,40,54]][n.tom],0.75*drama);
    }
    cx2.globalCompositeOperation='destination-in'; cx2.drawImage(img.mask,0,0,W,300,0,0,W,300);
    ctx.drawImage(ceu,0,0);

    // fumaça das chaminés
    for(const [i,[x,y]] of CHAMINES.entries()) for(let j=0;j<5;j++){ const f=(t*0.13+j/5+i*0.31)%1; foco(ctx,x+Math.sin(f*5+i)*9+f*14,y-f*60,7+f*20,[200,200,205],0.28*(1-f)); }

    // marcações no chão
    if(marcas.ultimo) for(const c of marcas.ultimo) quadroDoChao(c,'rgba(255,205,90,0.20)');
    if(marcas.xeque>=0) quadroDoChao(marcas.xeque,`rgba(220,30,30,${0.3+0.2*Math.sin(t*5)})`);
    if(marcas.sel>=0) quadroDoChao(marcas.sel,'rgba(255,215,100,0.35)','#ffd56a');
    for(const d of marcas.destinos) quadroDoChao(d.casa,d.captura?'rgba(235,70,50,0.38)':'rgba(70,200,150,0.34)',d.captura?'#ff7a5c':'#74f0bd');
    if(marcas.dica){ quadroDoChao(marcas.dica[0],null,'#63d4ff'); quadroDoChao(marcas.dica[1],`rgba(80,180,255,${0.25+0.15*Math.sin(t*4)})`,'#63d4ff'); }

    desenhaFesta(dt,t,'antes');
    // peças, do fundo para a frente
    ex.clearRect(0,0,W,H);
    const lista=[...pecas.values()].filter(p=>!p.oculta).sort((a,b)=>b.v-a.v);
    for(const [n,p] of lista.entries()){
      p.vista=vistaDe(p,drama);
      const r=retangulo(p), im=img[`${p.cor}${p.tipo}_${r.vista}`];
      foco(ctx,r.q.x,r.base-r.q.c*0.06,r.q.c*0.46,[0,0,0],0.55);
      const px=r.q.x, py=r.base-r.pulo;
      const pinta=c=>{ c.save(); c.translate(px,py); c.rotate(r.incl); c.drawImage(im,r.x-px,r.y-py,r.w,r.h); c.restore(); };
      pinta(ctx);
      ex.globalCompositeOperation='destination-out'; pinta(ex); ex.globalCompositeOperation='source-over'; // quem está na frente esconde os olhos de trás
      if(drama>0.02&&p.cor===atacante&&p.casa>=0) olhos(r,p.cor+p.tipo,drama,t,n*7);
    }

    desenhaFesta(dt,t,'depois');
    // mapa de luz (multiplicado sobre tudo)
    let base=mistura(amb.luz,[74,82,112],drama*0.82);
    if(raio>0) base=mistura(base,[235,240,255],raio);
    lx.globalCompositeOperation='source-over'; lx.fillStyle=rgb(base); lx.fillRect(0,0,W/2,H/2);
    lx.globalCompositeOperation='lighter';
    const L=Math.max(amb.noite,drama*0.8);
    if(L>0.02){
      JANELAS.forEach(([x,y],i)=>foco(lx,x/2,(y+14)/2,48,[255,150,60],0.55*L*tremor(t,i)));
      TOCHAS.forEach(([x,y],i)=>foco(lx,x/2,y/2,46,[255,140,50],0.7*L*tremor(t,i+30)));
      VELAS.forEach(([x,y],i)=>foco(lx,x/2,(y-20)/2,i<2?105:150,[255,162,76],0.78*L*velaVis(i)*tremor(t,i+40)));
      foco(lx,336,262,240,[170,122,80],0.55*L*tremor(t*0.5,50)); // luz de velas sobre o tabuleiro
    }
    ctx.globalCompositeOperation='multiply'; ctx.drawImage(lm,0,0,W,H);
    ctx.globalCompositeOperation='soft-light'; ctx.fillStyle=rgb(amb.tinta,amb.tinta[3]*(1-drama)); ctx.fillRect(0,0,W,H);
    if(drama>0.01){
      ctx.globalCompositeOperation='saturation'; ctx.fillStyle=`rgba(128,128,128,${0.45*drama})`; ctx.fillRect(0,0,W,H);
    }

    // brilhos que emitem luz
    ctx.globalCompositeOperation='lighter';
    if(L>0.02){
      const fm=!!festa&&festa.t>0, jc=fm?gj:ctx;
      if(fm){ gj.setTransform(1,0,0,1,0,0); gj.globalCompositeOperation='source-over'; gj.globalAlpha=1; gj.clearRect(0,0,W,H); gj.globalCompositeOperation='lighter'; }
      for(const [i,[x,y,w,h]] of JANELAS.entries()){
        const f=tremor(t,i)*L;
        jc.fillStyle=`rgba(255,166,58,${0.58*f})`; jc.fillRect(x-w/2,y-h/2,w,h);
        foco(jc,x,y,Math.max(w,h)*1.5,[255,150,50],0.3*f);
      }
      if(fm){ mascaraFesta(gj); gj.globalCompositeOperation='source-over'; ctx.drawImage(gm,0,0,W,H); }
      TOCHAS.slice(0,2).forEach(([x,y],i)=>{ ctx.globalAlpha=L; chama(ctx,x,y,17,t,i+30,1); ctx.globalAlpha=1; foco(ctx,x,y-7,26,[255,140,40],0.4*L); });
    }
    ctx.globalCompositeOperation='source-over';
    VELAS.forEach(([x,y],i)=>{ const v=velaVis(i); if(v>0.01){ ctx.globalAlpha=v; vela(x,y,i<2?0.75:1.35,t,i+40,L); ctx.globalAlpha=1; } });
    if(L>0.02){ ctx.globalCompositeOperation='lighter'; VELAS.forEach(([x,y],i)=>foco(ctx,x,y-(i<2?20:36),i<2?32:56,[255,160,60],0.4*L*velaVis(i)*tremor(t,i+40))); }

    desenhaConfete(dt,t); desenhaSobrenatural(dt,t);
    // sombrio: vinheta, chuva e relâmpagos
    ctx.globalCompositeOperation='source-over';
    if(drama>0.01){
      const g=ctx.createRadialGradient(W/2,H*0.62,250,W/2,H*0.55,820); g.addColorStop(0,'rgba(0,0,0,0)'); g.addColorStop(1,`rgba(3,2,10,${0.82*drama})`);
      ctx.fillStyle=g; ctx.fillRect(0,0,W,H);
      ctx.strokeStyle=`rgba(180,195,225,${0.22*drama})`; ctx.lineWidth=1; ctx.beginPath();
      for(const f of folhas){ const y=(f.y+t*f.v)%H, x=(f.x-t*60%W+W)%W; ctx.moveTo(x,y); ctx.lineTo(x-3,y+17); } ctx.stroke();
    }
    ctx.globalCompositeOperation='lighter'; ctx.drawImage(em,0,0);
    ctx.globalCompositeOperation='source-over';

    const calmo=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if(drama>0.7&&!calmo){ proxRaio-=dt; if(proxRaio<=0){ proxRaio=4+Math.random()*5; raio=1; Som.trovao(0.35); } }
    raio=Math.max(0,raio-dt*3.2);
    return amb.indice;
  }

  return {W,H,carrega,desenha,cria,envia,limpa,capturada,levadas,ocultar,anjoTraz,ceifadorLiga,ceifadorFim,anjo,festa:iniciaFesta,festaPara:()=>{festa=null;},pecas,movendo,acerta,casaEm,marcas,posCasa,lar,PERIODOS,
    set jogador(c){jogador=c;}, get jogador(){return jogador;}};
})();
