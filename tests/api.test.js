import test from 'node:test'
import assert from 'node:assert/strict'
import { Duplex } from 'node:stream'
import { once } from 'node:events'
import { createLiftServer } from '../server/api.js'

const server = createLiftServer()
// Exercise Node's HTTP parser without needing a listening TCP socket.
async function request(path, body, type = 'application/json') {
  let output = ''
  const socket = new Duplex({
    read() {},
    write(chunk, enc, done) { output += chunk.toString(); done() }
  })
  const finished = once(socket, 'finish')
  server.emit('connection', socket)
  const payload = typeof body === 'string' ? body : JSON.stringify(body) ?? ''
  socket.push([ (body === undefined ? 'GET' : 'POST') + ' ' + path + ' HTTP/1.0',
    'Host: localhost', 'Connection: close', 'Content-Type: ' + type,
    'Content-Length: ' + Buffer.byteLength(payload), '', payload].join('\r\n'))
  await finished
  socket.destroy()
  const data = output.slice(output.indexOf('\r\n\r\n') + 4)
  return {status: Number(output.split(' ')[1]), data: path === '/' ? data : JSON.parse(data)}
}

test('preview and health', async () => {
  assert.match((await request('/')).data, /LIFT/)
  assert.equal((await request('/api/health')).data.status, 'ok')
})
test('persona list and details agree', async () => {
  const {data} = await request('/api/personas')
  assert.deepEqual(data.map(p => p.assessment.score), [566,574,null,854])
  for (const p of data) {
    const detail = await request('/api/personas/' + p.id)
    assert.deepEqual(detail.data.assessment, p.assessment)
    assert.equal(detail.data.trajectory.length, 13)
  }
})
test('custom analysis and scenario', async () => {
  const profile = {balance:30000,limit:30000,ageMonths:5,missed:0,enquiries:3,mixed:false}
  const {data} = await request('/api/analyze', {profile})
  assert.equal(data.assessment.score, 574)
  assert.ok(data.actions.length)
  const result = await request('/api/simulate', {personaId:'rajat',changes:{paydown:15000},anchor:600})
  assert.equal(result.data.delta, 90)
  assert.equal(result.data.anchoredEstimate, 690)
})
test('loan comparison', async () => {
  const {data} = await request('/api/personas/lekhit')
  const result = await request('/api/loans/compare', data.profile.loan)
  assert.ok(result.data.netSavings > 0)
})
test('invalid requests are rejected', async () => {
  for (const [expected,...args] of [
    [400,'/api/analyze','{'], [400,'/api/analyze',{profile:{}}],
    [400,'/api/simulate',{personaId:'rajat',changes:{paydown:-5}}],
    [400,'/api/simulate',{personaId:'rajat',changes:{typo:1}}],
    [404,'/api/personas/unknown'], [405,'/api/analyze'],
    [413,'/api/analyze','x'.repeat(17000)], [415,'/api/analyze',{},'text/plain']
  ]) assert.equal((await request(...args)).status, expected)
})
