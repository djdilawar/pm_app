import React, { useState, useEffect, useMemo } from "react";
import { Plus, Trash2, Edit2, Calendar as CalIcon, User, CheckSquare, Square, LayoutGrid, List, Table2, X, AlertCircle, Clock, ChevronDown, ChevronRight, Filter, BarChart3, Calculator, Info, GanttChartSquare, Target, Users, Sparkles, TrendingUp, Loader2, Flag, Link2 } from "lucide-react";
import { BarChart, Bar, PieChart, Pie, Cell, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from "recharts";

const COLUMNS = ["To Do", "In Progress", "Done"];
const COLUMN_COLORS = { "To Do": "bg-slate-100 border-slate-300", "In Progress": "bg-blue-50 border-blue-300", "Done": "bg-green-50 border-green-300" };
const PRIORITIES = { High: { c: "#ef4444", bg: "bg-red-50", t: "text-red-700" }, Medium: { c: "#f59e0b", bg: "bg-amber-50", t: "text-amber-700" }, Low: { c: "#64748b", bg: "bg-slate-100", t: "text-slate-600" } };
const PALETTE = [
  { bg: "bg-violet-50", text: "text-violet-700", dot: "#7c3aed", chart: "#8b5cf6" },
  { bg: "bg-teal-50", text: "text-teal-700", dot: "#0d9488", chart: "#14b8a6" },
  { bg: "bg-amber-50", text: "text-amber-700", dot: "#d97706", chart: "#f59e0b" },
  { bg: "bg-rose-50", text: "text-rose-700", dot: "#e11d48", chart: "#f43f5e" },
  { bg: "bg-sky-50", text: "text-sky-700", dot: "#0284c7", chart: "#0ea5e9" },
  { bg: "bg-lime-50", text: "text-lime-700", dot: "#65a30d", chart: "#84cc16" },
];
const uid = () => Math.random().toString(36).slice(2, 10);
const today = () => { const d = new Date(); d.setHours(0,0,0,0); return d; };
const iso = (d) => d.toISOString().slice(0, 10);
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };

const seedProjects = [
  { id: "p1", name: "Q3 Planning", health: "green", budget: 50000, actual: 18000, lead: "DJ" },
  { id: "p2", name: "Infrastructure", health: "yellow", budget: 120000, actual: 95000, lead: "Priya" },
  { id: "p3", name: "Mobile Launch", health: "red", budget: 80000, actual: 88000, lead: "Sam" },
];
const seedTasks = [
  { id: uid(), title: "Finalize stakeholder one-pager", description: "Populate template with team structure.", status: "In Progress", projectId: "p1", assignee: "DJ", priority: "High", start: iso(today()), dueDate: iso(addDays(today(), 4)), deps: [], hours: 12, comments: [{ id: uid(), author: "DJ", text: "Draft ready for review", at: "2d ago" }], subtasks: [{ id: uid(), text: "Status table", done: true }, { id: uid(), text: "Team diagram", done: false }] },
  { id: uid(), title: "Kickoff new team structure", description: "Communicate roles.", status: "To Do", projectId: "p1", assignee: "DJ", priority: "Medium", start: iso(addDays(today(), 5)), dueDate: iso(addDays(today(), 11)), deps: [], hours: 6, comments: [], subtasks: [] },
  { id: uid(), title: "Migrate analytics pipeline", description: "Move to new scheduler.", status: "Done", projectId: "p2", assignee: "Priya", priority: "High", start: iso(addDays(today(), -10)), dueDate: iso(addDays(today(), -2)), deps: [], hours: 40, comments: [], subtasks: [{ id: uid(), text: "Audit", done: true }, { id: uid(), text: "Cutover", done: true }] },
  { id: uid(), title: "Liquid cooling test rig", description: "Liquid-to-metal eval.", status: "In Progress", projectId: "p2", assignee: "Sam", priority: "Medium", start: iso(today()), dueDate: iso(addDays(today(), 16)), deps: [], hours: 24, comments: [], subtasks: [{ id: uid(), text: "Spec hardware", done: true }, { id: uid(), text: "Thermal test", done: false }] },
  { id: uid(), title: "App store submission", description: "Final review build.", status: "To Do", projectId: "p3", assignee: "Sam", priority: "High", start: iso(addDays(today(), 2)), dueDate: iso(addDays(today(), 9)), deps: [], hours: 16, comments: [], subtasks: [] },
];
const seedOKRs = [
  { id: uid(), objective: "Ship reliable, observable infrastructure", krs: [{ id: uid(), text: "Reduce incident MTTR by 30%", progress: 60, projectId: "p2" }, { id: uid(), text: "100% pipeline migration", progress: 90, projectId: "p2" }] },
  { id: uid(), objective: "Win Q3 stakeholder alignment", krs: [{ id: uid(), text: "Approved team structure", progress: 45, projectId: "p1" }] },
];
const TEAM = [{ name: "DJ", cap: 40 }, { name: "Priya", cap: 40 }, { name: "Sam", cap: 40 }];
const seedEVM = { p1: { bac: 50000, pv: 20000, ev: 15000, ac: 18000 }, p2: { bac: 120000, pv: 60000, ev: 55000, ac: 50000 }, p3: { bac: 80000, pv: 70000, ev: 50000, ac: 88000 } };

function progressOf(t) {
  if (!t.subtasks || t.subtasks.length === 0) return t.status === "Done" ? 100 : t.status === "In Progress" ? 50 : 0;
  return Math.round((t.subtasks.filter((s) => s.done).length / t.subtasks.length) * 100);
}
function dueMeta(due) {
  if (!due) return null;
  const days = Math.round((new Date(due + "T00:00:00") - today()) / 86400000);
  if (days < 0) return { label: `${Math.abs(days)}d over`, cls: "text-red-600 bg-red-50", icon: AlertCircle };
  if (days === 0) return { label: "Today", cls: "text-amber-600 bg-amber-50", icon: Clock };
  if (days <= 3) return { label: `${days}d`, cls: "text-amber-600 bg-amber-50", icon: Clock };
  return { label: new Date(due + "T00:00:00").toLocaleDateString(undefined, { month: "short", day: "numeric" }), cls: "text-slate-500 bg-slate-100", icon: CalIcon };
}
const num = (v) => { const n = parseFloat(v); return isNaN(n) ? 0 : n; };
const money = (v) => "$" + Math.round(v).toLocaleString();
const HEALTH = { green: { c: "#22c55e", bg: "bg-green-50", t: "text-green-700", label: "On track" }, yellow: { c: "#f59e0b", bg: "bg-amber-50", t: "text-amber-700", label: "At risk" }, red: { c: "#ef4444", bg: "bg-red-50", t: "text-red-700", label: "Off track" } };

function Bar2({ value, color }) {
  return <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden"><div className="h-full rounded-full transition-all" style={{ width: `${value}%`, backgroundColor: color || "#3b82f6" }} /></div>;
}
function pColor(projects, id) { const i = projects.findIndex((p) => p.id === id); return PALETTE[(i < 0 ? 0 : i) % PALETTE.length]; }

async function callClaude(prompt, system) {
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ model: "claude-sonnet-4-6", max_tokens: 1000, system, messages: [{ role: "user", content: prompt }] }),
  });
  const data = await res.json();
  return data.content.map((c) => c.text || "").join("\n");
}

