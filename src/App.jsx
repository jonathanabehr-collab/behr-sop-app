import { useState, useEffect, useRef, useCallback } from 'react'
import { db } from './lib/api'

const STAGE_COLORS = {
  'Quoting': { bg: '#edfaf2', color: '#1a7a45' },
  'Binding': { bg: '#eef4ff', color: '#1a4fa0' },
  'Endorsements / Service': { bg: '#fff8e6', color: '#7a5500' },
  'Cancellations': { bg: '#fff0f0', color: '#a02020' },
  'Accounting': { bg: '#f1f0ed', color: '#5a5a56' },
}

const SUGGESTED_QS = [
  'What SOPs are we missing for Texas accounts?',
  'Which SOPs involve CNA?',
  'What should we build for onboarding new account managers?',
  'Analyze gaps in our library',
]

// ── Tag Picker ──────────────────────────────────────────────────────────────
function TagPicker({ allTags, selected, onChange }) {
  const [q, setQ] = useState('')
  const filtered = allTags.filter(t => !q || t.toLowerCase().includes(q.toLowerCase()))
  const unselected = filtered.filter(t => !selected.includes(t))
  const add = t => onChange([...selected, t])
  const remove = t => onChange(selected.filter(x => x !== t))

  return (
    <div style={{ border: '0.5px solid var(--border)', borderRadius: 'var(--radius)', overflow: 'hidden' }}>
      <input
        value={q} onChange={e => setQ(e.target.value)}
        placeholder="Search tags..."
        style={{ width: '100%', padding: '6px 9px', fontSize: 12, border: 'none', borderBottom: '0.5px solid var(--border)', background: 'var(--bg)', color: 'var(--text)', outline: 'none' }}
      />
      {selected.length > 0 && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 3, padding: '6px 8px', borderBottom: '0.5px solid var(--border)' }}>
          {selected.map(t => (
            <span key={t} onClick={() => remove(t)} style={{ fontSize: 10, padding: '2px 7px', borderRadius: 20, background: '#3b7ef8', color: '#fff', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 4 }}>
              {t} <span style={{ opacity: 0.8 }}>✕</span>
            </span>
          ))}
        </div>
      )}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 3, padding: '6px 8px', maxHeight: 90, overflowY: 'auto' }}>
        {unselected.length > 0
          ? unselected.map(t => (
              <span key={t} onClick={() => add(t)} style={{ fontSize: 10, padding: '2px 8px', borderRadius: 20, border: '0.5px solid var(--border2)', cursor: 'pointer', color: 'var(--text2)' }}>
                {t}
              </span>
            ))
          : <span style={{ fontSize: 11, color: 'var(--text3)' }}>No tags match</span>
        }
      </div>
    </div>
  )
}

