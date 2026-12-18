(async()=>{
const E=ChessEngine();
const $=id=>document.getElementById(id);
const NOME=['','Peão','Cavalo','Bispo','Torre','Dama','Rei'], LETRA='.pnbrqk';
const casaNome=s=>'abcdefgh'[s&7]+((s>>3)+1);
const uci=m=>casaNome(m.from)+casaNome(m.to)+(m.promo?LETRA[m.promo]:'');
const store={get(k){try{return sessionStorage.getItem(k)}catch(e){return null}},set(k,v){try{sessionStorage.setItem(k,v)}catch(e){}}};
const cid=store.get('cid')||(Math.random().toString(36).slice(2,10)+Date.now().toString(36));
store.set('cid',cid);

const cfg={adv:'cpu',nivel:2,modo:'iniciante',cor:'w'};
let S, ids, hist, chaves, lances, fase=0, periodoFixo=-1, drama=0, alvoDrama=0, atacante=null;
let estado='menu', sel=-1, legais=[], dica=null, mostraDica=true, versao=0, sala=null, fila=[], promoPendente=null, fimTexto='';

/* ---------- partida ---------- */
function novaPosicao(){
  S=E.start(); ids=new Array(64).fill(null); lances=[]; hist=[]; chaves=[E.key(S)];
  for(let f=0;f<8;f++){ ids[f]='w'+(8+f); ids[8+f]='w'+f; ids[48+f]='b'+f; ids[56+f]='b'+(8+f); }
}
function prepara(){
  const perdidas=Cena.levadas();
  versao++; novaPosicao(); sel=-1; legais=[]; dica=null; fila=[]; promoPendente=null; fimTexto=''; alvoDrama=0; atacante=null;
  Cena.limpa(); Cena.jogador=cfg.cor;
  for(let s=0;s<64;s++) if(ids[s]) Cena.cria(ids[s],LETRA[Math.abs(S.b[s])]);
  perdidas.forEach(id=>Cena.ocultar(id));
  Som.sombrio(false); Som.festa(false); $('promo').hidden=true; $('faixa').hidden=true;
  Object.assign(Cena.marcas,{sel:-1,destinos:[],dica:null,ultimo:null,xeque:-1});
}
function comeca(){
  prepara(); mostraPainel('jogo'); Som.init();
  const v=versao, perdidas=Cena.levadas();
  const marcha=()=>{
    estado='entrada'; Som.entrada();
    let ordem=0;
    for(const s of [3,4,2,5,1,6,0,7,11,12,10,13,9,14,8,15,59,60,58,61,57,62,56,63,51,52,50,53,49,54,48,55]){
      Cena.envia(ids[s],s,{atraso:0.3+(ordem%16)*0.22,dur:2.2+Math.random()*0.5});
      ordem++;
    }
    [0.4,1.2,2.0,2.8,3.6].forEach((d,i)=>Som.passo('pnpkp'[i],d));
    atualiza();
  };
  if(perdidas.length){ estado='trazendo'; Cena.anjoTraz(perdidas,()=>{ if(v===versao&&estado==='trazendo') marcha(); }); }
  else marcha();
  atualiza();
}
const minhaVez=()=>estado==='jogo'&&!fila.length&&(cfg.adv==='local'||(S.turn===1?'w':'b')===cfg.cor);
const corTurno=()=>S.turn===1?'w':'b';

function aplica(m){
  versao++;
  hist.push({S,ids:ids.slice(),tipos:ids.map(i=>i&&Cena.pecas.get(i).tipo)});
  const quem=ids[m.from], p=Cena.pecas.get(quem);
  const capSq=m.ep?m.to-8*S.turn:m.to, vitima=ids[capSq];
  S=E.make(S,m);
  if(vitima) ids[capSq]=null;
  ids[m.to]=quem; ids[m.from]=null;
  if(m.castle){ const base=m.to&56, [a,z]=m.castle==='k'?[7,5]:[0,3]; const t=ids[base+a]; ids[base+z]=t; ids[base+a]=null; Cena.envia(t,base+z,{atraso:0.25}); }
  lances.push({uci:uci(m),texto:(m.castle?(m.castle==='k'?'O-O':'O-O-O'):`${['','','C','B','T','D','R'][E_tipo(p.tipo)]}${casaNome(m.from)}${vitima?'x':'–'}${casaNome(m.to)}${m.promo?'='+['','','C','B','T','D'][m.promo]:''}`)});
  chaves.push(E.key(S));
  sel=-1; legais=[]; dica=null; estado='andando';
  Cena.marcas.ultimo=cfg.modo==='iniciante'?[m.from,m.to]:null;
  if(!E.inCheck(S)){ alvoDrama=0; Cena.marcas.xeque=-1; Som.sombrio(false); }
  const v=versao;
  const chega=Cena.envia(quem,m.to,{salto:p.tipo==='n'?0.7:0,aoSair:()=>Som.passo(p.tipo),aoChegar:()=>{
    if(m.promo){ p.tipo=LETRA[m.promo]; Som.passo('q'); }
    if(v===versao) aposLance();
  }});
  // a peça capturada sai quando o atacante chega, mesmo que outro lance venha em seguida
  if(vitima) Cena.capturada(vitima,capSq,chega+0.1);
  atualiza();
}
const E_tipo=l=>LETRA.indexOf(l);

function fimDeJogo(){
  const ms=E.legal(S);
  if(!ms.length) return E.inCheck(S)?{venceu:S.turn===1?'b':'w',texto:'Xeque-mate'}:{texto:'Empate por afogamento'};
  if(S.half>=100) return {texto:'Empate pela regra dos 50 lances'};
  if(chaves.filter(k=>k===chaves[chaves.length-1]).length>=3) return {texto:'Empate por repetição'};
  if(E.insufficient(S.b)) return {texto:'Empate por falta de material'};
  return null;
}
const NOMECOR={w:'claras',b:'escuras'};
function aposLance(){
  const xq=E.inCheck(S), fim=fimDeJogo();
  if(xq){ const jaEstava=alvoDrama===1; alvoDrama=1; atacante=S.turn===1?'b':'w'; Cena.marcas.xeque=E.kingSq(S.b,S.turn); if(!jaEstava) Som.xeque(); Som.sombrio(true); }
  if(fim){ termina(fim); return; }
  estado='jogo'; atualiza(); proximo();
}
function termina(fim){
  estado='fim'; sel=-1; legais=[]; dica=null;
  const ganhei=fim.venceu&&(cfg.adv==='local'||fim.venceu===cfg.cor);
  fimTexto=fim.venceu?`${fim.texto}. Vitória das peças ${NOMECOR[fim.venceu]}.`:fim.texto+'.';
  if(fim.venceu){ atacante=fim.venceu; alvoDrama=1; Som.sombrio(false); Som.fim(ganhei); } else { alvoDrama=0; Som.sombrio(false); }
  $('faixa').textContent=fimTexto; $('faixa').hidden=false;
  if(fim.venceu){ const v=versao, lado=fim.venceu===Cena.jogador?'esq':'dir'; Cena.ceifadorFim(()=>{ if(v===versao&&estado==='fim'){ alvoDrama=0; atacante=null; Cena.marcas.xeque=-1; Cena.festa(lado); Som.festa(true); } }); }
  atualiza();
}
function proximo(){
  if(estado!=='jogo') return;
  if(cfg.adv==='cpu'&&corTurno()!==cfg.cor){
    const v=versao;
    pensa(S,cfg.nivel,chaves,m=>{ if(v===versao&&m) setTimeout(()=>{ if(v===versao) aplica(acha(m)); },450); });
  } else if(minhaVez()&&cfg.modo==='iniciante'&&mostraDica){
    const v=versao;
    pensa(S,2,chaves,m=>{ if(v===versao&&m&&minhaVez()){ dica=acha(m); atualiza(); } });
  }
}
const acha=m=>E.legal(S).find(x=>x.from===m.from&&x.to===m.to&&(x.promo||0)===(m.promo||0));

/* ---------- CPU em segundo plano ---------- */
let trab=null, pedidos=new Map(), nPed=0;
try{
  const url=URL.createObjectURL(new Blob([ChessEngine.toString()+';const E=ChessEngine();onmessage=e=>{const{id,s,n,h}=e.data;postMessage({id,m:E.best(s,n,h)})}'],{type:'text/javascript'}));
  trab=new Worker(url);
  trab.onmessage=e=>{ const f=pedidos.get(e.data.id); pedidos.delete(e.data.id); f&&f(e.data.m); };
  trab.onerror=()=>{ trab=null; for(const [id,f] of pedidos){ pedidos.delete(id); } proximo(); };
}catch(e){ trab=null; }
function pensa(s,n,h,cb){
  if(trab){ const id=++nPed; pedidos.set(id,cb); trab.postMessage({id,s,n,h}); }
  else setTimeout(()=>cb(E.best(s,Math.min(n,2),h)),50);
}

/* ---------- jogada humana ---------- */
function toca(casa){
  if(estado!=='jogo'||!minhaVez()||promoPendente) return;
  Som.init();
  if(sel>=0&&casa>=0){
    const ms=legais.filter(m=>m.to===casa);
    if(ms.length){
      if(ms[0].promo){ promoPendente=ms; $('promo').hidden=false; return; }
      joga(ms[0]); return;
    }
  }
  if(casa>=0&&S.b[casa]*S.turn>0&&casa!==sel){ sel=casa; legais=E.legal(S).filter(m=>m.from===casa); }
  else { sel=-1; legais=[]; }
  atualiza();
}
function joga(m){
  aplica(m);
  if(sala) envia({lances:lances.map(l=>l.uci)});
}
$('promo').addEventListener('click',e=>{
  const t=e.target.dataset.p; if(!t||!promoPendente) return;
  const m=promoPendente.find(x=>x.promo===+t); promoPendente=null; $('promo').hidden=true; joga(m);
});

$('cena').addEventListener('pointerdown',e=>{
  const r=e.target.getBoundingClientRect(), x=(e.clientX-r.left)/r.width*Cena.W, y=(e.clientY-r.top)/r.height*Cena.H;
  const peca=Cena.acerta(x,y); toca(peca>=0?peca:Cena.casaEm(x,y));
});

/* ---------- tabuleiro de cima ---------- */
const mini=$('mini'), mx=mini.getContext('2d');
const GLIFO=['','♟','♞','♝','♜','♛','♚'];
const miniXY=s=>{ let f=s&7,r=s>>3; if(cfg.cor==='b'){f=7-f;r=7-r;} return [f*50,(7-r)*50]; };
function desenhaMini(){
  if(!S) return;
  mx.setTransform(mini.width/400,0,0,mini.height/400,0,0);
  for(let s=0;s<64;s++){
    const [x,y]=miniXY(s), clara=((s&7)+(s>>3))%2===1;
    mx.fillStyle=clara?'#cfc6ae':'#5d675f'; mx.fillRect(x,y,50,50);
    if(Cena.marcas.ultimo?.includes(s)){ mx.fillStyle='rgba(235,180,50,.42)'; mx.fillRect(x,y,50,50); }
    if(s===Cena.marcas.xeque){ mx.fillStyle='rgba(215,30,30,.7)'; mx.fillRect(x,y,50,50); }
    if(s===sel){ mx.fillStyle='rgba(255,205,60,.65)'; mx.fillRect(x,y,50,50); }
  }
  mx.font='11px MedievalSharp,serif'; mx.textBaseline='alphabetic'; mx.textAlign='left';
  for(let i=0;i<8;i++){ const f=cfg.cor==='b'?7-i:i, r=cfg.cor==='b'?i:7-i; mx.fillStyle='#14110d'; mx.fillText('abcdefgh'[f],i*50+42,397); mx.fillText(r+1,3,i*50+12); }
  mx.textAlign='center'; mx.textBaseline='middle'; mx.font='40px "Segoe UI Symbol","Noto Sans Symbols2","Apple Symbols",serif';
  for(let s=0;s<64;s++){
    const p=S.b[s]; if(!p||estado==='menu') continue; const [x,y]=miniXY(s), g=GLIFO[Math.abs(p)]+'︎';
    mx.lineWidth=3.5; mx.strokeStyle=p>0?'#2a2117':'#f1e6cc'; mx.strokeText(g,x+25,y+27); mx.fillStyle=p>0?'#fff6dc':'#1d1712'; mx.fillText(g,x+25,y+27);
  }
  if(cfg.modo==='iniciante') for(const m of legais){
    const [x,y]=miniXY(m.to); mx.beginPath();
    if(S.b[m.to]||m.ep){ mx.arc(x+25,y+25,22,0,7); mx.strokeStyle='#d8321f'; mx.lineWidth=4; mx.stroke(); }
    else { mx.arc(x+25,y+25,8,0,7); mx.fillStyle='rgba(12,120,90,.85)'; mx.fill(); }
  }
  if(dica&&cfg.modo==='iniciante'&&mostraDica&&sel<0){
    const a=miniXY(dica.from), b=miniXY(dica.to), x0=a[0]+25,y0=a[1]+25,x1=b[0]+25,y1=b[1]+25, ang=Math.atan2(y1-y0,x1-x0);
    mx.strokeStyle=mx.fillStyle='rgba(30,130,215,.88)'; mx.lineWidth=6; mx.beginPath(); mx.moveTo(x0,y0); mx.lineTo(x1-Math.cos(ang)*12,y1-Math.sin(ang)*12); mx.stroke();
    mx.beginPath(); mx.moveTo(x1,y1); mx.lineTo(x1-Math.cos(ang-.5)*18,y1-Math.sin(ang-.5)*18); mx.lineTo(x1-Math.cos(ang+.5)*18,y1-Math.sin(ang+.5)*18); mx.fill();
  }
}
mini.addEventListener('pointerdown',e=>{
  const r=mini.getBoundingClientRect(); let f=Math.floor((e.clientX-r.left)/r.width*8), k=7-Math.floor((e.clientY-r.top)/r.height*8);
  if(f<0||f>7||k<0||k>7) return; if(cfg.cor==='b'){f=7-f;k=7-k;} toca(k*8+f);
});

/* ---------- interface ---------- */
function motivo(m){
  const n=E.make(S,m), alvo=m.ep?1:Math.abs(S.b[m.to]), t=Math.abs(S.b[m.from]);
  if(E.inCheck(n)&&!E.legal(n).length) return 'é xeque-mate';
  if(E.inCheck(S)) return 'tira o seu rei do xeque';
  if(alvo) return `captura ${['','um peão','um cavalo','um bispo','uma torre','a dama'][alvo]}`;
  if(E.inCheck(n)) return 'dá xeque no rei adversário';
  if(m.castle) return 'faz o roque e protege o rei';
  if(m.promo) return 'promove o peão';
  if(E.attacked(S.b,m.from,-S.turn)&&!E.attacked(n.b,m.to,n.turn)) return 'afasta uma peça que está sob ataque';
  if((t===2||t===3)&&((S.turn===1&&m.from<8)||(S.turn===-1&&m.from>=56))) return 'desenvolve uma peça';
  if(t===1&&[27,28,35,36].includes(m.to)) return 'disputa o centro';
  return 'melhora a posição';
}
function atualiza(){
  const m=Cena.marcas, ini=cfg.modo==='iniciante';
  m.sel=sel;
  m.destinos=ini?legais.map(x=>({casa:x.to,captura:!!(S.b[x.to]||x.ep)})):[];
  m.dica=ini&&mostraDica&&dica&&sel<0?[dica.from,dica.to]:null;
  if(estado==='menu') return;
  let st;
  if(estado==='trazendo') st='O anjo devolve as peças perdidas…';
  else if(estado==='entrada') st='As peças marcham para o campo…';
  else if(estado==='fim') st=fimTexto;
  else {
    const c=corTurno(), xq=E.inCheck(S)&&estado==='jogo';
    st=cfg.adv==='local'?`Vez das peças ${NOMECOR[c]}`:c===cfg.cor?'Sua vez':cfg.adv==='cpu'?'O computador pensa…':'Vez do adversário';
    if(xq) st='Xeque! '+st;
  }
  $('status').textContent=st;
  $('selinfo').textContent=sel>=0?`${NOME[Math.abs(S.b[sel])]} em ${casaNome(sel)}`+(ini?(legais.length?`: pode ir para ${[...new Set(legais.map(x=>casaNome(x.to)))].join(', ')}`:': sem lances possíveis'):''):'';
  $('dica').hidden=!(ini&&mostraDica&&estado==='jogo'&&minhaVez());
  if(!$('dica').hidden) $('dica').textContent=dica?`Sugestão: ${NOME[Math.abs(S.b[dica.from])]} ${casaNome(dica.from)} → ${casaNome(dica.to)}, porque ${motivo(dica)}.`:'Pensando em uma sugestão…';
  $('bdica').hidden=!ini; $('bdica').textContent=mostraDica?'Ocultar sugestões':'Mostrar sugestões';
  $('bvolta').hidden=!ini||cfg.adv==='online'; $('fvolta').hidden=$('bvolta').hidden; $('fnova').hidden=cfg.adv==='online'||estado==='menu';
  $('bdesiste').hidden=estado==='fim';
  const ol=$('lances'); ol.textContent='';
  for(let i=0;i<lances.length;i+=2){ const li=document.createElement('li'); li.textContent=lances[i].texto+(lances[i+1]?'   '+lances[i+1].texto:''); ol.appendChild(li); }
  ol.scrollTop=ol.scrollHeight;
}
function mostraPainel(q){ $('menu').hidden=q!=='menu'; $('jogo').hidden=q!=='jogo'; $('espera').hidden=q!=='espera'; $('titulo').hidden=q==='jogo'; }
function menu(){ sai(); estado='menu'; prepara(); mostraPainel('menu'); }

function grupo(id,chave,depois){
  const el=$(id);
  const marca=()=>el.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.v==String(cfg[chave]))));
  el.addEventListener('click',e=>{ const v=e.target.dataset.v; if(v===undefined) return; cfg[chave]=chave==='nivel'?+v:v; marca(); depois&&depois(); });
  marca();
}
function opcoes(){
  $('gnivel').hidden=cfg.adv!=='cpu'; $('bcomeca').hidden=cfg.adv==='online'; $('gonline').hidden=cfg.adv!=='online';
}
$('periodos').addEventListener('click',e=>{
  const v=e.target.dataset.v; if(v===undefined) return;
  periodoFixo=+v; if(periodoFixo>=0) fase=periodoFixo;
  $('periodos').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b===e.target)));
});
for(const [id,q,nome] of [['bmus','musica','Música'],['bsfx','efeitos','Efeitos']]) $(id).addEventListener('click',()=>{ Som.init(); const on=Som.alterna(q); $(id).textContent=nome+': '+(q==='musica'?(on?'ligada':'desligada'):(on?'ligados':'desligados')); $(id).setAttribute('aria-pressed',String(on)); });
$('btela').addEventListener('click',()=>{ const el=$('palco'); if(document.fullscreenElement) document.exitFullscreen(); else el.requestFullscreen?.().catch(()=>{}); });
$('bcomeca').addEventListener('click',()=>{ sai(); comeca(); });
$('bnova').addEventListener('click',menu);
$('fvolta').addEventListener('click',()=>$('bvolta').click());
$('fnova').addEventListener('click',()=>{ sai(); comeca(); });
$('bcancela').addEventListener('click',menu);
$('bdica').addEventListener('click',()=>{ mostraDica=!mostraDica; if(mostraDica&&!dica) proximo(); atualiza(); });
$('bvolta').addEventListener('click',()=>{
  if(!hist.length||estado==='entrada'||estado==='andando'||estado==='trazendo') return;
  versao++;
  let h;
  do{ h=hist.pop(); lances.pop(); chaves.pop(); } while(hist.length&&cfg.adv==='cpu'&&(h.S.turn===1?'w':'b')!==cfg.cor);
  S=h.S; ids=h.ids.slice(); sel=-1; legais=[]; dica=null; estado='jogo'; $('faixa').hidden=true; Cena.marcas.ultimo=null;
  const vivos=new Set(ids.filter(Boolean));
  ids.forEach((id,s)=>{ if(id){ Cena.pecas.get(id).tipo=h.tipos[s]; if(Cena.pecas.get(id).casa!==s) Cena.envia(id,s); } });
  for(const p of Cena.pecas.values()) if(!vivos.has(p.id)&&p.casa>=0) Cena.envia(p.id,-1);
  const xq=E.inCheck(S); alvoDrama=xq?1:0; Cena.marcas.xeque=xq?E.kingSq(S.b,S.turn):-1; if(xq) atacante=S.turn===1?'b':'w'; Som.sombrio(xq);
  Som.festa(false); Cena.festaPara(); Cena.ceifadorLiga(); Cena.anjo(); Som.anjo();
  atualiza(); proximo();
});
let confirma=0;
$('bdesiste').addEventListener('click',()=>{
  const b=$('bdesiste');
  if(!confirma){ b.textContent='Confirmar desistência'; confirma=setTimeout(()=>{confirma=0;b.textContent='Desistir';},3000); return; }
  clearTimeout(confirma); confirma=0; b.textContent='Desistir';
  if(estado==='fim'||estado==='trazendo') return;
  const quem=cfg.adv==='local'?corTurno():cfg.cor, venceu=quem==='w'?'b':'w';
  versao++; if(sala) envia({fim:{venceu}});
  termina({venceu,texto:'Desistência'});
});

