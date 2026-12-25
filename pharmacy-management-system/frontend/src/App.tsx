import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import axios from 'axios'
import { LayoutDashboard, Pill, Package, ShoppingCart, BarChart3, LogOut, Search, Bell, Wifi, Menu, ChevronLeft, CalendarDays, ShoppingBag, UsersRound, Settings, RefreshCw, Landmark, CreditCard } from 'lucide-react'
import { Button, Input, StatusBadge } from './components/DesignSystem'
import { Typeahead } from './components/Typeahead'
import './App.css'

const configuredApiUrl = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '')
const localApiUrl =
  window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'
    ? `${window.location.protocol}//${window.location.hostname}:8000/api`
    : `${window.location.protocol}//${window.location.hostname}:8000/api`
const apiBaseUrl = configuredApiUrl
  ? (configuredApiUrl.endsWith('/api') ? configuredApiUrl : `${configuredApiUrl}/api`)
  : localApiUrl
const api = axios.create({ baseURL: apiBaseUrl })
type RecordRow = Record<string, unknown>

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>
}

const modules = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'billing', label: 'Billing', icon: ShoppingCart },
  { id: 'inventory', label: 'Inventory', icon: Package },
  { id: 'purchasing', label: 'Purchasing', icon: ShoppingBag },
  { id: 'parties', label: 'Parties', icon: UsersRound },
  { id: 'accounts', label: 'Accounts', icon: Landmark },
  { id: 'reports', label: 'Reports', icon: BarChart3 },
  { id: 'pharmacy', label: 'Pharmacy', icon: Pill },
  { id: 'settings', label: 'Settings', icon: Settings },
  { id: 'team', label: 'Team', icon: UsersRound },
  { id: 'subscription', label: 'Subscription', icon: CreditCard },
  { id: 'sync', label: 'Sync', icon: RefreshCw },
] as const

function text(value: unknown) {
  if (value === null || value === undefined) return '-'
  if (typeof value === 'object') return JSON.stringify(value)
  return String(value)
}

