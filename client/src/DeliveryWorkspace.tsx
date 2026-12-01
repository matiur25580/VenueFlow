import { useEffect, useState } from "react";
import type { FormEvent } from "react";

type EventOption = { _id: string; name: string; status: string; startsAt: string };
type Member = { _id: string; name: string; email: string; role: string };
type RunSheet = { eventBrief: string; venueNotes: string; emergencyContact: string; timeline: Array<{ at: string; activity: string; location: string; ownerId?: Member | string; status: string }> };
type Crew = { _id: string; duty: string; shiftStartsAt: string; shiftEndsAt: string; status: string; userId: Member | string };
type Task = { _id: string; title: string; description: string; priority: string; dueAt: string; status: string; assignedTo?: Member | string };
type Incident = { _id: string; title: string; description: string; severity: string; status: string; assignedTo?: Member | string };
type Closeout = { summary: string; submittedAt: string; checklist: Array<{ key: string; label: string; complete: boolean }> };

const api = async <T,>(path: string, token: string, options: RequestInit = {}): Promise<T> => {
  const response = await fetch("/api/v1" + path, {
    ...options,
    headers: { "Content-Type": "application/json", Authorization: "Bearer " + token, ...options.headers }
  });
  const body = await response.json() as T & { error?: { message: string } };
  if (!response.ok) throw new Error(body.error?.message || "Request failed");
  return body;
};
const memberName = (value?: Member | string) => typeof value === "object" && value ? value.name : "Unassigned";
const iso = (value: string) => value ? new Date(value).toISOString() : "";

