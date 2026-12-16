import { tick, createDrive, STEP } from './drive.mjs'
import assert from 'node:assert/strict'
const input = { gas: 0, turn: 0, hand: 0, reverse: 0 }
function run(p, seconds, keys, road = () => true) {
  for (let i = 0; i < Math.round(seconds / STEP); i++) tick(p, { ...input, ...keys }, road)
  return p
}
for (let hand of [0, 1]) {
  let p = createDrive(0, 0, 0)
  run(p, 3.5, { gas: 1 })
  console.log('3.5s acceleration', p.u * 3.6)
  for (let i = 0; i < 10; i++) {
    run(p, 0.2, { gas: 1, turn: i < 5 ? 1 : 0, hand: i < 3 ? hand : 0 })
    console.log(...[p.x, p.z, p.u, p.v, p.yaw, p.slip, p.score].map((v) => v.toFixed(2)))
  }
  assert(p.score > 0)
}
let p = run(createDrive(0, 0, 0), 4, { gas: 1 })
assert(p.u > 20 && p.u < 30)
run(p, 1, { reverse: 1 })
assert(p.u < 17 && p.u > 0)
run(p, 3, { reverse: 1 })
assert(p.u < 0)
let slow=run(createDrive(0,0,0),1,{gas:1,turn:1})
assert.equal(slow.score,0)
let curb=run(createDrive(0,0,0),3.5,{gas:1})
const lane=x=>Math.abs(x)<11
run(curb,2.5,{gas:1,turn:1},lane)
run(curb,4,{gas:1},lane)
assert(lane(curb.x)&&curb.u>5)
console.log('Curb recovery speed',curb.u,'m/s')