// ── SOP Form Modal ──────────────────────────────────────────────────────────
function SOPForm({ sop, config, onSave, onDelete, onClose }) {
  const [form, setForm] = useState({
    title: sop?.title || '',
    description: sop?.description || '',
    stage: sop?.stage || config.stages[0] || '',
    discipline: sop?.disc || config.discs[0] || '',
    tags: sop?.tags || [],
    owner: sop?.owner || '',
    last_reviewed: sop?.last_reviewed || '',
    loom_url: sop?.loom_url || '',
    doc_url: sop?.doc_url || '',
  })
  const [aiStatus, setAiStatus] = useState(null)
  const [aiLoading, setAiLoading] = useState(false)
  const [titleErr, setTitleErr] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }))

  const handleAI = async () => {
    if (!form.title.trim()) { setTitleErr(true); return }
    setAiLoading(true); setAiStatus('loading')
    try {
      const prompt = `You are an assistant helping a commercial insurance agency (specialty contractors: electricians, plumbers, roofers, HVAC) build their SOP library.\n\nSOP Title: "${form.title}"\n\nAvailable tags: ${config.tags.join(', ')}\nAvailable disciplines: ${config.discs.join(', ')}\nAvailable stages: ${config.stages.join(', ')}\n\nRespond ONLY with valid JSON (no markdown):\n{"description":"2-3 sentence description","suggestedTags":["tag1","tag2"],"stage":"one of available stages","discipline":"one of available disciplines"}`
      const res = await fetch('/api/ai', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ model: 'claude-opus-4-6', max_tokens: 400, messages: [{ role: 'user', content: prompt }] }) })
      const data = await res.json()
      const txt = data.content.filter(b => b.type === 'text').map(b => b.text).join('')
      const parsed = JSON.parse(txt.replace(/```json|```/g, '').trim())
      setForm(f => ({
        ...f,
        description: parsed.description || f.description,
        stage: parsed.stage && config.stages.includes(parsed.stage) ? parsed.stage : f.stage,
        discipline: parsed.discipline && config.discs.includes(parsed.discipline) ? parsed.discipline : f.discipline,
        tags: parsed.suggestedTags ? parsed.suggestedTags.filter(t => config.tags.includes(t)) : f.tags,
      }))
      setAiStatus('success')
    } catch { setAiStatus('error') }
    setAiLoading(false)
  }

  const handleSave = () => {
    if (!form.title.trim()) { setTitleErr(true); return }
    onSave(form)
  }

  const s = { label: { display: 'block', fontSize: 11, color: 'var(--text2)', marginBottom: 3 }, input: { width: '100%', padding: '6px 9px', fontSize: 12, border: '0.5px solid var(--border)', borderRadius: 'var(--radius)', background: 'var(--bg2)', color: 'var(--text)', outline: 'none' } }

  if (confirmDelete) return (
    <div>
      <div style={{ fontWeight: 500, marginBottom: 12 }}>Delete SOP?</div>
      <div style={{ background: '#fff0f0', border: '0.5px solid #f5c0c0', borderRadius: 'var(--radius)', padding: '10px 12px', marginBottom: 12, fontSize: 12, color: '#a02020' }}>
        This will permanently remove <strong>"{sop.title}"</strong> from your library.
      </div>
      <div style={{ display: 'flex', gap: 7, justifyContent: 'flex-end' }}>
        <button onClick={() => setConfirmDelete(false)} style={{ padding: '5px 12px', fontSize: 12, border: '0.5px solid var(--border2)', borderRadius: 'var(--radius)', background: 'transparent', color: 'var(--text2)' }}>Cancel</button>
        <button onClick={onDelete} style={{ padding: '5px 12px', fontSize: 12, border: '0.5px solid #f5c0c0', borderRadius: 'var(--radius)', background: 'transparent', color: '#a02020' }}>Yes, delete</button>
      </div>
    </div>
  )

  return (
    <div>
      <div style={{ fontWeight: 500, marginBottom: 12 }}>{sop ? 'Edit SOP' : 'New SOP'}</div>

      <div style={{ marginBottom: 8 }}>
        <label style={s.label}>Title *</label>
        <div style={{ display: 'flex', gap: 6 }}>
          <input style={{ ...s.input, flex: 1, borderColor: titleErr ? '#f5c0c0' : undefined }} value={form.title} onChange={e => { set('title', e.target.value); setTitleErr(false) }} placeholder="SOP title" />
          {!sop && (
            <button onClick={handleAI} disabled={aiLoading} style={{ padding: '5px 10px', fontSize: 11, background: 'linear-gradient(135deg,#6b3ef8,#3b7ef8)', color: '#fff', border: 'none', borderRadius: 'var(--radius)', flexShrink: 0, opacity: aiLoading ? 0.6 : 1 }}>
              {aiLoading ? '...' : '✦ AI'}
            </button>
          )}
        </div>
        {titleErr && <div style={{ fontSize: 11, color: '#a02020', marginTop: 3 }}>Title is required.</div>}
        {aiStatus === 'success' && <div style={{ fontSize: 11, color: '#1a7a45', marginTop: 3 }}>✓ Filled in by Opus — adjust as needed.</div>}
        {aiStatus === 'error' && <div style={{ fontSize: 11, color: '#a02020', marginTop: 3 }}>Could not generate — try again.</div>}
      </div>

      <div style={{ marginBottom: 8 }}>
        <label style={s.label}>Description</label>
        <textarea style={{ ...s.input, resize: 'vertical', minHeight: 52 }} value={form.description} onChange={e => set('description', e.target.value)} placeholder="What does this SOP cover?" />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 8 }}>
        <div>
          <label style={s.label}>Process stage</label>
          <select style={s.input} value={form.stage} onChange={e => set('stage', e.target.value)}>
            {config.stages.map(st => <option key={st}>{st}</option>)}
          </select>
        </div>
        <div>
          <label style={s.label}>Discipline</label>
          <select style={s.input} value={form.discipline} onChange={e => set('discipline', e.target.value)}>
            {config.discs.map(d => <option key={d}>{d}</option>)}
          </select>
        </div>
      </div>

      <div style={{ marginBottom: 8 }}>
        <label style={s.label}>Tags</label>
        <TagPicker allTags={config.tags} selected={form.tags} onChange={v => set('tags', v)} />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 8 }}>
        <div>
          <label style={s.label}>Owner</label>
          <input style={s.input} value={form.owner} onChange={e => set('owner', e.target.value)} placeholder="e.g. Gabriella" />
        </div>
        <div>
          <label style={s.label}>Last reviewed</label>
          <input style={s.input} type="date" value={form.last_reviewed} onChange={e => set('last_reviewed', e.target.value)} />
        </div>
      </div>

      <div style={{ marginBottom: 8 }}>
        <label style={s.label}>Loom URL</label>
        <input style={s.input} value={form.loom_url} onChange={e => set('loom_url', e.target.value)} placeholder="https://www.loom.com/share/..." />
      </div>
      <div style={{ marginBottom: 8 }}>
        <label style={s.label}>Google Doc URL</label>
        <input style={s.input} value={form.doc_url} onChange={e => set('doc_url', e.target.value)} placeholder="https://docs.google.com/..." />
      </div>

      <div style={{ display: 'flex', gap: 7, justifyContent: 'flex-end', marginTop: 12, paddingTop: 10, borderTop: '0.5px solid var(--border)' }}>
        {sop && <button onClick={() => setConfirmDelete(true)} style={{ padding: '5px 12px', fontSize: 12, border: '0.5px solid #f5c0c0', borderRadius: 'var(--radius)', background: 'transparent', color: '#a02020', marginRight: 'auto' }}>Delete</button>}
        <button onClick={onClose} style={{ padding: '5px 12px', fontSize: 12, border: '0.5px solid var(--border2)', borderRadius: 'var(--radius)', background: 'transparent', color: 'var(--text2)' }}>Cancel</button>
        <button onClick={handleSave} style={{ padding: '5px 12px', fontSize: 12, background: '#3b7ef8', color: '#fff', border: 'none', borderRadius: 'var(--radius)' }}>
          {sop ? 'Save changes' : 'Add SOP'}
        </button>
      </div>
    </div>
  )
}

