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
    return Promise.all([...Object.entries(ASSETS.camadas||{}).map(([k,p])=>um('c_'+k,p)),um('sky',ASSETS.sky),...Object.entries(ASSETS.pecas).map(([k,p])=>um(k,p.src)),...Object.entries(ASSETS.extras||{}).map(([k,p])=>um(k,p.src))]).then(()=>{
      // máscara do céu: branco -> alfa
      const [c,x]=mk(W,H); x.drawImage(img.sky,0,0,W,H);
      const d=x.getImageData(0,0,W,H); for(let i=0;i<d.data.length;i+=4) d.data[i+3]=d.data[i]; x.putImageData(d,0,0); img.mask=c; montaCenario();
    });
  }
  /* ---------- Cenário em camadas: floresta, árvores (com vento), castelo, casas (portas fechadas/abertas) e tabuleiro ---------- */
  // portas das casas: [x, yCentro, largura, altura]; a área da porta aberta vem da imagem com as portas abertas
  const PORTAS_N=[[65,388,45,83],[382,354,34,52],[575,330,22,35],[832,337,32,43],[1013,351,27,52],[1235,378,40,75]];
  let fr0=null, fr1=null;
  function montaCenario(){
    const [c0,x0]=mk(W,H); x0.drawImage(img.c_castelo,0,0,W,H); x0.drawImage(img.c_casas,0,0,W,H); x0.drawImage(img.c_tabuleiro,0,0,W,H); fr0=c0;
    const [c1,x1]=mk(W,H); x1.drawImage(img.c_casasA,0,0,W,H);
    const [cm,xm]=mk(W,H); xm.fillStyle='#fff'; try{ xm.filter='blur(3px)'; }catch(e){}
    for(const [x,y,w,h] of PORTAS_N) xm.fillRect(x-w/2-16,y-h/2-9,w+32,h+18);
    x1.globalCompositeOperation='destination-in'; x1.drawImage(cm,0,0); fr1=c1;
  }
  // vento: cada faixa horizontal das copas se desloca mais quanto mais alta; troncos quase não se mexem
  function desenhaArvores(t){
    const im=img.c_arvores; if(!im) return;
    const rajada=0.7+0.3*Math.sin(t*0.37)+0.18*Math.sin(t*0.91+1.3);
    for(const [xa,xb,base] of [[0,600,335],[880,W,300]]){
      for(let y=0;y<base;y+=3){
        const f=(base-y)/base, w=f*f*1.1, ond=Math.sin(t*1.25+y*0.011+xa*0.004)*2.6+Math.sin(t*2.9+y*0.031+xa*0.01)*1.1+Math.sin(t*0.6+y*0.004)*1.6;
        ctx.drawImage(im,xa,y,xb-xa,3,xa+w*rajada*ond,y,xb-xa,3);
      }
    }
  }
  function desenhaFrente(){
    if(!fr0) return; ctx.drawImage(fr0,0,0,W,H);
    const ab=festa?Math.min(1,festa.t*1.6):0;
    if(ab>0.01&&fr1){ ctx.globalAlpha=ab; ctx.drawImage(fr1,0,0,W,H); ctx.globalAlpha=1; }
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
  const VELAS=[];   // velas dos cantos removidas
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

  /* ---------- Anjo em camadas (sprite stacking): corpo + asas, que batem conforme a vista ---------- */
  // O corpo agora é montado por camadas: pés, vestido (com vento), mãos, cabeça. Coordenadas locais do vestido.
  // peça: [id, raizX, raizY, pontoNoCorpoX, pontoNoCorpoY, camada ('t' atrás do corpo, 'f' na frente), sinalRot, extraRot]
  const CORPO_ANJO={
    0:{vestido:'ad_0',partes:[['af1_0',70,252,1,'p'],['ad_0',0,0,1,'v'],['aL_0',16,100,1,'m'],['aR_0',146,100,1,'m'],['ah_0',41,-81,1,'c']],topo:-81,fim:305,cx:92,ombro:58},
    1:{vestido:'ad_1',partes:[['af1_1',71,236,1,'p'],['ad_1',0,0,1,'v'],['aL_1',20,126,1,'m'],['aR_1',150,112,1,'m'],['ah_1',55,-62,1,'c']],topo:-62,fim:310,cx:94,ombro:58},
    2:{vestido:'ad_2',partes:[['af2_2',160,240,1,'p'],['af1_2',122,246,1,'p'],['ad_2',0,0,1,'v'],['aR_2',92,138,1,'m'],['aL_2',0,112,1,'m'],['ah_2',28,-60,1,'c']],topo:-70,fim:300,cx:112,ombro:56},
    3:{vestido:'ad_3',partes:[['af2_3',60,246,1,'p'],['af1_3',100,240,1,'p'],['ad_3',0,0,1,'v'],['aL_3',108,138,1,'m'],['aR_3',196,112,1,'m'],['ah_3',100,-60,1,'c']],topo:-70,fim:300,cx:128,ombro:56}
  };
  const ANJO={
    0:{lo:-50,hi:54,thB:-32,thA:-44,S:[[17,146,100,-16,0,'t',-1,0],[18,8,100,16,0,'t',1,0]],
       B:[[12,38,8,-30,0,'t',0,-52],[13,31,8,30,0,'t',0,52]],A:[[10,40,8,-30,0,'t',0,-38],[11,21,8,30,0,'t',0,38]]},
    1:{lo:-50,hi:54,thB:-32,thA:-44,S:[[19,146,100,-14,0,'f',-1,0],[20,8,100,18,0,'f',1,0]],
       B:[[15,40,8,-26,0,'f',0,-52],[16,36,8,34,0,'f',0,52]],A:[[15,40,8,-26,0,'f',0,-38],[16,36,8,34,0,'f',0,38]]},
    2:{lo:-20,hi:50,thB:-99,thA:-99,S:[[22,8,100,26,0,'t',1,16],[22,8,100,30,6,'f',1,0]]},
    3:{lo:-20,hi:50,thB:-99,thA:-99,S:[[23,146,100,-26,0,'t',-1,16],[23,146,100,-22,6,'f',-1,0]]}
  };
  const ASA=2.0;   // asas massivas: o dobro do tamanho original
  /* Vento: o tecido é desenhado em faixas horizontais divididas em segmentos contínuos (cada segmento vai de um nó ao próximo, sem frestas).
     Cada nó se desloca por um ruído de várias frequências: o peito e o capuz quase não se mexem; as pontas das mangas e as barras da saia sacodem à vontade.
     Só o vestido/capa recebe isso; caveira, cabeça e pés ficam rígidos (as mãos seguem só um pouco a ponta da manga). */
  const hashR=n=>{ const x=Math.sin(n*127.1+311.7)*43758.5453; return x-Math.floor(x); };
  const ruido=x=>{ const i=Math.floor(x), f=x-i, u=f*f*(3-2*f); return (hashR(i)*(1-u)+hashR(i+1)*u)*2-1; };   // ruído suave -1..1
  const suave=(x,a,b)=>{ x=Math.min(1,Math.max(0,(x-a)/(b-a))); return x*x*(3-2*x); };
  function ventoDesloc(f,xf,t,seed,amp,vento,ini){
    const ax=Math.abs(xf), base=f<ini?0:Math.pow((f-ini)/(1-ini),1.1);
    const wsup=(0.06+1.4*suave(ax,0.2,0.95))*suave(f,0.03,0.22);      // parte de cima: só as pontas laterais (mangas) balançam
    const winf=base*(0.65+0.9*ax), s=suave(f,0.4,0.68), w=wsup*(1-s)+winf*s;   // saia: cresce até a barra e para as pontas
    const rajada=1+0.5*ruido(t*0.65+seed*7);
    const a=ruido(t*2.4+f*5.5+seed)*0.95+ruido(t*5.3+f*11+xf*3+seed*3.3)*0.75+ruido(t*9.1+f*17-xf*5+seed*1.9)*0.4+Math.sin(t*3.5+f*6.5+seed)*0.35;
    return [w*amp*rajada*(vento+a), w*amp*0.3*(ruido(t*3.9+xf*4+f*8+seed*5)+0.4*Math.sin(t*6.3+f*10+xf*5))];
  }
  const gradeVento=new Map(); let gradeT=-1;
  function tecidoVento(c,im,sp,bx,by,k,t,{amp=6,ini=0.2,seed=0,vento=-0.6,fatia=3,seg=12,inv=false}={}){
    if(t!==gradeT){ gradeVento.clear(); gradeT=t; }
    const chave=`${sp.w}|${sp.h}|${amp}|${ini}|${seed}|${vento}|${fatia}|${seg}|${inv}`; let g=gradeVento.get(chave);
    if(!g){ g=[]; for(let y=0;y<=sp.h+fatia-1;y+=fatia){ const f=Math.min(1,y/sp.h), nos=[]; for(let j=0;j<=seg;j++){ const r=ventoDesloc(f,(j/seg)*2-1,t+(inv?0.12:0),seed,amp,vento,ini); if(inv) r[0]=-r[0]; if(j&&r[0]<nos[j-1][0]-sp.w/seg*0.75) r[0]=nos[j-1][0]-sp.w/seg*0.75; nos.push(r); } g.push(nos); } gradeVento.set(chave,g); }
    const sw=sp.w/seg; let i=0;
    for(let y=0;y<sp.h;y+=fatia,i++){
      const hh=Math.min(fatia,sp.h-y), a=g[i], b=g[i+1]||g[i], mdy=r=>r.reduce((q,v)=>q+v[1],0)/r.length, ya=mdy(a), yb=Math.max(ya-hh*0.75,mdy(b));   // a altura é a mesma em toda a linha, para as linhas se encostarem sempre
      for(let j=0;j<seg;j++){
        const sx=Math.round(j*sw), sx2=Math.round((j+1)*sw), x0=bx+(sx+(a[j][0]+b[j][0])/2)*k, x1=bx+(sx2+(a[j+1][0]+b[j+1][0])/2)*k;
              // topo e base da célula seguem os vizinhos: sem frestas verticais
        c.drawImage(im,sx,y,sx2-sx,hh,x0,by+(y+ya)*k,x1-x0+1.2,(hh+yb-ya)*k+1.4);
      }
    }
  }
  /* fase 0..1 = um ciclo de batida: subida lenta (62%) e descida rápida (38%); o ângulo é contínuo e, na parte baixa, as asas trocam para as poses caídas.
     Cada peça fica atrás do corpo (asas de frente) ou na frente dele (de costas), e as raízes saem das costas, entre as omoplatas. */
  function desenhaAnjoSprite(c,x,yBase,h,vista,fase,{alfa=1,inc=0,t=0}={}){
    const cfg=ANJO[vista], co=CORPO_ANJO[vista], vs=ASSETS.extras[co.vestido]; if(!vs||!img[co.vestido]) return;
    const f=((fase%1)+1)%1, pf=f<0.62?0.5*f/0.62:0.5+0.5*(f-0.62)/0.38, u=0.5-0.5*Math.cos(pf*6.2832), sa=cfg.lo+(cfg.hi-cfg.lo)*u;
    const tipo=sa<cfg.thA?'A':sa<cfg.thB?'B':'S';
    const k=h/(co.fim-co.topo), bob=-Math.cos(pf*6.2832)*0.02*h;
    const ox=x-co.cx*k, oy=yBase-co.fim*k+bob;      // origem do vestido na tela
    const peca=pt=>{
      const [id,rx,ry,dx,dy,,sg,ex]=pt, sp=ASSETS.extras['anjoP_'+id], pi=img['anjoP_'+id]; if(!pi) return;
      const graus=tipo==='S'?(sg*sa+(ex?sg*ex:0)):(ex||0), kk=k*ASA;
      c.save(); c.translate(ox+(co.cx+dx)*k,oy+(co.ombro+dy)*k); c.rotate(-graus*Math.PI/180); c.drawImage(pi,-rx*kk,-ry*kk,sp.w*kk,sp.h*kk); c.restore();
    };
    c.save(); c.globalAlpha*=alfa; c.translate(x,yBase); c.rotate(inc); c.translate(-x,-yBase);
    for(const pt of cfg[tipo]) if(pt[5]==='t') peca(pt);
    for(const [id,px,py,,tp] of co.partes){
      const sp=ASSETS.extras[id], im=img[id]; if(!im) continue;
      if(tp==='v'){   // vestido em 3 camadas da mesma imagem: trás vai para um lado, frente para o outro, meio fica parado
        const W={ini:0.1,seed:vista*1.7,vento:-0.8};
        c.save(); try{ c.filter='brightness(0.78)'; }catch(e){} tecidoVento(c,im,sp,ox+px*k,oy+py*k,k,t,{...W,amp:22,inv:true}); c.restore();
        c.drawImage(im,ox+px*k,oy+py*k,sp.w*k,sp.h*k);
        c.save(); c.globalAlpha*=0.92; tecidoVento(c,im,sp,ox+px*k,oy+py*k,k,t,{...W,amp:19}); c.restore();
      }
      else c.drawImage(im,ox+px*k,oy+py*k,sp.w*k,sp.h*k);
    }
    for(const pt of cfg[tipo]) if(pt[5]==='f') peca(pt);
    c.restore();
  }
  /* ---------- Anjo da nova partida: devolve as peças levadas pelo ceifador, uma a uma, ao lado do tabuleiro ---------- */
  let anj=null; const brilhos=[];
  const levadas=()=>[...pecas.values()].filter(p=>p.oculta).map(p=>p.id);
  const ocultar=id=>{ const p=pecas.get(id); if(p) p.oculta=true; };
  function anjoTraz(ids,cb){
    const ord=ids.slice().sort((a,b)=>proj(lar(a).u,lar(a).v).x-proj(lar(b).u,lar(b).v).x);
    anj={est:'chega',x:TORRE.x,y:TORRE.y,h:12,vx:0,vy:0,vh:0,a:0,tx:672,ty:335,th:300,w:2.4,lista:ord,carrega:ord.slice(),cb,i:0,
         vista:0,vistaAnt:0,vistaAlvo:0,candT:0,mix:1,inc:0,fase:0};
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
    r.fase+=dt*(1.3+Math.hypot(r.vx,r.vy)/260);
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
    desenhaAnjoSprite(ctx,r.x,by,r.h*0.7,r.vista,r.fase,{alfa:r.a,inc:r.inc,t});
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
    // a vista do corpo só muda depois de se firmar por um instante; a troca acontece escondida por uma nuvem de fumaça (sem giro de sprite)
    { if(r.vm===undefined){ r.vm=r.vista; r.vc=r.vista; r.vct=0; r.vt=r.vista; r.fumT=0; r.troc=false; }
      if(r.vista!==r.vc){ r.vc=r.vista; r.vct=0; } else r.vct+=dt;
      if(r.vct>0.2) r.vt=r.vc;
      if(r.fumT===0&&r.vm!==r.vt){ r.fumT=0.0001; r.troc=false; r.olhar=r.vt===2||r.vt===3?r.vt:(r.dx<0?2:3); }
      if(r.fumT>0){ r.fumT+=dt;
        if(r.fumT>=0.42&&!r.troc){ r.vm=r.vt; r.troc=true; }
        if(r.fumT>=0.9){ r.fumT=0; r.troc=false; } }
      r.fum=r.fumT>0?Math.sin(Math.PI*Math.min(1,r.fumT/0.9)):0; }
    if(r.a>0.02&&r.est!=='colhe'){ r.dx=r.x-px; }
    if(r.est!=='fora'&&r.a>0.05&&r.h>20) for(let j=0;j<(r.est==='patrulha'?1:2);j++) fumaca.push({x:r.x+rnd(-0.3,0.3)*r.h*0.4,y:r.y-r.h*rnd(0.05,0.5),vx:rnd(-10,10),vy:rnd(-20,-4),r:rnd(0.06,0.14)*r.h,t:0,d:rnd(0.9,1.5)});
  }
  /* Ceifador em camadas: foice (atrás), capa com vento, costelas, caveira (que olha para os lados) e mãos.
     Posições em pixels da capa. nk = ponto do pescoço (onde a caveira se encaixa nas costelas), em pixels da peça de costelas/caveira. */
  const CEIF={   // foice segurada com as duas mãos: gE e gD são os pontos da haste (px da peça) que ficam nas mãos; as mãos ficam nas aberturas das mangas (ox,oy = centro da palma)
    0:{gE:[25,48],gD:[190,125],cranio:{x:166,y:70,s:1.2},costelas:{x:160,y:78,s:1.3},
       maoE:{x:80,y:84,s:1.3,ox:17,oy:13},maoD:{x:266,y:139,s:1.3,ox:19,oy:15}},
    1:{gE:[12,122],gD:[180,48],maoE:{x:10,y:157,s:1.3,ox:16,oy:15},maoD:{x:291,y:117,s:1.3,ox:17,oy:14}},
    2:{gE:[12,122],gD:[180,48],cranio:{x:78,y:72,s:1.2},costelas:{x:92,y:76,s:1.3},
       maoE:{x:40,y:125,s:1.3,ox:13,oy:12},maoD:{x:215,y:90,s:1.3,ox:16,oy:17}},
    3:{gE:[25,48],gD:[190,125],cranio:{x:203,y:72,s:1.2},costelas:{x:190,y:76,s:1.3},
       maoE:{x:60,y:90,s:1.3,ox:20,oy:17},maoD:{x:240,y:125,s:1.3,ox:13,oy:13}}
  };
  const NECO={0:[31,41],2:[24,40],3:[46,40]};      // pescoço, no quadro original do torso de cada vista
  const CRANIO_OFF={0:[19,3],2:[3,3],3:[38,3]};    // canto da caveira dentro desse quadro
  const COSTELA_OFF={0:[3,41],2:[12,30],3:[3,31]};
  const bufC=document.createElement('canvas'), bg=bufC.getContext('2d');   // camada de dentro do robe (capa de trás + ossos recortados)
  const skSt={v:0,g:0,troc:false,t:0}; let olhosW=[]; const EYES={0:[[7,19],[17.5,19]],2:[[12,18]],3:[[17.5,18]]};   // olhos no quadro de cada caveira
  const AMPC=22;
  /* Pilha: capa de trás -> costelas e caveira (só aparecem dentro do robe) -> capa da frente (capuz, mangas, saia, com vento) -> foice -> mãos. */
  function desenhaCeifadorSprite(c,x,yBase,h,vista,t,{alfa=1,inc=0,olhar=null}={}){
    const cs=ASSETS.extras['rc_'+vista], ci=img['rc_'+vista], cn=img['rn_'+vista], cfg=CEIF[vista]; if(!cs||!ci) return;
    const k=h/cs.h, bx=x-cs.ax*k, by=yBase-cs.h*k, M=Math.ceil(120*k)+3, bw=Math.ceil(cs.w*k)+2*M, bh=Math.ceil(cs.h*k)+2*M;
    const V={amp:AMPC,ini:0.14,seed:vista*2.3,vento:-0.9};                 // capa da frente (por cima dos ossos)
    const VB={amp:AMPC*0.3,ini:0.14,seed:vista*2.3+40,vento:-0.4};            // capa base: mexe pouco
    const VT={amp:AMPC*1.15,ini:0.1,seed:vista*2.3,vento:-0.9,inv:true};   // capa de trás: vai para o lado oposto da da frente
    const ct=img['rt_'+vista], ctS=ASSETS.extras['rt_'+vista];
    const P=(cx,x0,y0,chave,px,py,s,ox=0,oy=0)=>{ const sp=ASSETS.extras[chave], im=img[chave]; if(!im) return null; const dx=x0+(px-ox*s)*k, dy=y0+(py-oy*s)*k; cx.drawImage(im,dx,dy,sp.w*s*k,sp.h*s*k); return [dx,dy,sp.w*s*k,sp.h*s*k]; };
    const sombra=(r,a0,a1)=>{ if(!r) return; const gr=bg.createLinearGradient(0,r[1],0,r[1]+r[3]); gr.addColorStop(0,`rgba(6,4,12,${a0})`); gr.addColorStop(1,`rgba(6,4,12,${a1})`); bg.fillStyle=gr; bg.fillRect(r[0],r[1],r[2],r[3]); };
    // 1) dentro do robe
    if(bufC.width<bw||bufC.height<bh){ bufC.width=Math.max(bw,bufC.width); bufC.height=Math.max(bh,bufC.height); }
    bg.setTransform(1,0,0,1,0,0); bg.globalAlpha=1; bg.globalCompositeOperation='source-over'; bg.clearRect(0,0,bufC.width,bufC.height);
    tecidoVento(bg,ci,cs,M,M,k,t,VB);
    bg.globalCompositeOperation='source-atop';       // os ossos só aparecem onde há robe atrás deles
    if(cfg.costelas){ const o=COSTELA_OFF[vista], n=NECO[vista], s=cfg.costelas.s; sombra(P(bg,M,M,'rb_'+vista,cfg.costelas.x,cfg.costelas.y,s,n[0]-o[0],n[1]-o[1]),0.45,0.3); }
    if(cfg.cranio){
      // a caveira acompanha o voo: olha para a frente, para a esquerda e para a direita, girando de forma contínua (achata, troca o quadro no ponto mais estreito e abre de novo)
      const dt=Math.min(0.1,Math.max(0,t-skSt.t)); skSt.t=t;
      const yaw=Math.sin(t*0.55+vista)*0.75+Math.sin(t*0.23+1.2+vista)*0.55;
      const alvo=olhar?olhar:vista===0?(yaw<-0.6?2:yaw>0.6?3:0):(Math.sin(t*0.4+vista)>0.5?0:vista);
      if(skSt.g>0){ skSt.g+=dt; if(skSt.g>=0.14&&!skSt.troc){ skSt.v=(skSt.v!==0&&alvo!==0&&skSt.v!==alvo)?0:alvo; skSt.troc=true; } if(skSt.g>=0.28){ skSt.g=0; skSt.troc=false; } }
      else if(alvo!==skSt.v) skSt.g=0.0001;
      const v=skSt.v, s=cfg.cranio.s, n=NECO[v], o=CRANIO_OFF[v], desl=vista===0?yaw*3.5:0;
      const sx=skSt.g>0?1-0.4*Math.sin(Math.PI*Math.min(1,skSt.g/0.28)):1, nx=M+(cfg.cranio.x+desl)*k, ny=M+cfg.cranio.y*k;
      bg.save(); bg.translate(nx,ny); bg.rotate(yaw*0.035); bg.scale(sx,1); bg.translate(-nx,-ny);
      sombra(P(bg,M,M,'rk_'+v,cfg.cranio.x+desl,cfg.cranio.y,s,n[0]-o[0],n[1]-o[1]),0.5,0.18);
      bg.restore();
      olhosW=(EYES[v]||[]).map(e=>({x:bx+(cfg.cranio.x+desl+(e[0]-(n[0]-o[0]))*s)*k, y:by+(cfg.cranio.y+(e[1]-(n[1]-o[1]))*s)*k}));
    } else olhosW=[];
    if(ct&&ctS){ bg.globalCompositeOperation='destination-over'; tecidoVento(bg,ct,ctS,M+ctS.ox*k,M+ctS.oy*k,k,t,VT); }
    bg.globalCompositeOperation='source-over';
    // 2) capa da frente por cima dos ossos
    if(cn) tecidoVento(bg,cn,cs,M,M,k,t,V);
    // foice e mãos: seguem um pouco a ponta da manga. De costas o personagem segura a foice NA FRENTE do corpo: então ficam atrás de toda a capa.
    const dm=(px,py)=>{ const r=ventoDesloc(py/cs.h,(px/cs.w)*2-1,t,V.seed,V.amp,V.vento,V.ini); return [r[0]*0.35,r[1]*0.35]; };
    const dE=dm(cfg.maoE.x,cfg.maoE.y), dD=dm(cfg.maoD.x,cfg.maoD.y), hE={x:cfg.maoE.x+dE[0],y:cfg.maoE.y+dE[1]}, hD={x:cfg.maoD.x+dD[0],y:cfg.maoD.y+dD[1]};
    const foice=(cx,x0,y0)=>{ const sp=ASSETS.extras['rs_'+vista], im=img['rs_'+vista]; if(!im) return;
      const vx=hD.x-hE.x, vy=hD.y-hE.y, gx=cfg.gD[0]-cfg.gE[0], gy=cfg.gD[1]-cfg.gE[1];
      const s2=Math.hypot(vx,vy)/Math.hypot(gx,gy), rot=Math.atan2(vy,vx)-Math.atan2(gy,gx);
      cx.save(); cx.translate(x0+hE.x*k,y0+hE.y*k); cx.rotate(rot); cx.drawImage(im,-cfg.gE[0]*s2*k,-cfg.gE[1]*s2*k,sp.w*s2*k,sp.h*s2*k); cx.restore(); };
    const maos=(cx,x0,y0)=>{ P(cx,x0,y0,'rhL_'+vista,hE.x,hE.y,cfg.maoE.s,cfg.maoE.ox,cfg.maoE.oy); P(cx,x0,y0,'rhR_'+vista,hD.x,hD.y,cfg.maoD.s,cfg.maoD.ox,cfg.maoD.oy); };
    if(vista===1){ bg.globalCompositeOperation='destination-over'; maos(bg,M,M); foice(bg,M,M); bg.globalCompositeOperation='source-over'; }
    c.save(); c.globalAlpha*=alfa; c.translate(x,yBase); c.rotate(inc); c.translate(-x,-yBase);
    c.drawImage(bufC,0,0,bw,bh,bx-M,by-M,bw,bh);
    if(vista!==1){ foice(c,bx,by); maos(c,bx,by); }
    c.restore();
  }
  /* ---- fumaça da virada e chamas dos olhos (partículas em coordenadas do mundo: ficam para trás e formam o rastro) ---- */
  const mkTex=(n,fn)=>{ const cv=document.createElement('canvas'); cv.width=cv.height=n; fn(cv.getContext('2d'),n); return cv; };
  const texFogo=mkTex(48,(g,n)=>{ const gr=g.createRadialGradient(n/2,n/2,0,n/2,n/2,n/2); gr.addColorStop(0,'rgba(255,250,200,1)'); gr.addColorStop(0.25,'rgba(255,190,60,0.9)'); gr.addColorStop(0.6,'rgba(230,70,20,0.45)'); gr.addColorStop(1,'rgba(160,20,10,0)'); g.fillStyle=gr; g.fillRect(0,0,n,n); });
  const texFumo=mkTex(96,(g,n)=>{ for(let i=0;i<9;i++){ const cx=n/2+(Math.random()-0.5)*n*0.35, cy=n/2+(Math.random()-0.5)*n*0.35, r=n*(0.2+Math.random()*0.18), gr=g.createRadialGradient(cx,cy,0,cx,cy,r); gr.addColorStop(0,'rgba(105,88,128,0.6)'); gr.addColorStop(0.6,'rgba(62,50,80,0.32)'); gr.addColorStop(1,'rgba(20,15,30,0)'); g.fillStyle=gr; g.fillRect(0,0,n,n); } });
  const pFogo=[], pFumo=[], pVira=[]; let partT=null;
  function fumacaVirada(r,t){       // nuvem que esconde a troca de vista; poupa a cabeça para a caveira continuar à mostra
    const f=r.fum||0; if(f<=0.02||partT===null) return;
    const n=Math.round(f*5*(r.est==='fora'?0:1));
    for(let i=0;i<n&&pVira.length<70;i++){
      const hy=Math.random(), y=r.y-r.h*(0.12+hy*hy*0.62), x=r.x+(Math.random()-0.5)*r.h*0.75;   // concentrada no corpo e na saia, pouco na cabeça
      pVira.push({x,y,vx:(Math.random()-0.5)*r.h*0.25-r.h*0.05,vy:-r.h*(0.05+Math.random()*0.14),t:0,dur:0.9+Math.random()*0.6,s:r.h*(0.16+Math.random()*0.18),g:r.h*0.35,rot:Math.random()*6,a:0.2+Math.random()*0.16});
    }
  }
  function atualizaDesenhaParticulas(t){
    const dt=partT===null?0:Math.min(0.05,Math.max(0,t-partT)); partT=t; const r=rep;
    if(r&&r.a>0.1&&r.est!=='fora'&&olhosW.length){
      const u=r.h/180;
      olhosW.forEach(e=>{
        for(let i=0,nf=dt*70*r.a;i<nf+Math.random()-0.5&&pFogo.length<500;i++) pFogo.push({x:e.x+(Math.random()-0.5)*2*u,y:e.y+(Math.random()-0.5)*2*u,vx:(-6+(Math.random()-0.5)*8)*u,vy:-(14+Math.random()*26)*u,t:0,dur:0.4+Math.random()*0.45,s:(1.3+Math.random()*1.5)*u,ph:Math.random()*6});
        for(let i=0,ns=dt*36*r.a;i<ns+Math.random()-0.5&&pFumo.length<400;i++) pFumo.push({x:e.x+(Math.random()-0.5)*3*u,y:e.y-2*u,vx:(-10+(Math.random()-0.5)*10)*u,vy:-(10+Math.random()*16)*u,t:0,dur:1.3+Math.random()*1.1,s:(3+Math.random()*3)*u,rot:Math.random()*6,ph:Math.random()*6});
      });
    }
    // fumaça (normal)
    for(let i=pFumo.length-1;i>=0;i--){ const p=pFumo[i]; p.t+=dt; if(p.t>=p.dur){ pFumo.splice(i,1); continue; } p.x+=p.vx*dt+Math.sin(t*2+p.ph)*6*dt; p.y+=p.vy*dt; p.vy*=0.992;
      const k=p.t/p.dur, sz=p.s*(1+k*3.2); ctx.save(); ctx.globalAlpha=0.62*Math.sin(Math.PI*Math.min(1,k*1.15))*(1-k*0.3); ctx.translate(p.x,p.y); ctx.rotate(p.rot+k); ctx.drawImage(texFumo,-sz,-sz,sz*2,sz*2); ctx.restore(); }
    // nuvem da virada
    for(let i=pVira.length-1;i>=0;i--){ const p=pVira[i]; p.t+=dt; if(p.t>=p.dur){ pVira.splice(i,1); continue; } p.x+=p.vx*dt; p.y+=p.vy*dt;
      const k=p.t/p.dur, sz=p.s*(0.7+k*1.1); ctx.save(); ctx.globalAlpha=p.a*Math.sin(Math.PI*k); ctx.translate(p.x,p.y); ctx.rotate(p.rot+k*0.8); ctx.drawImage(texFumo,-sz,-sz,sz*2,sz*2); ctx.restore(); }
    // chamas (aditivas)
    ctx.save(); ctx.globalCompositeOperation='lighter';
    for(let i=pFogo.length-1;i>=0;i--){ const p=pFogo[i]; p.t+=dt; if(p.t>=p.dur){ pFogo.splice(i,1); continue; } p.x+=p.vx*dt+Math.sin(t*14+p.ph)*10*dt; p.y+=p.vy*dt;
      const k=p.t/p.dur, w=p.s*(1-k*0.75)*(0.8+0.4*Math.sin(t*30+p.ph)); ctx.globalAlpha=Math.min(1,(1-k)*1.1); ctx.drawImage(texFogo,p.x-w,p.y-w*2.1,w*2,w*3.2); }
    if(r&&r.a>0.1&&r.est!=='fora'){ const u=r.h/180; olhosW.forEach(e=>{ const g=(2.6+0.7*Math.sin(t*23)+0.5*Math.sin(t*9.3))*u; ctx.globalAlpha=0.95*r.a; ctx.drawImage(texFogo,e.x-g,e.y-g,g*2,g*2); }); }
    ctx.restore();
  }
  /* Bandeiras do castelo: o pano foi recortado da imagem e é redesenhado em colunas que ondulam; presas ao mastro (borda direita), soltas à esquerda. */
  function desenhaBandeiras(t){
    [['flA',0],['flB',2.1]].forEach(([ch,seed])=>{
      const sp=ASSETS.extras[ch], im=img[ch]; if(!im) return;
      const raj=0.75+0.25*Math.sin(t*0.7+seed)+0.15*Math.sin(t*1.9+seed*2);
      for(let x=0;x<sp.w;x++){
        const d=(sp.w-1-x)/sp.w, amp=d*(1.2+d*2.4)*raj;            // quanto mais longe do mastro, mais balança
        const fase=t*9-d*7+seed, dy=amp*Math.sin(fase)+amp*0.45*Math.sin(t*15.5-d*11+seed*3), dx=d*Math.sin(fase+1.2)*1.4*raj;
        ctx.drawImage(im,x,0,1,sp.h,sp.ox+x+dx,sp.oy+dy,1.35,sp.h);
      }
    });
  }
  function desenhaCeifadorCorpo(t){
    const r=rep; if(!r||r.a<=0.02||r.est==='fora') return;
    foco(ctx,r.x,r.y-r.h*0.45,r.h*0.8,[70,10,110],0.3*r.a);
    desenhaCeifadorSprite(ctx,r.x,r.y,r.h,r.vm===undefined?r.vista:r.vm,t,{alfa:r.a*(1-0.28*(r.fum||0)),inc:Math.sin(t*1.5)*0.02,olhar:r.fumT>0?r.olhar:null});
    fumacaVirada(r,t); 
    r.carrega.forEach((c,i)=>{
      const p=pecas.get(c.id); if(!p) return; const chave=`${p.cor}${p.tipo}_front`, sp=ASSETS.pecas[chave], im=img[chave]; if(!im) return;
      const hh=r.h*0.28*(r.est==='leva'?Math.max(0.2,r.a):1), k=hh/sp.h, off=(i-(r.carrega.length-1)/2)*r.h*0.22+Math.sin(t*3+i)*r.h*0.02;
      ctx.save(); ctx.globalAlpha=r.a; ctx.drawImage(im,r.x+off-sp.ax*k,r.y-r.h*0.03,sp.w*k,sp.h*k); ctx.restore();
    });
    ctx.globalCompositeOperation='lighter'; foco(ctx,r.x,r.y-r.h*0.72,r.h*0.1,[190,90,255],0.25*r.a); ctx.globalCompositeOperation='source-over';
  }
  function desenhaCeifador(t){ desenhaCeifadorCorpo(t); atualizaDesenhaParticulas(t); }
  function anjo(){
    const q=proj(4,4.4); fx.push({tipo:'anjo',t:0,dur:5,x:q.x,y:q.y,c:q.c});
  }
  /* lado 'esq' = o jogador venceu: o povo ocupa a frente da tela; 'dir' = o oponente venceu: ocupa o fundo, de ponta a ponta. */
  function iniciaFesta(lado){
    const frente=lado==='esq', gente=[];
    const porta=x=>{ const o=PORTAS_N.slice().sort((a,b)=>Math.abs(a[0]-x)-Math.abs(b[0]-x)); return o[Math.random()<0.65?0:1]; };
    let n=0;
    const poe=(x,y,fh,extra={})=>{
      const d=porta(x), i=(n*5+(extra.perto?3:0))%12;
      gente.push({i,flip:Math.random()<0.5,x0:d[0],y0:d[1]+d[3]*0.5,hd:d[3],wd:d[2],x1:x,y1:y,fh,atraso:0.8+n*0.1,anda:7+rnd(0,2.4),fase:rnd(0,6),...extra}); n++;
    };
    const fila=(y,qt,x0,x1,fh,jy)=>{ for(let j=0;j<qt;j++) poe(x0+(j+rnd(-0.3,0.3))*((x1-x0)/(qt-1)),y+rnd(-jy,jy),fh*rnd(0.93,1.08)); };
    if(frente){
      fila(642,8,30,W-30,0.64,6);            // fundo da multidão, mais recuado
      fila(690,9,40,W-40,0.68,10);           // meio
      // multidão colada na câmera: cortada na altura do joelho (fila A) e da canela (fila B)
      const colado=(qt,x0,x1,h,corte,deslocaX)=>{ for(let j=0;j<qt;j++) poe(x0+(j+deslocaX+rnd(-0.18,0.18))*((x1-x0)/(qt-0.5)),H+corte*h*rnd(0.94,1.06),h*rnd(0.94,1.08)/205.8,{perto:true}); };
      colado(9,70,W-70,300,0.17,0.5);   // até as canelas
      colado(8,60,W-60,335,0.30,0);     // até os joelhos
      for(const x of [70,200,1150,1280,330,1010]) poe(x,rnd(590,630),0.6,{});
      for(const [x,y] of [[28,470],[75,515],[40,560],[95,600],[30,640],[W-28,470],[W-75,515],[W-40,560],[W-95,600],[W-30,640]]) poe(x+rnd(-10,10),y+rnd(-8,8),0.64,{});   // laterais, um pouco mais recuados
      for(const [x,fh] of [[95,2.2],[1245,2.0],[700,1.75]]) poe(x+rnd(-30,30),H+rnd(130,170),fh,{perto:true}); // colados na câmera, da cintura para cima
    } else {
      const chao=(x,y)=>y+165*Math.pow(Math.min(1,Math.abs(x-672)/620),1.7);   // nas laterais o chão fica mais perto da câmera
      const lado=x=>1-0.12*Math.min(1,Math.abs(x-672)/600);
      const filaF=(y,qt,x0,x1,fh,jy)=>{ for(let j=0;j<qt;j++){ const x=x0+(j+rnd(-0.3,0.3))*((x1-x0)/(qt-1)); poe(x,chao(x,y+rnd(-jy,jy)),fh*lado(x)*rnd(0.93,1.08)); } };
      filaF(338,11,90,W-90,0.62,5); filaF(366,13,60,W-60,0.62,6); filaF(396,6,70,W-70,0.68,4);
      for(const x of [250,520,820,1100]) poe(x,chao(x,rnd(405,425)),0.7*lado(x),{});
    }
    [...gente].sort((p,q)=>q.y1-p.y1).forEach((g,r)=>{ g.atraso=0.8+r*0.11; });
    const conf=Array.from({length:90},()=>({x:rnd(0,W),y:rnd(-300,H),v:rnd(40,90),s:rnd(0.5,1.5),h:rnd(0,360),f:rnd(0,6)}));
    festa={t:0,lado,gente,conf,frente};
  }
  function lampejo(x,y,alvoX,alvoY,cor){
    const pts=[[x,y]]; const n=9;
    for(let i=1;i<=n;i++){ const f=i/n; pts.push([x+(alvoX-x)*f+(i<n?rnd(-26,26):0),y+(alvoY-y)*f]); }
    raios.push({pts,t:0,cor});
  }
  /* aldeões: sólidos, sem transparência. Os do chão saem das portas; os das janelas mostram só a parte de cima. */
  function desenhaFesta(dt,t,quando){
    if(!festa) return; if(quando==='antes') festa.t+=dt; const ft=festa.t;
    if(quando==='antes') festa.t+=0;
    if((quando==='antes')===festa.frente) return;
    const chao=chaoFesta();
    pintaChao(ctx,chao,ft,false);
  }
  function pintaChao(c,chao,ft,mascara){
    for(const {g,k,e,x,y} of chao){
      const hFinal=g.perto?g.fh*132.75*1.55:132.75*escY(g.y1)*1.55*(g.fh||1), h0=Math.max(18,g.hd*0.9), h=(!festa.frente&&hFinal<h0)?h0:h0+(hFinal-h0)*e;   // na vitória do oponente ninguém encolhe ao descer: mantém o tamanho que tinha ao sair da porta
      const andando=k<1, ritmo=2.5, passo=Math.floor((ft*ritmo+g.fase)%4), fp=(ft*ritmo+g.fase)%1;
      const dx=g.x1-g.x0, dy=g.y1-g.y0, costas=andando&&dy<-Math.abs(dx)*0.6;
      let quadro, flip=g.flip;
      if(andando){
        // caminhando: quadros de passo alternados (de frente) ou o de costas espelhado a cada passo
        if(costas){ quadro='s3'; flip=passo%2===0; } else quadro=['s4','s1','s4','s2'][passo];
      } else quadro=['s4','s1','s4','s2'][Math.floor((ft*2.6+g.fase)%4)];
      // a festa já acontece durante a caminhada: saltinhos no ritmo dos passos e balanço de comemoração
      const quica=andando?Math.abs(Math.sin(Math.PI*(ft*ritmo+g.fase)))*h*0.045:Math.abs(Math.sin(ft*5.5+g.fase))*h*0.07;
      const inc=andando?Math.sin(ft*3.1+g.fase)*0.045+Math.sign(dx||1)*0.012:Math.sin(ft*5.5+g.fase)*0.07;
      const em=Math.min(1,Math.max(0,(ft-g.atraso)/0.6));
      c.save();
      if(em<1){ c.beginPath(); c.rect(g.x0-g.wd*0.6,g.y0-g.hd*1.05,g.wd*1.2,g.hd*1.1); c.clip(); c.globalAlpha*=em; }
      if(!mascara) foco(c,x,y,h*0.3,[0,0,0],0.5);
      const chave=`v${g.i}_${quadro}`, im=img[chave], sp=ASSETS.extras[chave];
      if(im){
        const kk=h/sp.h;
        c.translate(x,y-quica); c.rotate(inc); if(flip) c.scale(-1,1);
        c.drawImage(im,-sp.ax*kk,-sp.h*kk,sp.w*kk,sp.h*kk);
      }
      c.restore();
    }
  }
  const chaoFesta=()=>{ const ft=festa.t; return festa.gente.filter(g=>!g.janela&&ft>g.atraso).map(g=>{
      const k=Math.min(1,(ft-g.atraso)/g.anda), e=0.8*k+0.2*facil(k);
      return {g,k,e,x:g.x0+(g.x1-g.x0)*e,y:g.y0+(g.y1-g.y0)*e};
    }).sort((a,b)=>a.y-b.y); };
  const [gm,gj]=mk(W,H);   // brilho das janelas, recortado pelos aldeões
  function mascaraFesta(c){
    c.globalCompositeOperation='destination-out'; c.globalAlpha=1;
    pintaChao(c,chaoFesta(),festa.t,true);
    c.fillStyle='#000';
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
      desenhaAnjoSprite(ctx,x,y+e.c*1.7,e.c*2.8,0,t*1.5,{alfa,t});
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
    ctx.drawImage(img.c_floresta,0,0,W,H);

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
    desenhaArvores(t); desenhaFrente(); desenhaBandeiras(t);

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
      if(festa){ const ab=Math.min(1,festa.t*1.6); PORTAS_N.forEach(([x,y,w,h],i)=>foco(lx,x/2,y/2,Math.max(26,h*0.6),[255,160,70],0.55*ab*tremor(t,i+60))); }
      VELAS.forEach(([x,y],i)=>foco(lx,x/2,(y-20)/2,i<2?105:150,[255,162,76],0.78*L*velaVis(i)*tremor(t,i+40)));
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

  return {ceifTeste:(x,y,h)=>{ rep={est:'teste',t:0,dur:99,th:0,x,y,h,a:1,vista:0,carrega:[],saindo:null,de:{x,y,h},para:{x,y,h}}; },ceifVista:v=>{ if(rep) rep.vista=v; },ceifMove:(x,y)=>{ if(rep){ rep.x=x; rep.y=y; } },anjoSprite:desenhaAnjoSprite,ceifSprite:desenhaCeifadorSprite,W,H,carrega,desenha,cria,envia,limpa,capturada,levadas,ocultar,anjoTraz,ceifadorLiga,ceifadorFim,anjo,festa:iniciaFesta,festaPara:()=>{festa=null;},pecas,movendo,acerta,casaEm,marcas,posCasa,lar,PERIODOS,
    set jogador(c){jogador=c;}, get jogador(){return jogador;}};
})();
