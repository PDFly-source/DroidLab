import { useMemo, useState } from "react";
import {
  Activity, ArrowDownToLine, ArrowRight, Bell, Blocks, Box, Braces,
  CheckCircle2, ChevronDown, CircleHelp, Clock3, Code2, Command,
  Cpu, FileCode2, FolderGit2, GitBranch, Hammer, HardDrive,
  LayoutDashboard, Menu, Plus, Search, Settings2, ShieldCheck,
  Smartphone, Sparkles, TerminalSquare, X
} from "lucide-react";

type Project = { name: string; packageName: string; language: string; updated: string; status: "Ready" | "Draft"; icon: string };

const initialProjects: Project[] = [
  { name: "First Android App", packageName: "com.example.firstapp", language: "Kotlin", updated: "Just now", status: "Draft", icon: "A" },
  { name: "Pocket Notes", packageName: "dev.droidlab.notes", language: "Kotlin + XML", updated: "Yesterday", status: "Ready", icon: "N" },
  { name: "Utility Toolkit", packageName: "app.tools.utility", language: "Java", updated: "3 days ago", status: "Ready", icon: "U" }
];

const navigation = [
  { label: "Workspace", items: [{ label: "Overview", icon: LayoutDashboard }, { label: "My Projects", icon: FolderGit2 }, { label: "Create App", icon: Plus }] },
  { label: "Development", items: [{ label: "Code Editor", icon: Code2 }, { label: "Android SDK", icon: Smartphone }, { label: "Gradle Studio", icon: Braces }, { label: "Terminal", icon: TerminalSquare }] },
  { label: "Build & Ship", items: [{ label: "Build Center", icon: Hammer }, { label: "APK Inspector", icon: Box }, { label: "Signing Vault", icon: ShieldCheck }, { label: "Release Manager", icon: ArrowDownToLine }] }
];