function TaskModal({ task, onSave, onClose, projects, tasks }) {
  const [f, setF] = useState(task || { title: "", description: "", status: "To Do", projectId: projects[0]?.id, assignee: "", priority: "Medium", start: iso(today()), dueDate: "", deps: [], hours: 0, comments: [], subtasks: [] });
  const [ns, setNs] = useState(""); const [nc, setNc] = useState("");
  const addSub = () => { if (!ns.trim()) return; setF({ ...f, subtasks: [...(f.subtasks || []), { id: uid(), text: ns.trim(), done: false }] }); setNs(""); };
  const addCom = () => { if (!nc.trim()) return; setF({ ...f, comments: [...(f.comments || []), { id: uid(), author: "You", text: nc.trim(), at: "now" }] }); setNc(""); };
  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4" onClick={onClose}>
      <div className="bg-white rounded-xl w-full max-w-lg max-h-[90vh] overflow-y-auto p-5" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-4"><h3 className="font-medium text-slate-800">{task ? "Edit task" : "New task"}</h3><button onClick={onClose}><X size={18} className="text-slate-400" /></button></div>
        <div className="space-y-3">
          <input autoFocus value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="Task title" className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm" />
          <textarea value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} placeholder="Description" rows={2} className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm resize-none" />
          <div className="grid grid-cols-2 gap-3">
            <div><label className="text-xs text-slate-500 block mb-1">Status</label><select value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })} className="w-full px-2.5 py-2 border border-slate-300 rounded-lg text-sm">{COLUMNS.map((c) => <option key={c}>{c}</option>)}</select></div>
            <div><label className="text-xs text-slate-500 block mb-1">Project</label><select value={f.projectId} onChange={(e) => setF({ ...f, projectId: e.target.value })} className="w-full px-2.5 py-2 border border-slate-300 rounded-lg text-sm">{projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></div>
            <div><label className="text-xs text-slate-500 block mb-1">Assignee</label><select value={f.assignee} onChange={(e) => setF({ ...f, assignee: e.target.value })} className="w-full px-2.5 py-2 border border-slate-300 rounded-lg text-sm"><option value="">—</option>{TEAM.map((m) => <option key={m.name}>{m.name}</option>)}</select></div>
            <div><label className="text-xs text-slate-500 block mb-1">Priority</label><select value={f.priority} onChange={(e) => setF({ ...f, priority: e.target.value })} className="w-full px-2.5 py-2 border border-slate-300 rounded-lg text-sm">{Object.keys(PRIORITIES).map((p) => <option key={p}>{p}</option>)}</select></div>
            <div><label className="text-xs text-slate-500 block mb-1">Start</label><input type="date" value={f.start} onChange={(e) => setF({ ...f, start: e.target.value })} className="w-full px-2.5 py-2 border border-slate-300 rounded-lg text-sm" /></div>
            <div><label className="text-xs text-slate-500 block mb-1">Due</label><input type="date" value={f.dueDate} onChange={(e) => setF({ ...f, dueDate: e.target.value })} className="w-full px-2.5 py-2 border border-slate-300 rounded-lg text-sm" /></div>
            <div><label className="text-xs text-slate-500 block mb-1">Est. hours</label><input type="number" value={f.hours || ""} onChange={(e) => setF({ ...f, hours: num(e.target.value) })} className="w-full px-2.5 py-2 border border-slate-300 rounded-lg text-sm" /></div>
            <div><label className="text-xs text-slate-500 block mb-1">Depends on</label><select value={f.deps?.[0] || ""} onChange={(e) => setF({ ...f, deps: e.target.value ? [e.target.value] : [] })} className="w-full px-2.5 py-2 border border-slate-300 rounded-lg text-sm"><option value="">None</option>{tasks.filter((t) => t.id !== f.id).map((t) => <option key={t.id} value={t.id}>{t.title.slice(0, 30)}</option>)}</select></div>
          </div>
          <div><label className="text-xs text-slate-500 block mb-1">Subtasks</label>
            <div className="space-y-1 mb-2">{(f.subtasks || []).map((s) => <div key={s.id} className="flex items-center gap-2 text-sm"><span className="flex-1 text-slate-600">{s.text}</span><button onClick={() => setF({ ...f, subtasks: f.subtasks.filter((x) => x.id !== s.id) })}><X size={14} className="text-slate-400" /></button></div>)}</div>
            <div className="flex gap-2"><input value={ns} onChange={(e) => setNs(e.target.value)} onKeyDown={(e) => e.key === "Enter" && addSub()} placeholder="Add subtask" className="flex-1 px-2.5 py-1.5 border border-slate-300 rounded-lg text-sm" /><button onClick={addSub} className="px-3 py-1.5 bg-slate-100 rounded-lg"><Plus size={14} /></button></div>
          </div>
          <div><label className="text-xs text-slate-500 block mb-1">Comments</label>
            <div className="space-y-1.5 mb-2">{(f.comments || []).map((c) => <div key={c.id} className="text-xs bg-slate-50 rounded-lg p-2"><span className="font-medium text-slate-700">{c.author}</span> <span className="text-slate-400">{c.at}</span><p className="text-slate-600 mt-0.5">{c.text}</p></div>)}</div>
            <div className="flex gap-2"><input value={nc} onChange={(e) => setNc(e.target.value)} onKeyDown={(e) => e.key === "Enter" && addCom()} placeholder="Add comment" className="flex-1 px-2.5 py-1.5 border border-slate-300 rounded-lg text-sm" /><button onClick={addCom} className="px-3 py-1.5 bg-slate-100 rounded-lg"><Plus size={14} /></button></div>
          </div>
        </div>
        <div className="flex gap-2 mt-5"><button onClick={onClose} className="flex-1 py-2 border border-slate-300 rounded-lg text-sm text-slate-600">Cancel</button><button onClick={() => f.title.trim() && onSave(f)} className="flex-1 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium">Save</button></div>
      </div>
    </div>
  );
}

function Gauge({ value, label, color }) {
  const r = 42, circ = Math.PI * r; const off = circ - (Math.min(value, 100) / 100) * circ;
  return (
    <div className="flex flex-col items-center justify-center">
      <svg width="110" height="64" viewBox="0 0 110 64">
        <path d="M 13 58 A 42 42 0 0 1 97 58" fill="none" stroke="#e2e8f0" strokeWidth="9" strokeLinecap="round" />
        <path d="M 13 58 A 42 42 0 0 1 97 58" fill="none" stroke={color} strokeWidth="9" strokeLinecap="round" strokeDasharray={circ} strokeDashoffset={off} />
        <text x="55" y="52" textAnchor="middle" className="fill-slate-800" style={{ fontSize: "20px", fontWeight: 700 }}>{value}%</text>
      </svg>
      <span className="text-[11px] text-slate-500 uppercase tracking-wide text-center -mt-1">{label}</span>
    </div>
  );
}

