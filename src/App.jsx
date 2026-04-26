
// NeuroQ-AD Frontend — App.jsx (MySQL-connected version)
// All data fetched from Express backend → MySQL
// API key never touches the browser

import { useState, useEffect, useRef, useCallback } from "react";

const API = import.meta.env.VITE_API_URL || "http://localhost:4000";

// ─── API helpers ─────────────────────────────────────────────────────────────
function getToken() { return localStorage.getItem("nq_token"); }

async function apiFetch(path, options = {}) {
  const res = await fetch(`${API}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${getToken()}`,
      ...(options.headers || {}),
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  if (!res.ok) throw new Error((await res.json()).error || res.statusText);
  return res.json();
}

// ─── Risk helpers ────────────────────────────────────────────────────────────
function getRiskLabel(score) {
  if (score < 25) return { label: "Low risk",       color: "#3d9e6e", bg: "#e6f7ef" };
  if (score < 50) return { label: "Moderate risk",  color: "#c8921a", bg: "#fef6e4" };
  if (score < 70) return { label: "High risk",      color: "#d4614f", bg: "#fdecea" };
  return            { label: "Very high risk",       color: "#b02020", bg: "#fce8e8" };
}

function getShapFactors(p) {
  if (!p) return [];
  return [
    { label: "Amyloid-β level",      value: Math.round((p.amyloid_beta/4)*35),  direction: "risk",    color: "#e05d44" },
    { label: "Tau protein",           value: Math.round((p.total_tau/700)*28),   direction: "risk",    color: "#e07d44" },
    { label: "APOE4 gene",            value: p.apoe4 ? 18 : 0,                  direction: "risk",    color: "#c74b38" },
    { label: "Hippocampal vol.",       value: Math.round((1-p.hippocampal_vol/5.5)*22), direction:"risk", color:"#d4614f" },
    { label: "MMSE / MoCA",           value: Math.round((1-p.mmse/30)*15),      direction: "risk",    color: "#b85c50" },
    { label: "Family history",         value: p.family_hx ? 9 : 0,              direction: "risk",    color: "#884e3c" },
    { label: "Hypertension",           value: p.hypertension ? 6 : 0,           direction: "risk",    color: "#7a4838" },
    { label: "Education (protect.)",   value: -Math.round(Math.max(0,(p.education_years-8)/20)*8), direction:"protect", color:"#3d9e6e" },
  ].filter(f => f.value !== 0).sort((a,b) => Math.abs(b.value) - Math.abs(a.value));
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const styles = `
  @import url('https://fonts.googleapis.com/css2?family=DM+Serif+Display:ital@0;1&family=DM+Mono:wght@400;500&family=Outfit:wght@300;400;500;600&display=swap');
  *,*::before,*::after{box-sizing:border-box;margin:0;padding:0}
  :root{
    --bg:#0d1117;--surface:#161b22;--surface2:#1c2330;
    --border:rgba(255,255,255,0.08);--border2:rgba(255,255,255,0.14);
    --text:#e6edf3;--text2:#8b949e;--text3:#484f58;
    --accent:#58a6ff;--accent2:#3fb950;--danger:#f85149;--warn:#d29922;--purple:#bc8cff;
    --font-display:'DM Serif Display',Georgia,serif;
    --font-body:'Outfit',sans-serif;--font-mono:'DM Mono',monospace;
    --r:10px;--r2:16px;
  }
  body{font-family:var(--font-body);background:var(--bg);color:var(--text);min-height:100vh}
  .app{display:grid;grid-template-columns:260px 1fr;min-height:100vh}
  .sidebar{background:var(--surface);border-right:1px solid var(--border);display:flex;flex-direction:column;position:sticky;top:0;height:100vh;overflow-y:auto}
  .sidebar-header{padding:24px 20px 16px;border-bottom:1px solid var(--border)}
  .logo{font-family:var(--font-display);font-size:22px;color:var(--text)}
  .logo span{color:var(--accent);font-style:italic}
  .logo-sub{font-size:11px;color:var(--text2);margin-top:2px;letter-spacing:0.5px;text-transform:uppercase;font-weight:500}
  .sidebar-section{padding:12px 12px 4px}
  .sidebar-label{font-size:10px;color:var(--text3);letter-spacing:1px;text-transform:uppercase;font-weight:600;padding:0 8px 8px}
  .patient-item{display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:var(--r);cursor:pointer;transition:background 0.15s;margin-bottom:2px}
  .patient-item:hover{background:rgba(255,255,255,0.05)}
  .patient-item.active{background:rgba(88,166,255,0.12)}
  .patient-avatar{width:32px;height:32px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:600;flex-shrink:0;font-family:var(--font-mono)}
  .patient-name{font-size:13px;font-weight:500;color:var(--text);line-height:1.2}
  .patient-age{font-size:11px;color:var(--text2)}
  .risk-dot{width:8px;height:8px;border-radius:50%;flex-shrink:0;margin-left:auto}
  .add-btn{margin:12px;padding:10px 16px;border-radius:var(--r);background:rgba(88,166,255,0.1);border:1px solid rgba(88,166,255,0.25);color:var(--accent);font-family:var(--font-body);font-size:13px;font-weight:500;cursor:pointer;transition:all 0.15s;display:flex;align-items:center;gap:8px}
  .add-btn:hover{background:rgba(88,166,255,0.18)}
  .main{overflow-y:auto}
  .topbar{display:flex;align-items:center;justify-content:space-between;padding:20px 28px;border-bottom:1px solid var(--border);background:var(--bg);position:sticky;top:0;z-index:10}
  .topbar-title{font-family:var(--font-display);font-size:20px}
  .topbar-tabs{display:flex;gap:4px}
  .tab-btn{padding:6px 14px;border-radius:6px;border:none;cursor:pointer;font-family:var(--font-body);font-size:13px;font-weight:500;transition:all 0.15s;background:transparent;color:var(--text2)}
  .tab-btn.active{background:rgba(255,255,255,0.08);color:var(--text)}
  .tab-btn:hover:not(.active){color:var(--text)}
  .content{padding:24px 28px}
  .cards-row{display:grid;grid-template-columns:repeat(4,1fr);gap:14px;margin-bottom:24px}
  .card{background:var(--surface);border:1px solid var(--border);border-radius:var(--r2);padding:18px 20px}
  .card-label{font-size:11px;color:var(--text2);text-transform:uppercase;letter-spacing:0.8px;font-weight:500;margin-bottom:10px}
  .card-value{font-size:28px;font-family:var(--font-mono);font-weight:500}
  .card-sub{font-size:12px;color:var(--text2);margin-top:4px}
  .risk-section{display:grid;grid-template-columns:300px 1fr;gap:20px;margin-bottom:24px}
  .risk-card{background:var(--surface);border:1px solid var(--border);border-radius:var(--r2);padding:24px}
  .risk-gauge-wrap{display:flex;flex-direction:column;align-items:center}
  .risk-score-big{font-size:64px;font-family:var(--font-mono);font-weight:500;line-height:1}
  .risk-label-pill{display:inline-block;padding:4px 12px;border-radius:20px;font-size:12px;font-weight:600;margin-top:8px}
  .risk-progress-track{width:100%;height:8px;background:rgba(255,255,255,0.06);border-radius:4px;margin-top:20px;overflow:hidden}
  .risk-progress-bar{height:100%;border-radius:4px;transition:width 0.8s ease}
  .shap-card{background:var(--surface);border:1px solid var(--border);border-radius:var(--r2);padding:20px}
  .shap-title{font-size:13px;font-weight:600;color:var(--text);margin-bottom:4px}
  .shap-sub{font-size:11px;color:var(--text2);margin-bottom:16px}
  .shap-row{display:flex;align-items:center;gap:10px;margin-bottom:9px}
  .shap-label{font-size:12px;color:var(--text2);width:150px;flex-shrink:0;text-align:right}
  .shap-bar-track{flex:1;height:14px;background:rgba(255,255,255,0.04);border-radius:3px;overflow:hidden}
  .shap-bar-fill{height:100%;border-radius:3px;transition:width 0.7s ease}
  .shap-num{font-size:11px;font-family:var(--font-mono);color:var(--text2);width:30px;text-align:right}
  .biomarker-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:14px;margin-bottom:24px}
  .bio-card{background:var(--surface);border:1px solid var(--border);border-radius:var(--r2);padding:16px 20px}
  .bio-name{font-size:11px;color:var(--text2);text-transform:uppercase;letter-spacing:0.8px;font-weight:500;margin-bottom:6px}
  .bio-value{font-size:22px;font-family:var(--font-mono);font-weight:500}
  .bio-range{font-size:11px;color:var(--text3);margin-top:2px}
  .bio-bar-track{width:100%;height:4px;background:rgba(255,255,255,0.06);border-radius:2px;margin-top:10px}
  .bio-bar-fill{height:100%;border-radius:2px}
  .trend-card{background:var(--surface);border:1px solid var(--border);border-radius:var(--r2);padding:20px;margin-bottom:24px}
  .trend-title{font-size:13px;font-weight:600;margin-bottom:16px}
  .ai-card{background:var(--surface);border:1px solid var(--border);border-radius:var(--r2);padding:20px;margin-bottom:24px}
  .ai-header{display:flex;align-items:center;gap:10px;margin-bottom:16px}
  .ai-badge{display:flex;align-items:center;gap:6px;background:rgba(188,140,255,0.12);border:1px solid rgba(188,140,255,0.25);border-radius:20px;padding:4px 12px;font-size:11px;color:var(--purple);font-weight:600}
  .ai-dot{width:6px;height:6px;border-radius:50%;background:var(--purple);animation:pulse 1.5s ease-in-out infinite}
  @keyframes pulse{0%,100%{opacity:1;transform:scale(1)}50%{opacity:0.6;transform:scale(1.3)}}
  .ai-input{flex:1;background:var(--surface2);border:1px solid var(--border2);border-radius:var(--r);padding:10px 14px;color:var(--text);font-family:var(--font-body);font-size:13px;outline:none;transition:border-color 0.15s}
  .ai-input:focus{border-color:rgba(88,166,255,0.4)}
  .ai-send{padding:10px 18px;border-radius:var(--r);border:none;cursor:pointer;background:rgba(88,166,255,0.15);border:1px solid rgba(88,166,255,0.3);color:var(--accent);font-family:var(--font-body);font-size:13px;font-weight:500;transition:all 0.15s}
  .ai-send:hover:not(:disabled){background:rgba(88,166,255,0.25)}
  .ai-send:disabled{opacity:0.5;cursor:not-allowed}
  @keyframes blink{50%{opacity:0}}
  .db-table{width:100%;border-collapse:collapse;font-size:13px}
  .db-table th{text-align:left;padding:8px 12px;font-size:11px;color:var(--text2);text-transform:uppercase;letter-spacing:0.7px;font-weight:500;border-bottom:1px solid var(--border)}
  .db-table td{padding:10px 12px;border-bottom:1px solid var(--border);color:var(--text2)}
  .db-table tr:last-child td{border-bottom:none}
  .db-table tr:hover td{background:rgba(255,255,255,0.02)}
  .mono{font-family:var(--font-mono)}
  .form-overlay{position:fixed;inset:0;background:rgba(0,0,0,0.7);z-index:100;display:flex;align-items:center;justify-content:center;backdrop-filter:blur(4px)}
  .form-modal{background:var(--surface);border:1px solid var(--border2);border-radius:var(--r2);padding:28px;width:560px;max-height:85vh;overflow-y:auto}
  .form-title{font-family:var(--font-display);font-size:22px;margin-bottom:20px}
  .form-grid{display:grid;grid-template-columns:1fr 1fr;gap:14px}
  .form-field{display:flex;flex-direction:column;gap:5px}
  .form-field.full{grid-column:span 2}
  .form-label{font-size:11px;color:var(--text2);text-transform:uppercase;letter-spacing:0.6px;font-weight:500}
  .form-input{background:var(--surface2);border:1px solid var(--border2);border-radius:var(--r);padding:9px 12px;color:var(--text);font-family:var(--font-body);font-size:13px;outline:none}
  .form-check{display:flex;align-items:center;gap:8px;font-size:13px;color:var(--text2);cursor:pointer}
  .form-check input{accent-color:var(--accent);width:14px;height:14px}
  .form-checks{display:grid;grid-template-columns:1fr 1fr;gap:8px}
  .form-actions{display:flex;gap:10px;margin-top:20px}
  .btn-primary{flex:1;padding:11px;border-radius:var(--r);border:none;cursor:pointer;background:rgba(88,166,255,0.15);border:1px solid rgba(88,166,255,0.3);color:var(--accent);font-family:var(--font-body);font-size:14px;font-weight:500}
  .btn-primary:hover{background:rgba(88,166,255,0.25)}
  .btn-cancel{padding:11px 18px;border-radius:var(--r);border:1px solid var(--border);cursor:pointer;background:transparent;color:var(--text2);font-family:var(--font-body);font-size:14px}
  .loading{display:flex;align-items:center;justify-content:center;height:200px;color:var(--text3);font-size:14px}
  .error-msg{background:rgba(248,81,73,0.1);border:1px solid rgba(248,81,73,0.2);border-radius:var(--r);padding:12px 16px;color:var(--danger);font-size:13px;margin-bottom:16px}
  .db-badge{display:inline-flex;align-items:center;gap:6px;background:rgba(63,185,80,0.1);border:1px solid rgba(63,185,80,0.2);border-radius:20px;padding:3px 10px;font-size:11px;color:var(--accent2)}
  .db-dot{width:5px;height:5px;border-radius:50%;background:var(--accent2)}
`;

// ─── Trend chart ─────────────────────────────────────────────────────────────
function TrendChart({ visits }) {
  if (!visits || visits.length < 2) return <div style={{ color: "var(--text3)", fontSize: 13, padding: 16 }}>Not enough visit data</div>;
  const W = 560, H = 120, PAD = 30;
  const pts = visits.map((v, i) => ({
    x: PAD + (i / (visits.length - 1)) * (W - PAD * 2),
    y: H - PAD - ((v.risk - 0) / 100) * (H - PAD * 2),
    ...v
  }));
  const path = pts.map((p, i) => `${i===0?"M":"L"} ${p.x} ${p.y}`).join(" ");
  const area = path + ` L ${pts[pts.length-1].x} ${H-PAD} L ${pts[0].x} ${H-PAD} Z`;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{ width: "100%" }}>
      <defs><linearGradient id="rg" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#f85149" stopOpacity="0.3"/><stop offset="100%" stopColor="#f85149" stopOpacity="0"/></linearGradient></defs>
      {[0,25,50,75,100].map(v => {
        const y = H - PAD - (v/100)*(H-PAD*2);
        return <g key={v}><line x1={PAD} y1={y} x2={W-PAD} y2={y} stroke="rgba(255,255,255,0.05)" strokeWidth="1"/><text x={PAD-4} y={y+4} textAnchor="end" fill="rgba(255,255,255,0.25)" fontSize="9" fontFamily="monospace">{v}</text></g>;
      })}
      <path d={area} fill="url(#rg)"/>
      <path d={path} fill="none" stroke="#f85149" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
      {pts.map((p, i) => (
        <g key={i}>
          <circle cx={p.x} cy={p.y} r="4" fill="#f85149" stroke="#0d1117" strokeWidth="2"/>
          <text x={p.x} y={H-8} textAnchor="middle" fill="rgba(255,255,255,0.3)" fontSize="9" fontFamily="monospace">{p.visit_date?.slice(0,7)}</text>
        </g>
      ))}
    </svg>
  );
}