/* ---------- online ---------- */
let rede=null, parar=null;
const novoCodigo=()=>Array.from({length:5},()=>'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.random()*32|0]).join('');
const aviso=t=>{ $('aviso').textContent=t; };

function redeServidor(){
  const req=async(u,b)=>{ const r=await fetch(u,b?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(b)}:undefined); const j=await r.json(); if(!r.ok) throw new Error(j.erro||'O servidor recusou o pedido.'); return j; };
  return {
    async cria(doc){ return (await req('api/salas',doc)).codigo; },
    entra(c){ return req(`api/salas/${c}/entrar`,{cid}); },
    escuta(c,cb,erro){ let vivo=true; (async()=>{ while(vivo){ try{ const d=await req(`api/salas/${c}`); if(vivo) cb(d); }catch(e){ if(vivo) erro(e); } await new Promise(r=>setTimeout(r,900)); } })(); return ()=>{vivo=false}; },
    grava(c,patch){ return req(`api/salas/${c}/jogar`,Object.assign({cid},patch)); }
  };
}
async function detectaRede(){
  try{
    if(/^https?:$/.test(location.protocol)){ const r=await fetch('api/ping'); if(r.ok&&(await r.json()).xadrez){ rede=redeServidor(); return; } }
  }catch(e){}
  // ponto de extensão: outra forma de conectar os jogadores
  if(window.RedePagina) rede=await window.RedePagina({cid,novoCodigo,aviso});
}
const redePronta=detectaRede().catch(()=>{});
async function envia(patch,tentativa=0){
  const s=sala; if(!s) return;
  try{ await rede.grava(s.codigo,patch); }
  catch(e){ if(tentativa<3&&sala===s) setTimeout(()=>envia(patch,tentativa+1),800*(tentativa+1)); else if(sala===s) $('selinfo').textContent='Não consegui enviar o lance. Verifique a conexão e o seu acesso à página.'; }
}
function sai(){ if(parar) parar(); parar=null; sala=null; $('codsala').textContent=''; }
function recebe(d){
  if(!sala) return;
  if(!sala.iniciada){
    if(!d.guest) return;
    sala.iniciada=true; comeca(); $('codsala').textContent='Sala '+sala.codigo;
  }
  sala.doc=d;
}
function sincroniza(){
  const d=sala?.doc; if(!d||estado!=='jogo') return;
  if(d.lances.length>lances.length){
    const u=d.lances[lances.length], m=E.legal(S).find(x=>uci(x)===u);
    if(m) aplica(m); else { sala.doc=null; $('selinfo').textContent='A sala recebeu um lance inválido. Comece outra partida.'; }
  } else if(d.fim) termina({venceu:d.fim.venceu,texto:'Desistência'});
}
async function conecta(criar){
  Som.init(); aviso('Conectando…');
  await redePronta;
  if(!rede){ if($('aviso').textContent==='Conectando…') aviso('O modo online não está disponível aqui. Abra o jogo pelo servidor (npm start).'); return; }
  try{
    sai();
    let codigo, d;
    if(criar){
      d={host:cid,guest:null,corHost:cfg.cor,modo:cfg.modo,lances:[],criado:Date.now()};
      codigo=await rede.cria(d);
    } else {
      codigo=$('codigo').value.trim().toUpperCase();
      if(!/^[A-Z0-9]{5}$/.test(codigo)){ aviso('Digite o código de 5 caracteres que o criador da sala vê na tela.'); return; }
      d=await rede.entra(codigo);
      cfg.cor=d.host===cid?d.corHost:(d.corHost==='w'?'b':'w'); cfg.modo=d.modo==='profissional'?'profissional':'iniciante';
    }
    cfg.adv='online'; estado='menu'; prepara(); sala={codigo,iniciada:false,doc:null};
    $('codigoGrande').textContent=codigo; mostraPainel('espera'); aviso('');
    parar=rede.escuta(codigo,recebe,()=>{ $('selinfo').textContent='Perdi a conexão com a sala.'; });
  }catch(e){ aviso(e.code?'Não foi possível acessar a sala. Para jogar online, os dois precisam de acesso de edição a esta página.':e.message); }
}
$('bcria').addEventListener('click',()=>conecta(true));
$('bentra').addEventListener('click',()=>conecta(false));
$('bcopia').addEventListener('click',()=>{ navigator.clipboard?.writeText($('codigoGrande').textContent).then(()=>$('bcopia').textContent='Copiado',()=>{}); });

