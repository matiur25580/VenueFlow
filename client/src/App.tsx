const modules=[
 ["01","Venue portfolio","Spaces, capacities, access zones, and operational readiness."],
 ["02","Event command","Schedules, run-of-show plans, bookings, and live coordination."],
 ["03","People & vendors","Staff rosters, supplier credentials, and service assignments."],
 ["04","Resource logistics","Equipment, seating, staging, and allocation visibility."],
 ["05","Incident desk","Operational issues, response ownership, and event continuity."],
 ["06","Performance insight","Utilization, budget variance, service levels, and outcomes."]
];
export default function App(){return <main className="shell"><nav className="nav"><a className="brand" href="/">VENUEFLOW</a><span>EVENT OPERATIONS / PLATFORM</span></nav><section className="hero"><p className="eyebrow">EVERY DETAIL. ONE COMMAND VIEW.</p><h1>Make every event run <em>beautifully.</em></h1><p className="intro">A connected operations workspace for venues, event producers, vendors, teams, and the resources that bring complex events to life.</p><div className="tag"><i/> FOUNDATION ONLINE <b>·</b> M1</div></section><section className="modules">{modules.map(([number,title,description])=><article className="module" key={number}><small>{number}</small><h2>{title}</h2><p>{description}</p></article>)}</section><footer>VenueFlow · Enterprise venue and event operations</footer></main>}