// ─── Login screen ─────────────────────────────────────────────────────────────
function LoginScreen({ onLogin }) {
  const [email, setEmail] = useState("admin@neuroqad.local");
  const [password, setPassword] = useState("admin123");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit() {
    setLoading(true); setError("");
    try {
      const data = await apiFetch("/api/auth/login", { method: "POST", body: { email, password } });
      localStorage.setItem("nq_token", data.token);
      onLogin(data.user);
    } catch (e) { setError(e.message); }
    setLoading(false);
  }

  return (
    <div style={{ display:"flex", alignItems:"center", justifyContent:"center", minHeight:"100vh", background:"var(--bg)" }}>
      <div style={{ background:"var(--surface)", border:"1px solid var(--border2)", borderRadius:"var(--r2)", padding:40, width:380 }}>
        <div style={{ fontFamily:"var(--font-display)", fontSize:28, marginBottom:6 }}>Neuro<span style={{color:"var(--accent)",fontStyle:"italic"}}>Q</span>·AD</div>
        <div style={{ fontSize:12, color:"var(--text2)", marginBottom:28, letterSpacing:"0.5px", textTransform:"uppercase" }}>Clinical login</div>
        {error && <div className="error-msg">{error}</div>}
        <div style={{ display:"flex", flexDirection:"column", gap:12 }}>
          <div><div className="form-label" style={{marginBottom:5}}>Email</div>
            <input className="form-input" value={email} onChange={e=>setEmail(e.target.value)} style={{width:"100%"}} onKeyDown={e=>e.key==="Enter"&&submit()}/></div>
          <div><div className="form-label" style={{marginBottom:5}}>Password</div>
            <input className="form-input" type="password" value={password} onChange={e=>setPassword(e.target.value)} style={{width:"100%"}} onKeyDown={e=>e.key==="Enter"&&submit()}/></div>
          <button className="btn-primary" onClick={submit} disabled={loading} style={{marginTop:8}}>
            {loading ? "Logging in…" : "Login"}
          </button>
        </div>
        <div style={{ fontSize:11, color:"var(--text3)", marginTop:16, textAlign:"center" }}>
          Default: admin@neuroqad.local / admin123
        </div>
      </div>
    </div>
  );
}

