import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { personas } from '../shared/personas.js'
import { assess, simulate, rankActions, trajectory, compareLoans } from '../shared/engine.js'

const profileFields = ['balance','limit','ageMonths','missed','enquiries','mixed']
const scenarioFields = ['paydown','limitIncrease','newEnquiries','expiredEnquiries',
  'missedEmis','elapsedMonths','expiredMisses']

function validateFields(obj, fields) {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) throw new TypeError('Expected JSON object')
  for (const [key, value] of Object.entries(obj)) {
    if (!fields.includes(key)) throw new TypeError('Unknown field: ' + key)
    if (typeof value === 'number' && value > Number.MAX_SAFE_INTEGER) throw new RangeError('Value too large')
  }
}

function analyze(profile) {
  return {assessment: assess(profile), actions: rankActions(profile), trajectory: trajectory(profile)}
}

async function handle(req, res) {
  const send = (status, data) => res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store'
  }).end(JSON.stringify(data))
  const fail = (status, error) => send(status, {error})
  const path = req.url.split('?')[0]
  const post = ['/api/analyze','/api/simulate','/api/loans/compare'].includes(path)
  const persona = personas.find(p => path === '/api/personas/' + p.id)
  if (!post && !persona && !['/', '/api/health', '/api/personas'].includes(path)) {
    return fail(404, 'Resource not found')
  }
  const method = post ? 'POST' : 'GET'
  if (req.method !== method) {
    res.setHeader('Allow', method)
    return fail(405, 'Method not allowed')
  }
  if (path === '/') {
    const html = await readFile(new URL('../public/index.html', import.meta.url))
    return res.writeHead(200, {'Content-Type':'text/html; charset=utf-8'}).end(html)
  }
  if (path === '/api/health') return send(200, {status: 'ok'})
  if (path === '/api/personas') return send(200, personas.map(p => ({...p, assessment: assess(p)})))
  if (persona) return send(200, {profile: persona, ...analyze(persona)})

  if (req.headers['content-type']?.split(';')[0].trim().toLowerCase() !== 'application/json') {
    return fail(415, 'Expected application/json')
  }
  const chunks = []
  let size = 0
  for await (const chunk of req) {
    size += chunk.length
    if (size > 16384) return fail(413, 'Request exceeds 16 KiB')
    chunks.push(chunk)
  }
  try {
    const body = JSON.parse(Buffer.concat(chunks).toString())
    if (path === '/api/loans/compare') {
      validateFields(body, ['principal','months','currentRate','proposedRate','fee'])
      return send(200, compareLoans(body))
    }
    validateFields(body, path === '/api/analyze' ? ['personaId','profile'] :
      ['personaId','profile','changes','anchor'])
    if (Object.hasOwn(body,'personaId') === Object.hasOwn(body,'profile')) {
      return fail(400, 'Provide exactly one of personaId or profile')
    }
    let profile
    if (Object.hasOwn(body, 'profile')) {
      validateFields(body.profile, profileFields)
      profile = body.profile
    } else {
      profile = personas.find(p => p.id === body.personaId)
      if (!profile) return fail(404, 'Unknown persona')
    }
    if (path === '/api/analyze') return send(200, analyze(profile))
    validateFields(body.changes, scenarioFields)
    const result = simulate(profile, body.changes, body.anchor)
    return send(200, {...result, actions: rankActions(result.updated), trajectory: trajectory(result.updated)})
  } catch (error) {
    if (error instanceof SyntaxError) return fail(400, 'Malformed JSON')
    if (error instanceof RangeError || error instanceof TypeError) return fail(400, error.message)
    throw error
  }
}

export function createLiftServer() {
  return createServer((req, res) => handle(req, res).catch(error => {
    console.error(error)
    if (!res.headersSent) res.writeHead(500, {'Content-Type':'application/json'})
    res.end('{"error":"Server error"}')
  }))
}
