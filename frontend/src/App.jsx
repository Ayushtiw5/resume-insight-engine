import React, { useState, useRef } from 'react'
import axios from 'axios'

function SkillBadge({ name }) {
  return <span className="badge">{name}</span>
}

export default function App() {
  const [file, setFile] = useState(null)
  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [dragActive, setDragActive] = useState(false)
  const inputRef = useRef()

  const backend = import.meta.env.VITE_BACKEND_URL || 'http://localhost:5000'

  async function uploadFile(f) {
    setError(null)
    setResult(null)
    setLoading(true)
    const form = new FormData()
    form.append('file', f)
    try {
      const resp = await axios.post(`${backend}/api/upload`, form, { headers: { 'Content-Type': 'multipart/form-data' } })
      setResult(resp.data)
    } catch (err) {
      console.error(err)
      setError(err?.response?.data?.error || err.message || 'Upload failed')
    } finally {
      setLoading(false)
    }
  }

  function handleFile(e) {
    const f = e.target.files?.[0]
    if (!f) return
    setFile(f)
  }

  function handleDrop(e) {
    e.preventDefault(); setDragActive(false)
    const f = e.dataTransfer.files?.[0]
    if (f) {
      setFile(f)
      uploadFile(f)
    }
  }

  function handleDragOver(e) { e.preventDefault(); setDragActive(true) }
  function handleDragLeave(e) { e.preventDefault(); setDragActive(false) }

  function handleSubmit(e) {
    e.preventDefault()
    if (!file) return setError('Please select a PDF')
    uploadFile(file)
  }

  function downloadJSON() {
    if (!result) return
    const blob = new Blob([JSON.stringify(result, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `analysis_${result.id || 'result'}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  function copyJSON() {
    if (!result) return
    navigator.clipboard.writeText(JSON.stringify(result, null, 2))
  }

  const [showPreview, setShowPreview] = useState(false)
  const [editingEducation, setEditingEducation] = useState(false)
  const [educationEdit, setEducationEdit] = useState([])

  function renderHighlightedPreview() {
    const parsed = result.parsed || { lines: [] }
    const contactIdx = new Set((result.analysis?.contact?.contact_block || []).map((_,i)=>i))
    // better: match by text value
    const contactTextSet = new Set((result.analysis?.contact?.contact_block || []))
    const skillsSet = new Set((result.analysis?.skills || []).map(s=>s.toLowerCase()))

    return (
      <div className="preview">
        {parsed.lines.map((ln, i) => {
          // highlight contact if matches any contact text
          const isContact = contactTextSet.has(ln)
          // highlight skills by checking token words
          const tokens = ln.split(/[^A-Za-z0-9\+#.\-]+/).filter(Boolean)
          const hasSkill = tokens.some(t => skillsSet.has(t.toLowerCase()))
          return (
            <div key={i} className={`preview-line ${isContact ? 'highlight-contact' : ''} ${hasSkill ? 'highlight-skill' : ''}`}>
              {ln}
            </div>
          )
        })}
      </div>
    )
  }

  async function startEditEducation() {
    setEducationEdit(result.analysis?.education ? [...result.analysis.education] : [])
    setEditingEducation(true)
  }

  function addEducationLine() {
    setEducationEdit(prev => [...prev, ''])
  }

  function updateEducationLine(idx, val) {
    setEducationEdit(prev => prev.map((p,i) => i===idx ? val : p))
  }

  function removeEducationLine(idx) {
    setEducationEdit(prev => prev.filter((_,i)=>i!==idx))
  }

  async function saveEducation() {
    try {
      const backend = import.meta.env.VITE_BACKEND_URL || 'http://localhost:5000'
      const resp = await axios.patch(`${backend}/api/analysis/${result.id}`, { analysis: { education: educationEdit } })
      // resp returns updated doc
      setResult({ id: resp.data._id || resp.data.id || result.id, analysis: resp.data.analysis || resp.data, parsed: resp.data.parsed || result.parsed })
      setEditingEducation(false)
    } catch (err) {
      console.error(err)
      setError('Failed to save education')
    }
  }

  return (
    <div className="app">
      <header className="header">
        <h1>Resume Insight Engine</h1>
        <p className="tag">Upload a PDF resume — powered by an advanced LLM</p>
      </header>

      <main className="main">
        <section className={`uploader ${dragActive ? 'drag-active' : ''}`}
          onDrop={handleDrop}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
        >
          <input ref={inputRef} type="file" accept="application/pdf" onChange={handleFile} style={{display:'none'}} />
          <div className="upload-inner">
            <svg className="upload-icon" viewBox="0 0 24 24" width="48" height="48"><path fill="#4F46E5" d="M12 2L12 14M12 2L8 6M12 2L16 6M20 18v1a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-1" stroke="#4F46E5" strokeWidth="0"/></svg>
            <div>
              <strong>Drag & drop</strong> your resume here, or
              <button className="link-button" onClick={() => inputRef.current.click()}>choose a file</button>
            </div>
            <div className="muted">Only PDF files are accepted</div>
          </div>
        </section>

        <div className="controls">
          <div className="selected">{file ? <><strong>Selected:</strong> {file.name}</> : 'No file selected'}</div>
          <div>
            <button className="primary" onClick={handleSubmit} disabled={loading || !file}>{loading ? 'Analyzing…' : 'Upload & Analyze'}</button>
            <button className="ghost" onClick={() => { setFile(null); setResult(null); setError(null); }}>Reset</button>
          </div>
        </div>

        {error && <div className="error">{error}</div>}

        {loading && <div className="loader">Analyzing — please wait...</div>}

        {result && (
          <section className="results">
            <div className="result-header">
              <h2>Analysis</h2>
              <div>
                <button className="ghost" onClick={copyJSON}>Copy JSON</button>
                <button className="ghost" onClick={downloadJSON}>Download JSON</button>
              </div>
            </div>

            <div className="card">
              <div className="card-top">
                <h3>{result.analysis?.name || 'Name not found'}</h3>
                {result.analysis?.is_fresher && <span className="fresher-badge">Fresher</span>}
                {result.analysis?.source === 'openai' && <span className="source-badge openai">OpenAI LLM</span>}
                {result.analysis?.source === 'mock' && <span className="source-badge mock">Mock Analysis</span>}
                {result.analysis?.source === 'mock-fallback' && <span className="source-badge fallback">Mock Fallback</span>}
              </div>
              <div className="meta">
                <div>{result.analysis?.contact?.email}</div>
                <div>{result.analysis?.contact?.phone}</div>
              </div>

              
              <div className="score">
                <div className="score-bar ats"><div className="score-fill ats" style={{width: `${result.analysis?.ats_score || 0}%` }} /></div>
                <div className="score-label">ATS Score: {result.analysis?.ats_score || 0}%</div>
              </div>

              <h4>Skills</h4>
              <div className="skills">
                {(result.analysis?.skills || []).map(s => <SkillBadge key={s} name={s} />)}
              </div>

              <h4>Experience</h4>
              <p>{result.analysis?.experience_summary}</p>

              <h4>Projects</h4>
              <div className="projects-block">
                <ul>
                  {(result.analysis?.projects && result.analysis.projects.length) ? result.analysis.projects.map((p, i) => <li key={i}>{p}</li>) : <li>Not detected</li>}
                </ul>
              </div>

              <h4>Achievements</h4>
              <div className="achievements-block">
                <ul>
                  {(result.analysis?.achievements && result.analysis.achievements.length) ? result.analysis.achievements.map((a, i) => <li key={i}>{a}</li>) : <li>Not detected</li>}
                </ul>
              </div>

              <h4>Education</h4>
              <div className="education-block">
                {!editingEducation && (
                  <>
                    <ul>
                      {(result.analysis?.education && result.analysis.education.length) ? result.analysis.education.map((e, i) => <li key={i}>{e}</li>) : <li>Not detected</li>} 
                    </ul>
                    <div className="edit-controls">
                      <button className="ghost" onClick={startEditEducation}>Edit Education</button>
                    </div>
                  </>
                )}

                {editingEducation && (
                  <div className="education-editor">
                    {educationEdit.map((line, i) => (
                      <div key={i} className="edu-row">
                        <input value={line} onChange={e=>updateEducationLine(i, e.target.value)} />
                        <button className="ghost" onClick={()=>removeEducationLine(i)}>Remove</button>
                      </div>
                    ))}
                    <div className="edu-actions">
                      <button className="ghost" onClick={addEducationLine}>Add line</button>
                      <button className="primary" onClick={saveEducation}>Save</button>
                      <button className="ghost" onClick={()=>setEditingEducation(false)}>Cancel</button>
                    </div>
                  </div>
                )}
              </div>

              <h4>Suggested Job Titles</h4>
              <div className="suggestions-row">
                {(result.analysis?.suggested_job_titles || []).map((title, i) => (
                  <span key={i} className="job-title-badge">{title}</span>
                ))}
              </div>

              <h4>Career Suggestions</h4>
              <ul className="suggestions-list">
                {(result.analysis?.career_suggestions || []).map((s, i) => (
                  <li key={i} className="suggestion-item">
                    <span className="suggestion-icon">💡</span>
                    {s}
                  </li>
                ))}
              </ul>
            </div>
          </section>
        )}

      </main>

      <footer className="footer">Resume analysis powered by advanced LLM</footer>
    </div>
  )
}
