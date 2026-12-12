import {create,tick,summary} from './engine.mjs'
const w=create()
for(let i=0;i<30;i++)tick(w,i)
console.log(JSON.stringify(summary(w).settlements))