function App() {
  const [projects, setProjects] = useState(initialProjects);
  const [active, setActive] = useState("Overview");
  const [menuOpen, setMenuOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState("");
  const [toast, setToast] = useState("");
  const filtered = useMemo(() => projects.filter(p => (p.name + p.packageName).toLowerCase().includes(query.toLowerCase())), [projects, query]);

  function createProject() {
    const name = newName.trim();
    if (!name) return;
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "");
    setProjects([{ name, packageName: "app.droidlab." + (slug || "project"), language: "Kotlin", updated: "Just now", status: "Draft", icon: name[0].toUpperCase() }, ...projects]);
    setNewName("");
    setShowCreate(false);
    setToast("Project workspace created locally.");
    window.setTimeout(() => setToast(""), 2800);
  }

  return <div className="app-shell">
    <aside className={`sidebar ${menuOpen ? "sidebar-open" : ""}`}>
      <div className="brand"><div className="brand-mark"><Cpu size={21} /></div><div><strong>DroidLab</strong><span>BUILD NATIVE. BUILD ANYWHERE.</span></div><button className="icon-btn mobile-close" onClick={() => setMenuOpen(false)} aria-label="Close menu"><X size={19}/></button></div>
      <div className="workspace-switch"><div className="workspace-avatar">P</div><div><strong>Personal Workspace</strong><span>Free plan</span></div><ChevronDown size={15}/></div>
      <nav>{navigation.map(group => <div className="nav-group" key={group.label}><div className="nav-label">{group.label}</div>{group.items.map(item => <button key={item.label} className={`nav-item ${active === item.label ? "active" : ""}`} onClick={() => { setActive(item.label); setMenuOpen(false); }}><item.icon size={17}/><span>{item.label}</span>{item.label === "Build Center" && <i className="nav-dot"/>}</button>)}</div>)}</nav>
      <div className="sidebar-bottom"><div className="usage-card"><div className="usage-icon"><HardDrive size={16}/></div><div><strong>Local-first workspace</strong><span>Your project data stays on this device.</span></div><CheckCircle2 size={16} className="good-icon"/></div><button className="nav-item"><CircleHelp size={17}/><span>Documentation</span></button><button className="nav-item"><Settings2 size={17}/><span>Settings</span></button><div className="profile"><div className="profile-avatar">PK</div><div><strong>Developer</strong><span>Personal account</span></div><ChevronDown size={15}/></div></div>
    </aside>
    {menuOpen && <button className="scrim" aria-label="Close navigation" onClick={() => setMenuOpen(false)}/>}
    <main className="main-area">
      <header className="topbar"><div className="topbar-left"><button className="icon-btn menu-trigger" onClick={() => setMenuOpen(true)} aria-label="Open menu"><Menu size={20}/></button><div className="breadcrumb">Workspace <span>/</span> <strong>{active}</strong></div></div><div className="topbar-actions"><div className="system-status"><i/> All systems operational</div><button className="icon-btn" aria-label="Notifications"><Bell size={18}/></button><div className="top-avatar">PK</div></div></header>
      <div className="content">
        <section className="welcome-row"><div><div className="eyebrow"><Sparkles size={13}/> YOUR ANDROID WORKSPACE</div><h1>Build something <span>remarkable.</span></h1><p>Your native Android development studio, ready wherever you are.</p></div><button className="primary-btn" onClick={() => setShowCreate(true)}><Plus size={17}/> New project</button></section>
        <section className="hero-panel"><div className="hero-copy"><div className="hero-tag"><span/> MOBILE DEVELOPMENT, REIMAGINED</div><h2>Your ideas.<br/>Native Android power.</h2><p>Write Kotlin or Java, configure Gradle, and build real APKs and AABs with remote CI — all from your phone.</p><button className="hero-btn" onClick={() => setShowCreate(true)}>Create your first app <ArrowRight size={16}/></button><div className="hero-foot"><ShieldCheck size={14}/> Local-first projects <span>·</span> Free-tier build pipeline</div></div><div className="hero-art"><div className="orbit orbit-one"/><div className="orbit orbit-two"/><div className="phone-card"><div className="phone-speaker"/><div className="phone-screen"><div className="app-mini-icon"><Code2 size={25}/></div><b>Native by design.</b><span>Built with DroidLab</span><div className="mini-bars"><i/><i/><i/></div></div></div><div className="floating-chip chip-code"><Code2 size={15}/> Kotlin</div><div className="floating-chip chip-build"><CheckCircle2 size={15}/> Build ready</div><div className="hero-glow"/></div></section>
        <section className="section-heading"><div><h3>Workspace overview</h3><p>Your development activity at a glance.</p></div><button className="text-btn" onClick={() => setActive("My Projects")}>View all projects <ArrowRight size={15}/></button></section>
        <div className="stats-grid"><div className="stat-card"><div className="stat-top"><span>Projects</span><FolderGit2 size={17}/></div><strong>{projects.length.toString().padStart(2, "0")}</strong><small>In your workspace</small></div><div className="stat-card"><div className="stat-top"><span>Builds completed</span><Hammer size={17}/></div><strong>—</strong><small>Build history starts here</small></div><div className="stat-card"><div className="stat-top"><span>Build minutes</span><Clock3 size={17}/></div><strong>—</strong><small>Usage shown after CI setup</small></div><div className="stat-card"><div className="stat-top"><span>Device storage</span><HardDrive size={17}/></div><strong>Local</strong><small>Stored on this device</small></div></div>
        <section className="projects-section"><div className="section-heading project-heading"><div><h3>Recent projects</h3><p>Pick up where you left off.</p></div><div className="project-tools"><label className="search-box"><Search size={16}/><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search projects"/></label><button className="outline-btn" onClick={() => setShowCreate(true)}><Plus size={15}/> New</button></div></div>
          <div className="project-list">{filtered.map((project, index) => <button className="project-row" key={project.packageName} onClick={() => { setToast("Editor workspace for " + project.name + " is coming in the next phase."); window.setTimeout(() => setToast(""), 3000); }}><div className={`project-icon project-icon-${index % 3}`}>{project.icon}</div><div className="project-info"><strong>{project.name}</strong><span>{project.packageName}</span></div><span className="project-language">{project.language}</span><span className={`status-pill ${project.status === "Ready" ? "ready" : "draft"}`}><i/>{project.status}</span><span className="project-updated">{project.updated}</span><ArrowRight size={16} className="row-arrow"/></button>)}{filtered.length === 0 && <div className="empty-state">No matching projects. Try another search.</div>}</div>
        </section>
        <section className="bottom-grid"><div className="quick-card"><div className="quick-icon"><Blocks size={19}/></div><div><h3>Start with a template</h3><p>Kick off with a clean Kotlin or Java project structure.</p><button onClick={() => setShowCreate(true)}>Explore templates <ArrowRight size={14}/></button></div></div><div className="quick-card"><div className="quick-icon purple"><Activity size={19}/></div><div><h3>Build pipeline</h3><p>GitHub Actions will power remote Android builds.</p><button onClick={() => setActive("Build Center")}>Open Build Center <ArrowRight size={14}/></button></div></div></section>
        <footer><span>© 2026 DroidLab</span><span>Built for developers who build anywhere.</span><span><i/> Foundation setup</span></footer>
      </div>
    </main>
    {showCreate && <div className="modal-backdrop" onClick={() => setShowCreate(false)}><div className="modal" onClick={e => e.stopPropagation()}><button className="icon-btn modal-close" onClick={() => setShowCreate(false)}><X size={18}/></button><div className="modal-symbol"><FileCode2 size={23}/></div><div className="eyebrow">NEW ANDROID PROJECT</div><h2>Create a project</h2><p>Start a native Android workspace. Project creation is currently local to this browser; GitHub sync is part of the next foundation milestone.</p><label className="field-label">Project name</label><input className="modal-input" value={newName} onChange={e => setNewName(e.target.value)} placeholder="e.g. My Awesome App" autoFocus/><div className="template-choice"><div className="template-logo"><Code2 size={17}/></div><div><strong>Empty Activity · Kotlin</strong><span>Native Android starter · planned template</span></div><CheckCircle2 size={17}/></div><button className="primary-btn modal-submit" onClick={createProject} disabled={!newName.trim()}>Create workspace <ArrowRight size={16}/></button></div></div>}
    {toast && <div className="toast"><CheckCircle2 size={17}/>{toast}</div>}
  </div>;
}

export default App;