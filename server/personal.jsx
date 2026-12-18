import React,{useState,useEffect} from 'react'
import {createRoot} from 'react-dom/client'
import {analyze} from '../shared/planner.js'

const offline=location.protocol==='file:'
const today=()=>new Date().toLocaleDateString('sv-SE')
const money=n=>'₹'+Math.round(n).toLocaleString('en-IN')
const percent=n=>n==null?'—':(n*100).toFixed(1)+'%'
const empty=()=>({day:today(),score:null,ageMonths:0,missed:0,enquiries:0,mixed:false,budget:0,cards:[]})
const example=()=>({...empty(),ageMonths:48,missed:2,enquiries:4,mixed:true,budget:20000,
  cards:['HDFC','SBI','ICICI'].map((label,i)=>({label,limit:[50000,50000,100000][i],balance:[45000,25000,30000][i],due:null}))})
async function api(path,method='GET',body){
  const pdf=body instanceof File
  const res=await fetch('/api/'+path,{method,headers:{'X-Lift':'1','Content-Type':pdf?'application/pdf':'application/json'},body:pdf?body:JSON.stringify(body)})
  const data=await res.json()
  if(!res.ok)throw Error(typeof data.detail==='string'?data.detail:'Check your entries and try again.')
  return data
}

function History({items,load}){
  const points=items.filter(d=>d.score!=null).reverse()
  const xy=points.map((d,i)=>[10+480*i/Math.max(1,points.length-1),112-(d.score-300)/6])
  return <><h3>Saved check-ins</h3>
    {!items.length&&<p>Save a check-in to start tracking. Each date has one entry.</p>}
    {points.length>1&&<><p>Reported score · 300–900 · oldest to newest</p>
    <svg viewBox="0 0 500 125" role="img" aria-label="Reported scores by check-in">
    <polyline points={xy.join(' ')} stroke="#4cffc7" strokeWidth="3" fill="none"/>
    {xy.map(([x,y],i)=><circle key={i} cx={x} cy={y} r="5" fill="#e4ff94"><title>{points[i].day} · {points[i].score}</title></circle>)}</svg></>}
    {items.map(d=><button type="button" className="quiet" key={d.day} onClick={()=>load(d)}>{d.day} · {d.score??'No reported score'} · {d.cards.length} cards ↗</button>)}</>
}

function Results({profile,result}){
  const {before,after,unused,actions,amounts}=result
  const due=profile.cards.filter(c=>c.due&&c.balance).sort((a,b)=>a.due.localeCompare(b.due))
  return <>
    <small>REPAYMENT PLAN</small>
    <h2>{money(profile.budget-unused)} allocated</h2>
    <p>Only use the budget left after required payments. This plan reduces the highest utilization first. It ignores interest rates and due dates.</p>
    {profile.cards.map((c,i)=><div className="allocation" key={i}>
      <strong>{c.label} · {money(amounts[i])}</strong>
      {percent(c.balance/c.limit)} → {percent((c.balance-amounts[i])/c.limit)}
      <div className="track"><div style={{width:Math.min(100,100*(c.balance-amounts[i])/c.limit)+'%'}}/></div>
    </div>)}
    {unused>0&&<p>{money(unused)} unallocated</p>}
    <p>Combined utilization · {percent(before.utilization)} → {percent(after.utilization)}</p>
    <h3>LIFT estimate · {before.score??'NH/NA'} → {after.score??'NH/NA'}</h3>
    <p>The model uses total balance and limit. Moving the same payment between cards changes individual ratios but gives the same estimate.</p>
    <h3>What affects your estimate?</h3>
    {!before.score?<p>No account history entered. Review your first statement before adding account age.</p>:
    <>{before.factors.map(f=><div className="line" key={f.name}>{f.name} <span>{f.points} / {f.maximum}</span></div>)}
    {actions.map(a=><p key={a.label}>{a.label} · +{a.delta} pts</p>)}
    <p>Each change is measured separately from the starting estimate. Expired records are hypothetical. These points are not guaranteed or additive.</p></>}
    <h3>Payment reminders</h3>
    {!due.length&&<p>Add a due date to see reminders here.</p>}
    {due.map((c,i)=><p key={i}>{c.label} · {c.due} · {c.due<today()?'Past date · check payment':c.due===today()?'Due today':'Upcoming'}</p>)}
    <button type="button" onClick={()=>document.querySelector('[data-loan]').click()}>Compare home loan rates ↗</button>
  </>
}

