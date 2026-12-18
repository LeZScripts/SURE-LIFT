import {buildSync} from 'esbuild'
const workspace = buildSync({entryPoints:['server/personal.jsx'],bundle:true,minify:true,write:false,legalComments:'inline',define:{'process.env.NODE_ENV':'"production"'}}).outputFiles[0].text
import {plan} from './plan.js'
import {writeFileSync, readFileSync} from 'node:fs'
import {personas} from '../shared/personas.js'
import {assess} from '../shared/engine.js'

const money = n => '₹' + n.toLocaleString('en-IN')
const names = ['Payment history','Card utilization','Credit age','Credit mix','Enquiries']
function profile(p) {
  const {score, factors, utilization, cap} = assess(p)
  const percent = (score === null ? 0 : (score-300)/6)
  const values = [p.missed+' missed',Math.round(utilization*100)+'%',p.ageMonths%12 ? p.ageMonths+' mo' : p.ageMonths/12+' yrs',p.mixed?'Mixed':'Card only',p.enquiries]
  return `<article class="${p.id}">
    <div class="phone">
      <div class="status">9:41 <i></i><svg width="56" height="14" viewBox="0 0 56 14" aria-hidden="true"><path fill="currentColor" d="M0 12V9h3v3zm4 0V7h3v5zm4 0V5h3v7zm4 0V2h3v10zm7-7q8-7 16 0l-8 8zM39 3h15v9H39zM55 5h1v5h-1z"/></svg></div>
      <div class="welcome"><div><small>Demo profile</small><h2>${p.name}</h2></div><b>${p.name.slice(-1)}</b></div>
      <div class="dial">
        <svg viewBox="0 0 260 150" aria-hidden="true">
          <defs><linearGradient id="g${p.id}"><stop stop-color="#4cffc7"/><stop offset="1" stop-color="#e4ff94"/></linearGradient></defs>
          <path id="arc${p.id}" d="M20 130a110 110 0 0 1 220 0" pathLength="100" stroke="#303c3e" stroke-width="13" fill="none"/>
          <path d="M20 130a110 110 0 0 1 220 0" pathLength="100" stroke-width="13" fill="none" style="stroke:url(#g${p.id})" stroke-dasharray="${percent} 101"/>
          <path d="M34 130a96 96 0 0 1 192 0" stroke="#74827f" stroke-width="5" stroke-dasharray="1 7" fill="none"/>
        </svg>
        <div><small>LIFT ESTIMATE</small><strong>${score ?? 'NH/NA'}</strong></div>
        <aside>300<span>900</span></aside>
      </div>
      <h3>${p.title}</h3>
      <section>${score === null ? '<h4>No credit history</h4><p>User 3 has no active credit accounts. There’s no score or factor breakdown yet.</p>' :
      factors.map((f,i)=>`<div class="row">${names[i]}<span>${values[i]}</span><div class="track"><div style="width:${100*f.points/f.maximum}%"></div></div></div>`).join('')}</section>
      ${score === null ? '' : '<button data-simulate="'+p.id+'">What-if simulator <span>↗</span></button>'}
      <div class="links">
        <button class="report" onclick="document.getElementById('plan-${p.id}').showModal()">${score===null?'Starter plan':'Action plan'} ↗</button>
        <button class="report" onclick="document.getElementById('report-${p.id}').showModal()">Credit report ↗</button>
      </div>
    </div>
    <div class="note"><small>PROFILE / 0${personas.indexOf(p)+1}</small><h2>${p.title}</h2><p>${p.story}</p></div>
    <div class="balance"><small>${p.limit?'CARD BALANCE':'CREDIT HISTORY'}</small><h2>${p.limit?money(p.balance):'No accounts'}</h2><p>${p.limit?'of '+money(p.limit)+' limit':'No balance reported'}</p><button data-loan>Home loan calculator ↗</button></div>
    ${plan(p)}
    <dialog id="report-${p.id}" aria-label="${p.name} credit report"><form method="dialog"><button aria-label="Close">×</button></form>
    <small>LIFT REPORT</small><h2>${p.name} · ${score ?? 'NH/NA'}</h2><p>${p.story}</p>
    ${score===null?'<p>No credit history is available to calculate a score.</p>':
      factors.map((f,i)=>`<div class="line">${names[i]} (${f.weight}%) <span>${f.points} / ${f.maximum}</span></div>`).join('')+
      `<p>LIFT adds these points to a base of 300. The maximum for this profile is ${cap}.</p>`}
    <p>Fictional data. This estimate is independent of CIBIL.</p></dialog>
  </article>`
}
const rays = Array.from({length:48},(_,i)=>`<line x1="${310+i*37%230}" x2="${600+i*47%260}" transform="rotate(${i*7.5})"/>`).join('')
const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>LIFT for SURE · Credit health</title>
<style>
${readFileSync(new URL('./dashboard.css',import.meta.url),'utf8')}
${personas.map(p=>`body:has(#${p.id}:checked) .${p.id}{display:block}`).join('')}
</style></head><body>
<svg class="rays" viewBox="-720 -450 1440 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${rays}</svg>
<header><div class="brand"><svg width="27" height="27" viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="4" aria-hidden="true"><path d="M2 16 14 4l12 12M5 24l9-9 9 9"/></svg>LIFT <em>for SURE</em></div>
<nav aria-label="Demo profiles">${personas.map((p,i)=>`<label><input type="radio" id="${p.id}" name="profile" ${i===0?'checked':''}>${p.name}</label>`).join('')}</nav>
<button onclick="document.getElementById('personal').showModal()">My LIFT ↗</button></header>
<main><h1>Credit <span>Health</span></h1>${personas.map(profile).join('')}</main>
<dialog id="personal" aria-label="My LIFT"></dialog>
<footer>Fictional profiles · LIFT estimates are not official CIBIL scores.</footer>
${readFileSync(new URL('./simulator.html', import.meta.url),'utf8')}
${readFileSync(new URL('./loan.html', import.meta.url),'utf8')}
<script type="module">
${readFileSync(new URL('../shared/engine.js', import.meta.url),'utf8')}
const profiles = ${JSON.stringify(personas)}
${readFileSync(new URL('./simulator.js', import.meta.url),'utf8')}
${readFileSync(new URL('./loan.js', import.meta.url),'utf8')}
</script>
<script>${workspace.replaceAll('</script','<\\/script')}</script>
</body></html>`
const file = new URL('../public/index.html', import.meta.url)
writeFileSync(file, html)
console.log('Offline preview:',file.pathname)
