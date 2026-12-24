// Isolate CPU-heavy previews from the local dashboard's HTTP event loop.
import {measureBatch} from './measure.mjs'
const id=process.argv[2]
if(!/^\d{13}$/.test(id))throw Error('Invalid ID')
const measurements=JSON.parse(process.env.AMS_PREVIEW)
const report=await measureBatch('jobs/'+id,{measurements},{persist:false})
process.stdout.write(JSON.stringify(report))
