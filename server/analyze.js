import {analyze} from '../shared/planner.js'
import {readFileSync} from 'node:fs'
console.log(JSON.stringify(analyze(JSON.parse(readFileSync(0,'utf8')))))
