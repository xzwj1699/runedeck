import { validWorkshop,verifyWorkshop,workshopBudgets } from '../engine/puzzles/workshop';

self.onmessage=(event:MessageEvent<unknown>)=>{
  const job=event.data;
  if(!job || typeof job!=='object' || !('design' in job) || !validWorkshop(job.design) ||
    !('depth' in job) || typeof job.depth!=='number' || !Number.isInteger(job.depth) || !workshopBudgets[job.depth])
    throw new RangeError('Invalid workshop search');
  self.postMessage(verifyWorkshop(job.design,workshopBudgets[job.depth]));
};