function App() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [token, setToken] = useState('')
  const [role, setRole] = useState('')
  const [error, setError] = useState('')
  const [remember, setRemember] = useState(false)
  const [loginNotice, setLoginNotice] = useState('')
  const [module, setModule] = useState<(typeof modules)[number]['id']>('dashboard')
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [zoom,setZoom] = useState(100)
  const [installPrompt,setInstallPrompt] = useState<InstallPromptEvent | null>(null)
  const [online,setOnline] = useState(navigator.onLine)

  useEffect(() => {
    const handleInstallPrompt = (event: Event) => {
      event.preventDefault()
      setInstallPrompt(event as InstallPromptEvent)
    }
    const handleOnline = () => setOnline(true)
    const handleOffline = () => setOnline(false)
    window.addEventListener('beforeinstallprompt', handleInstallPrompt)
    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)
    return () => {
      window.removeEventListener('beforeinstallprompt', handleInstallPrompt)
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
    }
  }, [])

  async function installApp() {
    if (!installPrompt) return
    await installPrompt.prompt()
    await installPrompt.userChoice
    setInstallPrompt(null)
  }

  async function login(event: FormEvent) {
    event.preventDefault()
    setError('')
    try {
      const response = await api.post('/auth/login', { email, password })
      setToken(response.data.access_token)
      setRole(response.data.role)
      api.defaults.headers.common.Authorization = `Bearer ${response.data.access_token}`
      if (response.data.role === 'CASHIER' || response.data.role === 'PHARMACIST') setModule('billing')
      if (!remember) sessionStorage.setItem('pharmacy-session-active', 'true')
    } catch (requestError) {
      setError(axios.isAxiosError(requestError) ? requestError.response?.data?.detail ?? 'Unable to sign in' : 'Unable to sign in')
    }
  }

  if (!token) {
    return (
      <main className="login-page">
        <section className="login-shell">
          <aside className="login-story">
            <div className="login-story-brand"><Pill size={22} /><strong>My Pharmacy</strong></div>
            <div><span>Pharmacy operations</span><h2>Run every sale, stock entry and report from one workspace.</h2></div>
            <p>Fast billing · Inventory control · Daily summaries</p>
          </aside>
          <form className="login-card" onSubmit={login}>
            <div className="login-brand"><StatusBadge tone="success">Secure access</StatusBadge></div>
            <h1>Welcome back</h1><p>Sign in to continue to your pharmacy workspace.</p>
            <label>Email or username<Input type="email" value={email} onChange={e => setEmail(e.target.value)} required /></label>
            <label>Password<Input type="password" value={password} onChange={e => setPassword(e.target.value)} required /></label>
            <div className="login-options"><label><input type="checkbox" checked={remember} onChange={e => setRemember(e.target.checked)} /> Remember me</label><button type="button" onClick={() => setLoginNotice('Password reset requires administrator assistance.')}>Forgot password?</button></div>
            {error && <div className="error" role="alert">{text(error)}</div>}
            {loginNotice && <div className="login-notice" role="status">{loginNotice}</div>}
            <Button type="submit">Sign in</Button>
          </form>
        </section>
      </main>
    )
  }

  const currentModule = modules.find(x => x.id === module)!
  const today = new Intl.DateTimeFormat('en-IN', { weekday:'short', day:'2-digit', month:'short', year:'numeric' }).format(new Date())

  return (
    <main className={`app-shell ${collapsed ? 'collapsed' : ''}`} style={{ zoom: zoom / 100 }}>
      <aside className={`sidebar ${mobileOpen ? 'mobile-open' : ''}`}>
        <div className="brand">
          <div className="brand-mark"><Pill size={22} /></div>
          <div className="brand-copy"><strong>Pharmacy</strong><span>Management</span></div>
          <button className="collapse-btn" aria-label="Collapse sidebar" onClick={() => setCollapsed(v => !v)}><ChevronLeft size={18} /></button>
        </div>
        <div className="nav-section-label">Workspace</div>
        <nav>{(role === 'CASHIER' || role === 'PHARMACIST' ? modules.filter(item => item.id === 'billing') : modules).map(item => {
          const Icon = item.icon
          const heading = item.id === 'dashboard' ? 'Overview' : item.id === 'billing' ? 'Operations' : item.id === 'accounts' ? 'Finance' : item.id === 'pharmacy' ? 'Verticals' : item.id === 'settings' ? 'System' : null
          return <div key={item.id}>{heading && <div className="nav-section-label">{heading}</div>}<button className={module === item.id ? 'active' : ''} title={item.label} onClick={() => { setModule(item.id); setMobileOpen(false) }}><Icon size={19} /><span>{item.label}</span>{module === item.id && <i />}</button></div>
        })}</nav>
        <div className="sidebar-user">
          <div className="avatar">A</div>
          <div className="sidebar-user-copy"><strong>Administrator</strong><span>Online</span></div>
          <button className="logout-icon" aria-label="Sign out" onClick={() => { setToken(''); delete api.defaults.headers.common.Authorization }}><LogOut size={18} /></button>
        </div>
      </aside>
      {mobileOpen && <button className="sidebar-backdrop" aria-label="Close navigation" onClick={() => setMobileOpen(false)} />}
      <section className="workspace">
        <header className="app-header">
          <div className="header-left">
            <button className="mobile-menu" aria-label="Open navigation" onClick={() => setMobileOpen(true)}><Menu size={20} /></button>
            <div className="erp-logo"><Pill size={18} /><div><strong>My Pharmacy</strong><span>Pharmacy ERP</span></div></div>
            <div className="breadcrumb"><span>Workspace</span><b>/</b><strong>{currentModule.label}</strong></div>
          </div>
          <div className="global-search"><Search size={17} /><input aria-label="Global medicine search" placeholder="Search medicines, batches…" /></div>
          <div className="header-actions">
            <label className="zoom-control">Zoom
              <select aria-label="Screen zoom" value={zoom} onChange={e => setZoom(Number(e.target.value))}>
                <option value="90">90%</option><option value="100">100%</option><option value="110">110%</option><option value="125">125%</option>
              </select>
            </label>
            <span className="date"><CalendarDays size={16} />{today}</span>
            {installPrompt && <button className="pwa-install" type="button" onClick={installApp}>Install app</button>}
            <span className="network"><Wifi size={16} />{online ? 'Online' : 'Offline'}</span>
            <button className="icon-button" aria-label="Notifications"><Bell size={19} /><i /></button>
          </div>
        </header>
        <nav className="horizontal-nav" aria-label="Primary modules">
          {(role === 'CASHIER' || role === 'PHARMACIST' ? modules.filter(item => item.id === 'billing') : modules).map(item => {
            const Icon = item.icon
            return <button key={item.id} className={module === item.id ? 'active' : ''} onClick={() => setModule(item.id)}><Icon size={16} /><span>{item.label}</span></button>
          })}
        </nav>
        <div className="page-heading">
          <div><h1>{currentModule.label}</h1><p>{module === 'dashboard' ? 'Operational overview and pharmacy performance.' : `Manage ${currentModule.label.toLowerCase()} records and activity.`}</p></div>
          {module === 'billing' ? <button className="primary-action"><ShoppingCart size={18} />New sale</button> : module === 'dashboard' ? <button className="primary-action" onClick={() => setModule('billing')}><ShoppingCart size={18} />Open billing</button> : null}
        </div>
        {module === 'dashboard' && <Dashboard />}
        {module === 'purchasing' && <Purchasing />}
        {module === 'pharmacy' && <CrudModule kind="medicines" title="Medicine Master" fields={[
          ['name','Medicine name'],['generic_name','Generic name'],['manufacturer','Manufacturer'],['category','Category'],
          ['strength','Strength'],['dosage_form','Dosage form'],['hsn','HSN'],['gst_rate','GST %'],['mrp','MRP'],
          ['selling_price','Selling price'],['reorder_level','Reorder level'],['rack_number','Rack'],['schedule_category','Schedule']
        ]} />}
        {module === 'parties' && <Parties />}
        {module === 'inventory' && <Inventory />}
        {module === 'billing' && <POS />}
        {module === 'accounts' && <Accounts />}
        {module === 'reports' && <Reports />}
        {!['dashboard','purchasing','pharmacy','parties','inventory','billing','accounts','reports'].includes(module) && <PhasePlaceholder module={currentModule.label} />}
      </section>
    </main>
  )
}

function Dashboard() {
  const [data, setData] = useState<RecordRow>({})
  useEffect(() => { api.get('/pharmacy/dashboard').then(r => setData(r.data)).catch(() => {}) }, [])
  const cards = [
    ['Today sales', `₹${text(data.today_sales)}`, 'Sales', 'blue'], ['Total medicines', text(data.medicine_count), 'Catalogue', 'blue'],
    ['Current stock', text(data.inventory_quantity), 'Units', 'green'], ['Low stock', text(data.low_stock), 'Needs attention', 'orange'],
    ['Near expiry', text(data.near_expiry), 'Expiring', 'orange'], ['Expired stock', text(data.expired), 'Blocked', 'red'],
    ['Supplier outstanding', `₹${text(data.supplier_outstanding)}`, 'Payables', 'blue'], ['Customer outstanding', `₹${text(data.customer_outstanding)}`, 'Receivables', 'green']
  ]
  return <>
    <div className="dashboard-cards">{cards.map(([title,value,meta,tone]) => <article className={`stat-card ${tone}`} key={title}><div className="stat-top"><span>{title}</span><i /></div><strong>{value}</strong><small>{meta}</small></article>)}</div>
    <div className="dashboard-grid">
      <section className="panel sales-panel"><div className="panel-heading"><div><h2>Sales performance</h2><p>Live summary from the database</p></div><span>Live</span></div><div className="metric-empty"><strong>₹{text(data.today_sales)}</strong><span>Today’s recorded sales</span></div></section>
      <section className="panel alerts-panel"><div className="panel-heading"><div><h2>Attention required</h2><p>Stock and expiry alerts</p></div></div><div className="alert-row"><i className="orange" /><div><strong>Low stock items</strong><span>{text(data.low_stock)} batch(es)</span></div></div><div className="alert-row"><i className="red" /><div><strong>Expired stock</strong><span>{text(data.expired)} batch(es)</span></div></div><div className="alert-row"><i className="blue" /><div><strong>Near expiry</strong><span>{text(data.near_expiry)} batch(es)</span></div></div></section>
    </div>
  </>
}

