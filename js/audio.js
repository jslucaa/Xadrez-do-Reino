/* Música e efeitos sintetizados com Web Audio (sem arquivos externos). */
const Som=(()=>{
  let ac=null, master, mus, sfx, rev, noiseBuf, dark=null, introGain=null;
  const on={musica:true,efeitos:true};
  function init(){
    if(ac){ if(ac.state==='suspended') ac.resume(); return true; }
    const AC=window.AudioContext||window.webkitAudioContext; if(!AC) return false;
    ac=new AC();
    master=ac.createDynamicsCompressor(); master.connect(ac.destination);
    mus=ac.createGain(); mus.gain.value=on.musica?0.55:0; mus.connect(master);
    sfx=ac.createGain(); sfx.gain.value=on.efeitos?0.8:0; sfx.connect(master);
    noiseBuf=ac.createBuffer(1,ac.sampleRate*2,ac.sampleRate);
    const d=noiseBuf.getChannelData(0); for(let i=0;i<d.length;i++) d[i]=Math.random()*2-1;
    rev=ac.createConvolver();
    const len=ac.sampleRate*2.2, ir=ac.createBuffer(2,len,ac.sampleRate);
    for(let c=0;c<2;c++){ const x=ir.getChannelData(c); for(let i=0;i<len;i++) x[i]=(Math.random()*2-1)*Math.pow(1-i/len,3); }
    rev.buffer=ir; const rg=ac.createGain(); rg.gain.value=0.22; rev.connect(rg); rg.connect(master);
    return true;
  }
  const hz=m=>440*Math.pow(2,(m-69)/12);
  function env(t,a,peak,dur,out,wet){
    const g=ac.createGain(); g.gain.setValueAtTime(0.0001,t); g.gain.linearRampToValueAtTime(peak,t+a);
    g.gain.exponentialRampToValueAtTime(0.0001,t+dur); g.connect(out); if(wet) g.connect(rev); return g;
  }
  function tone(type,f,t,dur,peak,out,o={}){
    const os=ac.createOscillator(); os.type=type; os.frequency.setValueAtTime(f,t);
    if(o.to) os.frequency.exponentialRampToValueAtTime(o.to,t+dur);
    let node=os;
    if(o.lp){ const fl=ac.createBiquadFilter(); fl.type='lowpass'; fl.frequency.value=o.lp; os.connect(fl); node=fl; }
    if(o.vib){ const l=ac.createOscillator(), lg=ac.createGain(); l.frequency.value=5; lg.gain.value=f*0.008; l.connect(lg); lg.connect(os.frequency); l.start(t); l.stop(t+dur+0.1); }
    node.connect(env(t,o.a||0.01,peak,dur,out,o.wet)); os.start(t); os.stop(t+dur+0.1);
  }
  function noise(t,dur,peak,freq,type,q,out){
    const s=ac.createBufferSource(); s.buffer=noiseBuf; s.loop=true;
    const f=ac.createBiquadFilter(); f.type=type; f.frequency.value=freq; f.Q.value=q||1;
    s.connect(f); f.connect(env(t,0.005,peak,dur,out||sfx,true)); s.start(t,Math.random()); s.stop(t+dur+0.1);
  }
  const lute=(m,t,d,v,out)=>{ tone('triangle',hz(m),t,d,v,out,{wet:true}); tone('sawtooth',hz(m),t,d*0.5,v*0.35,out,{lp:1800}); };
  const flute=(m,t,d,v,out)=>{ tone('sine',hz(m),t,d,v,out,{a:0.05,vib:true,wet:true}); tone('triangle',hz(m+12),t,d,v*0.12,out,{a:0.08}); };
  const drum=(t,v,out)=>{ tone('sine',110,t,0.22,v,out,{to:50}); noise(t,0.08,v*0.4,400,'lowpass',1,out); };

  /* Dança curta em ré dórico para a entrada das peças. */
  function entrada(){
    if(!init()) return;
    introGain=ac.createGain(); introGain.connect(mus);
    const t0=ac.currentTime+0.08, b=0.27;
    const mel=[[74,1],[76,1],[77,1],[81,2],[79,1],[77,1],[76,1],[74,2],[72,1],[74,1],[76,1],[77,1],[79,1],[81,2],[83,1],[81,1],[79,1],[77,1],[76,1],[77,1],[76,1],[72,1],[74,4]];
    let t=t0; for(const [m,d] of mel){ flute(m,t,d*b*1.05,0.2,introGain); t+=d*b; }
    const chords=[[50,57,62],[50,57,62],[48,55,60],[50,57,62],[53,60,65],[48,55,60],[45,52,57],[50,57,62]];
    chords.forEach((c,i)=>{ const s=t0+i*b*4; c.forEach((m,j)=>lute(m,s+j*0.03,0.9,0.14,introGain)); lute(c[1],s+b*2,0.6,0.1,introGain); lute(c[2],s+b*3,0.5,0.08,introGain); });
    for(let i=0;i<32;i+=2) drum(t0+i*b,i%4?0.18:0.34,introGain);
  }
  function paraEntrada(){ if(introGain){ introGain.gain.setTargetAtTime(0,ac.currentTime,0.4); introGain=null; } }

  /* Tema sombrio em laço, enquanto houver xeque. */
  function sombrio(ligar){
    if(!ac) return;
    if(ligar&&!dark){
      paraEntrada();
      const g=ac.createGain(); g.gain.setValueAtTime(0.0001,ac.currentTime); g.gain.linearRampToValueAtTime(1,ac.currentTime+1.6); g.connect(mus);
      const mel=[62,63,62,58,57,0,62,65,63,62,60,63,62,0,57,0];
      const roots=[38,38,34,33,38,39,36,38];
      let next=ac.currentTime+0.1, i=0; const b=0.62;
      const sched=()=>{
        while(next<ac.currentTime+1.2){
          if(i%2===0){ const r=roots[(i/2)%8];
            [r,r+7,r+12].forEach((m,j)=>{ tone('sawtooth',hz(m),next,b*2.3,0.07-j*0.012,g,{a:0.35,lp:420,wet:true}); tone('sawtooth',hz(m)*1.006,next,b*2.3,0.05,g,{a:0.4,lp:380}); });
          }
          const m=mel[i%16]; if(m){ tone('sawtooth',hz(m),next,b*1.4,0.085,g,{a:0.12,vib:true,lp:900,wet:true}); tone('triangle',hz(m-12),next,b*1.4,0.07,g,{a:0.2}); }
          if(i%4===0) drum(next,0.55,g); if(i%4===3){ drum(next,0.25,g); drum(next+b/3,0.25,g); }
          if(i%8===0) tone('sine',hz(74),next,3,0.07,g,{wet:true});
          next+=b; i++;
        }
      };
      sched(); dark={g,id:setInterval(sched,250)};
    } else if(!ligar&&dark){
      clearInterval(dark.id); const g=dark.g; dark=null;
      g.gain.cancelScheduledValues(ac.currentTime); g.gain.setValueAtTime(g.gain.value,ac.currentTime); g.gain.linearRampToValueAtTime(0.0001,ac.currentTime+2.5);
      setTimeout(()=>g.disconnect(),4000);
    }
  }

  function passo(tipo,quando=0){
    if(!ac||!on.efeitos) return;
    const t=ac.currentTime+quando;
    if(tipo==='n'){ [0,0.11,0.2,0.4,0.51,0.6].forEach(d=>{ noise(t+d,0.06,0.55,900+Math.random()*300,'bandpass',4); tone('sine',180,t+d,0.06,0.2,sfx,{to:90}); }); }
    else if(tipo==='r'){ noise(t,0.8,0.5,220,'lowpass',2); noise(t,0.7,0.18,1400,'bandpass',3); drum(t+0.7,0.45,sfx); }
    else if(tipo==='b'){ [0,0.25,0.5].forEach(d=>{ noise(t+d,0.07,0.3,1800,'bandpass',6); }); tone('sine',hz(76),t+0.55,1.2,0.09,sfx,{wet:true}); }
    else if(tipo==='q'){ [0,0.2,0.4].forEach(d=>noise(t+d,0.09,0.28,700,'bandpass',2)); [81,85,88].forEach((m,i)=>tone('sine',hz(m),t+0.1+i*0.09,0.9,0.08,sfx,{wet:true})); }
    else if(tipo==='k'){ [0,0.32,0.64].forEach(d=>{ drum(t+d,0.4,sfx); noise(t+d,0.1,0.25,500,'lowpass'); }); tone('sawtooth',hz(50),t+0.05,0.7,0.08,sfx,{a:0.1,lp:900,wet:true}); }
    else { [0,0.2,0.4].forEach(d=>noise(t+d,0.08,0.4,600+Math.random()*200,'bandpass',2)); }
  }
  function captura(){
    if(!ac) return; const t=ac.currentTime;
    [1318,1975,2637,3520].forEach((f,i)=>tone('square',f*(1+Math.random()*0.02),t,0.45-i*0.06,0.07,sfx,{wet:true}));
    noise(t,0.25,0.6,3500,'highpass'); drum(t+0.02,0.6,sfx);
  }
  function xeque(){
    if(!ac) return; const t=ac.currentTime;
    [50,56,62].forEach(m=>tone('sawtooth',hz(m),t,1.6,0.12,sfx,{a:0.15,lp:1100,wet:true}));
    trovao(0.5);
  }
  function trovao(v=0.5){ if(!ac) return; const t=ac.currentTime; noise(t,2.4,v,160,'lowpass',1); noise(t+0.05,0.5,v*0.5,900,'lowpass',1); }
  function fim(vitoria){
    if(!ac) return; const t=ac.currentTime+0.1;
    const seq=vitoria?[62,66,69,74,69,74]:[62,60,58,57,53,50];
    seq.forEach((m,i)=>{ const d=i===5?2:0.35; tone('sawtooth',hz(m),t+i*0.3,d,0.13,sfx,{a:0.04,lp:1600,wet:true}); tone('triangle',hz(m-12),t+i*0.3,d,0.1,sfx); drum(t+i*0.3,0.3,sfx); });
  }

  /* Ceifador: sopro grave, rajada e estalo. */
  function ceifador(){
    if(!ac) return; const t=ac.currentTime;
    noise(t,1.2,0.5,300,'bandpass',2); noise(t+0.5,1.4,0.3,900,'bandpass',1.5);
    tone('sawtooth',hz(31),t,2.4,0.14,sfx,{a:0.5,lp:260,wet:true}); tone('sawtooth',hz(32)*1.01,t,2.4,0.1,sfx,{a:0.6,lp:240});
    tone('square',2400,t+1.0,0.25,0.06,sfx,{to:120,wet:true}); noise(t+1.0,0.3,0.5,5000,'highpass'); trovao(0.45);
  }
  /* Anjo: coro sustentado ("paz") com brilhos de sinos. */
  function anjo(){
    if(!ac) return; const t=ac.currentTime+0.05;
    [50,57,62,66,69,74,78].forEach((m,i)=>{
      tone('sawtooth',hz(m),t+i*0.12,4.8,0.045,sfx,{a:1.5,vib:true,lp:1300,wet:true});
      tone('sine',hz(m+12),t+i*0.12,4.8,0.03,sfx,{a:1.8,vib:true,wet:true});
    });
    [86,90,93,98,93,90,86,81].forEach((m,i)=>tone('sine',hz(m),t+1.2+i*0.36,1.6,0.05,sfx,{wet:true,a:0.005}));
  }
  /* Festa do fim da partida: giga alegre em ré, em laço, até começar outra. */
  let festaSom=null;
  function festa(ligar){
    if(!ac) return;
    if(ligar&&!festaSom){
      paraEntrada();
      const g=ac.createGain(); g.gain.setValueAtTime(0.0001,ac.currentTime); g.gain.linearRampToValueAtTime(1,ac.currentTime+1); g.connect(mus);
      const A=[74,78,81,78,74,78, 76,79,83,79,76,79, 74,78,81,78,74,78, 73,76,81,76,73,0];
      const B=[81,0,81,79,78,76, 78,0,78,76,74,73, 76,79,83,81,79,76, 74,0,74,0,74,0];
      const mel=A.concat(B), raiz=[50,45,50,45,45,50,45,50];
      let next=ac.currentTime+0.1, i=0; const e=0.17;
      const sched=()=>{
        while(next<ac.currentTime+1.2){
          const p=i%48, bar=Math.floor(p/6), st=p%6, r=raiz[bar];
          const m=mel[p]; if(m) flute(m,next,e*1.6,0.17,g), tone('triangle',hz(m-12),next,e*1.2,0.06,g);
          if(st===0||st===3){ const c=st===0?[r,r+7,r+12]:[r+12,r+7]; c.forEach((x,j)=>lute(x+(st?12:0),next+j*0.02,e*2.4,0.1,g)); drum(next,st?0.16:0.32,g); }
          if(st===2||st===5) noise(next,0.05,0.1,7000,'highpass',1,g);
          if(st===0&&bar%2===0){ tone('sawtooth',hz(38),next,e*12,0.05,g,{a:0.2,lp:500}); tone('sawtooth',hz(45),next,e*12,0.035,g,{a:0.2,lp:500}); }
          next+=e; i++;
        }
      };
      sched(); festaSom={g,id:setInterval(sched,250)};
    } else if(!ligar&&festaSom){
      clearInterval(festaSom.id); const g=festaSom.g; festaSom=null;
      g.gain.cancelScheduledValues(ac.currentTime); g.gain.setValueAtTime(g.gain.value,ac.currentTime); g.gain.linearRampToValueAtTime(0.0001,ac.currentTime+1.2);
      setTimeout(()=>g.disconnect(),2500);
    }
  }
  function alterna(qual){
    on[qual]=!on[qual];
    if(ac) (qual==='musica'?mus:sfx).gain.setTargetAtTime(on[qual]?(qual==='musica'?0.55:0.8):0,ac.currentTime,0.05);
    return on[qual];
  }
  return {init,entrada,sombrio,passo,captura,xeque,trovao,fim,ceifador,anjo,festa,alterna,on};
})();