function ExecDashboard({ projects, tasks }) {
  const totBudget = projects.reduce((a, p) => a + p.budget, 0);
  const totActual = projects.reduce((a, p) => a + p.actual, 0);
  const completed = tasks.filter((t) => t.status === "Done").length;
  const inProg = tasks.filter((t) => t.status === "In Progress").length;
  const notStarted = tasks.filter((t) => t.status === "To Do").length;
  const totTasks = tasks.length || 1;
  const deadlineMet = Math.round((tasks.filter((t) => t.status === "Done" && dueMeta(t.dueDate) && !dueMeta(t.dueDate).label.includes("over")).length / totTasks) * 100);
  const variancePct = Math.round((1 - totActual / (totBudget || 1)) * 100);

  const statusDonut = [
    { name: "Completed", value: completed, fill: "#22c55e" },
    { name: "In Progress", value: inProg, fill: "#3b82f6" },
    { name: "At Risk", value: projects.filter((p) => p.health === "red").length + projects.filter((p) => p.health === "yellow").length, fill: "#ef4444" },
    { name: "Not Started", value: notStarted, fill: "#f59e0b" },
  ];
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul"];
  const variance = months.map((m, i) => ({ m, v: Math.round((totBudget - totActual) / 1000 * (0.4 + 0.5 * Math.abs(Math.sin(i * 1.3)))) }));
  const budgetData = projects.map((p) => ({ name: p.name, Budget: Math.round(p.budget / 1000), Actual: Math.round(p.actual / 1000) }));
  const priority = ["High", "Medium", "Low"].map((p) => ({ name: p, value: tasks.filter((t) => t.priority === p).length, fill: PRIORITIES[p].c }));
  const byManager = TEAM.map((m, i) => ({ name: m.name, value: tasks.filter((t) => t.assignee === m.name).length, fill: PALETTE[i % PALETTE.length].chart }));
  const taskStatus = [
    { name: "Completed", value: completed, fill: "#3b82f6" },
    { name: "In Progress", value: inProg, fill: "#f59e0b" },
    { name: "Not Started", value: notStarted, fill: "#ef4444" },
  ];

  const KPI = ({ label, value, bg }) => (
    <div className={`rounded-lg p-3 ${bg} flex flex-col justify-center min-h-[68px]`}><p className="text-[10px] text-white/80 uppercase tracking-wide leading-tight">{label}</p><p className="text-2xl font-bold text-white leading-tight">{value}</p></div>
  );
  const Card = ({ title, children, className = "" }) => (
    <div className={`bg-white border border-slate-200 rounded-lg p-3 ${className}`}><p className="text-[11px] text-slate-500 uppercase tracking-wide mb-2">{title}</p>{children}</div>
  );

  return (
    <div className="bg-slate-50 rounded-xl p-4 -mt-1">
      <h2 className="text-center text-slate-800 font-bold tracking-wide mb-4 text-lg">PROJECT MANAGEMENT DASHBOARD</h2>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 mb-3">
        <KPI label="Total Projects" value={projects.length} bg="bg-green-700" />
        <KPI label="Completed" value={completed} bg="bg-blue-700" />
        <KPI label="In Progress" value={inProg} bg="bg-amber-600" />
        <KPI label="Total Budget" value={money(totBudget)} bg="bg-teal-700" />
        <KPI label="Tasks Done" value={completed} bg="bg-green-700" />
        <KPI label="Deadline Met" value={`${deadlineMet}%`} bg="bg-teal-800" />
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 mb-3">
        <Card title="Project Status">
          <ResponsiveContainer width="100%" height={170}>
            <PieChart><Pie data={statusDonut} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={42} outerRadius={64} paddingAngle={2}>{statusDonut.map((s, i) => <Cell key={i} fill={s.fill} />)}</Pie><Tooltip /></PieChart>
          </ResponsiveContainer>
          <div className="grid grid-cols-2 gap-1 mt-1">{statusDonut.map((s) => <div key={s.name} className="flex items-center gap-1.5 text-[10px] text-slate-600"><span className="w-2 h-2 rounded-full" style={{ backgroundColor: s.fill }} />{s.value} {s.name}</div>)}</div>
        </Card>
        <Card title="Cost Variance">
          <ResponsiveContainer width="100%" height={170}><LineChart data={variance} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}><CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" /><XAxis dataKey="m" tick={{ fontSize: 9, fill: "#64748b" }} /><YAxis tick={{ fontSize: 9, fill: "#64748b" }} tickFormatter={(v) => `${v}k`} /><Tooltip contentStyle={{ background: "#fff", border: "1px solid #e2e8f0", fontSize: 11 }} /><Line type="monotone" dataKey="v" stroke="#14b8a6" strokeWidth={2} dot={{ r: 2 }} /></LineChart></ResponsiveContainer>
        </Card>
        <Card title="Actual vs. Budget ($k)">
          <ResponsiveContainer width="100%" height={170}><BarChart data={budgetData} layout="vertical" margin={{ top: 0, right: 8, left: 8, bottom: 0 }}><XAxis type="number" tick={{ fontSize: 9, fill: "#64748b" }} /><YAxis type="category" dataKey="name" tick={{ fontSize: 9, fill: "#64748b" }} width={56} /><Tooltip contentStyle={{ background: "#fff", border: "1px solid #e2e8f0", fontSize: 11 }} /><Bar dataKey="Budget" fill="#cbd5e1" radius={[0, 3, 3, 0]} /><Bar dataKey="Actual" fill="#14b8a6" radius={[0, 3, 3, 0]} /></BarChart></ResponsiveContainer>
        </Card>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
        <Card title="Project Priority">
          <ResponsiveContainer width="100%" height={150}><BarChart data={priority} layout="vertical" margin={{ top: 0, right: 24, left: 8, bottom: 0 }}><XAxis type="number" hide /><YAxis type="category" dataKey="name" tick={{ fontSize: 10, fill: "#64748b" }} width={50} /><Bar dataKey="value" radius={[0, 4, 4, 0]} label={{ position: "right", fill: "#475569", fontSize: 11 }}>{priority.map((p, i) => <Cell key={i} fill={p.fill} />)}</Bar></BarChart></ResponsiveContainer>
        </Card>
        <Card title="Tasks by Manager">
          <ResponsiveContainer width="100%" height={150}><BarChart data={byManager} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}><CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" /><XAxis dataKey="name" tick={{ fontSize: 9, fill: "#64748b" }} /><YAxis tick={{ fontSize: 9, fill: "#64748b" }} allowDecimals={false} /><Bar dataKey="value" radius={[3, 3, 0, 0]}>{byManager.map((b, i) => <Cell key={i} fill={b.fill} />)}</Bar></BarChart></ResponsiveContainer>
        </Card>
        <Card title="Tasks by Status">
          <div className="flex items-center justify-around h-[150px]"><Gauge value={Math.round(completed / totTasks * 100)} label="Done" color="#22c55e" /><Gauge value={variancePct < 0 ? 0 : variancePct} label="Budget left" color="#14b8a6" /></div>
        </Card>
      </div>
    </div>
  );
}

function AIPanel({ projects, tasks, setTasks, setProjects }) {
  const [prompt, setPrompt] = useState(""); const [busy, setBusy] = useState(""); const [out, setOut] = useState(null); const [err, setErr] = useState("");

  const genPlan = async () => {
    if (!prompt.trim()) return; setBusy("plan"); setErr(""); setOut(null);
    try {
      const r = await callClaude(
        `Create a project plan for: "${prompt}". Return ONLY valid JSON, no markdown, no preamble. Shape: {"project":"name","tasks":[{"title":"","priority":"High|Medium|Low","estimateDays":number,"hours":number}]}. 5-8 tasks, ordered logically.`,
        "You are a senior project manager. Output only raw JSON."
      );
      const clean = r.replace(/```json|```/g, "").trim();
      setOut({ type: "plan", data: JSON.parse(clean) });
    } catch (e) { setErr("Couldn't parse the plan. Try rephrasing."); }
    setBusy("");
  };
  const applyPlan = (plan) => {
    const pid = uid(); const proj = { id: pid, name: plan.project || "AI Project", health: "green", budget: 0, actual: 0, lead: "DJ" };
    let cursor = today();
    const newTasks = plan.tasks.map((t) => { const start = iso(cursor); cursor = addDays(cursor, t.estimateDays || 3); return { id: uid(), title: t.title, description: "", status: "To Do", projectId: pid, assignee: "", priority: t.priority || "Medium", start, dueDate: iso(cursor), deps: [], hours: t.hours || 8, comments: [], subtasks: [] }; });
    setProjects((p) => [...p, proj]); setTasks((t) => [...t, ...newTasks]); setOut(null); setPrompt("");
  };
  const summarize = async () => {
    setBusy("sum"); setErr(""); setOut(null);
    const ctx = projects.map((p) => { const pt = tasks.filter((t) => t.projectId === p.id); return `${p.name} (health: ${p.health}, budget ${p.budget}, spent ${p.actual}): ${pt.map((t) => `${t.title} [${t.status}, ${progressOf(t)}%]`).join("; ")}`; }).join("\n");
    try { const r = await callClaude(`Summarize this portfolio status for an executive audience in 3-4 sentences. Be specific about risks.\n\n${ctx}`, "You are a PMO director briefing executives. Be concise and direct."); setOut({ type: "text", data: r }); }
    catch { setErr("Request failed. Try again."); } setBusy("");
  };
  const predict = async () => {
    setBusy("risk"); setErr(""); setOut(null);
    const ctx = projects.map((p) => { const pt = tasks.filter((t) => t.projectId === p.id); const overdue = pt.filter((t) => { const m = dueMeta(t.dueDate); return m && m.label.includes("over"); }).length; return `${p.name}: ${pt.length} tasks, ${overdue} overdue, ${Math.round(pt.reduce((a, t) => a + progressOf(t), 0) / (pt.length || 1))}% avg progress, budget ${Math.round(p.actual / p.budget * 100)}% consumed`; }).join("\n");
    try { const r = await callClaude(`Based on this data, predict which projects are at risk of slipping and why. List each project with a risk level (Low/Medium/High) and one-line reason.\n\n${ctx}`, "You are a project risk analyst. Be specific and quantitative."); setOut({ type: "text", data: r }); }
    catch { setErr("Request failed. Try again."); } setBusy("");
  };

  return (
    <div className="space-y-4">
      <div className="bg-white border border-slate-200 rounded-lg p-4">
        <div className="flex items-center gap-2 mb-3"><Sparkles size={16} className="text-violet-600" /><h3 className="text-sm font-medium text-slate-700">Generate a project plan</h3></div>
        <textarea value={prompt} onChange={(e) => setPrompt(e.target.value)} placeholder="e.g. Launch a customer referral program in 6 weeks" rows={2} className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm resize-none mb-2" />
        <button onClick={genPlan} disabled={busy} className="px-3 py-2 bg-violet-600 hover:bg-violet-700 disabled:opacity-50 text-white rounded-lg text-sm font-medium flex items-center gap-1.5">{busy === "plan" ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}Generate plan</button>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <button onClick={summarize} disabled={busy} className="bg-white border border-slate-200 rounded-lg p-4 text-left hover:border-slate-300 disabled:opacity-50"><div className="flex items-center gap-2 mb-1"><TrendingUp size={15} className="text-blue-600" /><span className="text-sm font-medium text-slate-700">Summarize status</span></div><p className="text-xs text-slate-400">Executive briefing of all projects</p></button>
        <button onClick={predict} disabled={busy} className="bg-white border border-slate-200 rounded-lg p-4 text-left hover:border-slate-300 disabled:opacity-50"><div className="flex items-center gap-2 mb-1"><AlertCircle size={15} className="text-amber-600" /><span className="text-sm font-medium text-slate-700">Predict slippage</span></div><p className="text-xs text-slate-400">Risk analysis from current data</p></button>
      </div>
      {(busy === "sum" || busy === "risk") && <div className="bg-white border border-slate-200 rounded-lg p-6 flex items-center justify-center gap-2 text-slate-400"><Loader2 size={16} className="animate-spin" />Thinking…</div>}
      {err && <div className="bg-red-50 border border-red-200 rounded-lg p-3 text-sm text-red-700">{err}</div>}
      {out?.type === "text" && <div className="bg-white border border-slate-200 rounded-lg p-4"><p className="text-sm text-slate-700 whitespace-pre-wrap leading-relaxed">{out.data}</p></div>}
      {out?.type === "plan" && (
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="flex items-center justify-between mb-3"><h4 className="text-sm font-medium text-slate-800">{out.data.project}</h4><button onClick={() => applyPlan(out.data)} className="px-3 py-1.5 bg-green-600 hover:bg-green-700 text-white rounded-lg text-xs font-medium flex items-center gap-1.5"><Plus size={13} />Add as project</button></div>
          <div className="space-y-1.5">{out.data.tasks.map((t, i) => (<div key={i} className="flex items-center gap-2 text-sm py-1.5 border-b border-slate-100 last:border-0"><span className="text-slate-300 text-xs w-5">{i + 1}</span><span className="flex-1 text-slate-700">{t.title}</span><span className={`text-[11px] px-1.5 py-0.5 rounded ${PRIORITIES[t.priority]?.bg} ${PRIORITIES[t.priority]?.t}`}>{t.priority}</span><span className="text-xs text-slate-400 w-12 text-right">{t.estimateDays}d</span></div>))}</div>
        </div>
      )}
    </div>
  );
}