function CrudModule({ kind, title, fields }: { kind: string, title: string, fields: [string,string][] }) {
  const [rows, setRows] = useState<RecordRow[]>([])
  const [form, setForm] = useState<Record<string,string>>({})
  const [open, setOpen] = useState(false)
  const load = () => api.get(`/pharmacy/${kind}`).then(r => setRows(r.data)).catch(() => setRows([]))
  useEffect(() => { void load() }, [kind])
  async function submit(e: FormEvent) {
    e.preventDefault()
    const payload = Object.fromEntries(Object.entries(form).map(([k,v]) => [k, ['gst_rate','mrp','selling_price','reorder_level','opening_balance','credit_limit'].includes(k) ? (v === '' ? 0 : Number(v)) : v]))
    await api.post(`/pharmacy/${kind}`, payload)
    setForm({}); setOpen(false); load()
  }
  return <><div className="toolbar"><h2>{title}</h2><button onClick={() => setOpen(v => !v)}>{open ? 'Close' : `Add ${title}`}</button></div>
    {open && <form className="grid-form" onSubmit={submit}>{fields.map(([key,label]) => <label key={key}>{label}<input value={form[key] ?? ''} onChange={e => setForm({...form,[key]:e.target.value})} required={key === 'name'} /></label>)}<button type="submit">Save</button></form>}
    <Table rows={rows} />
  </>
}

function Table({ rows }: { rows: RecordRow[] }) {
  const columns = rows[0] ? Object.keys(rows[0]).filter(k => !['id','active'].includes(k)).slice(0, 8) : []
  return <div className="table-wrap"><table><thead><tr>{columns.map(c => <th key={c}>{c.replaceAll('_',' ')}</th>)}</tr></thead>
    <tbody>{rows.map((r,i) => <tr key={i}>{columns.map(c => <td key={c}>{text(r[c])}</td>)}</tr>)}</tbody></table>{rows.length === 0 && <p className="empty">No records found.</p>}</div>
}

function Parties() {
  const [tab, setTab] = useState<'suppliers' | 'customers'>('suppliers')
  const [suppliers,setSuppliers]=useState<RecordRow[]>([])
  const [customers,setCustomers]=useState<RecordRow[]>([])
  useEffect(()=>{
    api.get('/pharmacy/suppliers').then(r=>setSuppliers(r.data)).catch(()=>{})
    api.get('/pharmacy/customers').then(r=>setCustomers(r.data)).catch(()=>{})
  },[])
  return (
    <div className="parties-page">
      <div className="module-summary">
        <div><span>{tab==='suppliers'?'Active suppliers':'Active customers'}</span><strong>{tab==='suppliers'?suppliers.length:customers.length}</strong></div>
        <div><span>{tab==='suppliers'?'Outstanding':'Credit accounts'}</span><strong>{tab==='suppliers'?suppliers.reduce((n,r)=>n+Number(r.outstanding||0),0):customers.filter(r=>Number(r.credit_limit||0)>0).length}</strong></div>
        <div><span>Last updated</span><strong>Today</strong></div>
      </div>
      <div className="parties-tabs" role="tablist">
        <button className={tab === 'suppliers' ? 'active' : ''} onClick={() => setTab('suppliers')}>Suppliers</button>
        <button className={tab === 'customers' ? 'active' : ''} onClick={() => setTab('customers')}>Customers</button>
      </div>
      <section className="party-content">
        <div className="party-list">
          {(tab==='suppliers'?suppliers:customers).map((party,i)=><div className="party-row" key={text(party.id)||i}><div className="party-avatar">{text(party.name).slice(0,1).toUpperCase()}</div><div><strong>{text(party.name)}</strong><span>{text(party.phone)||text(party.email)||'No contact details'}</span></div><button>View</button></div>)}
          {(tab==='suppliers'?suppliers:customers).length===0&&<p className="empty">No {tab} added yet.</p>}
        </div>
        <div className="party-editor">
          {tab === 'suppliers' ? <CrudModule kind="suppliers" title="Add supplier" fields={[
            ['name','Supplier name'],['gstin','GSTIN'],['drug_license','Drug licence'],['phone','Phone'],['email','Email'],['address','Address'],['opening_balance','Opening balance']
          ]} /> : <CrudModule kind="customers" title="Add customer" fields={[
            ['name','Customer name'],['phone','Phone'],['address','Address'],['credit_limit','Credit limit']
          ]} />}
        </div>
      </section>
    </div>
  )
}

function PhasePlaceholder({ module }: { module: string }) {
  return (
    <section className="phase-placeholder">
      <div className="phase-icon"><Package size={24} /></div>
      <h2>{module}</h2>
      <p>This module is part of the next implementation phase and is intentionally not represented as a working demo.</p>
      <span>Phase 1 foundation complete</span>
    </section>
  )
}