export default function DeliveryWorkspace({ token, events }: { token: string; events: EventOption[] }) {
  const [eventId, setEventId] = useState("");
  const [members, setMembers] = useState<Member[]>([]);
  const [runSheet, setRunSheet] = useState<RunSheet | null>(null);
  const [crew, setCrew] = useState<Crew[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [closeout, setCloseout] = useState<Closeout | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [brief, setBrief] = useState("");
  const [venueNotes, setVenueNotes] = useState("");
  const [emergencyContact, setEmergencyContact] = useState("");
  const [timelineAt, setTimelineAt] = useState("");
  const [timelineActivity, setTimelineActivity] = useState("");
  const [timelineLocation, setTimelineLocation] = useState("");
  const [timelineOwner, setTimelineOwner] = useState("");
  const [crewForm, setCrewForm] = useState({ userId: "", duty: "", starts: "", ends: "" });
  const [taskForm, setTaskForm] = useState({ title: "", description: "", priority: "normal", dueAt: "", assignedTo: "" });
  const [incidentForm, setIncidentForm] = useState({ title: "", description: "", severity: "medium" });
  const [taskCompletionNotes, setTaskCompletionNotes] = useState<Record<string,string>>({});
  const [incidentResolutionNotes, setIncidentResolutionNotes] = useState<Record<string,string>>({});
  const [closeoutSummary, setCloseoutSummary] = useState("");
  const [checks, setChecks] = useState([
    { key: "venue", label: "Venue returned to agreed condition", complete: false },
    { key: "equipment", label: "Equipment and hired assets reconciled", complete: false },
    { key: "finance", label: "Supplier and cost records handed over", complete: false },
    { key: "safety", label: "Safety and incident records reviewed", complete: false },
    { key: "client", label: "Client handover and feedback captured", complete: false }
  ]);

  const load = async (id: string) => {
    if (!id) return;
    const [sheet, crewResult, taskResult, incidentResult, closeoutResult] = await Promise.all([
      api<{ data: RunSheet }>("/events/" + id + "/run-sheet", token).catch(() => null),
      api<{ data: Crew[] }>("/events/" + id + "/crew", token),
      api<{ data: Task[] }>("/events/" + id + "/tasks", token),
      api<{ data: Incident[] }>("/events/" + id + "/incidents", token),
      api<{ data: Closeout }>("/events/" + id + "/closeout", token).catch(() => null)
    ]);
    setRunSheet(sheet?.data || null);
    setBrief(sheet?.data.eventBrief || "");
    setVenueNotes(sheet?.data.venueNotes || "");
    setEmergencyContact(sheet?.data.emergencyContact || "");
    setCrew(crewResult.data);
    setTasks(taskResult.data);
    setIncidents(incidentResult.data);
    setCloseout(closeoutResult?.data || null);
  };
  useEffect(() => {
    api<{ data: Member[] }>("/members", token).then(result => setMembers(result.data)).catch(e => setError(e.message));
  }, [token]);
  useEffect(() => {
    if (eventId) load(eventId).catch(e => setError(e.message));
    else { setRunSheet(null); setCrew([]); setTasks([]); setIncidents([]); setCloseout(null); }
  }, [eventId, token]);

  const submit = async (e: FormEvent, action: () => Promise<unknown>) => {
    e.preventDefault(); setError(""); setBusy(true);
    try { await action(); if (eventId) await load(eventId); }
    catch (e) { setError(e instanceof Error ? e.message : "Unable to save event delivery update"); }
    finally { setBusy(false); }
  };
  const saveRunSheet = (e: FormEvent) => submit(e, async () => {
    const timeline = runSheet?.timeline || [];
    const next = timelineAt && timelineActivity.trim()
      ? [...timeline, { at: iso(timelineAt), activity: timelineActivity, location: timelineLocation, ownerId: timelineOwner || undefined, status: "planned" }]
      : timeline;
    await api("/events/" + eventId + "/run-sheet", token, { method: "PUT", body: JSON.stringify({ eventBrief: brief, venueNotes, emergencyContact, timeline: next }) });
    setTimelineAt(""); setTimelineActivity(""); setTimelineLocation(""); setTimelineOwner("");
  });
  const addCrew = (e: FormEvent) => submit(e, async () => {
    await api("/events/" + eventId + "/crew", token, { method: "POST", body: JSON.stringify({ userId: crewForm.userId, duty: crewForm.duty, shiftStartsAt: iso(crewForm.starts), shiftEndsAt: iso(crewForm.ends) }) });
    setCrewForm({ userId: "", duty: "", starts: "", ends: "" });
  });
  const addTask = (e: FormEvent) => submit(e, async () => {
    await api("/events/" + eventId + "/tasks", token, { method: "POST", body: JSON.stringify({ ...taskForm, dueAt: iso(taskForm.dueAt), assignedTo: taskForm.assignedTo || undefined }) });
    setTaskForm({ title: "", description: "", priority: "normal", dueAt: "", assignedTo: "" });
  });
  const addIncident = (e: FormEvent) => submit(e, async () => {
    await api("/events/" + eventId + "/incidents", token, { method: "POST", body: JSON.stringify(incidentForm) });
    setIncidentForm({ title: "", description: "", severity: "medium" });
  });
  const update = async (path: string, body: object) => {
    setError("");
    try { await api(path, token, { method: "PATCH", body: JSON.stringify(body) }); await load(eventId); }
    catch (e) { setError(e instanceof Error ? e.message : "Unable to update workflow"); }
  };
  const submitCloseout = (e: FormEvent) => submit(e, async () => {
    await api("/events/" + eventId + "/closeout", token, { method: "POST", body: JSON.stringify({ summary: closeoutSummary, checklist: checks }) });
  });
  const selectedEvent = events.find(event => event._id === eventId);
  const unresolved = incidents.filter(incident => incident.status !== "closed").length;

  return <section className="delivery-workspace">
    <div className="delivery-heading"><div><p className="eyebrow">06 / EVENT DELIVERY CONTROL</p><h2>Run the event. Close it with confidence.</h2><p className="muted">Operational run sheets, crew shifts, delivery tasks, incident response, and close-out.</p></div>
      <label>Choose event<select value={eventId} onChange={e => setEventId(e.target.value)}><option value="">Select a confirmed or live event</option>{events.filter(event => !["draft", "cancelled"].includes(event.status)).map(event => <option key={event._id} value={event._id}>{event.name} · {event.status}</option>)}</select></label>
    </div>
    {error && <p className="error banner">{error}</p>}
    {!eventId && <p className="empty">Select an event to manage delivery and crew operations.</p>}
    {eventId && selectedEvent && <>
      <div className="delivery-metrics"><article><small>CREW ASSIGNED</small><strong>{crew.length}</strong></article><article><small>OPEN TASKS</small><strong>{tasks.filter(task => !["done", "cancelled"].includes(task.status)).length}</strong></article><article><small>OPEN INCIDENTS</small><strong>{unresolved}</strong></article><article><small>CLOSE-OUT</small><strong>{closeout ? "Filed" : "Pending"}</strong></article></div>
      <div className="delivery-grid">
        <article className="panel"><div className="panel-heading"><div><p className="eyebrow">06A / EVENT RUN SHEET</p><h3>Operational brief & timeline</h3></div></div>
          <form className="compact-form" onSubmit={saveRunSheet}>
            <label>Event brief<textarea required minLength={10} maxLength={4000} value={brief} onChange={e => setBrief(e.target.value)} placeholder="Purpose, critical timings, production notes, stakeholder expectations…"/></label>
            <label>Venue / access notes<textarea maxLength={3000} value={venueNotes} onChange={e => setVenueNotes(e.target.value)} placeholder="Loading bay, access windows, restricted areas…"/></label>
            <label>Emergency contact<input value={emergencyContact} onChange={e => setEmergencyContact(e.target.value)} placeholder="Name and on-site contact number"/></label>
            <div className="form-row"><label>Timeline time<input type="datetime-local" value={timelineAt} onChange={e => setTimelineAt(e.target.value)}/></label><label>Timeline owner<select value={timelineOwner} onChange={e => setTimelineOwner(e.target.value)}><option value="">Unassigned</option>{members.map(member => <option key={member._id} value={member._id}>{member.name}</option>)}</select></label></div>
            <label>Timeline activity<input value={timelineActivity} onChange={e => setTimelineActivity(e.target.value)} placeholder="Doors open / keynote / teardown"/></label>
            <label>Timeline location<input value={timelineLocation} onChange={e => setTimelineLocation(e.target.value)} placeholder="Main hall / loading dock"/></label>
            <button disabled={busy || !brief.trim()}>{busy ? "Saving…" : "Save run sheet"}</button>
          </form>
          <div className="record-list">{(runSheet?.timeline || []).slice().sort((a,b) => new Date(a.at).getTime()-new Date(b.at).getTime()).map((item,i) => <div className="record" key={i}><div><strong>{item.activity}</strong><small>{new Date(item.at).toLocaleString()} · {item.location || "Location TBD"} · {memberName(item.ownerId)}</small><span className={"status " + item.status}>{item.status}</span></div></div>)}</div>
        </article>
        <article className="panel"><div className="panel-heading"><div><p className="eyebrow">06B / CREW & SHIFTS</p><h3>Schedule event crew</h3></div></div>
          <form className="compact-form" onSubmit={addCrew}>
            <label>Organization member<select required value={crewForm.userId} onChange={e => setCrewForm({...crewForm,userId:e.target.value})}><option value="">Select member</option>{members.map(member => <option key={member._id} value={member._id}>{member.name} · {member.role}</option>)}</select></label>
            <label>Duty / responsibility<input required minLength={2} value={crewForm.duty} onChange={e => setCrewForm({...crewForm,duty:e.target.value})} placeholder="Stage manager / security lead"/></label>
            <div className="form-row"><label>Shift starts<input required type="datetime-local" value={crewForm.starts} onChange={e => setCrewForm({...crewForm,starts:e.target.value})}/></label><label>Shift ends<input required type="datetime-local" value={crewForm.ends} onChange={e => setCrewForm({...crewForm,ends:e.target.value})}/></label></div>
            <button disabled={busy}>{busy ? "Saving…" : "Assign crew shift"}</button>
          </form>
          <div className="record-list">{crew.map(item => <div className="record" key={item._id}><div><strong>{memberName(item.userId)} · {item.duty}</strong><small>{new Date(item.shiftStartsAt).toLocaleString()} – {new Date(item.shiftEndsAt).toLocaleString()}</small><span className={"status " + item.status}>{item.status}</span></div><div className="status-actions">{item.status==="invited"&&<button className="mini-button" onClick={()=>update("/crew-assignments/"+item._id+"/status",{status:"confirmed"})}>Confirm</button>}{item.status==="confirmed"&&<><button className="mini-button" onClick={()=>update("/crew-assignments/"+item._id+"/status",{status:"checked_in"})}>Check in</button><button className="mini-button secondary" onClick={()=>update("/crew-assignments/"+item._id+"/status",{status:"cancelled"})}>Cancel shift</button></>}{item.status==="invited"&&<button className="mini-button secondary" onClick={()=>update("/crew-assignments/"+item._id+"/status",{status:"cancelled"})}>Cancel shift</button>}{item.status==="checked_in"&&<button className="mini-button" onClick={()=>update("/crew-assignments/"+item._id+"/status",{status:"checked_out"})}>Check out</button>}</div></div>)}{crew.length===0&&<p className="empty">No crew shifts scheduled.</p>}</div>
        </article>
        <article className="panel"><div className="panel-heading"><div><p className="eyebrow">06C / DELIVERY TASKS</p><h3>Execution checklist</h3></div></div>
          <form className="compact-form" onSubmit={addTask}>
            <label>Task title<input required minLength={3} value={taskForm.title} onChange={e => setTaskForm({...taskForm,title:e.target.value})} placeholder="Complete stage sound check"/></label>
            <label>Description<textarea value={taskForm.description} onChange={e => setTaskForm({...taskForm,description:e.target.value})}/></label>
            <div className="form-row"><label>Priority<select value={taskForm.priority} onChange={e => setTaskForm({...taskForm,priority:e.target.value})}><option value="low">Low</option><option value="normal">Normal</option><option value="high">High</option><option value="critical">Critical</option></select></label><label>Due at<input required type="datetime-local" value={taskForm.dueAt} onChange={e => setTaskForm({...taskForm,dueAt:e.target.value})}/></label></div>
            <label>Assigned member<select value={taskForm.assignedTo} onChange={e => setTaskForm({...taskForm,assignedTo:e.target.value})}><option value="">Unassigned</option>{members.map(member => <option key={member._id} value={member._id}>{member.name}</option>)}</select></label>
            <button disabled={busy}>{busy ? "Saving…" : "Add delivery task"}</button>
          </form>
          <div className="record-list">{tasks.map(task => <div className="record" key={task._id}><div><strong>{task.title}</strong><small>{task.priority.toUpperCase()} · Due {new Date(task.dueAt).toLocaleString()} · {memberName(task.assignedTo)}</small><span className={"status " + task.status}>{task.status.replace("_"," ")}</span></div><div className="status-actions">{task.status==="planned"&&<button className="mini-button" onClick={()=>update("/event-tasks/"+task._id+"/status",{status:"in_progress"})}>Start</button>}{task.status==="in_progress"&&<><input aria-label="Task completion notes" placeholder="Completion notes (5+ chars)" value={taskCompletionNotes[task._id]||""} onChange={e=>setTaskCompletionNotes(current=>({...current,[task._id]:e.target.value}))}/><button className="mini-button" disabled={(taskCompletionNotes[task._id]||"").trim().length<5} onClick={()=>update("/event-tasks/"+task._id+"/status",{status:"done",completionNotes:taskCompletionNotes[task._id]})}>Complete</button><button className="mini-button secondary" onClick={()=>update("/event-tasks/"+task._id+"/status",{status:"blocked"})}>Block</button></>}{task.status==="blocked"&&<button className="mini-button secondary" onClick={()=>update("/event-tasks/"+task._id+"/status",{status:"cancelled"})}>Cancel task</button>}{task.status==="blocked"&&<button className="mini-button" onClick={()=>update("/event-tasks/"+task._id+"/status",{status:"in_progress"})}>Resume</button>}</div></div>)}{tasks.length===0&&<p className="empty">No delivery tasks added.</p>}</div>
        </article>
        <article className="panel"><div className="panel-heading"><div><p className="eyebrow">06D / INCIDENT DESK</p><h3>Event incident response</h3></div></div>
          <form className="compact-form" onSubmit={addIncident}>
            <label>Incident title<input required minLength={3} value={incidentForm.title} onChange={e => setIncidentForm({...incidentForm,title:e.target.value})} placeholder="Guest access obstruction"/></label>
            <label>Description<textarea required minLength={8} value={incidentForm.description} onChange={e => setIncidentForm({...incidentForm,description:e.target.value})}/></label>
            <label>Severity<select value={incidentForm.severity} onChange={e => setIncidentForm({...incidentForm,severity:e.target.value})}><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option><option value="critical">Critical</option></select></label>
            <button disabled={busy}>{busy ? "Reporting…" : "Report incident"}</button>
          </form>
          <div className="record-list">{incidents.map(incident => <div className="record" key={incident._id}><div><strong>{incident.title}</strong><small>{incident.severity.toUpperCase()} · {memberName(incident.assignedTo)}</small><span className={"status " + incident.status}>{incident.status}</span></div><div className="status-actions">{incident.status==="open"&&<button className="mini-button" onClick={()=>update("/event-incidents/"+incident._id+"/status",{status:"triaged"})}>Triage</button>}{incident.status==="triaged"&&<><input aria-label="Incident resolution notes" placeholder="Resolution notes (5+ chars)" value={incidentResolutionNotes[incident._id]||""} onChange={e=>setIncidentResolutionNotes(current=>({...current,[incident._id]:e.target.value}))}/><button className="mini-button" disabled={(incidentResolutionNotes[incident._id]||"").trim().length<5} onClick={()=>update("/event-incidents/"+incident._id+"/status",{status:"resolved",resolutionNotes:incidentResolutionNotes[incident._id]})}>Resolve</button></>}{incident.status==="resolved"&&<button className="mini-button" onClick={()=>update("/event-incidents/"+incident._id+"/status",{status:"closed"})}>Close</button>}</div></div>)}{incidents.length===0&&<p className="empty">No incidents reported for this event.</p>}</div>
        </article>
      </div>
      <article className="panel closeout-panel"><div className="panel-heading"><div><p className="eyebrow">06E / POST-EVENT ASSURANCE</p><h3>Event close-out</h3></div><span className="count">{closeout ? "SUBMITTED" : "AWAITING CLOSE-OUT"}</span></div>
        {closeout ? <><p>{closeout.summary}</p><p className="empty">Submitted {new Date(closeout.submittedAt).toLocaleString()}</p>{closeout.checklist.map(item=><p key={item.key}>✓ {item.label}</p>)}</> :
        <form className="compact-form" onSubmit={submitCloseout}>
          <label>Close-out summary<textarea required minLength={10} value={closeoutSummary} onChange={e => setCloseoutSummary(e.target.value)} placeholder="Event outcome, handover, exceptions and follow-up owners…"/></label>
          <div className="closeout-checks">{checks.map(item=><label key={item.key}><input type="checkbox" checked={item.complete} onChange={e=>setChecks(current=>current.map(check=>check.key===item.key?{...check,complete:e.target.checked}:check))}/>{item.label}</label>)}</div>
          <p className="empty">Close-out requires the event to be completed, all delivery tasks done or cancelled, all crew shifts checked out or cancelled, and every incident closed.</p>
          <button disabled={busy || checks.some(item=>!item.complete) || tasks.some(task=>!["done","cancelled"].includes(task.status)) || crew.some(item=>!["checked_out","cancelled"].includes(item.status)) || incidents.some(item=>item.status!=="closed") || selectedEvent.status!=="completed"}>{busy ? "Submitting…" : "Submit event close-out"}</button>
        </form>}
      </article>
    </>}
  </section>;
}