function App(){
  const [account,setAccount]=useState(null), [p,set]=useState(empty), [result,show]=useState(null)
  const [msg,say]=useState(''),[busy,lock]=useState(false),[review,stage]=useState(null)
  const [register,mode]=useState(false)
  const edit=next=>{set(next);show(null);say('')}
  const patch=fields=>edit({...p,...fields})
  const update=(i,fields)=>patch({cards:p.cards.map((c,k)=>i===k?{...c,...fields}:c)})
  const task=async fn=>{lock(true);say('');try{await fn()}catch(e){say(e.message)}finally{lock(false)}}
  function restore(data){setAccount(data);edit(data.items.length?{...data.items[0],day:today()}:empty());stage(null)}
  useEffect(()=>{if(!offline)task(async()=>{try{restore(await api('history'))}catch{say('Sign in for PDF review and saved history.')}})},[])
  const auth=e=>{
    e.preventDefault()
    const body=Object.fromEntries(new FormData(e.target))
    task(async()=>{await api('account/'+(register?'register':'login'),'POST',body);restore(await api('history'))})
  }
  const submit=e=>{
    e.preventDefault()
    const save=e.nativeEvent.submitter?.value==='save'
    task(async()=>{
      const plan=offline?analyze(p):await api('plan','POST',p)
      show(plan)
      if(save){
        if(account.items.some(d=>d.day===p.day)&&!confirm('Replace your saved check-in for '+p.day+'?'))return
        setAccount(await api('history','PUT',p));say('Saved for '+p.day)
      }else say('Plan ready. Scroll to see your allocation.')
    })
  }
  const num=(key,title,max,min=0,obj=p,change=patch)=><label>{title}<input type="number" min={min} max={max} required={key!=='score'} value={obj[key]??''} onChange={e=>change({[key]:e.target.value===''?null:+e.target.value})}/></label>
  return <>
  <button id="exitPersonal" onClick={()=>document.querySelector('#personal').close()} aria-label="Close workspace">×</button>
  <small>LIFT / LEVERAGING INSIGHTS FOR FINANCIAL TRANSFORMATION</small>
  <h2>{account?account.name+'’s check-in':'My credit workspace'}</h2>
  <p>Use card nicknames only. Never enter account numbers, PAN or passwords in the credit form.</p>
  {offline?<p>Offline demo · Open localhost on port 3000 after running npm start for accounts, PDF import and saved history.</p>:
    account?<button className="quiet" disabled={busy} onClick={()=>task(async()=>{await api('logout','POST',{});setAccount(null);edit(empty());stage(null)})}>Sign out</button>:
    <form className="auth" onSubmit={auth}>
      <label>Username<input name="name" required pattern="[A-Za-z0-9_\-]{3,32}" autoComplete="username"/></label>
      <label>Password · 10+ characters<input type="password" minLength="10" maxLength="128" required name="password" autoComplete={register?'new-password':'current-password'}/></label>
      <button disabled={busy}>{register?'Create account':'Sign in'}</button>
      <button type="button" className="quiet" onClick={()=>mode(!register)}>{register?'Use existing account':'Register'}</button>
    </form>}
  <div role="status">{busy?'Working…':msg}</div>
  <div className="workspace">
  <form onSubmit={submit}>
  <fieldset disabled={busy}>
    <div className="pair">
      <button type="button" className="quiet" onClick={()=>{edit(example());stage(null)}}>Try 3 cards</button>
      <button type="button" className="quiet" onClick={()=>{edit(empty());stage(null)}}>Clear form</button>
    </div>
    {account&&<><label>Import text PDF · up to 5 MB<input type="file" accept=".pdf" onChange={e=>{
      const file=e.target.files[0];e.target.value='';stage(null)
      if(file)task(async()=>{if(file.size>5000000)throw Error('PDF must be under 5 MB.');stage(await api('report','POST',file))})
    }}/></label>
    {review&&<section><h3>Review detected fields</h3><p>Only listed fields will change. Detected cards replace the card list. Verify amounts against the original.</p>
      {Object.entries(review).map(([k,v])=><p key={k}>{k} · {k==='cards'?v.map(c=>c.label+' '+money(c.balance)+' / '+money(c.limit)).join(', '):v}</p>)}
      <button type="button" onClick={()=>{patch(review);stage(null)}}>Apply to form</button><button type="button" className="quiet" onClick={()=>stage(null)}>Discard</button></section>}</>}
    <div className="pair">
      <label>Check-in date<input type="date" required max={today()} value={p.day} onChange={e=>patch({day:e.target.value})}/></label>
      {num('score','Reported score (optional)',900,300)}
      {num('ageMonths','Credit age in months',1200)}
      {num('missed','Missed payments',1000)}
      {num('enquiries','Recent enquiries',1000)}
      <label>Credit mix<select value={String(p.mixed)} onChange={e=>patch({mixed:e.target.value==='true'})}><option value="false">Single / none</option><option value="true">Mixed</option></select></label>
    </div>
    {p.cards.map((c,i)=><section key={i}>
      <div className="pair">
        <label>Nickname<input required maxLength="30" value={c.label} onChange={e=>update(i,{label:e.target.value})}/></label>
        <label>Due date<input type="date" value={c.due||''} onChange={e=>update(i,{due:e.target.value||null})}/></label>
        {num('balance','Balance (₹)',100000000,0,c,f=>update(i,f))}
        {num('limit','Limit (₹)',100000000,1,c,f=>update(i,f))}
      </div>
      <button type="button" className="quiet" onClick={()=>patch({cards:p.cards.filter((_,k)=>k!==i)})}>Remove card</button>
    </section>)}
    <button type="button" className="quiet" disabled={p.cards.length>=12} onClick={()=>patch({cards:[...p.cards,{label:'Card '+(p.cards.length+1),balance:0,limit:null,due:null}]})}>+ Add card</button>
    {num('budget','Extra repayment budget (₹)',1000000000)}
    <div className="pair"><button>Build plan</button>{account&&<button value="save">Save check-in</button>}</div>
  </fieldset></form>
  <div className="output">
    {result?<Results profile={p} result={result}/>:<><small>YOUR PLAN</small><h2>Where should your next ₹1,000 go?</h2><p>Add your balances and available budget or try the three-card example. Choose Build plan to compare utilization before and after repayment.</p></>}
    {account&&<History items={account.items} load={d=>{edit(d);stage(null)}}/>}
  </div></div></>
}
createRoot(document.querySelector('#personal')).render(<App/>)