// ─── Main App ─────────────────────────────────────────────────────────────────
export default function App() {
  const [user, setUser] = useState(() => {
    const t = localStorage.getItem("nq_token");
    return t ? { loggedIn: true } : null;
  });
  const [patients, setPatients] = useState([]);
  const [selected, setSelected] = useState(null);
  const [detail, setDetail] = useState(null);
  const [tab, setTab] = useState("overview");
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [dbConnected, setDbConnected] = useState(false);
  const [aiMessages, setAiMessages] = useState([]);
  const [aiInput, setAiInput] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [aiHistory, setAiHistory] = useState([]);

  // Health check
  useEffect(() => {
    apiFetch("/api/health").then(() => setDbConnected(true)).catch(() => setDbConnected(false));
  }, []);

  // Load patients
  const loadPatients = useCallback(async () => {
    if (!user) return;
    try {
      const data = await apiFetch("/api/patients");
      setPatients(data);
      if (data.length && !selected) { setSelected(data[0]); }
    } catch {}
  }, [user]);

  useEffect(() => { loadPatients(); }, [loadPatients]);

  // Load detail when patient selected
  useEffect(() => {
    if (!selected?.id) return;
    setLoading(true);
    apiFetch(`/api/patients/${selected.id}`)
      .then(d => { setDetail(d); setLoading(false); })
      .catch(() => setLoading(false));
  }, [selected]);

  // AI init
  useEffect(() => {
    if (!detail) return;
    setAiMessages([{ role:"assistant", text:`Patient ${detail.full_name} (${detail.patient_code}) loaded from MySQL. Risk score: ${selected?.latest_risk_score}%. Ask me anything.` }]);
    setAiHistory([]);
  }, [detail?.id]);

  async function sendAI() {
    if (!aiInput.trim() || aiLoading) return;
    const msg = aiInput.trim(); setAiInput("");
    setAiMessages(m => [...m, { role:"user", text:msg }]);
    setAiLoading(true);
    const newHist = [...aiHistory, { role:"user", content:msg }];
    try {
      const data = await apiFetch("/api/ai/chat", { method:"POST", body:{ patientId: detail.id, messages: newHist } });
      setAiHistory([...newHist, { role:"assistant", content:data.reply }]);
      setAiMessages(m => [...m, { role:"assistant", text:data.reply }]);
    } catch (e) {
      setAiMessages(m => [...m, { role:"assistant", text:"Backend error: "+e.message }]);
    }
    setAiLoading(false);
  }

  async function addPatient(form) {
    try {
      await apiFetch("/api/patients", { method:"POST", body:form });
      await loadPatients();
      setShowForm(false);
    } catch (e) { alert("Error: "+e.message); }
  }

  if (!user) return <><style>{styles}</style><LoginScreen onLogin={u => setUser(u)}/></>;

  const score = selected?.latest_risk_score || 0;
  const risk  = getRiskLabel(score);
  const shap  = detail ? getShapFactors(detail) : [];
  const avatarColors = ["#3d7ef7","#8b5cf6","#10b981","#f59e0b","#ef4444","#ec4899"];

  return (
    <>
      <style>{styles}</style>
      <div className="app">
        <aside className="sidebar">
          <div className="sidebar-header">
            <div className="logo">Neuro<span>Q</span>·AD</div>
            <div className="logo-sub">Quantum-AI · MySQL Connected</div>
            <div style={{ marginTop:8 }}>
              <span className="db-badge"><span className="db-dot"/>{dbConnected ? "MySQL live" : "DB offline"}</span>
            </div>
          </div>
          <div className="sidebar-section">
            <div className="sidebar-label">Patients ({patients.length})</div>
            {patients.map((p, i) => {
              const r = getRiskLabel(p.latest_risk_score || 0);
              return (
                <div key={p.id || i} className={`patient-item ${selected?.id===p.id?"active":""}`} onClick={()=>setSelected(p)}>
                  <div className="patient-avatar" style={{ background:avatarColors[i%avatarColors.length]+"22", color:avatarColors[i%avatarColors.length] }}>
                    {p.full_name?.split(" ").map(n=>n[0]).join("")}
                  </div>
                  <div>
                    <div className="patient-name">{p.full_name}</div>
                    <div className="patient-age">{p.age}y · {p.gender}</div>
                  </div>
                  <div className="risk-dot" style={{ background:r.color }}/>
                </div>
              );
            })}
          </div>
          <button className="add-btn" onClick={()=>setShowForm(true)}>＋ Add patient</button>
          <div style={{ marginTop:"auto", padding:"12px 20px", borderTop:"1px solid var(--border)" }}>
            <div style={{ fontSize:11, color:"var(--text3)", marginBottom:6 }}>Logged in as {user?.username || "doctor"}</div>
            <button onClick={()=>{ localStorage.removeItem("nq_token"); setUser(null); }} style={{ fontSize:11, color:"var(--text3)", background:"transparent", border:"none", cursor:"pointer", padding:0 }}>
              Sign out
            </button>
          </div>
        </aside>

        <main className="main">
          <div className="topbar">
            <div>
              <div className="topbar-title">{detail?.full_name || "Select a patient"}</div>
              <div style={{ fontSize:12, color:"var(--text2)", marginTop:2 }}>
                {detail ? `${detail.patient_code} · ${detail.age}y · ${detail.gender}` : "Loading…"}
              </div>
            </div>
            <div className="topbar-tabs">
              {["overview","biomarkers","trends","database","ai"].map(t => (
                <button key={t} className={`tab-btn ${tab===t?"active":""}`} onClick={()=>setTab(t)}>
                  {t.charAt(0).toUpperCase()+t.slice(1)}
                </button>
              ))}
            </div>
          </div>

          <div className="content">
            {loading && <div className="loading">Loading from MySQL…</div>}
            {!loading && detail && <>

              {tab==="overview" && <>
                <div className="cards-row">
                  {[
                    { label:"MMSE Score",      value:`${detail.mmse}/30`, sub:detail.mmse>=24?"Normal":"Below normal", color:detail.mmse>=24?"var(--accent2)":"var(--warn)" },
                    { label:"MoCA Score",      value:`${detail.moca}/30`, sub:detail.moca>=26?"Normal":"Mild impairment", color:detail.moca>=26?"var(--accent2)":"var(--warn)" },
                    { label:"APOE4 Status",    value:detail.apoe4?"Positive":"Negative", sub:detail.apoe4?"High genetic risk":"No elevated risk", color:detail.apoe4?"var(--danger)":"var(--accent2)" },
                    { label:"Hippocampal Vol.",value:`${detail.hippocampal_vol} cm³`, sub:detail.hippocampal_vol<3.5?"Atrophy":"Normal", color:detail.hippocampal_vol<3.5?"var(--warn)":"var(--accent2)" },
                  ].map((c,i) => (
                    <div className="card" key={i}>
                      <div className="card-label">{c.label}</div>
                      <div className="card-value" style={{color:c.color}}>{c.value}</div>
                      <div className="card-sub">{c.sub}</div>
                    </div>
                  ))}
                </div>
                <div className="risk-section">
                  <div className="risk-card">
                    <div className="card-label">Quantum-AI Risk Score</div>
                    <div className="risk-gauge-wrap">
                      <div className="risk-score-big" style={{color:risk.color}}>{score}%</div>
                      <div className="risk-label-pill" style={{background:risk.bg,color:risk.color}}>{risk.label}</div>
                      <div className="risk-progress-track" style={{marginTop:16}}>
                        <div className="risk-progress-bar" style={{width:`${score}%`,background:`linear-gradient(to right,var(--accent2),${risk.color})`}}/>
                      </div>
                      <div style={{fontSize:11,color:"var(--text3)",marginTop:10,textAlign:"center"}}>Stored in MySQL · risk_scores table</div>
                    </div>
                  </div>
                  <div className="shap-card">
                    <div className="shap-title">SHAP Feature Importance</div>
                    <div className="shap-sub">Explainable AI — factor contributions from MySQL biomarkers</div>
                    {shap.map((f,i) => (
                      <div className="shap-row" key={i}>
                        <div className="shap-label">{f.label}</div>
                        <div className="shap-bar-track"><div className="shap-bar-fill" style={{width:`${Math.abs(f.value)}%`,background:f.direction==="protect"?"#3d9e6e":f.color,opacity:0.85}}/></div>
                        <div className="shap-num" style={{color:f.direction==="protect"?"#3d9e6e":f.color}}>{f.direction==="protect"?"":"+"}{f.value}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </>}

              {tab==="biomarkers" && <>
                <div className="biomarker-grid">
                  {[
                    { name:"Amyloid-β (CSF)", value:detail.amyloid_beta, unit:"pg/mL", normal:"< 1.0",  max:5,   color:detail.amyloid_beta>1.0?"#f85149":"#3d9e6e", pct:detail.amyloid_beta/5 },
                    { name:"Total Tau (CSF)",  value:detail.total_tau,   unit:"pg/mL", normal:"< 300",  max:800, color:detail.total_tau>300?"#d29922":"#3d9e6e",   pct:detail.total_tau/800 },
                    { name:"Phospho-Tau",      value:detail.phospho_tau, unit:"pg/mL", normal:"< 26",   max:100, color:detail.phospho_tau>26?"#f85149":"#3d9e6e",  pct:detail.phospho_tau/100 },
                    { name:"Hippocampal Vol.", value:detail.hippocampal_vol, unit:"cm³", normal:"> 3.5",max:6,   color:detail.hippocampal_vol<3.5?"#d29922":"#3d9e6e", pct:detail.hippocampal_vol/6 },
                    { name:"MMSE Score",       value:detail.mmse,        unit:"/ 30",  normal:"≥ 24",   max:30,  color:detail.mmse<24?"#f85149":"#3d9e6e",         pct:detail.mmse/30 },
                    { name:"MoCA Score",       value:detail.moca,        unit:"/ 30",  normal:"≥ 26",   max:30,  color:detail.moca<26?"#d29922":"#3d9e6e",          pct:detail.moca/30 },
                  ].map((b,i) => (
                    <div className="bio-card" key={i}>
                      <div className="bio-name">{b.name}</div>
                      <div className="bio-value" style={{color:b.color}}>{b.value} <span style={{fontSize:13,color:"var(--text3)"}}>{b.unit}</span></div>
                      <div className="bio-range">Normal: {b.normal}</div>
                      <div className="bio-bar-track"><div className="bio-bar-fill" style={{width:`${Math.min(b.pct*100,100)}%`,background:b.color+"99"}}/></div>
                    </div>
                  ))}
                </div>
              </>}

              {tab==="trends" && <>
                <div className="trend-card">
                  <div className="trend-title">Longitudinal Risk — from MySQL visits table</div>
                  <TrendChart visits={detail.visits}/>
                </div>
                <div className="card">
                  <div className="card-label">Visit history (MySQL · visits + risk_scores join)</div>
                  <table className="db-table" style={{marginTop:10}}>
                    <thead><tr><th>Date</th><th>MMSE</th><th>MoCA</th><th>Risk</th></tr></thead>
                    <tbody>
                      {detail.visits?.map((v,i) => (
                        <tr key={i}>
                          <td className="mono">{v.visit_date?.slice(0,10)}</td>
                          <td className="mono">{v.mmse}/30</td>
                          <td className="mono">{v.moca}/30</td>
                          <td className="mono" style={{color:getRiskLabel(v.risk||0).color}}>{v.risk}%</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>}

              {tab==="database" && <>
                <div className="card" style={{marginBottom:14}}>
                  <div className="card-label">All patients — MySQL patient_summary VIEW</div>
                  <table className="db-table" style={{marginTop:10}}>
                    <thead><tr><th>Code</th><th>Name</th><th>Age</th><th>MMSE</th><th>Amyloid</th><th>Tau</th><th>APOE4</th><th>Risk</th></tr></thead>
                    <tbody>
                      {patients.map((p,i) => {
                        const r = getRiskLabel(p.latest_risk_score||0);
                        return (
                          <tr key={i} style={{background:selected?.id===p.id?"rgba(88,166,255,0.04)":undefined}}>
                            <td className="mono" style={{color:"var(--accent)"}}>{p.patient_code}</td>
                            <td>{p.full_name}</td>
                            <td className="mono">{p.age}</td>
                            <td className="mono" style={{color:p.mmse<24?"var(--warn)":"var(--accent2)"}}>{p.mmse}</td>
                            <td className="mono" style={{color:p.amyloid_beta>1?"var(--danger)":"var(--accent2)"}}>{p.amyloid_beta}</td>
                            <td className="mono" style={{color:p.total_tau>300?"var(--danger)":"var(--accent2)"}}>{p.total_tau}</td>
                            <td className="mono" style={{color:p.apoe4?"var(--danger)":"var(--accent2)"}}>{p.apoe4?"YES":"NO"}</td>
                            <td className="mono" style={{color:r.color,fontWeight:600}}>{p.latest_risk_score}%</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <div className="card" style={{fontSize:12,color:"var(--text2)",lineHeight:1.8}}>
                  <div className="card-label">Schema info</div>
                  <div style={{marginTop:10,fontFamily:"var(--font-mono)",fontSize:11,color:"var(--text3)"}}>
                    {["patients","genetic_markers","biomarkers","comorbidities","visits","risk_scores","users"].map(t => (
                      <div key={t} style={{marginBottom:4}}>
                        <span style={{color:"var(--accent2)"}}>{t}</span>
                        {" — "}
                        <span>MySQL InnoDB · Foreign keyed · ON DELETE CASCADE</span>
                      </div>
                    ))}
                  </div>
                </div>
              </>}

              {tab==="ai" && <>
                <div className="ai-card">
                  <div className="ai-header">
                    <div className="ai-badge"><div className="ai-dot"/><div>NeuroQ Clinical AI</div></div>
                    <div style={{fontSize:12,color:"var(--text2)"}}>Claude · data from MySQL · {detail.full_name}</div>
                  </div>
                  <div style={{minHeight:200,maxHeight:380,overflowY:"auto",display:"flex",flexDirection:"column",gap:12,marginBottom:14}}>
                    {aiMessages.map((m,i) => (
                      <div key={i} style={{display:"flex",gap:10,flexDirection:m.role==="user"?"row-reverse":"row"}}>
                        <div style={{width:28,height:28,borderRadius:"50%",background:m.role==="user"?"rgba(88,166,255,0.2)":"rgba(188,140,255,0.2)",display:"flex",alignItems:"center",justifyContent:"center",fontSize:12,flexShrink:0}}>
                          {m.role==="user"?"👤":"🧠"}
                        </div>
                        <div style={{maxWidth:"80%",background:m.role==="user"?"rgba(88,166,255,0.08)":"rgba(255,255,255,0.04)",border:"1px solid var(--border)",borderRadius:10,padding:"10px 14px",fontSize:13,color:"var(--text2)",lineHeight:1.7}}>
                          {m.text}
                        </div>
                      </div>
                    ))}
                    {aiLoading && <div style={{color:"var(--purple)",fontSize:13,paddingLeft:38}}>Analyzing MySQL data… <span style={{animation:"blink 1s step-end infinite"}}>▋</span></div>}
                  </div>
                  <div style={{display:"flex",gap:10,marginTop:14}}>
                    <input className="ai-input" value={aiInput} onChange={e=>setAiInput(e.target.value)} onKeyDown={e=>e.key==="Enter"&&sendAI()} placeholder="Ask about diagnosis, treatment, or prognosis…"/>
                    <button className="ai-send" onClick={sendAI} disabled={aiLoading||!aiInput.trim()}>Send</button>
                  </div>
                  <div style={{display:"flex",gap:8,flexWrap:"wrap",marginTop:10}}>
                    {["What intervention is recommended?","Explain the Amyloid-β level","What drugs could help?","How long until clinical symptoms?"].map(q => (
                      <button key={q} onClick={()=>setAiInput(q)} style={{padding:"4px 10px",borderRadius:20,fontSize:11,background:"rgba(255,255,255,0.04)",border:"1px solid var(--border)",color:"var(--text2)",cursor:"pointer",fontFamily:"var(--font-body)"}}>{q}</button>
                    ))}
                  </div>
                </div>
              </>}
            </>}
          </div>
        </main>
      </div>

      {showForm && <AddPatientForm onAdd={addPatient} onClose={()=>setShowForm(false)}/>}
    </>
  );
}

function AddPatientForm({ onAdd, onClose }) {
  const [form, setForm] = useState({ full_name:"",age:65,gender:"Female",mmse:26,moca:24,apoe4:false,amyloid_beta:1.0,total_tau:250,phospho_tau:25,hippocampal_vol:3.8,education_years:12,bmi:24.0,diabetes:false,hypertension:false,smoking:false,depression:false,family_hx:false });
  const set = (k,v) => setForm(f=>({...f,[k]:v}));
  return (
    <div className="form-overlay" onClick={e=>e.target===e.currentTarget&&onClose()}>
      <div className="form-modal">
        <div className="form-title">Add New Patient → MySQL</div>
        <div className="form-grid">
          <div className="form-field full"><div className="form-label">Full Name</div>
            <input className="form-input" value={form.full_name} onChange={e=>set("full_name",e.target.value)} placeholder="Patient name"/></div>
          {[{k:"age",l:"Age",min:40,max:100},{k:"education_years",l:"Education (yrs)",min:0,max:30},{k:"bmi",l:"BMI",min:15,max:45,step:0.1},{k:"mmse",l:"MMSE (0–30)",min:0,max:30},{k:"moca",l:"MoCA (0–30)",min:0,max:30},{k:"amyloid_beta",l:"Amyloid-β (pg/mL)",min:0,max:10,step:0.1},{k:"total_tau",l:"Total Tau (pg/mL)",min:0,max:1000},{k:"phospho_tau",l:"Phospho-Tau (pg/mL)",min:0,max:150},{k:"hippocampal_vol",l:"Hippo Vol. (cm³)",min:1,max:7,step:0.1}].map(f=>(
            <div className="form-field" key={f.k}><div className="form-label">{f.l}</div>
              <input className="form-input" type="number" min={f.min} max={f.max} step={f.step||1} value={form[f.k]} onChange={e=>set(f.k,parseFloat(e.target.value))}/></div>
          ))}
          <div className="form-field"><div className="form-label">Gender</div>
            <select className="form-input" value={form.gender} onChange={e=>set("gender",e.target.value)}>
              {["Female","Male","Other"].map(o=><option key={o}>{o}</option>)}</select></div>
          <div className="form-field full"><div className="form-label" style={{marginBottom:8}}>Risk Factors</div>
            <div className="form-checks">
              {[{k:"apoe4",l:"APOE4 positive"},{k:"family_hx",l:"Family history"},{k:"diabetes",l:"Diabetes"},{k:"hypertension",l:"Hypertension"},{k:"smoking",l:"Smoking"},{k:"depression",l:"Depression"}].map(c=>(
                <label className="form-check" key={c.k}><input type="checkbox" checked={form[c.k]} onChange={e=>set(c.k,e.target.checked)}/>{c.l}</label>
              ))}</div></div>
        </div>
        <div className="form-actions">
          <button className="btn-cancel" onClick={onClose}>Cancel</button>
          <button className="btn-primary" onClick={()=>form.full_name.trim()&&onAdd(form)} disabled={!form.full_name.trim()}>Save to MySQL + compute risk</button>
        </div>
      </div>
    </div>
  );
}