// ── Settings Modal ──────────────────────────────────────────────────────────
function Settings({ config, onUpdate, onClose }) {
  const [tab, setTab] = useState(0)
  const [newItem, setNewItem] = useState('')
  const tabs = ['Process Stages', 'Disciplines', 'Tags']
  const keys = ['stages', 'discs', 'tags']
  const key = keys[tab]

  const add = () => {
    const v = newItem.trim()
    if (!v || config[key].includes(v)) return
    onUpdate({ ...config, [key]: [...config[key], v] })
    setNewItem('')
  }
  const remove = i => {
    const arr = [...config[key]]
    arr.splice(i, 1)
    onUpdate({ ...config, [key]: arr })
  }

  return (
    <div>
      <div style={{ fontWeight: 500, marginBottom: 12 }}>Manage Lists</div>
      <div style={{ display: 'flex', borderBottom: '0.5px solid var(--border)', marginBottom: 12 }}>
        {tabs.map((t, i) => (
          <div key={t} onClick={() => { setTab(i); setNewItem('') }} style={{ padding: '5px 12px', fontSize: 12, cursor: 'pointer', color: tab === i ? 'var(--text)' : 'var(--text2)', fontWeight: tab === i ? 500 : 400, borderBottom: tab === i ? '2px solid #3b7ef8' : '2px solid transparent', marginBottom: -1 }}>
            {t}
          </div>
        ))}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4, maxHeight: 180, overflowY: 'auto', marginBottom: 8 }}>
        {config[key].length === 0
          ? <div style={{ fontSize: 12, color: 'var(--text3)', padding: 6 }}>No items yet.</div>
          : config[key].map((v, i) => (
              <div key={v} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '5px 9px', background: 'var(--bg2)', borderRadius: 'var(--radius)', fontSize: 12 }}>
                <span>{v}</span>
                <button onClick={() => remove(i)} style={{ background: 'none', border: 'none', color: 'var(--text3)', fontSize: 12, padding: '0 2px' }}>✕</button>
              </div>
            ))
        }
      </div>
      <div style={{ display: 'flex', gap: 6 }}>
        <input value={newItem} onChange={e => setNewItem(e.target.value)} onKeyDown={e => e.key === 'Enter' && add()} placeholder={tab === 0 ? 'e.g. Quoting' : tab === 1 ? 'e.g. Carrier Portals' : 'e.g. CNA'} style={{ flex: 1, padding: '5px 9px', fontSize: 12, border: '0.5px solid var(--border)', borderRadius: 'var(--radius)', background: 'var(--bg2)', color: 'var(--text)', outline: 'none' }} />
        <button onClick={add} style={{ padding: '5px 11px', fontSize: 12, background: '#3b7ef8', color: '#fff', border: 'none', borderRadius: 'var(--radius)' }}>Add</button>
      </div>
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 12, paddingTop: 10, borderTop: '0.5px solid var(--border)' }}>
        <button onClick={onClose} style={{ padding: '5px 12px', fontSize: 12, background: '#3b7ef8', color: '#fff', border: 'none', borderRadius: 'var(--radius)' }}>Done</button>
      </div>
    </div>
  )
}

