import { useEffect, useState } from "react";
import type { FormEvent } from "react";
type EventOption = { _id: string; name: string; status: string };
type Member = { _id: string; name: string; role: string };
type IncidentCase = { _id: string; title: string; category: string; severity: string; status: string; description: string; immediateAction?: string; reportedBy: string | { _id: string; name: string }; assignedTo?: string | { _id: string; name: string }; observedAt: string };
const api = async <T,>(path: string, token: string, options: RequestInit = {}): Promise<T> => {
  const response = await fetch("/api/v1" + path, { ...options, headers: { "Content-Type": "application/json", Authorization: "Bearer " + token, ...options.headers } });
  const body = await response.json() as T & { error?: { message: string } };
  if (!response.ok) throw new Error(body.error?.message || "Request failed");
  return body;
};
export default function IncidentCaseWorkspace({ token, events }: { token: string; events: EventOption[] }) {
  const [eventId, setEventId] = useState("");
  const [cases, setCases] = useState<IncidentCase[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ category: "safety", severity: "medium", title: "", description: "", observedAt: "", immediateAction: "" });
  const [assignees, setAssignees] = useState<Record<string, string>>({});
  const [actions, setActions] = useState<Record<string, string>>({});
  const [rationales, setRationales] = useState<Record<string, string>>({});
  const load = async (id: string) => {
    if (!id) return;
    const [result] = await Promise.all([api<{ data: IncidentCase[] }>("/events/" + id + "/incident-cases?page=1&pageSize=50", token)]);
    setCases(result.data);
  };
  useEffect(() => { api<{ data: Member[] }>("/members", token).then(x => setMembers(x.data)).catch(e => setError(e.message)); }, [token]);
  useEffect(() => { if (eventId) load(eventId).catch(e => setError(e.message)); else setCases([]); }, [eventId, token]);
  const run = async (action: () => Promise<unknown>) => { setBusy(true); setError(""); try { await action(); await load(eventId); } catch (e) { setError(e instanceof Error ? e.message : "Incident operation failed"); } finally { setBusy(false); } };
  const report = (e: FormEvent) => { e.preventDefault(); void run(async () => { await api("/events/" + eventId + "/incident-cases", token, { method: "POST", body: JSON.stringify({ ...form, observedAt: new Date(form.observedAt).toISOString() }) }); setForm({ category: "safety", severity: "medium", title: "", description: "", observedAt: "", immediateAction: "" }); }); };
  const act = (path: string, body: object) => void run(() => api(path, token, { method: path.endsWith("/review-request") ? "POST" : "PATCH", body: JSON.stringify(body) }));
  const person = (v: IncidentCase["assignedTo"] | IncidentCase["reportedBy"]) => typeof v === "object" && v ? v.name : "Member";
  return <section className="delivery-workspace incident-case-workspace">
    <div className="delivery-heading"><div><p className="eyebrow">07 / INCIDENT ASSURANCE</p><h2>Incident response & independent closeout</h2><p className="muted">Track event incidents through accountable action and a separate resolution review.</p></div>
      <label>Choose event<select value={eventId} onChange={e => setEventId(e.target.value)}><option value="">Select an event</option>{events.map(e => <option key={e._id} value={e._id}>{e.name} · {e.status}</option>)}</select></label>
    </div>
    {error && <p className="error banner">{error}</p>}
    {eventId && <div className="delivery-grid">
      <article className="panel"><p className="eyebrow">07A / REGISTER</p><h3>Report an incident</h3><form className="compact-form" onSubmit={report}>
        <label>Title<input required minLength={3} maxLength={180} value={form.title} onChange={e => setForm({ ...form, title: e.target.value })}/></label>
        <div className="form-row"><label>Category<select value={form.category} onChange={e => setForm({ ...form, category: e.target.value })}>{["safety","security","facility","medical_assistance","crowd","equipment","other"].map(x => <option key={x} value={x}>{x.replace("_"," ")}</option>)}</select></label><label>Severity<select value={form.severity} onChange={e => setForm({ ...form, severity: e.target.value })}>{["low","medium","high","critical"].map(x => <option key={x}>{x}</option>)}</select></label></div>
        <label>Observed at<input required type="datetime-local" value={form.observedAt} onChange={e => setForm({ ...form, observedAt: e.target.value })}/></label>
        <label>Description<textarea required minLength={8} maxLength={3000} value={form.description} onChange={e => setForm({ ...form, description: e.target.value })}/></label>
        <label>Immediate action taken (if any)<textarea maxLength={2000} value={form.immediateAction} onChange={e => setForm({ ...form, immediateAction: e.target.value })}/></label>
        <button disabled={busy}>Register incident</button>
      </form><p className="empty">Evidence is stored as secure reference metadata only; no file upload is provided here.</p></article>
      <article className="panel"><p className="eyebrow">07B / REVIEW QUEUE</p><h3>Incident cases · {cases.length}</h3><div className="record-list">{cases.map(item => <div className="record" key={item._id}><div><strong>{item.title}</strong><small>{item.category} · {item.severity} · reported by {person(item.reportedBy)}</small><span className={"status " + item.status}>{item.status.replace("_"," ")}</span>{item.assignedTo && <small>Owner: {person(item.assignedTo)}</small>}</div><div className="compact-form incident-actions">
        {["reported","reopened"].includes(item.status) && <><select aria-label="Assignee" value={assignees[item._id] || ""} onChange={e => setAssignees({ ...assignees, [item._id]: e.target.value })}><option value="">Assign owner</option>{members.map(m => <option key={m._id} value={m._id}>{m.name} · {m.role}</option>)}</select><button className="mini-button" disabled={busy || !assignees[item._id]} onClick={() => act("/incident-cases/" + item._id + "/assign", { assignedTo: assignees[item._id] })}>Assign</button></>}
        {item.status === "assigned" && <><input aria-label="Action taken" placeholder="Document action" value={actions[item._id] || ""} onChange={e => setActions({ ...actions, [item._id]: e.target.value })}/><button className="mini-button" disabled={busy || (actions[item._id] || "").trim().length < 5} onClick={() => act("/incident-cases/" + item._id + "/action", { immediateAction: actions[item._id] })}>Record action</button></>}
        {item.status === "action_recorded" && <button className="mini-button" disabled={busy} onClick={() => act("/incident-cases/" + item._id + "/review-request", {})}>Request review</button>}
        {item.status === "review_pending" && <><input aria-label="Review rationale" placeholder="Review rationale (8+ chars)" value={rationales[item._id] || ""} onChange={e => setRationales({ ...rationales, [item._id]: e.target.value })}/><button className="mini-button" disabled={busy || (rationales[item._id] || "").trim().length < 8} onClick={() => act("/incident-cases/" + item._id + "/decision", { decision: "approve", rationale: rationales[item._id] })}>Approve</button><button className="mini-button secondary" disabled={busy || (rationales[item._id] || "").trim().length < 8} onClick={() => act("/incident-cases/" + item._id + "/decision", { decision: "rework", rationale: rationales[item._id] })}>Return for rework</button></>}
      </div></div>)}{cases.length === 0 && <p className="empty">No incident cases have been reported for this event.</p>}</div></article>
    </div>}
  </section>;
}
