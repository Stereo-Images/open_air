// Existing held-bass and drum fixture; shared without changing its events.
module.exports = () => {
  const bass = {kind:'bass', freq:60.5, duration:3, volume:.0648, tension:0, instability:0,
    production:{panStart:0,panEnd:0,brightness:.2,roomSend:.25},
    envelope:{shape:'bass-block',attack:.025,decay:2.975,body:.65,release:.6}};
  const kick = {kind:'kick',bpm:121,duration:.42,velocity:.58,open:false,choke:.012,pan:0,cutoff:360};
  const drums = [
    {time:.3, notes:[kick]},
    {time:.9, hatShade:0, notes:[{...kick,kind:'hat',open:true,cutoff:10300,duration:.13,pan:.2}]},
    {time:1.3, notes:[{...kick,kind:'snare',velocity:.32,cutoff:4500,duration:.14,pan:-.12}]},
    {time:1.7, notes:[{kind:'kit-level',duration:.02,level:0}]},
    {time:2, notes:[kick]}
  ];
  return { bass, drums };
};
