import { useMemo, useState, type ComponentType } from "react";
import type { DroidProject } from "./lib/projectStore";
import * as LucideIcons from "lucide-react";
import { Activity, Check, Copy, Download, ExternalLink, Image, Layers3, Plus, Search, ShieldAlert, Smartphone, Trash2 } from "lucide-react";

type ApiItem = { id: string; name: string; category: string; description: string; docs: string; example: string };
type DependencyItem = { id: string; name: string; coordinate: string; purpose: string; version: string };
const apiDefaults: ApiItem[] = [
 {id:"gemini",name:"Google Gemini API",category:"AI",description:"Generative AI text and multimodal models. Keep production credentials behind a trusted proxy.",docs:"https://ai.google.dev/gemini-api/docs",example:'POST https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent'},
 {id:"firebase",name:"Firebase",category:"Backend",description:"Authentication, Firestore, Storage, Analytics and messaging SDKs.",docs:"https://firebase.google.com/docs/android/setup",example:"com.google.firebase:firebase-bom"},
 {id:"supabase",name:"Supabase",category:"Backend",description:"Postgres, Auth, Storage and Realtime APIs.",docs:"https://supabase.com/docs/guides/getting-started/quickstarts/android",example:"io.github.jan-tennert.supabase"},
 {id:"maps",name:"Google Maps Platform",category:"Maps",description:"Maps SDK, Places and Routes. API restrictions and billing may apply.",docs:"https://developers.google.com/maps/documentation/android-sdk",example:"com.google.android.libraries.maps:maps"},
 {id:"onesignal",name:"OneSignal",category:"Notifications",description:"Push notification delivery and user messaging.",docs:"https://documentation.onesignal.com/docs/android-sdk-setup",example:"com.onesignal:OneSignal"},
 {id:"rest",name:"REST / HTTP",category:"Networking",description:"Build HTTP integrations with Retrofit, OkHttp or Ktor.",docs:"https://square.github.io/retrofit/",example:"com.squareup.retrofit2:retrofit"},
 {id:"graphql",name:"GraphQL",category:"Networking",description:"Typed GraphQL client integration.",docs:"https://www.apollographql.com/docs/kotlin",example:"com.apollographql.apollo:apollo-runtime"},
 {id:"razorpay",name:"Razorpay",category:"Payments",description:"Payment gateway integration; merchant approval and fees may apply.",docs:"https://razorpay.com/docs/payments/payment-gateway/android-integration/standard/",example:"com.razorpay:checkout"}
];
const dependencies: DependencyItem[] = [
 {id:"core",name:"AndroidX Core KTX",coordinate:"androidx.core:core-ktx",version:"1.15.0",purpose:"Kotlin extensions for Android framework APIs"},
 {id:"appcompat",name:"AppCompat",coordinate:"androidx.appcompat:appcompat",version:"1.7.0",purpose:"Backward-compatible app components"},
 {id:"activity",name:"Activity KTX",coordinate:"androidx.activity:activity-ktx",version:"1.10.0",purpose:"Activity integration and lifecycle APIs"},
 {id:"material",name:"Material Components",coordinate:"com.google.android.material:material",version:"1.12.0",purpose:"Material Design UI components"},
 {id:"compose",name:"Jetpack Compose BOM",coordinate:"androidx.compose:compose-bom",version:"2025.01.00",purpose:"Compose library version alignment"},
 {id:"retrofit",name:"Retrofit",coordinate:"com.squareup.retrofit2:retrofit",version:"2.11.0",purpose:"Type-safe HTTP client"},
 {id:"okhttp",name:"OkHttp",coordinate:"com.squareup.okhttp3:okhttp",version:"4.12.0",purpose:"HTTP client and networking"},
 {id:"room",name:"Room",coordinate:"androidx.room:room-runtime",version:"2.6.1",purpose:"Local SQLite persistence"},
 {id:"datastore",name:"DataStore",coordinate:"androidx.datastore:datastore-preferences",version:"1.1.1",purpose:"Asynchronous key-value settings storage"},
 {id:"coil",name:"Coil",coordinate:"io.coil-kt:coil",version:"2.7.0",purpose:"Image loading for Android"}
];
const iconNames = ["Activity","Airplay","AlarmClock","AlertCircle","ArrowRight","AtSign","Award","Bell","Bookmark","Briefcase","Calendar","Camera","Check","ChevronDown","CircleUser","Cloud","Code","Compass","CreditCard","Download","Edit","File","FileCode","Flame","Folder","Gift","Globe","Heart","Home","Image","Info","Layers","Lightbulb","Link","List","Lock","Mail","MapPin","Menu","MessageCircle","Mic","Moon","Music","Package","Palette","Phone","Play","Plus","Search","Send","Settings","Shield","ShoppingBag","Sparkles","Star","Sun","Terminal","Trash","Upload","User","Video","Wallet","Wifi","Wrench"];
function readCustomApis(): ApiItem[] { try { const value = JSON.parse(localStorage.getItem("droidlab-custom-apis") || "[]"); return Array.isArray(value) ? value : []; } catch { return []; } }
function readCustomDeps(): DependencyItem[] { try { const value = JSON.parse(localStorage.getItem("droidlab-custom-deps") || "[]"); return Array.isArray(value) ? value : []; } catch { return []; } }