// ── SOP Detail View ─────────────────────────────────────────────────────────
function SOPDetail({ sop, onEdit, onClose }) {
  const stc = STAGE_COLORS[sop.stage] || { bg: '#f1f0ed', color: '#5a5a56' }
  return (
    <div>
      <div style={{ fontWeight: 500, fontSize: 14, marginBottom: 10 }}>{sop.title}</div>
      <div style={{ display: 'flex', gap: 4, marginBottom: 12, flexWrap: 'wrap' }}>
        <span style={{ fontSize: 10, padding: '2px 8px', borderRadius: 20, background: stc.bg, color: stc.color }}>{sop.stage}</span>
        <span style={{ fontSize: 10, padding: '2px 8px', borderRadius: 20, background: 'var(--bg2)', color: 'var(--text2)', border: '0.5px solid var(--border)' }}>{sop.discipline}</span>
      </div>
      {[['Description', sop.description], ['Owner', sop.owner || '—'], ['Last reviewed', sop.last_reviewed || '—']].map(([l, v]) => (
        <div key={l} style={{ display: 'flex', gap: 8, marginBottom: 6 }}>
          <span style={{ fontSize: 11, color: 'var(--text3)', minWidth: 90, flexShrink: 0, paddingTop: 1 }}>{l}</span>
          <span style={{ fontSize: 12, lineHeight: 1.5 }}>{v}</span>
        </div>
      ))}
      <div style={{ display: 'flex', gap: 8, marginBottom: 6 }}>
        <span style={{ fontSize: 11, color: 'var(--text3)', minWidth: 90, flexShrink: 0, paddingTop: 1 }}>Recording</span>
        <div style={{ flex: 1, padding: '7px 10px', background: 'var(--bg2)', borderRadius: 'var(--radius)', fontSize: 12, color: 'var(--text2)' }}>
          {sop.loom_url ? <a href={sop.loom_url} target="_blank" rel="noreferrer" style={{ color: '#f55b23', wordBreak: 'break-all' }}>{sop.loom_url}</a> : 'No Loom recording linked yet.'}
        </div>
      </div>
      {sop.doc_url && (
        <div style={{ display: 'flex', gap: 8, marginBottom: 6 }}>
          <span style={{ fontSize: 11, color: 'var(--text3)', minWidth: 90, flexShrink: 0, paddingTop: 1 }}>Document</span>
          <a href={sop.doc_url} target="_blank" rel="noreferrer" style={{ fontSize: 12, color: '#3b7ef8' }}>View doc →</a>
        </div>
      )}
      {sop.tags?.length > 0 && (
        <div style={{ display: 'flex', gap: 8, marginBottom: 6 }}>
          <span style={{ fontSize: 11, color: 'var(--text3)', minWidth: 90, flexShrink: 0, paddingTop: 1 }}>Tags</span>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 3 }}>
            {sop.tags.map(t => <span key={t} style={{ fontSize: 10, padding: '1px 7px', borderRadius: 20, background: 'var(--bg3)', color: 'var(--text2)', border: '0.5px solid var(--border)' }}>{t}</span>)}
          </div>
        </div>
      )}
      <div style={{ display: 'flex', gap: 7, justifyContent: 'flex-end', marginTop: 12, paddingTop: 10, borderTop: '0.5px solid var(--border)' }}>
        <button onClick={onClose} style={{ padding: '5px 12px', fontSize: 12, border: '0.5px solid var(--border2)', borderRadius: 'var(--radius)', background: 'transparent', color: 'var(--text2)' }}>Close</button>
        <button onClick={onEdit} style={{ padding: '5px 12px', fontSize: 12, background: '#3b7ef8', color: '#fff', border: 'none', borderRadius: 'var(--radius)' }}>Edit</button>
      </div>
    </div>
  )
}