function Accounts() {
  const [bills,setBills]=useState<RecordRow[]>([])
  const [customers,setCustomers]=useState<RecordRow[]>([])
  const [search,setSearch]=useState('')
  const [status,setStatus]=useState('All')
  const [selected,setSelected]=useState<RecordRow|null>(null)
  const [amount,setAmount]=useState('')
  const [mode,setMode]=useState('Cash')
  const [message,setMessage]=useState('')

  const load=()=>{
    api.get('/pharmacy/credit-bills').then(r=>setBills(r.data)).catch(()=>setBills([]))
    api.get('/pharmacy/customers').then(r=>setCustomers(r.data)).catch(()=>setCustomers([]))
  }
  useEffect(()=>{load()},[])

  async function collect(){
    if(!selected||Number(amount)<=0){setMessage('Enter a valid collection amount');return}
    try{
      await api.post('/pharmacy/credit-payments',{sale_id:text(selected.id),amount:Number(amount),payment_mode:mode})
      setMessage('Collection recorded')
      setAmount('');setSelected(null);load()
    }catch(error){setMessage(axios.isAxiosError(error)?text(error.response?.data?.detail):'Unable to record collection')}
  }

  const filtered=bills.filter(bill=>{
    const matchesSearch=`${text(bill.invoice_number)} ${text(bill.customer_name)} ${text(bill.customer_mobile)} ${text(bill.status)}`.toLowerCase().includes(search.toLowerCase())
    const matchesStatus=status==='All'||text(bill.status)===status
    return matchesSearch&&matchesStatus
  })
  const outstanding=bills.reduce((sum,bill)=>sum+Number(bill.balance||0),0)
  const collected=bills.reduce((sum,bill)=>sum+Number(bill.paid||0),0)

  return (
    <div className="accounts-page">
      <div className="accounts-summary">
        <div><span>Credit bills</span><strong>{bills.length}</strong><small>all credit invoices</small></div>
        <div><span>Outstanding</span><strong>Rs. {outstanding.toFixed(2)}</strong><small>balance to collect</small></div>
        <div><span>Collected</span><strong>Rs. {collected.toFixed(2)}</strong><small>against credit bills</small></div>
        <div><span>Customers with balance</span><strong>{customers.filter(c=>Number(c.outstanding||0)>0).length}</strong><small>customer ledgers</small></div>
      </div>
      <section className="accounts-workspace">
        <div className="accounts-toolbar">
          <label><Search size={16}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search invoice, customer or mobile"/></label>
          <div>{['All','Unpaid','Part-paid','Paid'].map(item=><button key={item} className={status===item?'active':''} onClick={()=>setStatus(item)}>{item}</button>)}</div>
        </div>
        <div className="credit-table-head"><span>Invoice</span><span>Customer</span><span>Date</span><span>Total</span><span>Paid</span><span>Balance</span><span>Status</span><span /></div>
        <div className="credit-list">
          {filtered.map(bill=><div className="credit-row" key={text(bill.id)}>
            <strong>{text(bill.invoice_number)}</strong>
            <div><strong>{text(bill.customer_name)}</strong><span>{text(bill.customer_mobile)||'-'}</span></div>
            <span>{text(bill.created_at).slice(0,10)}</span>
            <span>Rs. {text(bill.total)}</span>
            <span>Rs. {text(bill.paid)}</span>
            <b>Rs. {text(bill.balance)}</b>
            <span className={`credit-status ${text(bill.status).toLowerCase().replace('-','')}`}>{text(bill.status)}</span>
            <button disabled={text(bill.status)==='Paid'} onClick={()=>{setSelected(bill);setAmount(text(bill.balance))}}>Collect</button>
          </div>)}
          {filtered.length===0&&<p className="empty">No credit bills match this view.</p>}
        </div>
      </section>
      {selected&&<div className="credit-modal-backdrop" onMouseDown={()=>setSelected(null)}>
        <div className="credit-modal" onMouseDown={e=>e.stopPropagation()}>
          <div><h3>Record collection</h3><button type="button" onClick={()=>setSelected(null)}>x</button></div>
          <p>{text(selected.invoice_number)} · {text(selected.customer_name)}</p>
          <label>Amount<input type="number" min="0" step="0.01" value={amount} onChange={e=>setAmount(e.target.value)} /></label>
          <label>Payment mode<select value={mode} onChange={e=>setMode(e.target.value)}><option>Cash</option><option>UPI</option><option>Card</option><option>Bank transfer</option></select></label>
          {message&&<p className="inventory-success">{message}</p>}
          <div><button type="button" onClick={()=>setSelected(null)}>Cancel</button><button type="button" onClick={collect}>Save collection</button></div>
        </div>
      </div>}
    </div>
  )
}