export default function LibraryStudio({ module, projects, onProjectUpdated }: { module: string; projects: DroidProject[]; onProjectUpdated: (project: DroidProject) => Promise<void> }) {
 const [query,setQuery] = useState("");
 const [category,setCategory] = useState("All");
 const [customApis,setCustomApis] = useState<ApiItem[]>(readCustomApis);
 const [customDeps,setCustomDeps] = useState<DependencyItem[]>(readCustomDeps);
 const [notice,setNotice] = useState("");
 const [selectedIcons,setSelectedIcons] = useState<string[]>([]);
 const [projectApi,setProjectApi] = useState("Project API");
 const [apiUrl,setApiUrl] = useState("");
 const [apiExample,setApiExample] = useState("");
 const [depName,setDepName] = useState("");
 const [depCoordinate,setDepCoordinate] = useState("");
 const [depVersion,setDepVersion] = useState("");
 const [testMethod,setTestMethod] = useState("GET");
 const [testHeaders,setTestHeaders] = useState("");
 const [testBody,setTestBody] = useState("");
 const [testOutput,setTestOutput] = useState("");
 const [testing,setTesting] = useState(false);
 const [selectedProjectId,setSelectedProjectId] = useState("");
 const apis = [...apiDefaults,...customApis];
 const deps = [...dependencies,...customDeps];
 const filteredApis = useMemo(()=>apis.filter(a=>(a.name+" "+a.category+" "+a.description).toLowerCase().includes(query.toLowerCase()) && (category==="All"||a.category===category)),[apis,query,category]);
 const filteredDeps = deps.filter(d=>(d.name+" "+d.coordinate+" "+d.purpose).toLowerCase().includes(query.toLowerCase()));
 function copy(value:string){ void navigator.clipboard?.writeText(value); setNotice("Copied to clipboard."); }
 function addApi(){ if(!projectApi.trim()||!apiUrl.trim()) return; const next=[...customApis,{id:"custom-"+Date.now(),name:projectApi.trim(),category:"Custom",description:"Owner-added API endpoint or integration.",docs:apiUrl.trim(),example:apiExample.trim()}]; setCustomApis(next); localStorage.setItem("droidlab-custom-apis",JSON.stringify(next)); setProjectApi("Project API");setApiUrl("");setApiExample("");setNotice("Custom API entry saved on this device."); }
 function addDependency(){ if(!depName.trim()||!depCoordinate.trim()||!depVersion.trim()) return; const next=[...customDeps,{id:"custom-"+Date.now(),name:depName.trim(),coordinate:depCoordinate.trim(),version:depVersion.trim(),purpose:"Owner-added Gradle dependency"}];setCustomDeps(next);localStorage.setItem("droidlab-custom-deps",JSON.stringify(next));setDepName("");setDepCoordinate("");setDepVersion("");setNotice("Dependency added to your local catalogue."); }
 async function applyDependency(dep: DependencyItem) {
  const project = projects.find(item => item.id === selectedProjectId);
  if (!project) { setNotice("Select a local project first."); return; }
  const index = project.files.findIndex(file => file.path === "app/build.gradle.kts" || file.path === "app/build.gradle");
  if (index < 0) { setNotice("No app module Gradle file found in this project."); return; }
  const file = project.files[index];
  if (file.content.includes(dep.coordinate + ":")) { setNotice("This dependency already exists in the selected project."); return; }
  const statement = 'implementation("' + dep.coordinate + ':' + dep.version + '")';
  const content = file.content.replace(/dependencies\s*\{/, match => match + "\n    " + statement);
  if (content === file.content) { setNotice("No dependencies { } block found in the app Gradle file."); return; }
  const files = [...project.files]; files[index] = { ...file, content };
  try { await onProjectUpdated({ ...project, files, updatedAt: Date.now() }); setNotice(dep.name + " added to " + project.name + ". Run a build to verify resolution."); }
  catch (error) { setNotice(error instanceof Error ? error.message : "Could not save project."); }
 }

 async function sendApiRequest() {
  if (!/^https?:\/\//i.test(apiUrl.trim())) { setTestOutput("Enter a valid HTTP or HTTPS URL."); return; }
  setTesting(true); setTestOutput("Sending request…");
  try {
   const headers = testHeaders.trim() ? JSON.parse(testHeaders) as Record<string,string> : {};
   const response = await fetch(apiUrl.trim(), { method: testMethod, headers: { ...(testMethod !== "GET" ? { "Content-Type": "application/json" } : {}), ...headers }, ...(testMethod === "GET" || testMethod === "HEAD" ? {} : { body: testBody || undefined }) });
   const body = await response.text();
   setTestOutput("HTTP " + response.status + " " + response.statusText + "\n" + body.slice(0,10000));
  } catch (error) { setTestOutput("Request failed. Check URL, network and CORS. " + (error instanceof Error ? error.message : "")); }
  finally { setTesting(false); }
 }

 const title = module;
 return <section className="library-page">
  <div className="welcome-row"><div><div className="eyebrow"><Layers3 size={14}/> DROIDLAB RESOURCE CENTER</div><h1>{title.split(" ")[0]} <span>{title.split(" ").slice(1).join(" ")}.</span></h1><p>Owner-managed development resources, catalogues and setup references.</p></div></div>
  {module==="Icon Library" ? <>
   <div className="library-toolbar"><label className="search-box"><Search size={16}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search icon names"/></label><span className="library-count">{iconNames.filter(n=>n.toLowerCase().includes(query.toLowerCase())).length} icons</span></div>
   <div className="library-notice"><Image size={17}/><span>Icon catalogue uses Lucide-compatible names. Select icons to collect names, then use the corresponding icon package in your Android project or export your chosen names.</span></div>
   <div className="icon-library-grid">{iconNames.filter(n=>n.toLowerCase().includes(query.toLowerCase())).map(name=><button key={name} className={selectedIcons.includes(name)?"icon-library-tile chosen":"icon-library-tile"} onClick={()=>setSelectedIcons(items=>items.includes(name)?items.filter(x=>x!==name):[...items,name])}><span className="icon-library-glyph">{(() => { const Glyph = (LucideIcons as unknown as Record<string, ComponentType<{ size?: number }>>)[name]; return Glyph ? <Glyph size={20}/> : name.slice(0,1); })()}</span><strong>{name}</strong><small>{selectedIcons.includes(name)?"Selected":"Lucide icon name"}</small></button>)}</div>
   <div className="library-actions"><span>{selectedIcons.length} selected</span><button className="primary-btn" disabled={!selectedIcons.length} onClick={()=>copy(selectedIcons.join("\n"))}><Copy size={15}/> Copy selected names</button><button className="outline-btn" disabled={!selectedIcons.length} onClick={()=>{const blob=new Blob([JSON.stringify(selectedIcons,null,2)],{type:"application/json"});const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download="droidlab-icon-selection.json";a.click();URL.revokeObjectURL(url);}}><Download size={15}/> Export list</button></div>
  </> : null}
  {module==="API Library" ? <>
   <div className="library-toolbar"><label className="search-box"><Search size={16}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search API, provider or category"/></label><select className="modal-input library-filter" value={category} onChange={e=>setCategory(e.target.value)}>{["All",...Array.from(new Set(apis.map(a=>a.category)))].map(c=><option key={c}>{c}</option>)}</select></div>
   <div className="api-library-grid">{filteredApis.map(api=><article className="library-card" key={api.id}><div className="library-card-top"><span className="library-category">{api.category}</span>{api.id.startsWith("custom-")&&<button className="row-action danger" aria-label="Delete API" onClick={()=>{const next=customApis.filter(x=>x.id!==api.id);setCustomApis(next);localStorage.setItem("droidlab-custom-apis",JSON.stringify(next));}}><Trash2 size={14}/></button>}</div><h3>{api.name}</h3><p>{api.description}</p><code>{api.example}</code><div className="library-card-actions"><a href={api.docs} target="_blank" rel="noreferrer">Documentation <ExternalLink size={13}/></a><button className="outline-btn" onClick={()=>copy(api.example)}><Copy size={13}/> Copy sample</button></div></article>)}</div>
   <div className="github-card library-add-card"><h2><Activity size={17}/> API request tester</h2><input className="modal-input" value={apiUrl} onChange={e=>setApiUrl(e.target.value)} placeholder="https://api.example.com/v1/resource"/><div className="library-form-grid"><select className="modal-input" value={testMethod} onChange={e=>setTestMethod(e.target.value)}><option>GET</option><option>POST</option><option>PUT</option><option>PATCH</option><option>DELETE</option></select><input className="modal-input" value={testHeaders} onChange={e=>setTestHeaders(e.target.value)} placeholder="Request headers as JSON"/></div><textarea className="modal-input" rows={4} value={testBody} onChange={e=>setTestBody(e.target.value)} placeholder="Optional JSON request body"/><button className="primary-btn" disabled={testing||!apiUrl.trim()} onClick={()=>void sendApiRequest()}>{testing?"Sending…":"Send request"}</button>{testOutput&&<pre className="api-test-output">{testOutput}</pre>}</div>
   <div className="github-card library-add-card"><h2><Plus size={17}/> Add custom API</h2><p>Save an API endpoint or provider reference to your personal catalogue.</p><input className="modal-input" value={projectApi} onChange={e=>setProjectApi(e.target.value)} placeholder="API name"/><input className="modal-input" value={apiUrl} onChange={e=>setApiUrl(e.target.value)} placeholder="Documentation URL or base endpoint"/><input className="modal-input" value={apiExample} onChange={e=>setApiExample(e.target.value)} placeholder="Example endpoint / Gradle coordinate"/><button className="primary-btn" onClick={addApi} disabled={!projectApi.trim()||!apiUrl.trim()}>Save API entry</button></div>
   <div className="library-security"><ShieldAlert size={17}/><span>API catalogue entries are references, not proof of provider access. Never paste private API keys into this public browser app. Client-side secrets can be extracted from the device or APK; use a trusted backend for private credentials.</span></div>
  </> : null}
  {module==="Dependency Manager" ? <>
   <div className="library-toolbar"><label className="search-box"><Search size={16}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search Gradle dependencies"/></label><span className="library-count">{deps.length} entries</span></div><div className="github-card library-add-card"><h2>Apply to Android project</h2><select className="modal-input" value={selectedProjectId} onChange={e=>setSelectedProjectId(e.target.value)}><option value="">Select local project</option>{projects.map(project=><option key={project.id} value={project.id}>{project.name}</option>)}</select></div>
   <div className="dependency-list">{filteredDeps.map(dep=><article className="dependency-row" key={dep.id}><div><strong>{dep.name}</strong><p>{dep.purpose}</p><code>{dep.coordinate}:{dep.version}</code></div><div className="dependency-actions"><button className="outline-btn" onClick={()=>copy('implementation("'+dep.coordinate+':'+dep.version+'")')}><Copy size={14}/> Copy Gradle</button><button className="outline-btn" onClick={()=>void applyDependency(dep)}><Plus size={14}/> Add to project</button>{dep.id.startsWith("custom-")&&<button className="row-action danger" aria-label="Delete dependency" onClick={()=>{const next=customDeps.filter(x=>x.id!==dep.id);setCustomDeps(next);localStorage.setItem("droidlab-custom-deps",JSON.stringify(next));}}><Trash2 size={14}/></button>}</div></article>)}</div>
   <div className="github-card library-add-card"><h2><Plus size={17}/> Add Gradle dependency</h2><div className="library-form-grid"><input className="modal-input" value={depName} onChange={e=>setDepName(e.target.value)} placeholder="Library name"/><input className="modal-input" value={depCoordinate} onChange={e=>setDepCoordinate(e.target.value)} placeholder="group:artifact"/><input className="modal-input" value={depVersion} onChange={e=>setDepVersion(e.target.value)} placeholder="Version"/></div><button className="primary-btn" onClick={addDependency} disabled={!depName.trim()||!depCoordinate.trim()||!depVersion.trim()}>Add to catalogue</button></div>
   <div className="library-notice"><Activity size={17}/><span>Catalogue versions are reference defaults, not automatically resolved compatibility claims. Check Android Gradle Plugin, Kotlin and compile SDK compatibility before applying dependencies.</span></div>
  </> : null}
  {module==="Android SDK" ? <>
   <div className="sdk-status-grid">{[["JDK","17 recommended","Build runtime"],["Android SDK Platform","API 35","Compile target"],["Build Tools","35.0.0","Android packaging"],["Platform Tools","ADB / Fastboot","Device communication"],["Gradle Wrapper","Project-defined","Build orchestration"],["NDK / CMake","Optional","Native C/C++ projects"]].map(([name,value,desc])=><article className="sdk-status-card" key={name}><Smartphone size={19}/><span>{desc}</span><strong>{name}</strong><small>{value}</small><em>Runner-managed</em></article>)}</div>
   <div className="library-notice"><ShieldAlert size={17}/><span>GitHub Pages cannot install or run Android SDK, ADB or Gradle locally. These tools must be provisioned in a build runner (such as GitHub Actions) or a separately installed Android environment. This screen is a configuration checklist, not an installed-SDK detector.</span></div>
   <div className="github-card"><h2>Build environment checklist</h2>{["JDK 17 installed on runner","Android SDK command-line tools available","Required platform and build-tools installed","Gradle wrapper committed in each project","SDK licenses accepted on runner","Build artifacts uploaded and verified"].map(x=><div className="sdk-check-row" key={x}><Check size={15}/>{x}</div>)}</div>
  </> : null}
  {notice&&<div className="github-feedback"><Check size={15}/>{notice}</div>}
 </section>;
}
