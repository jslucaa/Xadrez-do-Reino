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
    return Promise.all([um('bg',ASSETS.bg),um('sky',ASSETS.sky),...Object.entries(ASSETS.pecas).map(([k,p])=>um(k,p.src))]).then(()=>{ img.mask=img.sky; });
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
  function limpa(){ pecas.clear(); viraAtacante=null; }
  function cria(id,tipo){
    const h=lar(id);
    pecas.set(id,{id,cor:id[0],tipo,casa:-1,u:h.u,v:h.v,anim:null,vista:null});
  }
  /* Move uma peça (casa<0 = volta ao lugar de origem). */
  function envia(id,casa,{atraso=0,dur,salto=0,aoSair,aoChegar}={}){
    const p=pecas.get(id); if(!p) return 0;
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
    const lista=[...pecas.values()].filter(p=>p.casa>=0).sort((a,b)=>a.v-b.v);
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

  function desenha(dt,{fase,drama,atacante}){
    tempo+=dt; const t=tempo;
    passoPecas(dt); ajusta();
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

    // peças, do fundo para a frente
    ex.clearRect(0,0,W,H);
    const lista=[...pecas.values()].sort((a,b)=>b.v-a.v);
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

    // mapa de luz (multiplicado sobre tudo)
    let base=mistura(amb.luz,[74,82,112],drama*0.82);
    if(raio>0) base=mistura(base,[235,240,255],raio);
    lx.globalCompositeOperation='source-over'; lx.fillStyle=rgb(base); lx.fillRect(0,0,W/2,H/2);
    lx.globalCompositeOperation='lighter';
    const L=Math.max(amb.noite,drama*0.8);
    if(L>0.02){
      JANELAS.forEach(([x,y],i)=>foco(lx,x/2,(y+14)/2,48,[255,150,60],0.55*L*tremor(t,i)));
      TOCHAS.forEach(([x,y],i)=>foco(lx,x/2,y/2,46,[255,140,50],0.7*L*tremor(t,i+30)));
      VELAS.forEach(([x,y],i)=>foco(lx,x/2,(y-20)/2,i<2?105:150,[255,162,76],0.78*L*tremor(t,i+40)));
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
      for(const [i,[x,y,w,h]] of JANELAS.entries()){
        const f=tremor(t,i)*L;
        ctx.fillStyle=`rgba(255,166,58,${0.58*f})`; ctx.fillRect(x-w/2,y-h/2,w,h);
        ctx.fillStyle=`rgba(30,14,0,0.0)`; foco(ctx,x,y,Math.max(w,h)*1.5,[255,150,50],0.3*f);
      }
      TOCHAS.slice(0,2).forEach(([x,y],i)=>{ ctx.globalAlpha=L; chama(ctx,x,y,17,t,i+30,1); ctx.globalAlpha=1; foco(ctx,x,y-7,26,[255,140,40],0.4*L); });
    }
    ctx.globalCompositeOperation='source-over';
    VELAS.forEach(([x,y],i)=>vela(x,y,i<2?0.75:1.35,t,i+40,L));
    if(L>0.02){ ctx.globalCompositeOperation='lighter'; VELAS.forEach(([x,y],i)=>foco(ctx,x,y-(i<2?20:36),i<2?32:56,[255,160,60],0.4*L*tremor(t,i+40))); }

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

  return {W,H,carrega,desenha,cria,envia,limpa,pecas,movendo,acerta,casaEm,marcas,posCasa,lar,PERIODOS,
    set jogador(c){jogador=c;}, get jogador(){return jogador;}};
})();