function Purchasing() {
  const [suppliers,setSuppliers]=useState<RecordRow[]>([])
  const [medicines,setMedicines]=useState<RecordRow[]>([])
  const [purchases,setPurchases]=useState<RecordRow[]>([])
  const [supplierId,setSupplierId]=useState('')
  const [supplierText,setSupplierText]=useState('')
  const [supplierInvoice,setSupplierInvoice]=useState('')
  const [purchaseDate,setPurchaseDate]=useState(new Date().toISOString().slice(0,10))
  const [medicineText,setMedicineText]=useState('')
  const [medicineId,setMedicineId]=useState('')
  const [quantity,setQuantity]=useState('')
  const [rate,setRate]=useState('')
  const [lines,setLines]=useState<{medicine_id:string,name:string,quantity:number,purchase_rate:number}[]>([])
  const [message,setMessage]=useState('')
  const load=()=>{
    api.get('/pharmacy/suppliers').then(r=>setSuppliers(r.data)).catch(()=>{})
    api.get('/pharmacy/medicines').then(r=>setMedicines(r.data)).catch(()=>{})
    api.get('/pharmacy/purchases').then(r=>setPurchases(r.data)).catch(()=>{})
  }
  useEffect(()=>{load()},[])
  function addLine(){
    if(!medicineId||Number(quantity)<=0||Number(rate)<=0){setMessage('Select a medicine and enter quantity/rate');return}
    setLines(items=>[...items,{medicine_id:medicineId,name:medicineText,quantity:Number(quantity),purchase_rate:Number(rate)}])
    setMedicineText('');setMedicineId('');setQuantity('');setRate('');setMessage('')
  }
  async function postPurchase(){
    if(!supplierId||lines.length===0){setMessage('Select supplier and add at least one medicine');return}
    try{
      await api.post('/pharmacy/purchases',{supplier_id:supplierId,supplier_invoice:supplierInvoice||null,purchase_date:purchaseDate,lines:lines.map(line=>({medicine_id:line.medicine_id,quantity:line.quantity,purchase_rate:line.purchase_rate}))})
      setLines([]);setSupplierText('');setSupplierId('');setSupplierInvoice('');setMessage('Purchase posted and stock updated')
      load()
    }catch(error){setMessage(axios.isAxiosError(error)?text(error.response?.data?.detail):'Unable to post purchase')}
  }
  const total=lines.reduce((sum,line)=>sum+line.quantity*line.purchase_rate,0)
  return <div className="purchase-page">
    <section className="purchase-entry">
      <div className="section-heading"><div><h2>New purchase</h2><p>Create supplier invoice and add received medicines.</p></div><StatusBadge tone="neutral">Draft</StatusBadge></div>
      <div className="purchase-header-fields">
        <Typeahead label="Supplier" value={supplierText} placeholder="Search supplier" options={suppliers.map(s=>({value:text(s.id),label:text(s.name),meta:text(s.phone)}))} onChange={(option,value)=>{setSupplierText(value);setSupplierId(option ? option.value : '')}} />
        <label>Supplier invoice<input value={supplierInvoice} onChange={e=>setSupplierInvoice(e.target.value)} /></label>
        <label>Purchase date<input type="date" value={purchaseDate} onChange={e=>setPurchaseDate(e.target.value)} /></label>
      </div>
      <div className="purchase-add-line">
        <Typeahead label="Medicine" value={medicineText} placeholder="Search medicine" options={medicines.map(m=>({value:text(m.id),label:text(m.name),meta:text(m.generic_name)}))} onChange={(option,value)=>{setMedicineText(value);setMedicineId(option ? option.value : '')}} />
        <label>Quantity<input type="number" min="1" value={quantity} onChange={e=>setQuantity(e.target.value)} /></label>
        <label>Purchase rate<input type="number" min="0" step="0.01" value={rate} onChange={e=>setRate(e.target.value)} /></label>
        <button type="button" onClick={addLine}>Add item</button>
      </div>
      <div className="purchase-lines"><div className="purchase-lines-head"><span>Medicine</span><span>Qty</span><span>Rate</span><span>Amount</span><span /></div>
        {lines.map((line,i)=>(
          <div key={i}>
            <strong>{line.name}</strong>
            <span>{line.quantity}</span>
            <span>Rs. {line.purchase_rate}</span>
            <b>Rs. {(line.quantity*line.purchase_rate).toFixed(2)}</b>
            <button onClick={()=>setLines(items=>items.filter((_,idx)=>idx!==i))}>Remove</button>
          </div>
        ))}
        {lines.length===0&&<p>No medicines added.</p>}
      </div>
      {message&&<p className={message.includes('posted')?'inventory-success':'inventory-error'}>{message}</p>}
      <div className="purchase-footer"><div><span>Items</span><strong>{lines.length}</strong></div><div><span>Purchase total</span><strong>₹{total.toFixed(2)}</strong></div><button onClick={postPurchase}>Post purchase</button></div>
    </section>
    <aside className="purchase-history"><div className="section-heading"><div><h2>Recent purchases</h2><p>Latest posted invoices</p></div></div>
      {purchases.slice(0,8).map(purchase=><div className="purchase-history-row" key={text(purchase.id)}><div><strong>{text(purchase.purchase_number)}</strong><span>{text(purchase.purchase_date)}</span></div><b>₹{text(purchase.total)}</b></div>)}
      {purchases.length===0&&<p className="empty">No purchases posted.</p>}
    </aside>
  </div>
}