/* ---------- início ---------- */
grupo('gadv','adv',opcoes); grupo('ggnivel','nivel'); grupo('gmodo','modo'); grupo('gcor','cor',prepara); opcoes();
await Cena.carrega();
prepara(); mostraPainel('menu'); $('carregando').hidden=true;
let antes=performance.now(), ultimoPeriodo=-1;
function quadro(agora){
  const dt=Math.max(0,Math.min(0.05,(agora-antes)/1000)); antes=agora;
  drama+=Math.sign(alvoDrama-drama)*Math.min(Math.abs(alvoDrama-drama),dt/(alvoDrama?1.5:2.8));
  if(periodoFixo<0&&alvoDrama===0&&drama===0) fase=(fase+dt/75)%4; // o relógio para durante o xeque
  const ind=Cena.desenha(dt,{fase,drama,atacante});
  if(ind!==ultimoPeriodo){ ultimoPeriodo=ind; $('periodo').textContent=Cena.PERIODOS[ind].nome; }
  if(estado==='entrada'&&!Cena.movendo()){ estado='jogo'; Cena.ceifadorLiga(); atualiza(); proximo(); }
  if(sala) sincroniza();
  desenhaMini();
  requestAnimationFrame(quadro);
}
requestAnimationFrame(quadro);
/* usado nos testes automáticos */
window.__xadrez={toca,get estado(){return estado},get S(){return S},get lances(){return lances},get drama(){return drama},
  forca(lista){ for(const u of lista){ const m=E.legal(S).find(x=>uci(x)===u); aplica(m); } },cena:Cena,cfg};
})();