// ── AI Panel ─────────────────────────────────────────────────────────────────
function AIPanel({ sops, config, onClose }) {
  const [msgs, setMsgs] = useState([{ role: 'ai', text: `Hi — I'm your SOP library assistant powered by Opus. I know your full library and can help you find gaps, answer questions, and suggest what to build next.` }])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [history, setHistory] = useState([])
  const msgsRef = useRef(null)

  useEffect(() => { if (msgsRef.current) msgsRef.current.scrollTop = msgsRef.current.scrollHeight }, [msgs])

  const context = `You are an AI assistant for Behr Insurance Services (Contractor Insurance Pros), a commercial insurance agency specializing in specialty trade contractors (electricians, plumbers, roofers, HVAC, GCs) primarily in California and Texas. Owner is Jonathan. Account managers are Gabriella and Annie.\n\nCurrent SOP Library (${sops.length} SOPs):\n${sops.map(s => `- [${s.stage} / ${s.discipline}] "${s.title}" | Tags: ${(s.tags || []).join(', ') || 'none'} | Owner: ${s.owner || 'unassigned'}`).join('\n')}\n\nProcess Stages: ${config.stages.join(', ')}\nDisciplines: ${config.discs.join(', ')}\nTags/Carriers: ${config.tags.join(', ')}\n\nBe specific, practical, and direct. Reference actual SOP titles when relevant.`

  const send = async (text) => {
    if (!text.trim() || loading) return
    const userText = text.trim()
    setInput('')
    setMsgs(m => [...m, { role: 'user', text: userText }])
    setLoading(true)
    const newHistory = [...history, { role: 'user', content: userText }]
    setHistory(newHistory)
    try {
      const res = await fetch('/api/ai', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ model: 'claude-opus-4-6', max_tokens: 1000, system: context, messages: newHistory }) })
      const data = await res.json()
      const reply = data.content.filter(b => b.type === 'text').map(b => b.text).join('').trim()
      setHistory(h => [...h, { role: 'assistant', content: reply }])
      setMsgs(m => [...m, { role: 'ai', text: reply }])
    } catch {
      setMsgs(m => [...m, { role: 'ai', text: 'Something went wrong. Please try again.' }])
    }
    setLoading(false)
  }

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'var(--bg)', zIndex: 50, display: 'flex', flexDirection: 'column' }}>
      <div style={{ padding: '12px 16px', borderBottom: '0.5px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexShrink: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 500 }}>
          ✦ Ask AI
          <span style={{ fontSize: 10, padding: '2px 8px', borderRadius: 20, background: 'linear-gradient(135deg,#6b3ef8,#3b7ef8)', color: '#fff' }}>Opus</span>
        </div>
        <button onClick={onClose} style={{ background: 'none', border: 'none', color: 'var(--text2)', fontSize: 13 }}>✕ Close</button>
      </div>
      <div ref={msgsRef} style={{ flex: 1, overflowY: 'auto', padding: '16px', display: 'flex', flexDirection: 'column', gap: 12 }}>
        {msgs.map((m, i) => (
          <div key={i} style={{ maxWidth: '80%', alignSelf: m.role === 'user' ? 'flex-end' : 'flex-start' }}>
            <div style={{ fontSize: 12, lineHeight: 1.6, padding: '10px 13px', borderRadius: m.role === 'user' ? '12px 12px 4px 12px' : '4px 12px 12px 12px', background: m.role === 'user' ? '#eef4ff' : 'var(--bg2)', border: m.role === 'ai' ? '0.5px solid var(--border)' : 'none', whiteSpace: 'pre-wrap' }}>
              {m.text}
            </div>
          </div>
        ))}
        {loading && (
          <div style={{ alignSelf: 'flex-start', fontSize: 12, padding: '10px 13px', background: 'var(--bg2)', border: '0.5px solid var(--border)', borderRadius: '4px 12px 12px 12px', color: 'var(--text3)' }}>Thinking...</div>
        )}
        {msgs.length === 1 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {SUGGESTED_QS.map(q => (
              <button key={q} onClick={() => send(q)} style={{ fontSize: 11, padding: '5px 11px', borderRadius: 20, border: '0.5px solid var(--border2)', background: 'transparent', color: 'var(--text2)' }}>{q}</button>
            ))}
          </div>
        )}
      </div>
      <div style={{ borderTop: '0.5px solid var(--border)', padding: '10px 14px', display: 'flex', gap: 8, flexShrink: 0 }}>
        <textarea
          value={input} onChange={e => setInput(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(input) } }}
          placeholder="Ask about your SOPs..."
          rows={1}
          style={{ flex: 1, padding: '7px 10px', fontSize: 12, border: '0.5px solid var(--border)', borderRadius: 'var(--radius)', background: 'var(--bg2)', color: 'var(--text)', outline: 'none', resize: 'none', minHeight: 36, maxHeight: 80, lineHeight: 1.5, fontFamily: 'inherit' }}
        />
        <button onClick={() => send(input)} disabled={loading} style={{ padding: '7px 14px', fontSize: 12, background: 'linear-gradient(135deg,#6b3ef8,#3b7ef8)', color: '#fff', border: 'none', borderRadius: 'var(--radius)', opacity: loading ? 0.5 : 1 }}>Send</button>
      </div>
    </div>
  )
}