function fmt(v) { return isFinite(v) ? v.toLocaleString(undefined, { maximumFractionDigits: 2 }) : "—"; }
function moneyM(v) { return isFinite(v) ? "$" + Math.round(v).toLocaleString() : "—"; }

function EVMPanel({ projects, evm, setEvm }) {
  const [sel, setSel] = useState(projects[0]?.id || "");
  const [pert, setPert] = useState({ o: "", m: "", p: "" });
  const cur = evm[sel] || { bac: 0, pv: 0, ev: 0, ac: 0 };
  const set = (k, v) => setEvm({ ...evm, [sel]: { ...cur, [k]: num(v) } });
  const { bac, pv, ev, ac } = cur;
  const cv = ev - ac, sv = ev - pv, cpi = ac ? ev / ac : 0, spi = pv ? ev / pv : 0;
  const eac = cpi ? bac / cpi : 0, etc = eac - ac, vac = bac - eac, tcpi = (bac - ac) ? (bac - ev) / (bac - ac) : 0;
  const po = num(pert.o), pm = num(pert.m), pp = num(pert.p);
  const pertE = (po + 4 * pm + pp) / 6, pertSD = (pp - po) / 6;
  const metric = (label, value, good, hint) => (
    <div className="bg-slate-50 rounded-lg p-3"><div className="flex items-center gap-1 text-[11px] text-slate-500">{label}<span title={hint}><Info size={11} className="text-slate-300" /></span></div><p className={`text-lg font-semibold tabular-nums ${good === null ? "text-slate-800" : good ? "text-green-600" : "text-red-600"}`}>{value}</p></div>
  );
  return (
    <div className="space-y-4">
      <div className="bg-white border border-slate-200 rounded-lg p-4">
        <div className="flex items-center justify-between mb-3 flex-wrap gap-2"><h3 className="text-sm font-medium text-slate-700">Earned value — inputs</h3><select value={sel} onChange={(e) => setSel(e.target.value)} className="px-2.5 py-1.5 border border-slate-300 rounded-lg text-sm">{projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">{[["BAC", "bac", "Budget at completion"], ["PV", "pv", "Planned value"], ["EV", "ev", "Earned value"], ["AC", "ac", "Actual cost"]].map(([l, k, h]) => (<div key={k}><label className="text-xs text-slate-500 block mb-1" title={h}>{l}</label><input type="number" value={cur[k] || ""} onChange={(e) => set(k, e.target.value)} placeholder="0" className="w-full px-2.5 py-2 border border-slate-300 rounded-lg text-sm" /></div>))}</div>
      </div>
      <div className="bg-white border border-slate-200 rounded-lg p-4">
        <h3 className="text-sm font-medium text-slate-700 mb-3">EVM results</h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {metric("Cost Variance", moneyM(cv), cv === 0 ? null : cv > 0, "EV − AC")}
          {metric("Schedule Variance", moneyM(sv), sv === 0 ? null : sv > 0, "EV − PV")}
          {metric("CPI", fmt(cpi), cpi === 0 ? null : cpi >= 1, "EV / AC")}
          {metric("SPI", fmt(spi), spi === 0 ? null : spi >= 1, "EV / PV")}
          {metric("EAC", moneyM(eac), null, "BAC / CPI")}
          {metric("ETC", moneyM(etc), null, "EAC − AC")}
          {metric("VAC", moneyM(vac), vac === 0 ? null : vac > 0, "BAC − EAC")}
          {metric("TCPI", fmt(tcpi), tcpi === 0 ? null : tcpi <= 1, "(BAC−EV)/(BAC−AC)")}
        </div>
      </div>
      <div className="bg-white border border-slate-200 rounded-lg p-4">
        <h3 className="text-sm font-medium text-slate-700 mb-3">PERT estimate (three-point)</h3>
        <div className="grid grid-cols-3 gap-3 mb-3">{[["Optimistic", "o"], ["Most likely", "m"], ["Pessimistic", "p"]].map(([l, k]) => (<div key={k}><label className="text-xs text-slate-500 block mb-1">{l}</label><input type="number" value={pert[k]} onChange={(e) => setPert({ ...pert, [k]: e.target.value })} placeholder="0" className="w-full px-2.5 py-2 border border-slate-300 rounded-lg text-sm" /></div>))}</div>
        <div className="grid grid-cols-3 gap-3">{metric("Expected (TE)", fmt(pertE), null, "(O + 4M + P) / 6")}{metric("Std deviation", fmt(pertSD), null, "(P − O) / 6")}{metric("Variance", fmt(pertSD * pertSD), null, "SD²")}</div>
      </div>
    </div>
  );
}

function ChartsPanel({ tasks, projects }) {
  const progData = projects.map((p) => { const pt = tasks.filter((t) => t.projectId === p.id); return { name: p.name, progress: pt.length ? Math.round(pt.reduce((a, t) => a + progressOf(t), 0) / pt.length) : 0, fill: pColor(projects, p.id).chart }; });
  const statusData = COLUMNS.map((c) => ({ name: c, value: tasks.filter((t) => t.status === c).length }));
  const statusColors = { "To Do": "#94a3b8", "In Progress": "#3b82f6", "Done": "#22c55e" };
  const workload = TEAM.map((m) => ({ name: m.name, hours: tasks.filter((t) => t.assignee === m.name && t.status !== "Done").reduce((a, t) => a + (t.hours || 0), 0) }));
  const total = tasks.length, done = tasks.filter((t) => t.status === "Done").length;
  const burndown = []; for (let i = 7; i >= 0; i--) burndown.push({ day: `D${7 - i}`, Ideal: Math.round((total * i) / 7), Remaining: Math.max(0, total - Math.round((done * (7 - i)) / 7)) });
  return (
    <div className="space-y-4">
      <div className="bg-white border border-slate-200 rounded-lg p-4"><h3 className="text-sm font-medium text-slate-700 mb-3">Progress by project</h3>
        <ResponsiveContainer width="100%" height={200}><BarChart data={progData} margin={{ top: 5, right: 10, left: -10, bottom: 5 }}><CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" /><XAxis dataKey="name" tick={{ fontSize: 10 }} /><YAxis domain={[0, 100]} tick={{ fontSize: 10 }} unit="%" /><Tooltip /><Bar dataKey="progress" radius={[4, 4, 0, 0]}>{progData.map((d, i) => <Cell key={i} fill={d.fill} />)}</Bar></BarChart></ResponsiveContainer>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-white border border-slate-200 rounded-lg p-4"><h3 className="text-sm font-medium text-slate-700 mb-3">Status breakdown</h3>
          <ResponsiveContainer width="100%" height={200}><PieChart><Pie data={statusData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={70} label={(e) => e.value > 0 ? `${e.name}: ${e.value}` : ""} labelLine={false}>{statusData.map((s, i) => <Cell key={i} fill={statusColors[s.name]} />)}</Pie><Tooltip /></PieChart></ResponsiveContainer>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-4"><h3 className="text-sm font-medium text-slate-700 mb-3">Workload distribution</h3>
          <ResponsiveContainer width="100%" height={200}><BarChart data={workload} margin={{ top: 5, right: 10, left: -10, bottom: 5 }}><CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" /><XAxis dataKey="name" tick={{ fontSize: 10 }} /><YAxis tick={{ fontSize: 10 }} unit="h" /><Tooltip /><Bar dataKey="hours" fill="#8b5cf6" radius={[4, 4, 0, 0]} /></BarChart></ResponsiveContainer>
        </div>
      </div>
      <div className="bg-white border border-slate-200 rounded-lg p-4"><h3 className="text-sm font-medium text-slate-700 mb-3">Burndown (8-day projection)</h3>
        <ResponsiveContainer width="100%" height={200}><LineChart data={burndown} margin={{ top: 5, right: 10, left: -20, bottom: 5 }}><CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" /><XAxis dataKey="day" tick={{ fontSize: 10 }} /><YAxis tick={{ fontSize: 10 }} allowDecimals={false} /><Tooltip /><Legend wrapperStyle={{ fontSize: 11 }} /><Line type="monotone" dataKey="Ideal" stroke="#cbd5e1" strokeDasharray="5 5" dot={false} /><Line type="monotone" dataKey="Remaining" stroke="#3b82f6" strokeWidth={2} dot={{ r: 3 }} /></LineChart></ResponsiveContainer>
      </div>
    </div>
  );
}

function IntegrationsPanel({ conns, setConns, onImport }) {
  const BACKEND = "http://localhost:4000";
  const OAUTH_IDS = ["msproject", "msplanner", "teams", "mstodo", "gtasks", "gsheets", "basecamp"];
  const SERVICES = [
    { id: "jira", name: "Jira", desc: "Issues & sprints", color: "#2684ff", letter: "J", auth: "OAuth 2.0 / API token", fields: [{ k: "domain", label: "Site URL", ph: "your-team.atlassian.net" }, { k: "email", label: "Account email", ph: "you@company.com" }, { k: "token", label: "API token", ph: "ATATT3xFfGF0…", secret: true }], help: "Create a token at id.atlassian.com → Security → API tokens." },
    { id: "asana", name: "Asana", desc: "Tasks & projects", color: "#f06a6a", letter: "A", auth: "Personal Access Token", fields: [{ k: "token", label: "Personal Access Token", ph: "1/12345…", secret: true }, { k: "workspace", label: "Workspace ID", ph: "Optional" }], help: "Generate a PAT in Asana → Settings → Apps → Developer apps." },
    { id: "msproject", name: "MS Project", desc: "Schedules & Gantt", color: "#31752f", letter: "P", auth: "Microsoft Entra OAuth", fields: [{ k: "tenant", label: "Tenant ID", ph: "00000000-0000-…" }, { k: "client", label: "Client ID", ph: "Application (client) ID" }, { k: "secret", label: "Client secret", ph: "•••••••", secret: true }], help: "Register an app in the Microsoft Entra admin center with Project.Read scope." },
    { id: "msplanner", name: "MS Planner", desc: "Boards & buckets", color: "#0078d4", letter: "Pl", auth: "Microsoft Graph OAuth", fields: [{ k: "tenant", label: "Tenant ID", ph: "00000000-0000-…" }, { k: "client", label: "Client ID", ph: "Application (client) ID" }, { k: "secret", label: "Client secret", ph: "•••••••", secret: true }], help: "Requires Graph API Tasks.ReadWrite and Group.Read.All permissions." },
    { id: "confluence", name: "Confluence", desc: "Docs & pages", color: "#172b4d", letter: "C", auth: "OAuth 2.0 / API token", fields: [{ k: "domain", label: "Site URL", ph: "your-team.atlassian.net" }, { k: "email", label: "Account email", ph: "you@company.com" }, { k: "token", label: "API token", ph: "ATATT3xFfGF0…", secret: true }], help: "Uses the same Atlassian API token as Jira." },
    { id: "notion", name: "Notion", desc: "Pages & databases", color: "#000000", letter: "N", auth: "Internal Integration Token", fields: [{ k: "token", label: "Integration token", ph: "secret_…", secret: true }, { k: "db", label: "Database ID", ph: "32-char ID" }], help: "Create an integration at notion.so/my-integrations, then share the database with it." },
    { id: "trello", name: "Trello", desc: "Boards & cards", color: "#0079bf", letter: "T", auth: "API key & token", fields: [{ k: "key", label: "API key", ph: "Your Trello API key" }, { k: "token", label: "Token", ph: "•••••••", secret: true }], help: "Get your key and token at trello.com/app-key." },
    { id: "monday", name: "Monday.com", desc: "Boards & items", color: "#ff3d57", letter: "M", auth: "API token", fields: [{ k: "token", label: "API v2 token", ph: "eyJhbGci…", secret: true }], help: "Find your token in Monday → Admin → API." },
    { id: "clickup", name: "ClickUp", desc: "Tasks & spaces", color: "#7b68ee", letter: "Cu", auth: "Personal API token", fields: [{ k: "token", label: "API token", ph: "pk_…", secret: true }], help: "Generate a token in ClickUp → Settings → Apps." },
    { id: "smartsheet", name: "Smartsheet", desc: "Sheets & rows", color: "#003d5c", letter: "Sm", auth: "API access token", fields: [{ k: "token", label: "Access token", ph: "•••••••", secret: true }], help: "Create a token in Smartsheet → Personal Settings → API Access." },
    { id: "mstodo", name: "MS To Do", desc: "Tasks & lists", color: "#3b4fe0", letter: "Td", auth: "Microsoft Graph OAuth", fields: [{ k: "tenant", label: "Tenant ID", ph: "00000000-0000-…" }, { k: "client", label: "Client ID", ph: "Application (client) ID" }, { k: "secret", label: "Client secret", ph: "•••••••", secret: true }], help: "Requires Graph API Tasks.ReadWrite permission." },
    { id: "gtasks", name: "Google Tasks", desc: "Tasks & lists", color: "#4285f4", letter: "Gt", auth: "Google OAuth 2.0", fields: [{ k: "client", label: "Client ID", ph: "…apps.googleusercontent.com" }, { k: "secret", label: "Client secret", ph: "•••••••", secret: true }], help: "Create OAuth credentials in Google Cloud Console with the Tasks API enabled." },
    { id: "slack", name: "Slack", desc: "Channels & alerts", color: "#4a154b", letter: "Sl", auth: "OAuth / Bot token", fields: [{ k: "token", label: "Bot token", ph: "xoxb-…", secret: true }, { k: "channel", label: "Default channel", ph: "#project-updates" }], help: "Install a Slack app to your workspace and copy the Bot User OAuth token." },
    { id: "teams", name: "MS Teams", desc: "Channels & alerts", color: "#6264a7", letter: "Tm", auth: "Microsoft Graph OAuth", fields: [{ k: "tenant", label: "Tenant ID", ph: "00000000-0000-…" }, { k: "client", label: "Client ID", ph: "Application (client) ID" }, { k: "secret", label: "Client secret", ph: "•••••••", secret: true }], help: "Register an app with ChannelMessage.Send permission." },
    { id: "github", name: "GitHub", desc: "Issues & PRs", color: "#24292e", letter: "Gh", auth: "Personal Access Token", fields: [{ k: "token", label: "Personal Access Token", ph: "ghp_…", secret: true }, { k: "repo", label: "Repository", ph: "owner/repo" }], help: "Create a fine-grained PAT in GitHub → Settings → Developer settings." },
    { id: "gitlab", name: "GitLab", desc: "Issues & MRs", color: "#fc6d26", letter: "Gl", auth: "Personal Access Token", fields: [{ k: "token", label: "Access token", ph: "glpat-…", secret: true }, { k: "project", label: "Project ID", ph: "Numeric project ID" }], help: "Create a token in GitLab → Preferences → Access Tokens with api scope." },
    { id: "linear", name: "Linear", desc: "Issues & cycles", color: "#5e6ad2", letter: "Li", auth: "API key", fields: [{ k: "key", label: "API key", ph: "lin_api_…", secret: true }], help: "Generate a personal API key in Linear → Settings → API." },
    { id: "basecamp", name: "Basecamp", desc: "To-dos & projects", color: "#1d2d35", letter: "Bc", auth: "OAuth 2.0", fields: [{ k: "account", label: "Account ID", ph: "Numeric account ID" }, { k: "client", label: "Client ID", ph: "App client ID" }, { k: "secret", label: "Client secret", ph: "•••••••", secret: true }], help: "Register an app at launchpad.37signals.com/integrations." },
    { id: "wrike", name: "Wrike", desc: "Tasks & folders", color: "#08cf65", letter: "Wr", auth: "Permanent access token", fields: [{ k: "token", label: "Access token", ph: "•••••••", secret: true }], help: "Create a token in Wrike → Apps & Integrations → API." },
    { id: "airtable", name: "Airtable", desc: "Bases & tables", color: "#fcb400", letter: "At", auth: "Personal Access Token", fields: [{ k: "token", label: "Access token", ph: "pat…", secret: true }, { k: "base", label: "Base ID", ph: "app…" }], help: "Create a token at airtable.com/create/tokens with data scopes." },
    { id: "gsheets", name: "Google Sheets", desc: "Sheets & ranges", color: "#0f9d58", letter: "Gs", auth: "Google OAuth 2.0", fields: [{ k: "client", label: "Client ID", ph: "…apps.googleusercontent.com" }, { k: "secret", label: "Client secret", ph: "•••••••", secret: true }, { k: "sheet", label: "Spreadsheet ID", ph: "Optional" }], help: "Create OAuth credentials in Google Cloud Console with the Sheets API enabled." },
    { id: "fridayreport", name: "FridayReport.AI", desc: "Portfolios & projects", color: "#f97316", letter: "Fr", auth: "API key", fields: [{ k: "key", label: "API key", ph: "fr_live_…", secret: true }, { k: "workspace", label: "Workspace ID", ph: "Optional" }], help: "Find your API key in FridayReport.AI → Settings → API access." },
  ];
  const [modal, setModal] = useState(null);
  const [form, setForm] = useState({});
  const [connecting, setConnecting] = useState(false);
  const [note, setNote] = useState("");
  const open = (s) => { setForm({}); setNote(""); setModal(s); };
  const submit = async () => {
    setConnecting(true); setNote("");
    if (OAUTH_IDS.includes(modal.id)) {
      // OAuth services: hand off to the backend's auth flow.
      const url = `${BACKEND}/auth/${modal.id}`;
      setNote(`Redirecting to ${modal.name} sign-in… If nothing happens, the backend isn't running.`);
      setTimeout(() => { try { window.location.href = url; } catch { setConnecting(false); } }, 600);
      return;
    }
    // Token services: call the backend, import normalized projects.
    try {
      const r = await fetch(`${BACKEND}/api/${modal.id}/projects`);
      const data = await r.json();
      if (!r.ok) throw new Error(data.error || `HTTP ${r.status}`);
      const count = onImport ? onImport(data.projects || []) : 0;
      setConns((c) => ({ ...c, [modal.id]: { since: new Date().toLocaleDateString(), imported: count } }));
      setConnecting(false); setModal(null);
    } catch (e) {
      // Backend unreachable — keep the prototype usable, mark connected without import.
      setNote(`Couldn't reach the backend (${e.message}). Marked as connected for demo, but no projects were imported. Start the connector server to import live data.`);
      setConns((c) => ({ ...c, [modal.id]: { since: new Date().toLocaleDateString(), imported: 0 } }));
      setConnecting(false);
      setTimeout(() => setModal(null), 2200);
    }
  };
  const valid = modal && modal.fields.filter((f) => !f.ph.startsWith("Optional")).every((f) => (form[f.k] || "").trim());
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {SERVICES.map((s) => { const on = !!conns[s.id];
          return (
            <div key={s.id} className="bg-white border border-slate-200 rounded-lg p-4 flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg flex items-center justify-center text-white font-bold shrink-0" style={{ backgroundColor: s.color }}>{s.letter}</div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-slate-800">{s.name}</p>
                <p className="text-xs text-slate-400">{on ? `Connected · ${conns[s.id].since}${conns[s.id].imported ? ` · ${conns[s.id].imported} imported` : ""}` : s.desc}</p>
              </div>
              {on && <span className="w-2 h-2 rounded-full bg-green-500 shrink-0" />}
              <button onClick={() => on ? setConns((c) => ({ ...c, [s.id]: null })) : open(s)} className={`px-3 py-1.5 rounded-lg text-sm font-medium shrink-0 ${on ? "border border-slate-300 text-slate-600 hover:bg-slate-50" : "bg-blue-600 text-white hover:bg-blue-700"}`}>{on ? "Disconnect" : "Connect"}</button>
            </div>
          ); })}
      </div>
      <p className="text-xs text-slate-400 flex items-center gap-1.5"><Info size={12} />Token connectors call your backend at localhost:4000 to import projects; OAuth connectors redirect to sign-in. Without the backend running, connecting still works for demo but imports nothing.</p>

      {modal && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4" onClick={() => !connecting && setModal(null)}>
          <div className="bg-white rounded-xl w-full max-w-md p-5" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center gap-3 mb-4">
              <div className="w-9 h-9 rounded-lg flex items-center justify-center text-white font-bold" style={{ backgroundColor: modal.color }}>{modal.letter}</div>
              <div className="flex-1"><h3 className="font-medium text-slate-800">Connect {modal.name}</h3><p className="text-xs text-slate-400">{modal.auth}</p></div>
              <button onClick={() => !connecting && setModal(null)}><X size={18} className="text-slate-400" /></button>
            </div>
            <div className="space-y-3">
              {modal.fields.map((f) => (
                <div key={f.k}>
                  <label className="text-xs text-slate-500 block mb-1">{f.label}</label>
                  <input type={f.secret ? "password" : "text"} value={form[f.k] || ""} onChange={(e) => setForm({ ...form, [f.k]: e.target.value })} placeholder={f.ph} className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-200" />
                </div>
              ))}
            </div>
            <p className="text-xs text-slate-400 mt-3 flex items-start gap-1.5"><Info size={12} className="mt-0.5 shrink-0" />{modal.help}</p>
            {note && <p className="text-xs text-amber-600 mt-2 flex items-start gap-1.5"><AlertCircle size={12} className="mt-0.5 shrink-0" />{note}</p>}
            <div className="flex gap-2 mt-5">
              <button onClick={() => setModal(null)} disabled={connecting} className="flex-1 py-2 border border-slate-300 rounded-lg text-sm text-slate-600 disabled:opacity-50">Cancel</button>
              <button onClick={submit} disabled={!valid || connecting} className="flex-1 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded-lg text-sm font-medium flex items-center justify-center gap-1.5">{connecting ? <><Loader2 size={14} className="animate-spin" />Authorizing…</> : "Authorize & connect"}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function OKRPanel({ okrs, setOkrs, projects }) {
  return (
    <div className="space-y-4">
      {okrs.map((o) => { const avg = Math.round(o.krs.reduce((a, k) => a + k.progress, 0) / (o.krs.length || 1));
        return (<div key={o.id} className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="flex items-start gap-2 mb-3"><Target size={16} className="text-violet-600 mt-0.5 shrink-0" /><div className="flex-1"><p className="text-sm font-medium text-slate-800">{o.objective}</p><div className="flex items-center gap-2 mt-1.5"><div className="flex-1"><Bar2 value={avg} color="#8b5cf6" /></div><span className="text-xs text-slate-500 tabular-nums">{avg}%</span></div></div></div>
          <div className="space-y-2 pl-6">{o.krs.map((k) => { const proj = projects.find((p) => p.id === k.projectId); return (<div key={k.id} className="flex items-center gap-2"><Flag size={11} className="text-slate-300 shrink-0" /><span className="text-xs text-slate-600 flex-1">{k.text}</span>{proj && <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-500 flex items-center gap-1"><Link2 size={9} />{proj.name}</span>}<div className="w-16"><Bar2 value={k.progress} color="#14b8a6" /></div><span className="text-[11px] text-slate-400 w-8 text-right tabular-nums">{k.progress}%</span></div>); })}</div>
        </div>); })}
    </div>
  );
}

function GanttView({ tasks, projects }) {
  const sorted = [...tasks].filter((t) => t.start && t.dueDate).sort((a, b) => new Date(a.start) - new Date(b.start));
  if (!sorted.length) return <div className="bg-white border border-slate-200 rounded-lg p-8 text-center text-slate-400">No scheduled tasks</div>;
  const min = new Date(Math.min(...sorted.map((t) => new Date(t.start))));
  const max = new Date(Math.max(...sorted.map((t) => new Date(t.dueDate))));
  const span = Math.max(1, Math.round((max - min) / 86400000));
  return (
    <div className="bg-white border border-slate-200 rounded-lg p-4 overflow-x-auto">
      <div className="min-w-[600px] space-y-2">
        <div className="flex text-[10px] text-slate-400 mb-1"><div className="w-40 shrink-0" /><div className="flex-1 flex justify-between"><span>{min.toLocaleDateString(undefined, { month: "short", day: "numeric" })}</span><span>{max.toLocaleDateString(undefined, { month: "short", day: "numeric" })}</span></div></div>
        {sorted.map((t) => { const c = pColor(projects, t.projectId); const off = Math.round((new Date(t.start) - min) / 86400000); const len = Math.max(1, Math.round((new Date(t.dueDate) - new Date(t.start)) / 86400000));
          return (<div key={t.id} className="flex items-center"><div className="w-40 shrink-0 text-xs text-slate-600 truncate pr-2">{t.title}</div><div className="flex-1 relative h-6 bg-slate-50 rounded"><div className="absolute h-5 top-0.5 rounded flex items-center px-1.5 text-[10px] text-white font-medium overflow-hidden" style={{ left: `${(off / span) * 100}%`, width: `${(len / span) * 100}%`, backgroundColor: c.chart, minWidth: "24px" }}>{progressOf(t)}%</div></div></div>); })}
      </div>
    </div>
  );
}

function CalendarView({ tasks, projects, onEdit }) {
  const [cursor, setCursor] = useState(today());
  const y = cursor.getFullYear(), m = cursor.getMonth();
  const first = new Date(y, m, 1).getDay(); const days = new Date(y, m + 1, 0).getDate();
  const cells = []; for (let i = 0; i < first; i++) cells.push(null); for (let d = 1; d <= days; d++) cells.push(d);
  return (
    <div className="bg-white border border-slate-200 rounded-lg p-4">
      <div className="flex items-center justify-between mb-3"><button onClick={() => setCursor(new Date(y, m - 1, 1))} className="text-slate-400 hover:text-slate-600 px-2">‹</button><h3 className="text-sm font-medium text-slate-700">{cursor.toLocaleDateString(undefined, { month: "long", year: "numeric" })}</h3><button onClick={() => setCursor(new Date(y, m + 1, 1))} className="text-slate-400 hover:text-slate-600 px-2">›</button></div>
      <div className="grid grid-cols-7 gap-1 text-center text-[10px] text-slate-400 mb-1">{["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((d) => <div key={d}>{d}</div>)}</div>
      <div className="grid grid-cols-7 gap-1">{cells.map((d, i) => { if (!d) return <div key={i} />; const ds = iso(new Date(y, m, d)); const due = tasks.filter((t) => t.dueDate === ds);
        return (<div key={i} className="min-h-[56px] border border-slate-100 rounded p-1"><span className="text-[10px] text-slate-400">{d}</span><div className="space-y-0.5 mt-0.5">{due.slice(0, 2).map((t) => { const c = pColor(projects, t.projectId); return <button key={t.id} onClick={() => onEdit(t)} className="block w-full text-left text-[9px] px-1 py-0.5 rounded truncate text-white" style={{ backgroundColor: c.chart }}>{t.title}</button>; })}{due.length > 2 && <span className="text-[9px] text-slate-400">+{due.length - 2}</span>}</div></div>); })}</div>
    </div>
  );
}

export default function App() {
  const [tasks, setTasks] = useState(null);
  const [projects, setProjects] = useState(null);
  const [okrs, setOkrs] = useState(null);
  const [evm, setEvm] = useState(null);
  const [conns, setConns] = useState(null);
  const [view, setView] = useState("exec");
  const [modal, setModal] = useState(null);
  const [filter, setFilter] = useState("All");
  const [dragId, setDragId] = useState(null);

  useEffect(() => { (async () => {
    const load = async (k, fb) => { try { const r = await window.storage.get(k); return r ? JSON.parse(r.value) : fb; } catch { return fb; } };
    setTasks(await load("pm2-tasks", seedTasks)); setProjects(await load("pm2-projects", seedProjects)); setOkrs(await load("pm2-okrs", seedOKRs)); setEvm(await load("pm2-evm", seedEVM)); setConns(await load("pm2-conns", {}));
  })(); }, []);
  useEffect(() => { if (tasks) window.storage.set("pm2-tasks", JSON.stringify(tasks)).catch(() => {}); }, [tasks]);
  useEffect(() => { if (projects) window.storage.set("pm2-projects", JSON.stringify(projects)).catch(() => {}); }, [projects]);
  useEffect(() => { if (okrs) window.storage.set("pm2-okrs", JSON.stringify(okrs)).catch(() => {}); }, [okrs]);
  useEffect(() => { if (evm) window.storage.set("pm2-evm", JSON.stringify(evm)).catch(() => {}); }, [evm]);
  useEffect(() => { if (conns) window.storage.set("pm2-conns", JSON.stringify(conns)).catch(() => {}); }, [conns]);

  if (!tasks || !projects || !okrs || !evm || !conns) return <div className="p-8 text-center text-slate-400">Loading…</div>;

  const visible = filter === "All" ? tasks : tasks.filter((t) => t.projectId === filter);
  const saveTask = (f) => { setTasks((p) => p.find((t) => t.id === f.id) ? p.map((t) => t.id === f.id ? f : t) : [...p, { ...f, id: uid() }]); setModal(null); };
  const delTask = (id) => setTasks((p) => p.filter((t) => t.id !== id));
  const toggleSub = (tid, sid) => setTasks((p) => p.map((t) => t.id === tid ? { ...t, subtasks: t.subtasks.map((s) => s.id === sid ? { ...s, done: !s.done } : s) } : t));
  const moveTask = (id, s) => setTasks((p) => p.map((t) => t.id === id ? { ...t, status: s } : t));
  const pName = (id) => projects.find((p) => p.id === id)?.name || "—";

  // Import normalized projects from a connector backend into app state.
  const importProjects = (incoming) => {
    if (!Array.isArray(incoming) || !incoming.length) return 0;
    const existing = new Set(projects.map((p) => p.id));
    const fresh = incoming.filter((p) => !existing.has(p.id)).map((p) => ({
      id: p.id || uid(),
      name: p.name || "Imported project",
      health: p.status === "Done" ? "green" : p.status === "In Progress" ? "yellow" : "green",
      budget: 0, actual: 0, lead: "—", source: p.source,
    }));
    if (fresh.length) setProjects((prev) => [...prev, ...fresh]);
    return fresh.length;
  };

  const TABS = [["exec", "Executive", BarChart3], ["charts", "Charts", TrendingUp], ["ai", "AI", Sparkles], ["okr", "OKRs", Target], ["evm", "PMP", Calculator], ["board", "Board", LayoutGrid], ["gantt", "Gantt", GanttChartSquare], ["cal", "Calendar", CalIcon], ["list", "List", List], ["table", "Table", Table2], ["integrations", "Integrations", Link2]];
  const hasBar = ["board", "list", "table"].includes(view);

  return (
    <div className="bg-slate-50 min-h-screen p-4" style={{ fontFamily: "ui-sans-serif, system-ui, sans-serif" }}>
      <div className="max-w-5xl mx-auto">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <h1 className="text-xl font-semibold text-slate-800">PM Platform</h1>
          <button onClick={() => setModal({})} className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium flex items-center gap-1.5"><Plus size={15} />Add task</button>
        </div>
        <div className="flex gap-1 mb-4 bg-white border border-slate-200 rounded-lg p-0.5 overflow-x-auto">
          {TABS.map(([id, label, Icon]) => <button key={id} onClick={() => setView(id)} className={`px-3 py-1.5 rounded-md text-sm flex items-center gap-1.5 whitespace-nowrap ${view === id ? "bg-slate-800 text-white" : "text-slate-600 hover:bg-slate-50"}`}><Icon size={14} />{label}</button>)}
        </div>

        {hasBar && (
          <div className="flex items-center gap-2 mb-4 flex-wrap">
            <Filter size={14} className="text-slate-400" />
            <button onClick={() => setFilter("All")} className={`px-2.5 py-1 rounded-md text-xs ${filter === "All" ? "bg-slate-800 text-white" : "bg-white border border-slate-200 text-slate-600"}`}>All</button>
            {projects.map((p) => { const c = pColor(projects, p.id); return <button key={p.id} onClick={() => setFilter(p.id)} className={`px-2.5 py-1 rounded-md text-xs flex items-center gap-1.5 ${filter === p.id ? "bg-slate-800 text-white" : "bg-white border border-slate-200 text-slate-600"}`}><span className="w-2 h-2 rounded-full" style={{ backgroundColor: c.dot }} />{p.name}</button>; })}
          </div>
        )}

        {view === "exec" && <ExecDashboard projects={projects} tasks={tasks} />}
        {view === "charts" && <ChartsPanel tasks={tasks} projects={projects} />}
        {view === "evm" && <EVMPanel projects={projects} evm={evm} setEvm={setEvm} />}
        {view === "ai" && <AIPanel projects={projects} tasks={tasks} setTasks={setTasks} setProjects={setProjects} />}
        {view === "okr" && <OKRPanel okrs={okrs} setOkrs={setOkrs} projects={projects} />}
        {view === "integrations" && <IntegrationsPanel conns={conns} setConns={setConns} onImport={importProjects} />}
        {view === "gantt" && <GanttView tasks={visible} projects={projects} />}
        {view === "cal" && <CalendarView tasks={visible} projects={projects} onEdit={setModal} />}

        {view === "board" && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {COLUMNS.map((col) => (
              <div key={col} onDragOver={(e) => e.preventDefault()} onDrop={() => { if (dragId) moveTask(dragId, col); setDragId(null); }} className={`rounded-lg border-2 border-dashed p-2.5 min-h-[120px] ${COLUMN_COLORS[col]}`}>
                <div className="flex items-center justify-between mb-2 px-1"><span className="text-xs font-semibold text-slate-600 uppercase">{col}</span><span className="text-xs text-slate-400">{visible.filter((t) => t.status === col).length}</span></div>
                <div className="space-y-2">{visible.filter((t) => t.status === col).map((t) => { const c = pColor(projects, t.projectId); const meta = dueMeta(t.dueDate); const pr = PRIORITIES[t.priority];
                  return (<div key={t.id} draggable onDragStart={() => setDragId(t.id)} className="bg-white border border-slate-200 rounded-lg p-3 shadow-sm hover:shadow-md cursor-grab" style={{ borderLeft: `3px solid ${c.dot}` }}>
                    <div className="flex items-start justify-between gap-2"><p className="font-medium text-sm text-slate-800 leading-snug">{t.title}</p><div className="flex gap-1 shrink-0"><button onClick={() => setModal(t)} className="text-slate-400 hover:text-blue-600"><Edit2 size={13} /></button><button onClick={() => delTask(t.id)} className="text-slate-400 hover:text-red-600"><Trash2 size={13} /></button></div></div>
                    <div className="flex flex-wrap items-center gap-1.5 mt-2"><span className={`text-[10px] px-1.5 py-0.5 rounded ${c.bg} ${c.text}`}>{pName(t.projectId)}</span><span className={`text-[10px] px-1.5 py-0.5 rounded ${pr.bg} ${pr.t}`}>{t.priority}</span>{t.assignee && <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 flex items-center gap-1"><User size={9} />{t.assignee}</span>}{meta && <span className={`text-[10px] px-1.5 py-0.5 rounded flex items-center gap-1 ${meta.cls}`}><meta.icon size={9} />{meta.label}</span>}</div>
                    <div className="mt-2 flex items-center gap-2"><Bar2 value={progressOf(t)} color={c.chart} /><span className="text-[10px] text-slate-400 w-7 text-right">{progressOf(t)}%</span></div>
                    {(t.comments?.length > 0 || t.deps?.length > 0) && <div className="flex gap-3 mt-2 text-[10px] text-slate-400">{t.deps?.length > 0 && <span className="flex items-center gap-1"><Link2 size={10} />{t.deps.length}</span>}{t.comments?.length > 0 && <span>{t.comments.length} 💬</span>}</div>}
                  </div>); })}</div>
              </div>
            ))}
          </div>
        )}

        {view === "list" && (
          <div className="space-y-2">{visible.map((t) => { const c = pColor(projects, t.projectId); const meta = dueMeta(t.dueDate); const pr = PRIORITIES[t.priority];
            return (<div key={t.id} className="bg-white border border-slate-200 rounded-lg p-3 flex items-center gap-3" style={{ borderLeft: `3px solid ${c.dot}` }}>
              <div className="flex-1 min-w-0"><p className="font-medium text-sm text-slate-800 truncate">{t.title}</p><div className="flex gap-1.5 mt-1"><span className={`text-[10px] px-1.5 py-0.5 rounded ${c.bg} ${c.text}`}>{pName(t.projectId)}</span><span className={`text-[10px] px-1.5 py-0.5 rounded ${pr.bg} ${pr.t}`}>{t.priority}</span></div></div>
              {t.assignee && <span className="text-xs text-slate-500 shrink-0">{t.assignee}</span>}
              {meta && <span className={`text-[10px] px-1.5 py-0.5 rounded shrink-0 ${meta.cls}`}>{meta.label}</span>}
              <div className="w-20 shrink-0"><Bar2 value={progressOf(t)} color={c.chart} /></div>
              <div className="flex gap-1 shrink-0"><button onClick={() => setModal(t)} className="text-slate-400 hover:text-blue-600"><Edit2 size={14} /></button><button onClick={() => delTask(t.id)} className="text-slate-400 hover:text-red-600"><Trash2 size={14} /></button></div>
            </div>); })}{!visible.length && <div className="text-center text-slate-400 py-8">No tasks</div>}</div>
        )}

        {view === "table" && (
          <div className="bg-white border border-slate-200 rounded-lg overflow-x-auto">
            <table className="w-full text-sm" style={{ minWidth: "640px" }}>
              <thead className="bg-slate-50 border-b border-slate-200"><tr className="text-left text-xs text-slate-500">{["Task", "Project", "Owner", "Priority", "Status", "Due", "Hours", "Progress", ""].map((h) => <th key={h} className="px-3 py-2 font-medium">{h}</th>)}</tr></thead>
              <tbody>{visible.map((t) => { const c = pColor(projects, t.projectId); const meta = dueMeta(t.dueDate); const pr = PRIORITIES[t.priority];
                return (<tr key={t.id} className="border-b border-slate-100 hover:bg-slate-50">
                  <td className="px-3 py-2.5 font-medium text-slate-800">{t.title}</td>
                  <td className="px-3 py-2.5"><span className={`text-[10px] px-1.5 py-0.5 rounded ${c.bg} ${c.text}`}>{pName(t.projectId)}</span></td>
                  <td className="px-3 py-2.5 text-slate-600">{t.assignee || "—"}</td>
                  <td className="px-3 py-2.5"><span className={`text-[10px] px-1.5 py-0.5 rounded ${pr.bg} ${pr.t}`}>{t.priority}</span></td>
                  <td className="px-3 py-2.5"><span className={`text-[10px] px-1.5 py-0.5 rounded ${t.status === "Done" ? "bg-green-50 text-green-700" : t.status === "In Progress" ? "bg-blue-50 text-blue-700" : "bg-slate-100 text-slate-600"}`}>{t.status}</span></td>
                  <td className="px-3 py-2.5">{meta ? <span className={`text-[10px] px-1.5 py-0.5 rounded ${meta.cls}`}>{meta.label}</span> : "—"}</td>
                  <td className="px-3 py-2.5 text-slate-500 tabular-nums">{t.hours || 0}h</td>
                  <td className="px-3 py-2.5"><div className="flex items-center gap-1.5 w-24"><Bar2 value={progressOf(t)} color={c.chart} /><span className="text-[10px] text-slate-400 w-7 text-right">{progressOf(t)}%</span></div></td>
                  <td className="px-3 py-2.5"><div className="flex gap-1"><button onClick={() => setModal(t)} className="text-slate-400 hover:text-blue-600"><Edit2 size={13} /></button><button onClick={() => delTask(t.id)} className="text-slate-400 hover:text-red-600"><Trash2 size={13} /></button></div></td>
                </tr>); })}{!visible.length && <tr><td colSpan={9} className="px-3 py-8 text-center text-slate-400">No tasks</td></tr>}</tbody>
            </table>
          </div>
        )}
      </div>
      {modal !== null && <TaskModal task={modal.id ? modal : null} onSave={saveTask} onClose={() => setModal(null)} projects={projects} tasks={tasks} />}
    </div>
  );
}