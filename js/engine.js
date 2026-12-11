/* Regras completas do xadrez + CPU (negamax com poda alfa-beta).
   Casa = r*8+f, com r=0 na primeira fileira das brancas. Peças: 1..6 = P N B R Q K; negativo = pretas. */
function ChessEngine(){
  const P=1,N=2,B=3,R=4,Q=5,K=6;
  const KN=[[1,2],[2,1],[2,-1],[1,-2],[-1,-2],[-2,-1],[-2,1],[-1,2]];
  const KG=[[1,0],[1,1],[0,1],[-1,1],[-1,0],[-1,-1],[0,-1],[1,-1]];
  const DI=[[1,1],[1,-1],[-1,1],[-1,-1]], OR=[[1,0],[-1,0],[0,1],[0,-1]];
  const on=(f,r)=>f>=0&&f<8&&r>=0&&r<8;

  function start(){
    const b=new Array(64).fill(0), back=[R,N,B,Q,K,B,N,R];
    for(let f=0;f<8;f++){ b[f]=back[f]; b[8+f]=P; b[48+f]=-P; b[56+f]=-back[f]; }
    return {b,turn:1,castle:15,ep:-1,half:0};
  }
  function attacked(b,sq,by){
    const f=sq&7,r=sq>>3;
    const pr=r-by;
    if(pr>=0&&pr<8){ if(f>0&&b[pr*8+f-1]===by*P) return true; if(f<7&&b[pr*8+f+1]===by*P) return true; }
    for(const [df,dr] of KN) if(on(f+df,r+dr)&&b[(r+dr)*8+f+df]===by*N) return true;
    for(const [df,dr] of KG) if(on(f+df,r+dr)&&b[(r+dr)*8+f+df]===by*K) return true;
    for(const [dirs,t] of [[DI,B],[OR,R]]) for(const [df,dr] of dirs){
      let x=f+df,y=r+dr;
      while(on(x,y)){ const p=b[y*8+x]; if(p){ if(p===by*t||p===by*Q) return true; break; } x+=df;y+=dr; }
    }
    return false;
  }
  function kingSq(b,c){ return b.indexOf(c*K); }
  function inCheck(s,c){ c=c||s.turn; return attacked(s.b,kingSq(s.b,c),-c); }

  function pseudo(s,capsOnly){
    const b=s.b,c=s.turn,out=[];
    const add=(from,to,extra)=>out.push(Object.assign({from,to},extra));
    for(let sq=0;sq<64;sq++){
      const p=b[sq]; if(p*c<=0) continue;
      const t=Math.abs(p),f=sq&7,r=sq>>3;
      if(t===P){
        const nr=r+c, last=c===1?7:0, first=c===1?1:6;
        const push=(to,extra)=>{ if(nr===last) for(const pr of [Q,R,B,N]) add(sq,to,Object.assign({promo:pr},extra)); else add(sq,to,extra); };
        if(!b[nr*8+f] && (!capsOnly||nr===last)){
          push(nr*8+f);
          if(r===first && !b[(r+2*c)*8+f]) add(sq,(r+2*c)*8+f,{dbl:true});
        }
        for(const df of [-1,1]) if(on(f+df,nr)){
          const to=nr*8+f+df;
          if(b[to]*c<0) push(to);
          else if(to===s.ep) add(sq,to,{ep:true});
        }
      } else if(t===N||t===K){
        for(const [df,dr] of (t===N?KN:KG)) if(on(f+df,r+dr)){
          const to=(r+dr)*8+f+df; if(b[to]*c<=0 && (!capsOnly||b[to])) add(sq,to);
        }
        if(t===K && !capsOnly){
          const base=c===1?0:56, ks=c===1?1:4, qs=c===1?2:8;
          if(sq===base+4 && !attacked(b,sq,-c)){
            if((s.castle&ks)&&!b[base+5]&&!b[base+6]&&b[base+7]===c*R&&!attacked(b,base+5,-c)) add(sq,base+6,{castle:'k'});
            if((s.castle&qs)&&!b[base+3]&&!b[base+2]&&!b[base+1]&&b[base]===c*R&&!attacked(b,base+3,-c)) add(sq,base+2,{castle:'q'});
          }
        }
      } else {
        const dirs=t===B?DI:t===R?OR:KG;
        for(const [df,dr] of dirs){
          let x=f+df,y=r+dr;
          while(on(x,y)){
            const to=y*8+x;
            if(b[to]*c>0) break;
            if(!capsOnly||b[to]) add(sq,to);
            if(b[to]) break;
            x+=df;y+=dr;
          }
        }
      }
    }
    return out;
  }
  const LOSE={0:2,7:1,4:3,56:8,63:4,60:12};
  function make(s,m){
    const b=s.b.slice(),c=s.turn,p=b[m.from];
    let cap=b[m.to];
    b[m.to]=m.promo?c*m.promo:p; b[m.from]=0;
    if(m.ep){ cap=b[m.to-8*c]; b[m.to-8*c]=0; }
    if(m.castle){ const base=c===1?0:56; const [a,z]=m.castle==='k'?[7,5]:[0,3]; b[base+z]=b[base+a]; b[base+a]=0; }
    return {b,turn:-c,
      castle:s.castle & ~(LOSE[m.from]||0) & ~(LOSE[m.to]||0),
      ep:m.dbl?m.from+8*c:-1,
      half:(Math.abs(p)===P||cap)?0:s.half+1};
  }
  function legal(s,capsOnly){
    return pseudo(s,capsOnly).filter(m=>{ const n=make(s,m); return !attacked(n.b,kingSq(n.b,s.turn),n.turn); });
  }
  function key(s){
    let ep=-1;
    if(s.ep>=0 && legal(s).some(m=>m.ep)) ep=s.ep;
    return s.b.join(',')+'|'+s.turn+'|'+s.castle+'|'+ep;
  }
  function insufficient(b){
    const rest=[];
    for(let i=0;i<64;i++){ const t=Math.abs(b[i]); if(!t||t===K) continue; if(t===P||t===R||t===Q) return false; rest.push({t,col:((i&7)+(i>>3))&1}); }
    return rest.length<=1 || rest.every(x=>x.t===B&&x.col===rest[0].col);
  }

  /* ---------- CPU ---------- */
  const VAL=[0,100,320,330,500,900,0];
  const PST={
   1:[0,0,0,0,0,0,0,0, 5,10,10,-20,-20,10,10,5, 5,-5,-10,0,0,-10,-5,5, 0,0,0,20,20,0,0,0, 5,5,10,25,25,10,5,5, 10,10,20,30,30,20,10,10, 50,50,50,50,50,50,50,50, 0,0,0,0,0,0,0,0],
   2:[-50,-40,-30,-30,-30,-30,-40,-50,-40,-20,0,5,5,0,-20,-40,-30,5,10,15,15,10,5,-30,-30,0,15,20,20,15,0,-30,-30,5,15,20,20,15,5,-30,-30,0,10,15,15,10,0,-30,-40,-20,0,0,0,0,-20,-40,-50,-40,-30,-30,-30,-30,-40,-50],
   3:[-20,-10,-10,-10,-10,-10,-10,-20,-10,5,0,0,0,0,5,-10,-10,10,10,10,10,10,10,-10,-10,0,10,10,10,10,0,-10,-10,5,5,10,10,5,5,-10,-10,0,5,10,10,5,0,-10,-10,0,0,0,0,0,0,-10,-20,-10,-10,-10,-10,-10,-10,-20],
   4:[0,0,0,5,5,0,0,0,-5,0,0,0,0,0,0,-5,-5,0,0,0,0,0,0,-5,-5,0,0,0,0,0,0,-5,-5,0,0,0,0,0,0,-5,-5,0,0,0,0,0,0,-5,5,10,10,10,10,10,10,5,0,0,0,0,0,0,0,0],
   5:[-20,-10,-10,-5,-5,-10,-10,-20,-10,0,5,0,0,0,0,-10,-10,5,5,5,5,5,0,-10,0,0,5,5,5,5,0,-5,-5,0,5,5,5,5,0,-5,-10,0,5,5,5,5,0,-10,-10,0,0,0,0,0,0,-10,-20,-10,-10,-5,-5,-10,-10,-20],
   6:[20,30,10,0,0,10,30,20,20,20,0,0,0,0,20,20,-10,-20,-20,-20,-20,-20,-20,-10,-20,-30,-30,-40,-40,-30,-30,-20,-30,-40,-40,-50,-50,-40,-40,-30,-30,-40,-40,-50,-50,-40,-40,-30,-30,-40,-40,-50,-50,-40,-40,-30,-30,-40,-40,-50,-50,-40,-40,-30]
  };
  function evalS(s){
    let v=0, heavy=0;
    for(let i=0;i<64;i++){ const t=Math.abs(s.b[i]); if(t>1&&t<6) heavy+=VAL[t]; }
    for(let i=0;i<64;i++){
      const p=s.b[i]; if(!p) continue; const t=Math.abs(p), c=p>0?1:-1, idx=c===1?i:(i^56);
      let ps=PST[t][idx];
      if(t===K && heavy<1500){ const f=i&7,r=i>>3; ps=30-10*(Math.abs(f-3.5)+Math.abs(r-3.5)); }
      v+=c*(VAL[t]+ps);
    }
    return v*s.turn;
  }
  const order=(s,ms)=>ms.map(m=>[((s.b[m.to]?10*VAL[Math.abs(s.b[m.to])]-VAL[Math.abs(s.b[m.from])]+5000:0)+(m.promo?VAL[m.promo]:0)),m]).sort((a,b)=>b[0]-a[0]).map(x=>x[1]);
  let deadline=0, nodes=0;
  function quies(s,a,beta,d){
    const stand=evalS(s);
    if(stand>=beta) return beta; if(stand>a) a=stand; if(d>5) return a;
    for(const m of order(s,legal(s,true))){ const v=-quies(make(s,m),-beta,-a,d+1); if(v>=beta) return beta; if(v>a) a=v; }
    return a;
  }
  function negamax(s,depth,a,beta,ply){
    if((++nodes&511)===0 && Date.now()>deadline) throw 'tempo';
    if(s.half>=100) return 0;
    const chk=inCheck(s); if(chk&&ply<6) depth++;
    if(depth<=0) return quies(s,a,beta,0);
    const ms=legal(s); if(!ms.length) return chk?-100000+ply:0;
    for(const m of order(s,ms)){ const v=-negamax(make(s,m),depth-1,-beta,-a,ply+1); if(v>=beta) return beta; if(v>a) a=v; }
    return a;
  }
  /* level: 1 fácil, 2 médio, 3 difícil. avoid = chaves de posições já vistas (evita repetir sem querer). */
  function best(s,level,avoid){
    const cfg={1:{d:1,t:600,noise:90},2:{d:2,t:1500,noise:15},3:{d:5,t:2600,noise:3}}[level];
    let root=order(s,legal(s)); if(!root.length) return null;
    deadline=Date.now()+cfg.t; nodes=0;
    let bestMove=root[0];
    const seen=new Set(avoid||[]);
    try{
      for(let d=1;d<=cfg.d;d++){
        const scored=[]; let a=-1e9;
        for(const m of root){
          const n=make(s,m);
          let v=-negamax(n,d-1,-1e9,-(a-cfg.noise*2-1),1);
          if(v>a) a=v;
          if(seen.has(key(n)) && v>0) v-=60;
          scored.push([v+Math.random()*cfg.noise,m]);
        }
        scored.sort((x,y)=>y[0]-x[0]);
        root=scored.map(x=>x[1]); bestMove=root[0];
      }
    }catch(e){ if(e!=='tempo') throw e; }
    return bestMove;
  }
  return {start,legal,make,inCheck,attacked,key,insufficient,best,kingSq};
}
if(typeof module!=='undefined') module.exports=ChessEngine;