// ── Main App ─────────────────────────────────────────────────────────────────
export default function App() {
  const [sops, setSops] = useState([])
  const [config, setConfig] = useState({ stages: [], discs: [], tags: [] })
  const [loading, setLoading] = useState(true)
  const [filterStage, setFilterStage] = useState('All')
  const [filterDisc, setFilterDisc] = useState('All')
  const [filterTag, setFilterTag] = useState('All')
  const [search, setSearch] = useState('')
  const [modal, setModal] = useState(null) // { type: 'add' | 'edit' | 'view' | 'settings', sop? }
  const [aiOpen, setAiOpen] = useState(false)

  // Load data
  useEffect(() => {
    const load = async () => {
      let sopsData, cfgData
      try {
        ;[sopsData, cfgData] = await Promise.all([db.select('sops'), db.select('sop_config')])
      } catch (e) { alert('Could not load SOPs: ' + e.message); return }
      setSops(sopsData || [])
      const cfg = { stages: [], discs: [], tags: [] }
      ;(cfgData || []).forEach(row => { if (cfg[row.key] !== undefined) cfg[row.key] = row.value })
      setConfig(cfg)
      setLoading(false)
    }
    load()
  }, [])

  const saveConfig = async (newCfg) => {
    const previous = config
    setConfig(newCfg)
    try {
      for (const key of ['stages', 'discs', 'tags']) {
        await db.upsert('sop_config', { key, value: newCfg[key] })
      }
    } catch (e) { setConfig(previous); alert('Not saved: ' + e.message) }
  }

  const saveSOP = async (form, existingId) => {
    const row = {
      title: form.title,
      description: form.description,
      stage: form.stage,
      discipline: form.discipline,
      tags: form.tags,
      owner: form.owner,
      last_reviewed: form.last_reviewed || null,
      loom_url: form.loom_url,
      doc_url: form.doc_url,
    }
    try {
      if (existingId) {
        await db.update('sops', existingId, row)
        setSops(s => s.map(x => x.id === existingId ? { ...x, ...row } : x))
      } else {
        const data = await db.insert('sops', row)
        setSops(s => [data, ...s])
      }
    } catch (e) { alert('Not saved: ' + e.message); return }
    setModal(null)
  }

  const deleteSOP = async (id) => {
    try { await db.delete('sops', id) }
    catch (e) { alert('Not deleted: ' + e.message); return }
    setSops(s => s.filter(x => x.id !== id))
    setModal(null)
  }

  const filtered = sops.filter(s => {
    if (filterStage !== 'All' && s.stage !== filterStage) return false
    if (filterDisc !== 'All' && s.discipline !== filterDisc) return false
    if (filterTag !== 'All' && !(s.tags || []).includes(filterTag)) return false
    if (search) {
      const q = search.toLowerCase()
      if (!(s.title + ' ' + s.description + ' ' + (s.tags || []).join(' ')).toLowerCase().includes(q)) return false
    }
    return true
  })

  const stageCnt = st => st === 'All' ? sops.length : sops.filter(s => s.stage === st).length
  const tagCnt = t => sops.filter(s => (s.tags || []).includes(t)).length

  if (loading) return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', color: 'var(--text3)', fontSize: 13 }}>
      Loading SOP library...
    </div>
  )

  return (
    <div style={{ display: 'flex', height: '100vh', overflow: 'hidden' }}>

      {/* Sidebar */}
      <div style={{ width: 210, flexShrink: 0, background: 'var(--bg2)', borderRight: '0.5px solid var(--border)', display: 'flex', flexDirection: 'column', overflowY: 'auto' }}>
        <div style={{ padding: '14px 15px 12px', borderBottom: '0.5px solid var(--border)', display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
          <div>
            <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text)' }}>Behr Insurance</div>
            <div style={{ fontSize: 10, color: 'var(--text3)', marginTop: 1 }}>SOP Library</div>
          </div>
          <button onClick={() => setModal({ type: 'settings' })} title="Manage lists" style={{ background: 'none', border: 'none', color: 'var(--text3)', fontSize: 14, padding: 0 }}>⚙</button>
        </div>

        <div style={{ fontSize: 10, fontWeight: 600, color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '.07em', padding: '10px 15px 4px' }}>Process Stage</div>
        {['All', ...config.stages].map(st => (
          <div key={st} onClick={() => setFilterStage(st)} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '6px 15px', fontSize: 12, color: filterStage === st ? 'var(--text)' : 'var(--text2)', cursor: 'pointer', borderLeft: filterStage === st ? '2px solid #3b7ef8' : '2px solid transparent', background: filterStage === st ? 'var(--bg)' : 'transparent', fontWeight: filterStage === st ? 500 : 400 }}>
            <span>{st}</span>
            <span style={{ fontSize: 10, background: 'var(--bg3)', borderRadius: 10, padding: '1px 5px', color: 'var(--text3)' }}>{stageCnt(st)}</span>
          </div>
        ))}

        <div style={{ fontSize: 10, fontWeight: 600, color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '.07em', padding: '10px 15px 4px' }}>Discipline</div>
        <div style={{ padding: '3px 10px 8px', display: 'flex', flexWrap: 'wrap', gap: 3 }}>
          {['All', ...config.discs].map(d => (
            <span key={d} onClick={() => setFilterDisc(d)} style={{ fontSize: 10, padding: '2px 8px', borderRadius: 20, border: '0.5px solid var(--border2)', cursor: 'pointer', background: filterDisc === d ? '#eef4ff' : 'transparent', color: filterDisc === d ? '#1a4fa0' : 'var(--text2)', borderColor: filterDisc === d ? 'transparent' : undefined }}>{d}</span>
          ))}
        </div>

        <div style={{ fontSize: 10, fontWeight: 600, color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '.07em', padding: '10px 15px 4px' }}>Tags</div>
        <div style={{ padding: '3px 10px 12px', display: 'flex', flexWrap: 'wrap', gap: 3 }}>
          {['All', ...config.tags].filter(t => t === 'All' || tagCnt(t) > 0).map(t => (
            <span key={t} onClick={() => setFilterTag(t)} style={{ fontSize: 10, padding: '2px 8px', borderRadius: 20, border: '0.5px solid var(--border2)', cursor: 'pointer', background: filterTag === t ? '#eef4ff' : 'transparent', color: filterTag === t ? '#1a4fa0' : 'var(--text2)', borderColor: filterTag === t ? 'transparent' : undefined }}>
              {t}{t !== 'All' ? ` (${tagCnt(t)})` : ''}
            </span>
          ))}
        </div>
      </div>

      {/* Main */}
      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
        <div style={{ padding: '10px 16px', borderBottom: '0.5px solid var(--border)', display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', background: 'var(--bg)' }}>
          <span style={{ fontSize: 14, fontWeight: 500, flexShrink: 0 }}>
            {filterTag !== 'All' ? filterTag : filterStage !== 'All' ? filterStage : filterDisc !== 'All' ? filterDisc : 'All SOPs'}
          </span>
          <span style={{ fontSize: 11, color: 'var(--text3)' }}>{filtered.length} SOP{filtered.length !== 1 ? 's' : ''}</span>
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search..." style={{ flex: 1, minWidth: 60, maxWidth: 240, fontSize: 12, padding: '5px 9px', border: '0.5px solid var(--border)', borderRadius: 'var(--radius)', background: 'var(--bg2)', color: 'var(--text)', outline: 'none' }} />
          <button onClick={() => setAiOpen(true)} style={{ padding: '5px 11px', fontSize: 11, background: 'linear-gradient(135deg,#6b3ef8,#3b7ef8)', color: '#fff', border: 'none', borderRadius: 'var(--radius)' }}>✦ Ask AI</button>
          <button onClick={() => setModal({ type: 'add' })} style={{ padding: '5px 11px', fontSize: 11, background: '#3b7ef8', color: '#fff', border: 'none', borderRadius: 'var(--radius)', marginLeft: 'auto' }}>+ Add SOP</button>
        </div>

        <div style={{ padding: '14px 16px', display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(220px,1fr))', gap: 10, overflowY: 'auto', flex: 1, alignContent: 'start' }}>
          {filtered.length === 0
            ? <div style={{ gridColumn: '1/-1', textAlign: 'center', padding: '50px 20px', color: 'var(--text2)', fontSize: 13 }}>No SOPs match your filters.</div>
            : filtered.map(s => {
                const stc = STAGE_COLORS[s.stage] || { bg: '#f1f0ed', color: '#5a5a56' }
                return (
                  <div key={s.id} onClick={() => setModal({ type: 'view', sop: s })} style={{ background: 'var(--bg)', border: '0.5px solid var(--border)', borderRadius: 'var(--radius-lg)', padding: '11px 12px', cursor: 'pointer' }}>
                    <div style={{ fontSize: 12, fontWeight: 500, lineHeight: 1.4, marginBottom: 4 }}>{s.title}</div>
                    <div style={{ fontSize: 11, color: 'var(--text2)', lineHeight: 1.5, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden', marginBottom: 6 }}>{s.description}</div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 3, marginBottom: 5 }}>
                      <span style={{ fontSize: 10, padding: '1px 7px', borderRadius: 20, background: stc.bg, color: stc.color }}>{s.stage}</span>
                      <span style={{ fontSize: 10, padding: '1px 7px', borderRadius: 20, background: 'var(--bg2)', color: 'var(--text2)', border: '0.5px solid var(--border)' }}>{s.discipline}</span>
                    </div>
                    {s.tags?.length > 0 && (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 3, marginBottom: 5 }}>
                        {s.tags.slice(0, 3).map(t => <span key={t} style={{ fontSize: 10, padding: '1px 6px', borderRadius: 20, background: 'var(--bg3)', color: 'var(--text2)', border: '0.5px solid var(--border)' }}>{t}</span>)}
                      </div>
                    )}
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderTop: '0.5px solid var(--border)', paddingTop: 5, marginTop: 3 }}>
                      <span style={{ fontSize: 10, color: 'var(--text3)' }}>{s.owner || ''}{s.last_reviewed ? ` · ${new Date(s.last_reviewed + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: '2-digit' })}` : ''}</span>
                      <div style={{ display: 'flex', gap: 3 }} onClick={e => e.stopPropagation()}>
                        {s.loom_url && <a href={s.loom_url} target="_blank" rel="noreferrer" style={{ fontSize: 10, padding: '2px 6px', border: '0.5px solid #f55b2333', borderRadius: 6, color: '#f55b23', textDecoration: 'none' }}>▶</a>}
                        {s.doc_url && <a href={s.doc_url} target="_blank" rel="noreferrer" style={{ fontSize: 10, padding: '2px 6px', border: '0.5px solid #3b7ef833', borderRadius: 6, color: '#3b7ef8', textDecoration: 'none' }}>Doc</a>}
                        <button onClick={() => setModal({ type: 'edit', sop: s })} style={{ background: 'none', border: 'none', fontSize: 11, color: 'var(--text3)', padding: '2px 4px', borderRadius: 6 }}>✎</button>
                      </div>
                    </div>
                  </div>
                )
              })
          }
        </div>
      </div>

      {/* Modal overlay */}
      {modal && (
        <div onClick={() => setModal(null)} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,.3)', zIndex: 30, display: 'flex', alignItems: 'flex-start', justifyContent: 'center', padding: 20, overflowY: 'auto' }}>
          <div onClick={e => e.stopPropagation()} style={{ background: 'var(--bg)', borderRadius: 'var(--radius-lg)', border: '0.5px solid var(--border)', width: '100%', maxWidth: 480, padding: '16px 18px', margin: '0 auto' }}>
            {modal.type === 'view' && <SOPDetail sop={modal.sop} onEdit={() => setModal({ type: 'edit', sop: modal.sop })} onClose={() => setModal(null)} />}
            {modal.type === 'add' && <SOPForm config={config} onSave={form => saveSOP(form, null)} onClose={() => setModal(null)} />}
            {modal.type === 'edit' && <SOPForm sop={modal.sop} config={config} onSave={form => saveSOP(form, modal.sop.id)} onDelete={() => deleteSOP(modal.sop.id)} onClose={() => setModal(null)} />}
            {modal.type === 'settings' && <Settings config={config} onUpdate={saveConfig} onClose={() => setModal(null)} />}
          </div>
        </div>
      )}

      {/* AI Panel */}
      {aiOpen && <AIPanel sops={sops} config={config} onClose={() => setAiOpen(false)} />}
    </div>
  )
}
