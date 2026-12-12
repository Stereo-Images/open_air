const core=require('../../modular-core');
module.exports=(length='long')=>{
 const e=new core.ResidueStudyEnsemble({seed:42,tone:121,now:0});
 for(let i=0;i<4;i++)e.join('w'+i,{seed:81+i*136,length,now:0});
 e.join('d',{role:'drummer',seed:91,length,level:1,now:0});
 for(let i=0;i<4600&&e.members.size;i++)e.plan(i/5);
 const score=core.validateScore(e.snapshot(920));
 const start=score.events.findLast(x=>x.hatResidue).time-4;
 const events=score.events.filter(x=>x.time>=start);
 return {...score,events:events.map(x=>({...x,time:x.time-events[0].time}))};
};