function Inventory() {
  const [medicines,setMedicines] = useState<RecordRow[]>([])
  const [batches,setBatches] = useState<RecordRow[]>([])
  const [medicineText,setMedicineText] = useState('')
  const [medicineId,setMedicineId] = useState('')
  const [quantity,setQuantity] = useState('')
  const [adjustmentMode,setAdjustmentMode] = useState<'add'|'return'>('add')
  const [reason,setReason] = useState('')
  const [message,setMessage] = useState('')
  const [search,setSearch] = useState('')
  const [statusFilter,setStatusFilter] = useState<'all'|'low'|'out'>('all')
  const [panelOpen,setPanelOpen] = useState(false)
  const load=()=>{api.get('/pharmacy/batches').then(r=>setBatches(r.data));api.get('/pharmacy/medicines').then(r=>setMedicines(r.data))}
  useEffect(() => { void load() }, [])
  async function submit(e:FormEvent){
    e.preventDefault()
    if(!medicineId){setMessage('Select a medicine');return}
    try{
      await api.post(adjustmentMode==='add'?'/pharmacy/stock-adjustment':'/pharmacy/stock-return',{
        medicine_id:medicineId,
        quantity:Number(quantity),
        ...(adjustmentMode==='return'?{reason}:{}),
      })
      setMessage(adjustmentMode==='add'?'Stock added successfully':'Stock returned and deducted successfully')
      setMedicineText('');setMedicineId('');setQuantity('');setReason('')
      setPanelOpen(false)
      load()
    }catch(error){
      setMessage(axios.isAxiosError(error)?text(error.response?.data?.detail):'Unable to update stock')
    }
  }
  const stockRows=medicines.map(m=>({medicine:text(m.name),stock:batches.filter(b=>text(b.medicine_id)===text(m.id)).reduce((sum,b)=>sum+Number(b.quantity||0),0),mrp:text(m.mrp),selling_price:text(m.selling_price)}))
  const totalUnits=stockRows.reduce((sum,row)=>sum+row.stock,0)
  const lowCount=stockRows.filter(row=>row.stock>0&&row.stock<=10).length
  const outCount=stockRows.filter(row=>row.stock===0).length
  const filteredRows=stockRows.filter(row=>{
    const matchesSearch=row.medicine.toLowerCase().includes(search.toLowerCase())
    const matchesStatus=statusFilter==='all'||(statusFilter==='low'&&row.stock>0&&row.stock<=10)||(statusFilter==='out'&&row.stock===0)
    return matchesSearch&&matchesStatus
  })
  function openAdjustment(mode:'add'|'return'){
    setAdjustmentMode(mode);setPanelOpen(true);setMedicineText('');setMedicineId('');setQuantity('');setReason('');setMessage('')
  }
  return (
    <div className="inventory-page">
      <div className="inventory-title-row">
        <div><h2>Stock overview</h2><p>Monitor medicine availability and adjust stock.</p></div>
        <div className="inventory-actions">
          <button className="inventory-secondary" type="button" onClick={()=>openAdjustment('return')}>Stock return</button>
          <button className="inventory-primary" type="button" onClick={()=>openAdjustment('add')}><Package size={16}/>Add stock</button>
        </div>
      </div>
      <div className="inventory-summary">
        <div><span>Total medicines</span><strong>{stockRows.length}</strong><small>in catalogue</small></div>
        <div><span>Available units</span><strong>{totalUnits}</strong><small>across all stock</small></div>
        <div className="warning"><span>Low stock</span><strong>{lowCount}</strong><small>needs attention</small></div>
        <div className="danger"><span>Out of stock</span><strong>{outCount}</strong><small>cannot be billed</small></div>
      </div>
      <section className="inventory-workspace">
        <div className="inventory-toolbar">
          <label className="inventory-search"><Search size={16}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search medicine"/></label>
          <div className="inventory-filter">
            <button className={statusFilter==='all'?'active':''} onClick={()=>setStatusFilter('all')}>All</button>
            <button className={statusFilter==='low'?'active':''} onClick={()=>setStatusFilter('low')}>Low stock</button>
            <button className={statusFilter==='out'?'active':''} onClick={()=>setStatusFilter('out')}>Out of stock</button>
          </div>
        </div>
        <div className="inventory-table-head"><span>Medicine</span><span>Stock</span><span>Status</span><span>MRP</span><span>Selling</span></div>
        <div className="inventory-list">
          {filteredRows.map((row,i)=>{
            const status=row.stock===0?'Out of stock':row.stock<=10?'Low stock':'Available'
            return <div className="inventory-row" key={i}>
              <div className="inventory-medicine"><div className="inventory-medicine-icon"><Pill size={17}/></div><div><strong>{row.medicine}</strong><small>Medicine stock</small></div></div>
              <div className="inventory-quantity"><strong>{row.stock}</strong><span>units</span></div>
              <div><span className={`inventory-status ${status==='Available'?'good':status==='Low stock'?'low':'out'}`}>{status}</span></div>
              <div className="inventory-price">Rs. {row.mrp}</div>
              <div className="inventory-price">Rs. {row.selling_price}</div>
            </div>
          })}
          {filteredRows.length===0&&<p className="empty">No inventory records match the filter.</p>}
        </div>
      </section>
      {panelOpen&&<>
        <button className="inventory-panel-backdrop" aria-label="Close stock adjustment" onClick={()=>setPanelOpen(false)} />
        <form className="inventory-adjust-panel" onSubmit={submit}>
          <div className="inventory-panel-title"><div><h3>{adjustmentMode==='add'?'Add stock':'Stock return'}</h3><p>{adjustmentMode==='add'?'Increase available medicine quantity.':'Deduct quantity from available stock.'}</p></div><button type="button" onClick={()=>setPanelOpen(false)}>x</button></div>
          <Typeahead label="Medicine" value={medicineText} placeholder="Search medicine" options={medicines.map(m=>({value:text(m.id),label:text(m.name),meta:text(m.generic_name)}))} onChange={(option,textValue)=>{setMedicineText(textValue);setMedicineId(option?.value ?? '')}} />
          <label>{adjustmentMode==='add'?'Quantity to add':'Quantity to return'}<input type="number" min="1" value={quantity} onChange={e=>setQuantity(e.target.value)} required /></label>
          {adjustmentMode==='return'&&<label>Reason<input value={reason} onChange={e=>setReason(e.target.value)} placeholder="Optional reason"/></label>}
          {message&&<p className={message.includes('successfully')?'inventory-success':'inventory-error'}>{message}</p>}
          <div className="inventory-panel-actions"><button type="button" onClick={()=>setPanelOpen(false)}>Cancel</button><button type="submit">{adjustmentMode==='add'?'Add stock':'Deduct stock'}</button></div>
        </form>
      </>}
    </div>
  )
}

