/* Every sound is made here, with no audio file. The context starts only from a click, as browsers require. */
const Sound={ctx:null,played:0,
 start(){if(!this.ctx){const A=window.AudioContext||window.webkitAudioContext;if(!A)return null;this.ctx=new A()}
  if(this.ctx.state==='suspended')this.ctx.resume();return this.ctx},
 env(at,peak,up,down){const g=this.ctx.createGain();g.gain.setValueAtTime(.0001,at);g.gain.exponentialRampToValueAtTime(peak,at+up);g.gain.exponentialRampToValueAtTime(.0001,at+up+down);return g},
 noise(at,len,freq,q,peak,out){const c=this.ctx,b=c.createBuffer(1,Math.ceil(c.sampleRate*len),c.sampleRate),d=b.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
  const s=c.createBufferSource(),f=c.createBiquadFilter(),g=this.env(at,peak,len*.35,len*.6);s.buffer=b;f.type='bandpass';f.frequency.value=freq;f.Q.value=q;s.connect(f).connect(g).connect(out);s.start(at)},
 tone(at,from,to,len,peak,out){const o=this.ctx.createOscillator(),g=this.env(at,peak,.004,len);o.frequency.setValueAtTime(from,at);o.frequency.exponentialRampToValueAtTime(to,at+len);o.connect(g).connect(out);o.start(at);o.stop(at+len+.05)},
 creak(at,len,out){const c=this.ctx,o=c.createOscillator(),g=this.env(at,.5,len*.3,len*.65);o.type='sawtooth';[52,71,60,88,66,49].forEach((f,i)=>o.frequency.linearRampToValueAtTime(f,at+len*i/5));
  for(const [f,q] of [[640,9],[1150,12],[1900,10]]){const b=c.createBiquadFilter();b.type='bandpass';b.frequency.value=f;b.Q.value=q;o.connect(b).connect(g)}g.connect(out);o.start(at);o.stop(at+len+.05)},
 /** what: door or drawer. a: the answers. after: seconds to wait. */
 play(what,closing,a,softClose=true,after=0){
  if(a.when==='close'&&!closing||a.when==='open'&&closing)return;
  const c=this.start();if(!c)return;this.played++;
  const out=c.createGain(),t=c.currentTime+.03+after,door=what==='door',soft=closing&&softClose&&a.soft!=='no',slam=closing&&!softClose&&a.soft!=='no',len=soft?.5:slam?.2:.34;
  out.gain.value={low:.3,mid:.8,bar:a.level??.5}[a.volume]??.3;out.connect(c.destination);
  if(a.char==='wood')this.noise(t,len,door?420:950,door?.8:1.1,door?.22:.34,out);
  if(a.char==='creak')this.creak(t,len+.15,out);
  const hit=t+(a.char==='knock'?0:len*(a.char==='creak'?1.1:.85)),k=(closing?1:.45)*(soft?.4:slam?1.5:1),low=door?105:165;
  this.tone(hit,low*1.6,low,soft?.16:.12,.6*k,out);this.tone(hit,low*4.1,low*3.6,.05,.16*k,out);this.noise(hit,.05,slam?1900:900,.7,.4*k,out)}};
