// Every source is synthesized in this AudioContext. No fetches or decoders.
export function synth(){
 const ctx=new AudioContext({latencyHint:'interactive'})
 const master=ctx.createGain(),compress=ctx.createDynamicsCompressor()
 master.gain.value=0
 master.connect(compress).connect(ctx.destination)
 const set=(param,v,t=.055)=>param.setTargetAtTime(v,ctx.currentTime,t)
 const noise=ctx.createBuffer(2,ctx.sampleRate*5,ctx.sampleRate)
 for(let ch=0;ch<2;ch++){
  const data=noise.getChannelData(ch)
  for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
 }
 function source(kind,f=0,q=1,output=master){
  const gain=ctx.createGain()
  gain.gain.value=0;gain.connect(output)
  let node,tone
  if(kind==='bandpass'||kind==='lowpass'||kind==='highpass'){
   node=ctx.createBufferSource();node.buffer=noise;node.loop=true
   tone=ctx.createBiquadFilter();tone.type=kind;tone.Q.value=q;tone.frequency.value=f
   node.connect(tone).connect(gain);node.start(0,Math.random()*4)
  }else{
   node=ctx.createOscillator()
   if(Array.isArray(kind))node.setPeriodicWave(ctx.createPeriodicWave(new Float32Array(kind.length),Float32Array.from(kind)))
   else node.type=kind
   tone=node;tone.frequency.value=f;node.connect(gain);node.start()
  }
  return (amp,hz)=>{set(gain.gain,amp);if(hz)set(tone.frequency,hz,.038)}
 }
 const motor=source([0,1,.37,.66,.29,.12,.16,.115,.054,.03],45)
 const growl=source([0,.7,.15,.6,.1,.3,.08,.2],38)
 const exhaust=source('bandpass',180,.74),whine=source('sine',350)
 const scrub=source('bandpass',935,2.7),squeal=source('bandpass',1500,16)
 const shower=source('highpass',2900),patter=source('bandpass',1150,.78)
 const city=source('lowpass',182,.8),hum=source('sine',61),road=source('bandpass',480,.7)
 const passers=Array.from({length:4},()=>{
  const pan=ctx.createStereoPanner();pan.connect(master)
  return {pan,sweep:source('bandpass',750,.8,pan),note:source('triangle',115,1,pan)}
 })
 return {
  resume(){ctx.resume().catch(()=>{})},
  silence(){set(master.gain,0)},
  update({speed,throttle,slide,rain,traffic,pitch,enabled,driving,interior}){
   set(master.gain,enabled?.61:0)
   const t=ctx.currentTime,load=Math.abs(throttle),s=Math.min(1,speed/65)
   const hz=(40+speed*3.43+load*12+Math.sin(t*11)*.64+Math.sin(t*19)*.38)*pitch
   const engine=driving?1:0
   motor(engine*(.126+.118*load+.045*s),hz)
   growl(engine*(.106+.068*load),hz*.503)
   exhaust(engine*(.15+.2*load),hz*2.2)
   whine(engine*s*.019,hz*3.99)
   road(engine*s*.13,340+s*600)
   scrub(engine*slide*.46,810+speed*10+90*Math.sin(t*17))
   squeal(engine*slide*.48,1290+speed*14+66*Math.sin(t*27))
   const outside=interior?.46:1
   shower(outside*rain*.076);patter(outside*rain*.109)
   hum(.026,61+.38*Math.sin(t*.72));city(.23)
   passers.forEach(({pan,sweep,note},i)=>{
    const a=traffic[i]
    const level=a?outside/(1+.019*a.d2):0
    const shift=1+Math.max(-.29,Math.min(.29,(a?.approach||0)/200))
    set(pan.pan,a?.pan||0,.08)
    note(.09*level,(95+i*13)*shift)
    sweep(.31*level,790*shift)
   })
  },
 }
}