function POS() {
  type CartLine = { medicine_id:string; name:string; quantity:number; unit_price:number; discount:number }
  const [medicines,setMedicines]=useState<RecordRow[]>([])
  const [customers,setCustomers]=useState<RecordRow[]>([])
  const [search,setSearch]=useState('')
  const [customer,setCustomer]=useState('')
  const [customerName,setCustomerName]=useState('')
  const [customerMobile,setCustomerMobile]=useState('')
  const [cart,setCart]=useState<CartLine[]>([])
  const [mode,setMode]=useState('Cash')
  const [billDiscount,setBillDiscount]=useState(0)
  const [message,setMessage]=useState('')
  const [recent,setRecent]=useState<RecordRow[]>([])
  const [editing,setEditing]=useState<string | null>(null)
  const [printReceipt,setPrintReceipt]=useState<RecordRow | null>(null)
  const [showAddCustomer,setShowAddCustomer]=useState(false)
  const [newCustomerName,setNewCustomerName]=useState('')
  const [newCustomerMobile,setNewCustomerMobile]=useState('')
  useEffect(()=>{
    api.get('/pharmacy/medicines').then(r=>setMedicines(r.data))
    api.get('/pharmacy/customers').then(r=>setCustomers(r.data))
    api.get('/pharmacy/sales').then(r=>setRecent(r.data)).catch(()=>{})
  },[])
  function addMedicine(m:RecordRow){
    const id=text(m.id)
    setCart(lines=>lines.some(x=>x.medicine_id===id)?lines.map(x=>x.medicine_id===id?{...x,quantity:x.quantity+1}:x):[...lines,{medicine_id:id,name:text(m.name),quantity:1,unit_price:Number(m.selling_price||m.mrp||0),discount:0}])
  }
  function updateLine(id:string,key:'quantity'|'discount'|'unit_price',value:number){
    setCart(lines=>lines.map(line=>line.medicine_id===id?{...line,[key]:Math.max(0,value)}:line))
  }
  const subtotal=cart.reduce((sum,line)=>sum+line.unit_price*line.quantity-line.discount,0)
  const itemDiscount=cart.reduce((sum,line)=>sum+line.discount,0)
  const gst=subtotal*0.05
  const total=Math.max(0,subtotal-billDiscount+gst)
  const filtered=medicines.filter(m=>text(m.name).toLowerCase().includes(search.toLowerCase())||text(m.generic_name).toLowerCase().includes(search.toLowerCase()))
  function selectCustomer(c:RecordRow){setCustomer(text(c.id));setCustomerName(text(c.name));setCustomerMobile(text(c.phone))}
  function matchCustomerByName(value:string){
    setCustomerName(value); setCustomer('')
    const matches=customers.filter(c=>text(c.name).toLowerCase().includes(value.trim().toLowerCase()))
    if(value.trim() && matches.length===1){selectCustomer(matches[0])}
  }
  function matchCustomerByMobile(value:string){
    setCustomerMobile(value); setCustomer('')
    const matches=customers.filter(c=>text(c.phone).includes(value.trim()))
    if(value.trim() && matches.length===1){selectCustomer(matches[0])}
  }
  async function addCustomer(){
    if(!newCustomerName.trim() || !newCustomerMobile.trim()){setMessage('Customer name and mobile are required');return}
    try{
      const response=await api.post('/pharmacy/customers',{name:newCustomerName.trim(),phone:newCustomerMobile.trim(),address:'',credit_limit:0})
      const created=response.data
      setCustomers(items=>[...items,created])
      selectCustomer(created)
      setNewCustomerName('');setNewCustomerMobile('');setShowAddCustomer(false)
      setMessage('Customer added')
    }catch(error){setMessage(axios.isAxiosError(error)?text(error.response?.data?.detail):'Unable to add customer')}
  }
  async function saveAndPrint(){
    if(!cart.length){setMessage('Add at least one medicine');return}
    const payload={customer_id:customer||null,payment_mode:mode,lines:cart.map(x=>({medicine_id:x.medicine_id,quantity:x.quantity,unit_price:x.unit_price,discount:x.discount}))}
    try{
      const r=editing?await api.put(`/pharmacy/sales/${editing}`,payload):await api.post('/pharmacy/sales',payload)
      setMessage(`${editing?'Bill updated':'Invoice'} ${text(r.data.invoice_number)} saved`)
      setPrintReceipt({
        invoice:text(r.data.invoice_number),
        customer:customerName || 'Walk-in Customer',
        mobile:customerMobile,
        mode,
        lines:cart.map(line=>({...line})),
        subtotal,itemDiscount,billDiscount,gst,total,
      })
      setEditing(null)
      window.setTimeout(()=>window.print(),100)
      api.get('/pharmacy/sales').then(res=>setRecent(res.data)).catch(()=>{})
    }catch(x){setMessage(axios.isAxiosError(x)?text(x.response?.data?.detail):'Unable to save bill')}
  }
  async function editBill(sale:RecordRow){
    const items=Array.isArray(sale.items)?sale.items:[]
    setCart(items.map((item:any)=>{const medicine=medicines.find(m=>text(m.id)===text(item.medicine_id));return{medicine_id:text(item.medicine_id),name:medicine?text(medicine.name):'Medicine',quantity:Number(item.quantity),unit_price:Number(item.unit_price),discount:Number(item.discount)}}))
    setEditing(text(sale.id));setMessage(`Editing ${text(sale.invoice_number)}`)
  }
  return <div className="pos-layout">
    <section className="pos-catalog">
      <Typeahead value={search} placeholder="Type medicine or generic name" options={medicines.map(m=>({value:text(m.id),label:text(m.name),meta:text(m.generic_name)}))} onChange={(option,textValue)=>{
        setSearch(textValue)
        if(option){const m=medicines.find(item=>text(item.id)===option.value);if(m)addMedicine(m)}
      }} />
      <div className="medicine-grid">{filtered.map(m=><button className="medicine-card" key={text(m.id)} onClick={()=>addMedicine(m)}><strong>{text(m.name)}</strong><span>{text(m.generic_name)||text(m.manufacturer)||'-'}</span><b>₹{text(m.selling_price||m.mrp)}</b><small>Add to bill</small></button>)}</div>
      {filtered.length===0 && <p className="empty">No medicines found.</p>}
      <div className="recent-bills"><div className="toolbar"><h3>Recent bills</h3></div>{recent.slice(0,8).map(s=><div className="recent-row" key={text(s.id)}><div><strong>{text(s.invoice_number)}</strong><span>{text(s.total)}</span></div><button onClick={()=>editBill(s)}>Edit</button></div>)}</div>
    </section>
    <aside className="pos-cart">
      <div className="cart-lines">{cart.map(line=><div className="cart-line" key={line.medicine_id}><div className="cart-line-name"><strong>{line.name}</strong><button onClick={()=>setCart(lines=>lines.filter(x=>x.medicine_id!==line.medicine_id))}>×</button></div><div className="cart-controls"><button onClick={()=>updateLine(line.medicine_id,'quantity',line.quantity-1)}>−</button><input aria-label={`Quantity ${line.name}`} type="number" min="1" value={line.quantity} onChange={e=>updateLine(line.medicine_id,'quantity',Number(e.target.value)||1)}/><button onClick={()=>updateLine(line.medicine_id,'quantity',line.quantity+1)}>+</button><input aria-label={`Amount ${line.name}`} type="number" min="0" step="0.01" value={line.unit_price} onChange={e=>updateLine(line.medicine_id,'unit_price',Number(e.target.value)||0)}/><input aria-label={`Discount ${line.name}`} type="number" min="0" value={line.discount} onChange={e=>updateLine(line.medicine_id,'discount',Number(e.target.value)||0)}/></div></div>)}
        {cart.length===0 && <p className="empty">No items selected.</p>}
      </div>
      <div className="customer-section">
        <div className="customer-section-heading"><strong>Customer</strong><button type="button" onClick={()=>setShowAddCustomer(true)}>+ Add customer</button></div>
        <div className="customer-block">
          <Typeahead label="Customer name" value={customerName} placeholder="Type name" options={customers.map(c=>({value:text(c.id),label:text(c.name),meta:text(c.phone)}))} onChange={(option,textValue)=>{
            if(option){selectCustomer(customers.find(c=>text(c.id)===option.value) ?? {})}else{matchCustomerByName(textValue)}
          }} />
          <Typeahead label="Mobile number" value={customerMobile} placeholder="Type mobile" options={customers.map(c=>({value:text(c.id),label:text(c.phone),meta:text(c.name)}))} onChange={(option,textValue)=>{
            if(option){selectCustomer(customers.find(c=>text(c.id)===option.value) ?? {})}else{matchCustomerByMobile(textValue)}
          }} />
        </div>
      </div>
      {showAddCustomer && <div className="add-customer-popover" role="dialog" aria-label="Add customer">
        <div><strong>Add customer</strong><button type="button" onClick={()=>setShowAddCustomer(false)}>×</button></div>
        <label>Name<input value={newCustomerName} onChange={e=>setNewCustomerName(e.target.value)} /></label>
        <label>Mobile number<input value={newCustomerMobile} onChange={e=>setNewCustomerMobile(e.target.value)} /></label>
        <button type="button" onClick={addCustomer}>Save customer</button>
      </div>}
      <div className="bill-summary">
        <div><span>Subtotal</span><b>₹{subtotal.toFixed(2)}</b></div>
        <div><span>Item discount</span><b>₹{itemDiscount.toFixed(2)}</b></div>
        <label>Bill discount<input type="number" min="0" value={billDiscount} onChange={e=>setBillDiscount(Number(e.target.value)||0)}/></label>
        <div><span>GST (approx.)</span><b>₹{gst.toFixed(2)}</b></div>
        <div className="grand-total"><span>Grand total</span><b>₹{total.toFixed(2)}</b></div>
        <div className="payment-options">{['Cash','UPI','Card','Credit'].map(p=><button key={p} className={mode===p?'active':''} onClick={()=>setMode(p)}>{p}</button>)}</div>
        <button className="print-sale" onClick={saveAndPrint}>{editing?'Update & print bill':'Save & print bill'} · ₹{total.toFixed(2)}</button>
        {message && <p className="message">{message}</p>}
      </div>
    </aside>
    {printReceipt && <section className="print-receipt">
      <div className="receipt-shop"><strong>My Pharmacy</strong><span>GST invoice / Tax receipt</span></div>
      <div className="receipt-meta"><span>Invoice: {text(printReceipt.invoice)}</span><span>{new Date().toLocaleString('en-IN')}</span></div>
      <div className="receipt-party"><strong>{text(printReceipt.customer)}</strong><span>{text(printReceipt.mobile)||'No mobile'}</span></div>
      <table><thead><tr><th>Item</th><th>Qty</th><th>Amount</th></tr></thead><tbody>
        {((printReceipt.lines as CartLine[]) ?? []).map(line=><tr key={line.medicine_id}><td>{line.name}</td><td>{line.quantity}</td><td>₹{((line.unit_price*line.quantity)-line.discount).toFixed(2)}</td></tr>)}
      </tbody></table>
      <div className="receipt-totals"><div><span>Subtotal</span><b>₹{Number(printReceipt.subtotal).toFixed(2)}</b></div><div><span>Discount</span><b>₹{(Number(printReceipt.itemDiscount)+Number(printReceipt.billDiscount)).toFixed(2)}</b></div><div><span>GST</span><b>₹{Number(printReceipt.gst).toFixed(2)}</b></div><div className="receipt-grand"><span>Grand total</span><b>₹{Number(printReceipt.total).toFixed(2)}</b></div></div>
      <div className="receipt-payment">Payment: {text(printReceipt.mode)}</div>
      <div className="receipt-footer">Thank you for your purchase</div>
    </section>}
  </div>
}

function Reports() {
  const [data,setData]=useState<RecordRow>({})
  const [range,setRange]=useState('This month')
  useEffect(()=>{api.get('/pharmacy/dashboard').then(r=>setData(r.data)).catch(()=>{})},[])
  return <div className="report-centre">
    <div className="report-controls"><select value={range} onChange={e=>setRange(e.target.value)}><option>Today</option><option>Yesterday</option><option>Last 7 days</option><option>Last 30 days</option><option>This month</option><option>Custom date</option></select>{range==='Custom date' && <><input type="date" aria-label="Start date"/><input type="date" aria-label="End date"/></>}</div>
    <div className="dashboard-cards"><article className="stat-card blue"><div className="stat-top"><span>Sales summary</span><i /></div><strong>₹{text(data.today_sales)}</strong><small>{range}</small></article><article className="stat-card green"><div className="stat-top"><span>Purchase summary</span><i /></div><strong>₹0</strong><small>{range}</small></article></div>
    <div className="report-options"><button>Sales only</button><button>Purchases only</button><button>Sales & purchases</button></div>
  </div>
}

export default App
