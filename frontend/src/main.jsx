import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { request, searchPath } from './api';
import './styles.css';

const categories = ['concert','conference','sports','theatre','workshop','other'];
const marks = {concert:'♫',conference:'◈',sports:'↗',theatre:'✳',workshop:'✎',other:'✦'};
const emptyFilters = {name:'',venue:'',category:'',date_from:'',date_to:'',min_price_cents:'',max_price_cents:''};
const blankEvent = {code:'',name:'',venue:'',category:'concert',starts_at:'',price:'',available:''};
const currency = cents => new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR'}).format(cents/100);
const dateLabel = value => new Intl.DateTimeFormat('en-IN',{dateStyle:'medium',timeStyle:'short'}).format(new Date(value));
const localDate = value => {const d = new Date(value); return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16);};
const upcoming = value => new Date(value) > new Date();

function Field({label,...props}) {
  return <label className="field"><span>{label}</span><input {...props}/></label>;
}
function Category({value,onChange,all=false}) {
  return <label className="field"><span>Category</span><select value={value} onChange={onChange}>
    {all && <option value="">All categories</option>}
    {categories.map(x=><option key={x} value={x}>{x[0].toUpperCase()+x.slice(1)}</option>)}
  </select></label>;
}
function Brand(){return <span className="brand"><span className="brand-mark">g.</span> gather<span className="brand-dot">.</span></span>}
function Modal({title,onClose,busy,children}) {
  const ref = useRef(null);
  useEffect(()=>{const d=ref.current; d.showModal(); return ()=>d.close();},[]);
  return <dialog ref={ref} className="modal" onCancel={e=>{e.preventDefault();if(!busy)onClose();}}>
    <div className="flex items-center justify-between gap-4 mb-5"><h2>{title}</h2>
      <button type="button" className="icon-button" aria-label="Close dialog" disabled={busy} onClick={onClose}>×</button>
    </div>{children}
  </dialog>;
}
function Auth({busy,error,onSubmit}) {
  const [mode,setMode]=useState('login'),[email,setEmail]=useState(''),[password,setPassword]=useState('');
  return <main className="auth-shell"><section className="auth-story">
    <Brand/><div><p className="eyebrow">MAKE ROOM FOR EXPERIENCES</p><h1>Good things<br/>happen <em>together.</em></h1>
    <p className="story-copy">Discover events worth showing up for. Reserve a spot and make it a memory.</p>
    <div className="story-art" aria-hidden="true"><div className="orbit"/><div className="orbit orbit2"/><div className="ticket"><small>GATHER / LIVE</small><strong>You're on<br/>the list.</strong><small>✳ &nbsp; ADMIT GOOD TIMES</small></div></div>
    </div><small>EVENTS · EXPERIENCES · COMMUNITY</small>
  </section><section className="auth-panel"><div className="auth-form">
    <p className="eyebrow muted">YOUR NEXT EXPERIENCE</p><h2>{mode==='login'?'Welcome back.':'Join the crowd.'}</h2>
    <p className="muted">{mode==='login'?'Sign in to discover and manage your tickets.':'Create an account and find something to look forward to.'}</p>
    <form className="stack mt-7" onSubmit={e=>{e.preventDefault();onSubmit(mode,email,password);}}>
      <Field label="Email address" type="email" required autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)}/>
      <Field label="Password" type="password" required minLength={mode==='register'?8:1} autoComplete={mode==='register'?'new-password':'current-password'} value={password} onChange={e=>setPassword(e.target.value)}/>
      {error&&<div className="error" role="alert">{error}</div>}
      <button className="primary" disabled={busy}>{busy?'Please wait…':mode==='login'?'Sign in →':'Create account →'}</button>
    </form><p className="muted mt-5">{mode==='login'?'New to Gather?':'Already registered?'} <button className="text-button" onClick={()=>setMode(mode==='login'?'register':'login')}>{mode==='login'?'Create an account':'Sign in'}</button></p>
  </div></section></main>;
}

function EventCard({event:e,admin,busy,onAction}) {
  const available=e.available>0 && upcoming(e.starts_at);
  return <article className="event-card"><div className={'event-art '+e.category}>
    <span className="pill">{e.category}</span><span className="event-mark" aria-hidden="true">{marks[e.category]||'✦'}</span><span className="art-code">GATHER / {e.code}</span>
  </div><div className="event-body"><p className="eyebrow muted">{dateLabel(e.starts_at)}</p><h3>{e.name}</h3><p className="muted">⌖ {e.venue}</p>
    <div className="event-bottom"><div><strong className="price">{currency(e.price_cents)}</strong><p className={available?'muted':'sold'}>{!upcoming(e.starts_at)?'Started':e.available===0?'Sold out':e.available+' seats left'}</p></div>
    <button className="primary" disabled={!available||busy} onClick={()=>onAction('book',e)}>Book ticket ↗</button></div>
    {admin&&<div className="flex flex-wrap gap-2 mt-3"><button className="secondary" disabled={busy} onClick={()=>onAction('edit',e)}>Edit</button><button className="secondary" disabled={busy} onClick={()=>onAction('seats',e)}>Add seats</button><button className="danger-text" disabled={busy} onClick={()=>onAction('delete',e)}>Delete</button></div>}
  </div></article>;
}
function Filters({filters,setFilters,onSearch,busy}) {
  const update=(key,e)=>setFilters(old=>({...old,[key]:e.target.value}));
  return <form className="filters" onSubmit={e=>{e.preventDefault();onSearch(filters);}}>
    <div className="filter-row"><Field label="Event name" placeholder="Find an event…" value={filters.name} onChange={e=>update('name',e)}/><Field label="Venue" placeholder="City or venue" value={filters.venue} onChange={e=>update('venue',e)}/><Category all value={filters.category} onChange={e=>update('category',e)}/><button className="primary" disabled={busy}>Search</button></div>
    <details><summary>More filters</summary><div className="filter-row mt-4">
      <Field label="From date" type="date" value={filters.date_from} onChange={e=>update('date_from',e)}/><Field label="To date" type="date" value={filters.date_to} onChange={e=>update('date_to',e)}/><Field label="Min price (₹)" type="number" min="0" step=".01" value={filters.min_price_cents} onChange={e=>update('min_price_cents',e)}/><Field label="Max price (₹)" type="number" min="0" step=".01" value={filters.max_price_cents} onChange={e=>update('max_price_cents',e)}/>
    </div></details><button className="text-button self-start" type="button" disabled={busy} onClick={()=>{setFilters({...emptyFilters});onSearch(emptyFilters);}}>Clear filters</button>
  </form>;
}
function ActionDialog({action,onClose,onSave,busy,error}) {
  const {type,item:e}=action;
  const [count,setCount]=useState(1);
  const [form,setForm]=useState(type==='edit'&&e?{...e,starts_at:localDate(e.starts_at),price:e.price_cents/100}:{...blankEvent});
  const edit=(key,event)=>setForm(old=>({...old,[key]:event.target.value}));
  const submit=(event,path,method,data,notice)=>{event.preventDefault();onSave(path,method,data,notice);};
  const titles={book:'Reserve your tickets',edit:e?'Edit event':'Create event',seats:'Add seats',delete:'Delete event?',cancel:'Cancel your booking?'};
  return <Modal title={titles[type]} onClose={onClose} busy={busy}>{error&&<div className="error mb-4" role="alert">{error}</div>}
    {type==='book'&&<form className="stack" onSubmit={event=>submit(event,'/events/'+e.id+'/book','POST',{tickets:Number(count)},'Booking confirmed! Find your tickets in My bookings.')}>
      <h3>{e.name}</h3><p className="muted">{dateLabel(e.starts_at)} · {e.available} seats left</p><Field label="Number of tickets" type="number" min="1" max={e.available} step="1" required value={count} onChange={v=>setCount(v.target.value)}/><div className="total"><span>Total</span><strong>{currency(e.price_cents*Number(count||0))}</strong></div><button className="primary" disabled={busy}>Confirm booking</button>
    </form>}
    {type==='edit'&&<form className="stack" onSubmit={event=>submit(event,e?'/events/'+e.id:'/events',e?'PUT':'POST',{code:form.code,name:form.name,venue:form.venue,category:form.category,starts_at:new Date(form.starts_at).toISOString(),price_cents:Math.round(Number(form.price)*100),available:Number(form.available)},e?'Event updated.':'Event published.')}>
      <Field label="Event code" required maxLength={40} value={form.code} onChange={v=>edit('code',v)}/><Field label="Event name" required maxLength={150} value={form.name} onChange={v=>edit('name',v)}/><Field label="Venue" required maxLength={150} value={form.venue} onChange={v=>edit('venue',v)}/><Category value={form.category} onChange={v=>edit('category',v)}/><Field label="Date and time (local)" type="datetime-local" required value={form.starts_at} onChange={v=>edit('starts_at',v)}/><div className="grid grid-cols-2 gap-3"><Field label="Ticket price (₹)" type="number" min="0" step=".01" required value={form.price} onChange={v=>edit('price',v)}/><Field label="Seats available" type="number" min="0" step="1" required value={form.available} onChange={v=>edit('available',v)}/></div><button className="primary" disabled={busy}>Save event</button>
    </form>}
    {type==='seats'&&<form className="stack" onSubmit={event=>submit(event,'/events/'+e.id+'/add-seats','POST',{seats:Number(count)},'Seats added.')}>
      <p>{e.name} · {e.available} seats currently available</p><Field label="Additional seats" type="number" min="1" step="1" required value={count} onChange={v=>setCount(v.target.value)}/><button className="primary" disabled={busy}>Add seats</button>
    </form>}
    {type==='delete'&&<div className="stack"><p>Remove {e.name} from the catalogue? Events with confirmed bookings cannot be deleted.</p><button className="danger" disabled={busy} onClick={()=>onSave('/events/'+e.id,'DELETE',null,'Event deleted.')}>Delete event</button></div>}
    {type==='cancel'&&<div className="stack"><p>Cancel {e.tickets} ticket(s) for {e.event_name}? Your seats will return to availability.</p><button className="danger" disabled={busy} onClick={()=>onSave('/bookings/'+e.id+'/cancel','POST',null,'Booking cancelled.')}>Confirm cancellation</button></div>}
  </Modal>;
}
function App(){
  const [token,setToken]=useState(()=>sessionStorage.getItem('gather_token')||'');
  const [user,setUser]=useState(null),[page,setPage]=useState('discover');
  const [events,setEvents]=useState([]),[bookings,setBookings]=useState([]);
  const [filters,setFilters]=useState({...emptyFilters}),[action,setAction]=useState(null);
  const [busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
  const logout=()=>{sessionStorage.removeItem('gather_token');setToken('');setUser(null);setEvents([]);setBookings([]);setPage('discover');setFilters({...emptyFilters});setAction(null);setError('');setNotice('');};
  const task=async fn=>{setBusy(true);setError('');setNotice('');try{await fn();}catch(e){if(e.status===401&&token){logout();setError('Session expired. Sign in again.');}else setError(e.message);}finally{setBusy(false);}};
  useEffect(()=>{if(!token)return;let active=true;setBusy(true);(async()=>{try{const account=await request('/auth/me',token);const items=await request('/events',token);if(active){setUser(account);setEvents(items);}}catch(e){if(active){if(e.status===401)logout();setError(e.message);}}finally{if(active)setBusy(false);}})();return()=>{active=false;};},[token]);
  const signIn=(mode,email,password)=>task(async()=>{if(mode==='register')await request('/auth/register','','POST',{email,password});const auth=await request('/auth/login','','POST',{email,password});sessionStorage.setItem('gather_token',auth.access_token);setToken(auth.access_token);});
  const loadEvents=f=>task(async()=>setEvents(await request(searchPath(f),token)));
  const navigate=next=>{setPage(next);setAction(null);setFilters({...emptyFilters});task(async()=>{if(next==='bookings')setBookings(await request('/bookings/me',token));else setEvents(await request('/events',token));});};
  const openAction=(type,item)=>{setError('');setNotice('');setAction({type,item});};
  const save=async(path,method,data,message)=>task(async()=>{await request(path,token,method,data);setAction(null);try{if(page==='bookings')setBookings(await request('/bookings/me',token));else setEvents(await request(searchPath(filters),token));setNotice(message);}catch(e){setNotice(message+' Refresh the list to see the latest data.');}});
  if(!user)return <Auth busy={busy} error={error} onSubmit={signIn}/>;
  return <><header className="topbar"><button onClick={()=>navigate('discover')} disabled={busy} aria-label="Gather home"><Brand/></button><nav aria-label="Main navigation">{[['discover','Discover'],['bookings','My bookings'],...(user.role==='admin'?[['admin','Admin']]:[])].map(([id,label])=><button key={id} className={'nav '+(page===id?'active':'')} aria-current={page===id?'page':undefined} disabled={busy} onClick={()=>navigate(id)}>{label}</button>)}</nav><div className="flex items-center gap-2"><span className="avatar" title={user.email}>{user.email[0].toUpperCase()}</span><button className="text-button" disabled={busy} onClick={logout}>Sign out</button></div></header>
    <main className="content"><section className="hero"><div><p className="eyebrow">{page==='discover'?'THE GOOD STUFF IS OUT THERE':page==='admin'?'ORGANISER WORKSPACE':'YOUR EXPERIENCES'}</p><h1>{page==='discover'?<>Find your next<br/><em>great moment.</em></>:page==='admin'?'Manage events.':'My bookings.'}</h1><p className="muted">{page==='discover'?'From big stages to small gatherings — make plans worth keeping.':page==='admin'?'Publish events, manage availability and keep your catalogue up to date.':'Your reservations, ticket totals and upcoming experiences in one place.'}</p></div>{page==='discover'?<span className="hero-art" aria-hidden="true">✳</span>:page==='admin'?<button className="primary" disabled={busy} onClick={()=>openAction('edit',null)}>+ Create event</button>:null}</section>
    {error&&!action&&<div className="error mb-4" role="alert">{error}</div>}{notice&&<div className="notice mb-4" role="status">✓ {notice}</div>}
    {page==='bookings'?<div className="stack">{bookings.map(b=><article className="booking" key={b.id}><div className="ticket-icon" aria-hidden="true">✳</div><div className="grow min-w-0"><span className={'status '+b.status}>{b.status}</span><h3>{b.event_name}</h3><p className="muted">{dateLabel(b.starts_at)} · {b.venue}</p><p className="muted">Booking #{b.id} · {b.tickets} ticket(s) · booked {dateLabel(b.booked_at)}</p></div><div className="booking-right"><strong>{currency(b.total_cents)}</strong>{b.status==='confirmed'&&upcoming(b.starts_at)&&<button className="secondary" disabled={busy} onClick={()=>openAction('cancel',b)}>Cancel booking</button>}</div></article>)}{!bookings.length&&!busy&&<div className="empty"><h3>No bookings yet</h3><p>Your next great experience is waiting.</p><button className="primary" onClick={()=>navigate('discover')}>Discover events</button></div>}</div>:<>
    <Filters filters={filters} setFilters={setFilters} onSearch={loadEvents} busy={busy}/><div className="flex items-center justify-between mb-4"><h2>{page==='admin'?'Upcoming event catalogue':'Upcoming events'}</h2><span className="muted" role="status">{busy?'Loading…':events.length+' events'}</span></div><div className="event-grid">{events.map(e=><EventCard key={e.id} event={e} admin={page==='admin'} busy={busy} onAction={openAction}/>)}</div>{!events.length&&!busy&&<div className="empty"><h3>No events found</h3><p>{page==='admin'?'Create an event to get started.':'Try adjusting your filters.'}</p></div>}</>}
    </main><footer>GATHER. / MAKE ROOM FOR GOOD MOMENTS.</footer>{action&&<ActionDialog key={action.type+'-'+(action.item?.id||'new')} action={action} busy={busy} error={error} onClose={()=>{setAction(null);setError('');}} onSave={save}/>}</>;
}
createRoot(document.getElementById('root')).render(<App/>);
