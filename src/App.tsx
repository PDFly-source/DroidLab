import { useEffect, useMemo, useState, type ChangeEvent } from "react";
import {
  Activity, ArrowDownToLine, Image, Package, ArrowLeft, ArrowRight, Bell, Blocks, Box, Braces,
  CheckCircle2, ChevronDown, CircleHelp, Clock3, Code2, Cpu, FileCode2,
  FolderGit2, Hammer, HardDrive, LayoutDashboard, Menu, Plus, Search,
  Settings2, ShieldCheck, Smartphone, Sparkles, TerminalSquare, Trash2, X,
  Save, FilePlus2, Download, AlertTriangle, Github, RefreshCw, ExternalLink, GitCommit, Workflow, LogOut, KeyRound
} from "lucide-react";
import LibraryStudio from "./LibraryStudio";
import DeveloperTools from "./DeveloperTools";
import { createNativeProject, deleteProject, exportProject, exportProjectJson, importProjectFile, listProjects, saveProject, type DroidProject } from "./lib/projectStore";
import { dispatchGitHubWorkflow, listGitHubRepos, listGitHubRuns, listGitHubWorkflows, syncProjectToGitHub, verifyGitHubToken, type GitHubRepo, type GitHubRun, type GitHubUser, type GitHubWorkflow } from "./lib/githubBridge";

const navigation = [
  { label: "Workspace", items: [{ label: "Overview", icon: LayoutDashboard }, { label: "My Projects", icon: FolderGit2 }, { label: "Create App", icon: Plus }] },
  { label: "Development", items: [{ label: "GitHub Bridge", icon: Github }, { label: "Code Editor", icon: Code2 }, { label: "App Setup", icon: Smartphone }, { label: "Icon Library", icon: Image }, { label: "API Library", icon: Blocks }, { label: "Dependency Manager", icon: Package }, { label: "Android SDK", icon: Smartphone }, { label: "Gradle Studio", icon: Braces }, { label: "Terminal", icon: TerminalSquare }] },
  { label: "Build & Ship", items: [{ label: "Build Center", icon: Hammer }, { label: "APK Inspector", icon: Box }, { label: "Signing Vault", icon: ShieldCheck }, { label: "Release Manager", icon: ArrowDownToLine }] }
];

function App() {
  const [projects, setProjects] = useState<DroidProject[]>([]);
  const [active, setActive] = useState("Overview");
  const [menuOpen, setMenuOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState("");
  const [newLanguage, setNewLanguage] = useState<"Kotlin" | "Java">("Kotlin");
  const [selectedId, setSelectedId] = useState("");
  const [selectedPath, setSelectedPath] = useState("");
  const [editorText, setEditorText] = useState("");
  const [dirty, setDirty] = useState(false);
  const [toast, setToast] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [importing, setImporting] = useState(false);
  const [githubToken, setGithubToken] = useState("");
  const [githubUser, setGithubUser] = useState<GitHubUser | null>(null);
  const [githubRepos, setGithubRepos] = useState<GitHubRepo[]>([]);
  const [githubRepoId, setGithubRepoId] = useState("");
  const [githubRef, setGithubRef] = useState("");
  const [githubProjectId, setGithubProjectId] = useState("");
  const [githubWorkflows, setGithubWorkflows] = useState<GitHubWorkflow[]>([]);
  const [githubWorkflowId, setGithubWorkflowId] = useState("");
  const [githubRuns, setGithubRuns] = useState<GitHubRun[]>([]);
  const [githubBusy, setGithubBusy] = useState(false);
  const [androidBuildType, setAndroidBuildType] = useState<"debug" | "release">("debug");
  const [releaseProjectId, setReleaseProjectId] = useState("");
  const [githubMessage, setGithubMessage] = useState("");
  const [githubSyncPath, setGithubSyncPath] = useState("");

  const selectedProject = projects.find(p => p.id === selectedId);
  const selectedFile = selectedProject?.files.find(f => f.path === selectedPath);
  const selectedGitHubRepo = githubRepos.find(repo => String(repo.id) === githubRepoId);
  const selectedGitHubProject = projects.find(project => project.id === githubProjectId);
  const filtered = useMemo(() => projects.filter(p => (p.name + p.packageName).toLowerCase().includes(query.toLowerCase())), [projects, query]);

  useEffect(() => {
    listProjects().then(items => setProjects(items)).catch(e => setError(e instanceof Error ? e.message : "Could not load local projects.")).finally(() => setLoading(false));
  }, []);

  function notify(message: string) {
    setToast(message);
    window.setTimeout(() => setToast(""), 2800);
  }

  async function createProject() {
    if (!newName.trim()) return;
    try {
      const project = await createNativeProject(newName, newLanguage);
      const items = await listProjects();
      setProjects(items);
      setSelectedId(project.id);
      setSelectedPath(project.files[0].path);
      setEditorText(project.files[0].content);
      setDirty(false);
      setNewName("");
      setShowCreate(false);
      setActive("Code Editor");
      notify("Native Android project created and saved on this device.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Project creation failed.");
    }
  }

  function openProject(project: DroidProject) {
    if (dirty && !window.confirm("Discard unsaved changes and open another project?")) return;
    setDirty(false);
    setSelectedId(project.id);
    setSelectedPath(project.files[0]?.path ?? "");
    setEditorText(project.files[0]?.content ?? "");
    setDirty(false);
    setActive("Code Editor");
  }

  function openFile(path: string) {
    if (!selectedProject) return;
    if (dirty && !window.confirm("Discard unsaved changes and open another file?")) return;
    const file = selectedProject.files.find(f => f.path === path);
    if (!file) return;
    setDirty(false);
    setSelectedPath(path);
    setEditorText(file.content);
    setDirty(false);
  }

  async function addProjectFile() {
    if (!selectedProject) return;
    const raw = window.prompt("New file path (example: app/src/main/res/values/strings.xml)");
    if (!raw?.trim()) return;
    const path = raw.trim().replace(/\\/g, "/");
    if (path.startsWith("/") || path.split("/").some(part => !part || part === "." || part === "..") || selectedProject.files.some(file => file.path === path)) {
      setError("Invalid path or a file with that path already exists.");
      return;
    }
    const extension = path.split(".").pop()?.toLowerCase() ?? "";
    const language = ({ kt: "kotlin", java: "java", xml: "xml", kts: "kotlin", json: "json", properties: "properties", md: "markdown" } as Record<string, string>)[extension] ?? "text";
    const updated = { ...selectedProject, updatedAt: Date.now(), files: [...selectedProject.files, { path, content: "", language }] };
    try {
      await saveProject(updated);
      setProjects(await listProjects());
      setSelectedPath(path);
      setEditorText("");
      setDirty(false);
      notify("New project file added.");
    } catch (e) { setError(e instanceof Error ? e.message : "Could not add file."); }
  }

  async function deleteCurrentFile() {
    if (!selectedProject || !selectedFile) return;
    if (selectedProject.files.length <= 1) { setError("A project must keep at least one file."); return; }
    if (!window.confirm(`Delete ${selectedPath} from this project?`)) return;
    const files = selectedProject.files.filter(file => file.path !== selectedPath);
    const updated = { ...selectedProject, updatedAt: Date.now(), files };
    await saveProject(updated);
    setProjects(await listProjects());
    setSelectedPath(files[0].path);
    setEditorText(files[0].content);
    setDirty(false);
    notify("Project file deleted.");
  }

  async function saveCurrentFile() {
    if (!selectedProject || !selectedFile) return;
    const updated = { ...selectedProject, updatedAt: Date.now(), files: selectedProject.files.map(f => f.path === selectedPath ? { ...f, content: editorText } : f) };
    try {
      await saveProject(updated);
      setProjects(await listProjects());
      setDirty(false);
      notify("File saved to local project storage.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save file.");
    }
  }

  async function removeProject(project: DroidProject) {
    if (dirty && selectedId === project.id && !window.confirm("Discard unsaved changes and delete this project?")) return;
    if (!window.confirm(`Delete "${project.name}" and all its local files? This cannot be undone.`)) return;
    await deleteProject(project.id);
    setProjects(await listProjects());
    if (selectedId === project.id) {
      setSelectedId("");
      setSelectedPath("");
      setEditorText("");
    }
    notify("Project deleted from this device.");
  }

  async function downloadProject(project: DroidProject) {
    await exportProject(project);
    notify("Project ZIP archive exported.");
  }

  async function downloadJsonBackup(project: DroidProject) {
    await exportProjectJson(project);
    notify("Portable JSON backup exported.");
  }

  async function renameProject(project: DroidProject) {
    const name = window.prompt("New project name", project.name)?.trim();
    if (!name || name === project.name) return;
    if (name.length > 80) { setError("Project names must be 80 characters or fewer."); return; }
    const updated = { ...project, name, updatedAt: Date.now() };
    await saveProject(updated);
    setProjects(await listProjects());
    notify("Project renamed.");
  }

  async function showStorageUsage() {
    if (!navigator.storage?.estimate) { notify("Storage estimate is not supported by this browser."); return; }
    const estimate = await navigator.storage.estimate();
    const used = estimate.usage ?? 0;
    const quota = estimate.quota ?? 0;
    const mb = (n: number) => (n / 1024 / 1024).toFixed(1);
    notify(`Browser storage: ${mb(used)} MB used of ${mb(quota)} MB estimated quota.`);
  }

  async function importProject(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setImporting(true);
    try {
      const project = await importProjectFile(file);
      setProjects(await listProjects());
      setSelectedId(project.id);
      setSelectedPath(project.files[0]?.path ?? "");
      setEditorText(project.files[0]?.content ?? "");
      setDirty(false);
      setActive("Code Editor");
      notify("Project imported and saved locally.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Project import failed.");
    } finally { setImporting(false); }
  }


  async function persistAppSettings(project: DroidProject, patch: Partial<Pick<DroidProject, "version" | "splash">>) {
    const version = { ...project.version, ...(patch.version ?? {}) };
    const splash = { ...project.splash, ...(patch.splash ?? {}) };
    if (!/^\d+\.\d+\.\d+$/.test(version.versionName) || !Number.isSafeInteger(version.versionCode) || version.versionCode < 1) {
      throw new Error("Use versionName such as 1.2.3 and a positive integer versionCode.");
    }
    if (patch.splash && (!/^#[0-9A-Fa-f]{6}$/.test(splash.backgroundColor) || !/^#[0-9A-Fa-f]{6}$/.test(splash.iconBackgroundColor))) throw new Error("Splash colors must be valid six-digit hex colors.");
    let files = [...project.files];
    const put = (path: string, content: string, language = "xml") => {
      const index = files.findIndex(file => file.path === path);
      const next = { path, content, language };
      if (index >= 0) files[index] = next; else files.push(next);
    };
    files = files.map(file => {
      if (file.path === "app/build.gradle.kts" && patch.version) {
        let content = file.content;
        content = content.replace(/versionCode\s*=\s*\d+/, "versionCode = " + version.versionCode);
        content = content.replace(/versionName\s*=\s*"[^"]*"/, 'versionName = "' + version.versionName + '"');
        return { ...file, content };
      }
      if (file.path === "app/src/main/AndroidManifest.xml" && patch.splash) {
        const theme = splash.enabled ? "@style/Theme.DroidLab.Splash" : "@style/Theme.DroidLab.App";
        return { ...file, content: file.content.replace(/android:theme="[^"]*"/, 'android:theme="' + theme + '"') };
      }
      if (patch.splash && file.path.endsWith("MainActivity.kt") && !file.content.includes("installSplashScreen()")) {
        let content = file.content.replace("import android.os.Bundle", "import android.os.Bundle\nimport androidx.core.splashscreen.SplashScreen.Companion.installSplashScreen");
        content = content.replace("        super.onCreate(savedInstanceState)", "        installSplashScreen()\n        super.onCreate(savedInstanceState)");
        return { ...file, content };
      }
      if (patch.splash && file.path.endsWith("MainActivity.java") && !file.content.includes("SplashScreen.installSplashScreen(this)")) {
        let content = file.content.replace("import android.os.Bundle;", "import android.os.Bundle;\nimport androidx.core.splashscreen.SplashScreen;");
        content = content.replace("        super.onCreate(savedInstanceState);", "        SplashScreen.installSplashScreen(this);\n        super.onCreate(savedInstanceState);");
        return { ...file, content };
      }
      return file;
    });
    if (patch.splash) {
      const splashDrawable = "app/src/main/res/drawable/droidlab_splash_icon.xml";
      const legacyDrawable = "app/src/main/res/drawable/droidlab_splash_legacy.xml";
      const splashValues = "app/src/main/res/values/droidlab_splash.xml";
      const splashStyles = "app/src/main/res/values/droidlab_splash_styles.xml";
      const nightStyles = "app/src/main/res/values-night/droidlab_splash_styles.xml";
      const sourceLogoPath = splash.logoPath.trim();
      if (sourceLogoPath) {
        const sourceLogo = project.files.find(file => file.path === sourceLogoPath);
        if (!sourceLogo || !sourceLogoPath.toLowerCase().endsWith(".xml") ||
            !sourceLogo.content.includes("<vector") || !sourceLogo.content.includes("xmlns:android=")) {
          throw new Error("Splash logo must reference an existing Android vector drawable XML file in this project.");
        }
        put(splashDrawable, sourceLogo.content);
      } else {
        const defaultIcon = '<?xml version="1.0" encoding="utf-8"?>\n<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="108dp" android:height="108dp" android:viewportWidth="108" android:viewportHeight="108"><path android:fillColor="' + splash.iconBackgroundColor + '" android:pathData="M0,0h108v108h-108z"/><path android:fillColor="' + splash.backgroundColor + '" android:pathData="M25,25h58v58h-58z"/></vector>\n';
        put(splashDrawable, defaultIcon);
      }
      const colors = '<?xml version="1.0" encoding="utf-8"?>\n<resources><color name="droidlab_splash_background">' + splash.backgroundColor + '</color></resources>\n';
      const appParent = splash.themeMode === "dark" ? "@android:style/Theme.Material.NoActionBar" : "@android:style/Theme.Material.Light.NoActionBar";
      const appStyle = '<style name="Theme.DroidLab.App" parent="' + appParent + '"><item name="android:windowLightStatusBar">' + (splash.themeMode === "light" ? "true" : "false") + '</item></style>';
      const enabledTheme = splash.enabled
        ? splash.android12Api
          ? '<style name="Theme.DroidLab.Splash" parent="Theme.SplashScreen"><item name="windowSplashScreenBackground">@color/droidlab_splash_background</item><item name="windowSplashScreenAnimatedIcon">@drawable/droidlab_splash_icon</item><item name="postSplashScreenTheme">@style/Theme.DroidLab.App</item></style>'
          : '<style name="Theme.DroidLab.Splash" parent="@style/Theme.DroidLab.App"><item name="android:windowBackground">@drawable/droidlab_splash_legacy</item></style>'
        : '<style name="Theme.DroidLab.Splash" parent="@style/Theme.DroidLab.App"/>';
      put(splashValues, colors);
      put(splashStyles, '<?xml version="1.0" encoding="utf-8"?>\n<resources>' + appStyle + enabledTheme + '</resources>\n');
      if (splash.themeMode === "system") {
        const nightApp = '<style name="Theme.DroidLab.App" parent="@android:style/Theme.Material.NoActionBar"><item name="android:windowLightStatusBar">false</item></style>';
        const nightSplash = splash.enabled
          ? splash.android12Api
            ? '<style name="Theme.DroidLab.Splash" parent="Theme.SplashScreen"><item name="windowSplashScreenBackground">@color/droidlab_splash_background</item><item name="windowSplashScreenAnimatedIcon">@drawable/droidlab_splash_icon</item><item name="postSplashScreenTheme">@style/Theme.DroidLab.App</item></style>'
            : '<style name="Theme.DroidLab.Splash" parent="@style/Theme.DroidLab.App"><item name="android:windowBackground">@drawable/droidlab_splash_legacy</item></style>'
          : '<style name="Theme.DroidLab.Splash" parent="@style/Theme.DroidLab.App"/>';
        put(nightStyles, '<?xml version="1.0" encoding="utf-8"?>\n<resources>' + nightApp + nightSplash + '</resources>\n');
      } else {
        files = files.filter(file => file.path !== nightStyles);
      }
      const legacy = '<?xml version="1.0" encoding="utf-8"?>\n<layer-list xmlns:android="http://schemas.android.com/apk/res/android"><item android:drawable="@color/droidlab_splash_background"/><item android:drawable="@drawable/droidlab_splash_icon" android:gravity="center"/></layer-list>\n';
      if (splash.enabled && !splash.android12Api) put(legacyDrawable, legacy);
      else files = files.filter(file => file.path !== legacyDrawable);
      const gradlePath = "app/build.gradle.kts";
      const gradleIndex = files.findIndex(file => file.path === gradlePath);
      if (gradleIndex >= 0) {
        let gradle = files[gradleIndex].content;
        if (splash.enabled && splash.android12Api && !gradle.includes("androidx.core:core-splashscreen")) {
          gradle = gradle.replace(/dependencies\s*\{/, 'dependencies { implementation("androidx.core:core-splashscreen:1.0.1");');
        }
        if ((!splash.enabled || !splash.android12Api) && gradle.includes("androidx.core:core-splashscreen")) {
          gradle = gradle.replace(/\s*implementation\(["']androidx\.core:core-splashscreen:[^"']+["']\);?/, "");
        }
        files[gradleIndex] = { ...files[gradleIndex], content: gradle };
      }
      files = files.map(file => {
        if (file.path === "app/src/main/AndroidManifest.xml") {
          const theme = splash.enabled ? "@style/Theme.DroidLab.Splash" : "@style/Theme.DroidLab.App";
          return { ...file, content: file.content.replace(/android:theme="[^"]*"/, 'android:theme="' + theme + '"') };
        }
        if (file.path.endsWith("MainActivity.kt")) {
          let next = file.content;
          next = next.replace(/\nimport androidx\.core\.splashscreen\.SplashScreen\.Companion\.installSplashScreen/g, "");
          next = next.replace(/\n\s*installSplashScreen\(\)/g, "");
          if (splash.enabled && splash.android12Api) {
            next = next.replace("import android.os.Bundle", "import android.os.Bundle\nimport androidx.core.splashscreen.SplashScreen.Companion.installSplashScreen");
            next = next.replace("        super.onCreate(savedInstanceState)", "        installSplashScreen()\n        super.onCreate(savedInstanceState)");
          }
          return { ...file, content: next };
        }
        if (file.path.endsWith("MainActivity.java")) {
          let next = file.content.replace(/\nimport androidx\.core\.splashscreen\.SplashScreen;/g, "").replace(/\n\s*SplashScreen\.installSplashScreen\(this\);/g, "");
          if (splash.enabled && splash.android12Api) {
            next = next.replace("import android.os.Bundle;", "import android.os.Bundle;\nimport androidx.core.splashscreen.SplashScreen;");
            next = next.replace("        super.onCreate(savedInstanceState);", "        SplashScreen.installSplashScreen(this);\n        super.onCreate(savedInstanceState);");
          }
          return { ...file, content: next };
        }
        return file;
      });
    }
    const releaseHistory = patch.version ? [{ versionName: version.versionName, versionCode: version.versionCode, releaseChannel: version.releaseChannel, changelog: version.changelog, createdAt: Date.now() }, ...(project.releaseHistory ?? [])].filter((item, index, all) => all.findIndex(x => x.versionName === item.versionName && x.versionCode === item.versionCode) === index).slice(0, 50) : (project.releaseHistory ?? []);
    const updated = { ...project, version, splash, files, releaseHistory, updatedAt: Date.now() };
    await saveProject(updated);
    setProjects(current => current.map(item => item.id === project.id ? updated : item));
    notify("App version and generated splash resources saved.");
  }

  async function connectGitHub() {
    const token = githubToken.trim();
    if (!token) { setError("Paste a GitHub fine-grained personal access token first."); return; }
    setGithubBusy(true); setGithubMessage("");
    try {
      const user = await verifyGitHubToken(token);
      const repos = await listGitHubRepos(token);
      setGithubUser(user); setGithubRepos(repos);
      setGithubRepoId(repos[0] ? String(repos[0].id) : "");
      setGithubRef(repos[0]?.default_branch ?? "");
      setGithubMessage(`Connected as @${user.login}. ${repos.length} repositories with push access found.`);
      notify("GitHub connection verified.");
    } catch (e) { setGithubUser(null); setGithubRepos([]); setError(e instanceof Error ? e.message : "GitHub connection failed."); }
    finally { setGithubBusy(false); }
  }

  function disconnectGitHub() {
    setGithubToken(""); setGithubUser(null); setGithubRepos([]); setGithubRepoId(""); setGithubRef("");
    setGithubWorkflows([]); setGithubWorkflowId(""); setGithubRuns([]);
    setGithubMessage("Disconnected. The access token was cleared from this page.");
  }

  async function refreshGitHubRepoData() {
    if (!githubToken || !selectedGitHubRepo) return;
    setGithubBusy(true);
    try {
      const [workflows, runs] = await Promise.all([listGitHubWorkflows(githubToken, selectedGitHubRepo), listGitHubRuns(githubToken, selectedGitHubRepo)]);
      setGithubWorkflows(workflows); setGithubRuns(runs);
      setGithubWorkflowId(workflows[0] ? String(workflows[0].id) : "");
      setGithubMessage(`Loaded ${workflows.length} active workflows and ${runs.length} recent runs.`);
    } catch (e) { setError(e instanceof Error ? e.message : "Could not load repository Actions data."); }
    finally { setGithubBusy(false); }
  }

  async function syncSelectedProject() {
    if (!githubToken || !selectedGitHubRepo || !selectedGitHubProject) { setError("Connect GitHub and select both a repository and a local project."); return; }
    if (dirty && selectedGitHubProject.id === selectedId && !window.confirm("Save the currently edited file before syncing it to GitHub?")) return;
    setGithubBusy(true); setGithubMessage("");
    try {
      let project = selectedGitHubProject;
      if (dirty && selectedGitHubProject.id === selectedId) {
        project = { ...selectedGitHubProject, updatedAt: Date.now(), files: selectedGitHubProject.files.map(file => file.path === selectedPath ? { ...file, content: editorText } : file) };
        await saveProject(project); setProjects(await listProjects()); setDirty(false);
      }
      const result = await syncProjectToGitHub(githubToken, selectedGitHubRepo, project);
      setGithubSyncPath(result.url);
      setGithubMessage(`Synced ${project.files.length} files in one commit: ${result.commit.slice(0, 7)}`);
      notify("Project source synced to GitHub.");
      await refreshGitHubRepoData();
    } catch (e) { setError(e instanceof Error ? e.message : "Project sync failed."); }
    finally { setGithubBusy(false); }
  }

  async function runAndroidBuild(task?: string) {
    const project = projects.find(item => item.id === releaseProjectId);
    if (!githubToken || !selectedGitHubRepo || !project) {
      setError("Connect GitHub, choose a repository and select a local Android project first.");
      setActive("GitHub Bridge");
      return;
    }
    setGithubBusy(true);
    setGithubMessage("");
    try {
      const sync = await syncProjectToGitHub(githubToken, selectedGitHubRepo, project);
      setGithubSyncPath(sync.url);
      const workflows = githubWorkflows.length ? githubWorkflows : await listGitHubWorkflows(githubToken, selectedGitHubRepo);
      const workflow = workflows.find(item => item.path.endsWith("/android-build.yml") || item.path === "android-build.yml");
      if (!workflow) throw new Error("The DroidLab Android Build workflow was not found in this repository. Ensure .github/workflows/android-build.yml is committed.");
      await dispatchGitHubWorkflow(githubToken, selectedGitHubRepo, workflow.id, githubRef.trim() || selectedGitHubRepo.default_branch, {
        project_path: "droidlab-projects/" + project.id,
        build_type: androidBuildType,
        gradle_task: task ?? ""
      });
      setGithubMessage("Project synced and " + (task ? "Gradle task " + task : androidBuildType.toUpperCase() + " Android build") + " dispatched. Open the workflow run to inspect logs and download artifacts.");
      notify("Android build dispatched to GitHub Actions.");
      const runs = await listGitHubRuns(githubToken, selectedGitHubRepo);
      setGithubRuns(runs);
    } catch (error) {
      setError(error instanceof Error ? error.message : "Android build could not be started.");
    } finally {
      setGithubBusy(false);
    }
  }

  async function runGradleTask(project: DroidProject, task: string) {
    if (!githubToken || !selectedGitHubRepo) {
      setError("Connect GitHub and choose a repository before running a remote Gradle task.");
      setActive("GitHub Bridge");
      return;
    }
    if (!["tasks","projects","assembleDebug","assembleRelease","bundleRelease","test","lint","dependencies","clean"].includes(task)) {
      setError("This Gradle task is not permitted.");
      return;
    }
    setGithubBusy(true);
    setGithubMessage("");
    try {
      await syncProjectToGitHub(githubToken, selectedGitHubRepo, project);
      const workflows = githubWorkflows.length ? githubWorkflows : await listGitHubWorkflows(githubToken, selectedGitHubRepo);
      const workflow = workflows.find(item => item.path.endsWith("/android-build.yml") || item.path === "android-build.yml");
      if (!workflow) throw new Error("The Android build workflow is not available in the selected repository.");
      await dispatchGitHubWorkflow(githubToken, selectedGitHubRepo, workflow.id, githubRef.trim() || selectedGitHubRepo.default_branch, {
        project_path: "droidlab-projects/" + project.id,
        build_type: task === "assembleRelease" || task === "bundleRelease" ? "release" : "debug",
        gradle_task: task
      });
      setGithubMessage("Gradle task " + task + " dispatched. Check Actions logs for its output.");
      const runs = await listGitHubRuns(githubToken, selectedGitHubRepo);
      setGithubRuns(runs);
      notify("Remote Gradle task dispatched.");
    } catch (error) {
      setError(error instanceof Error ? error.message : "Gradle task dispatch failed.");
    } finally {
      setGithubBusy(false);
    }
  }

  async function runSelectedWorkflow() {
    if (!githubToken || !selectedGitHubRepo || !githubWorkflowId) return;
    setGithubBusy(true);
    try {
      const workflow = githubWorkflows.find(item => String(item.id) === githubWorkflowId);
      if (!workflow) throw new Error("Select an active workflow.");
      await dispatchGitHubWorkflow(githubToken, selectedGitHubRepo, workflow.id, githubRef.trim() || selectedGitHubRepo.default_branch);
      setGithubMessage(`Workflow dispatch requested: ${workflow.name}. Refresh recent runs to see its status.`);
      notify("GitHub Actions workflow dispatched.");
    } catch (e) { setError(e instanceof Error ? e.message : "Workflow dispatch failed."); }
    finally { setGithubBusy(false); }
  }

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
        if (active === "Code Editor" && selectedProject && dirty) {
          event.preventDefault();
          void saveCurrentFile();
        }
      }
    };
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      if (dirty) {
        event.preventDefault();
        event.returnValue = "";
      }
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("beforeunload", onBeforeUnload);
    };
  }, [active, selectedProject, dirty, editorText, selectedPath]);

  const isEditor = active === "Code Editor" && !!selectedProject;
  return <div className="app-shell">
    <aside className={`sidebar ${menuOpen ? "sidebar-open" : ""}`}>
      <div className="brand"><div className="brand-mark"><Cpu size={21} /></div><div><strong>DroidLab</strong><span>BUILD NATIVE. BUILD ANYWHERE.</span></div><button className="icon-btn mobile-close" onClick={() => setMenuOpen(false)} aria-label="Close menu"><X size={19}/></button></div>
      <div className="workspace-switch"><div className="workspace-avatar">P</div><div><strong>Personal Workspace</strong><span>Local device storage</span></div><ChevronDown size={15}/></div>
      <nav>{navigation.map(group => <div className="nav-group" key={group.label}><div className="nav-label">{group.label}</div>{group.items.map(item => <button key={item.label} className={`nav-item ${active === item.label ? "active" : ""}`} onClick={() => { if (item.label === "Create App") { setShowCreate(true); setMenuOpen(false); return; } if (dirty && !window.confirm("Discard unsaved changes and leave the editor?")) return; setDirty(false); setActive(item.label); setMenuOpen(false); }}><item.icon size={17}/><span>{item.label}</span>{item.label === "Build Center" && <i className="nav-dot"/>}</button>)}</div>)}</nav>
      <div className="sidebar-bottom"><div className="usage-card"><div className="usage-icon"><HardDrive size={16}/></div><div><strong>Local-first workspace</strong><span>Projects are saved in this browser.</span></div><button className="storage-info-btn" onClick={showStorageUsage} aria-label="Check browser storage" title="Check browser storage"><HardDrive size={15}/></button><CheckCircle2 size={16} className="good-icon"/></div><button className="nav-item" onClick={() => notify("Documentation will be added in a later phase.")}><CircleHelp size={17}/><span>Documentation</span></button><button className="nav-item" onClick={() => notify("Workspace settings are planned.")}><Settings2 size={17}/><span>Settings</span></button><div className="profile"><div className="profile-avatar">DL</div><div><strong>Developer</strong><span>Personal workspace</span></div><ChevronDown size={15}/></div></div>
    </aside>
    {menuOpen && <button className="scrim" aria-label="Close navigation" onClick={() => setMenuOpen(false)}/>}
    <main className="main-area">
      <header className="topbar"><div className="topbar-left"><button className="icon-btn menu-trigger" onClick={() => setMenuOpen(true)} aria-label="Open menu"><Menu size={20}/></button><div className="breadcrumb">Workspace <span>/</span> <strong>{isEditor ? selectedProject.name : active}</strong></div></div><div className="topbar-actions"><div className="system-status"><i/> Local workspace ready</div><button className="icon-btn" aria-label="Notifications" onClick={() => notify("No new notifications.")}><Bell size={18}/></button><div className="top-avatar">DL</div></div></header>
      <div className="content">
        {error && <div className="error-banner"><AlertTriangle size={16}/><span>{error}</span><button onClick={() => setError("")}>Dismiss</button></div>}
        {isEditor ? <section className="editor-workspace">
          <div className="editor-toolbar"><button className="text-btn" onClick={() => { if (dirty && !window.confirm("Discard unsaved changes and leave the editor?")) return; setDirty(false); setActive("My Projects"); setSelectedId(""); }}><ArrowLeft size={15}/> All projects</button><div className="editor-actions"><span className={dirty ? "dirty-indicator" : "saved-indicator"}>{dirty ? "Unsaved changes" : "All changes saved"}</span><button className="outline-btn" onClick={() => downloadProject(selectedProject)}><Download size={14}/> Export</button><button className="primary-btn" onClick={saveCurrentFile} disabled={!dirty}><Save size={15}/> Save file</button></div></div>
          <div className="editor-project-head"><div className="project-icon project-icon-1"><Code2 size={18}/></div><div><h1>{selectedProject.name}</h1><p>{selectedProject.packageName} · {selectedProject.language} · Native Android starter</p></div></div>
          <div className="editor-layout"><aside className="file-explorer"><div className="explorer-head"><span>PROJECT FILES</span><div className="explorer-actions"><button onClick={addProjectFile} aria-label="Add file" title="Add file"><Plus size={13}/></button><button onClick={deleteCurrentFile} aria-label="Delete selected file" title="Delete selected file"><Trash2 size={13}/></button><span>{selectedProject.files.length} files</span></div></div>{selectedProject.files.map(file => <button key={file.path} className={`file-item ${selectedPath === file.path ? "file-active" : ""}`} onClick={() => openFile(file.path)}><FileCode2 size={14}/><span>{file.path.split("/").pop()}</span></button>)}</aside><section className="code-panel"><div className="code-tab"><FileCode2 size={14}/><span>{selectedPath.split("/").pop()}</span><span className="code-language">{selectedFile?.language}</span></div><textarea className="code-editor" spellCheck={false} value={editorText} onChange={e => { setEditorText(e.target.value); setDirty(true); }} aria-label="Source code editor" /> <div className="editor-status"><span>{selectedPath}</span><span>UTF-8 · {editorText.split("\n").length} lines</span></div></section></div>
          <div className="editor-note"><ShieldCheck size={15}/> Your code is stored locally in this browser. Cloud sync and Android compilation will be connected in later phases.</div>
        </section> : active === "Overview" ? <>
          <section className="welcome-row"><div><div className="eyebrow"><Sparkles size={13}/> YOUR ANDROID WORKSPACE</div><h1>Build something <span>remarkable.</span></h1><p>Your native Android development studio, ready wherever you are.</p></div><div className="project-tools"><label className="outline-btn import-btn"><ArrowDownToLine size={15}/>{importing ? "Importing…" : "Import"}<input type="file" accept=".zip,.json" onChange={importProject} hidden /></label><button className="primary-btn" onClick={() => setShowCreate(true)}><Plus size={17}/> New project</button></div></section>
          <section className="hero-panel"><div className="hero-copy"><div className="hero-tag"><span/> MOBILE DEVELOPMENT, REIMAGINED</div><h2>Your ideas.<br/>Native Android power.</h2><p>Write Kotlin or Java, edit native project files, and prepare real APK and AAB builds from your phone.</p><button className="hero-btn" onClick={() => setShowCreate(true)}>Create a native app <ArrowRight size={16}/></button><div className="hero-foot"><ShieldCheck size={14}/> Local-first projects <span>·</span> Free-tier build pipeline</div></div><div className="hero-art"><div className="orbit orbit-one"/><div className="orbit orbit-two"/><div className="phone-card"><div className="phone-speaker"/><div className="phone-screen"><div className="app-mini-icon"><Code2 size={25}/></div><b>Native by design.</b><span>Built with DroidLab</span><div className="mini-bars"><i/><i/><i/></div></div></div><div className="floating-chip chip-code"><Code2 size={15}/> Kotlin</div><div className="floating-chip chip-build"><CheckCircle2 size={15}/> Project ready</div><div className="hero-glow"/></div></section>
          <section className="section-heading"><div><h3>Workspace overview</h3><p>Your development activity at a glance.</p></div><button className="text-btn" onClick={() => setActive("My Projects")}>View all projects <ArrowRight size={15}/></button></section>
          <div className="stats-grid"><div className="stat-card"><div className="stat-top"><span>Projects</span><FolderGit2 size={17}/></div><strong>{projects.length.toString().padStart(2, "0")}</strong><small>Saved on this device</small></div><div className="stat-card"><div className="stat-top"><span>Native templates</span><FileCode2 size={17}/></div><strong>02</strong><small>Kotlin and Java starter</small></div><div className="stat-card"><div className="stat-top"><span>Builds completed</span><Clock3 size={17}/></div><strong>—</strong><small>Android CI not connected yet</small></div><div className="stat-card"><div className="stat-top"><span>Storage</span><HardDrive size={17}/></div><strong>Local</strong><small>IndexedDB browser storage</small></div></div>
          <section className="projects-section"><div className="section-heading project-heading"><div><h3>Recent projects</h3><p>Pick up where you left off.</p></div><div className="project-tools"><label className="search-box"><Search size={16}/><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search projects"/></label><button className="outline-btn" onClick={() => setShowCreate(true)}><Plus size={15}/> New</button></div></div><ProjectList projects={filtered} loading={loading} openProject={openProject} removeProject={removeProject} downloadProject={downloadProject} downloadJsonBackup={downloadJsonBackup} renameProject={renameProject}/></section>
        </> : active === "My Projects" ? <>
          <section className="welcome-row"><div><div className="eyebrow"><FolderGit2 size={13}/> PROJECT LIBRARY</div><h1>My <span>Projects.</span></h1><p>Native Android workspaces stored on this device.</p></div><div className="project-tools"><label className="outline-btn import-btn"><ArrowDownToLine size={15}/>{importing ? "Importing…" : "Import"}<input type="file" accept=".zip,.json" onChange={importProject} hidden /></label><button className="primary-btn" onClick={() => setShowCreate(true)}><Plus size={17}/> New project</button></div></section>
          <div className="project-tools library-search"><label className="search-box"><Search size={16}/><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search projects"/></label></div>
          <ProjectList projects={filtered} loading={loading} openProject={openProject} removeProject={removeProject} downloadProject={downloadProject} downloadJsonBackup={downloadJsonBackup} renameProject={renameProject}/>
        </> : ["Icon Library", "API Library", "Dependency Manager"].includes(active) ? <LibraryStudio module={active} projects={projects} onProjectUpdated={async updated => { await saveProject(updated); setProjects(await listProjects()); notify("Project configuration saved."); }} /> : active === "App Setup" ? <section className="github-page">
          <div className="welcome-row"><div><div className="eyebrow"><Smartphone size={14}/> PER-APP CONFIGURATION</div><h1>App <span>Setup.</span></h1><p>Manage splash screen and independent Android version controls for each project.</p></div></div>
          <div className="github-card">
            <div className="github-card-title"><FolderGit2 size={19}/><div><h2>Select application</h2><p>Settings are isolated per project.</p></div></div>
            <select className="modal-input github-select" value={selectedId} onChange={e => { const p = projects.find(item => item.id === e.target.value); setSelectedId(e.target.value); if (p) { setSelectedPath(p.files[0]?.path ?? ""); setEditorText(p.files[0]?.content ?? ""); setDirty(false); } }}>
              <option value="">Choose a project</option>{projects.map(project => <option key={project.id} value={project.id}>{project.name} · {project.packageName}</option>)}
            </select>
          </div>
          {selectedProject ? <>
            <div className="github-grid">
              <div className="github-card">
                <div className="github-card-title"><GitCommit size={19}/><div><h2>App version manager</h2><p>Version settings belong to {selectedProject.name} only.</p></div></div>
                <label className="field-label">Version name</label>
                <input className="modal-input" value={selectedProject.version.versionName} onChange={e => { const p = { ...selectedProject, version: { ...selectedProject.version, versionName: e.target.value } }; setProjects(items => items.map(item => item.id === p.id ? p : item)); }} placeholder="1.0.0"/>
                <label className="field-label">Version code (Android integer)</label>
                <input className="modal-input" type="number" min="1" step="1" value={selectedProject.version.versionCode} onChange={e => { const n = Number(e.target.value); const p = { ...selectedProject, version: { ...selectedProject.version, versionCode: Number.isSafeInteger(n) && n > 0 ? n : selectedProject.version.versionCode } }; setProjects(items => items.map(item => item.id === p.id ? p : item)); }}/>
                <label className="field-label">Release channel</label>
                <select className="modal-input" value={selectedProject.version.releaseChannel} onChange={e => { const p = { ...selectedProject, version: { ...selectedProject.version, releaseChannel: e.target.value as DroidProject["version"]["releaseChannel"] } }; setProjects(items => items.map(item => item.id === p.id ? p : item)); }}>
                  <option value="development">Development</option><option value="internal">Internal</option><option value="beta">Beta</option><option value="production">Production</option>
                </select>
                <label className="field-label">Release notes / changelog</label>
                <textarea className="modal-input" rows={3} value={selectedProject.version.changelog} onChange={e => { const p = { ...selectedProject, version: { ...selectedProject.version, changelog: e.target.value } }; setProjects(items => items.map(item => item.id === p.id ? p : item)); }}/>
                <div className="project-tools" style={{marginTop:14,flexWrap:"wrap"}}>
                  <button className="outline-btn" onClick={() => { const [a,b,c] = selectedProject.version.versionName.split(".").map(v => Number(v) || 0); const p = { ...selectedProject, version: { ...selectedProject.version, versionName: `${a}.${b}.${c+1}` } }; setProjects(items => items.map(item => item.id === p.id ? p : item)); }}>Patch +</button>
                  <button className="outline-btn" onClick={() => { const [a,b] = selectedProject.version.versionName.split(".").map(v => Number(v) || 0); const p = { ...selectedProject, version: { ...selectedProject.version, versionName: `${a}.${b+1}.0` } }; setProjects(items => items.map(item => item.id === p.id ? p : item)); }}>Minor +</button>
                  <button className="outline-btn" onClick={() => { const [a] = selectedProject.version.versionName.split(".").map(v => Number(v) || 0); const p = { ...selectedProject, version: { ...selectedProject.version, versionName: `${a+1}.0.0` } }; setProjects(items => items.map(item => item.id === p.id ? p : item)); }}>Major +</button>
                  <button className="outline-btn" onClick={() => { const p = { ...selectedProject, version: { ...selectedProject.version, versionCode: selectedProject.version.versionCode + 1 } }; setProjects(items => items.map(item => item.id === p.id ? p : item)); }}>Version code +1</button>
                </div>
                <button className="primary-btn" style={{marginTop:14}} onClick={() => { const v = selectedProject.version; if (!/^\\d+\\.\\d+\\.\\d+$/.test(v.versionName) || !Number.isSafeInteger(v.versionCode) || v.versionCode < 1) { setError("Use semantic version format such as 1.2.3 and a positive integer version code."); return; } void persistAppSettings(selectedProject, { version: v }); }}><Save size={15}/> Save version settings</button>
                <div className="github-footer-note">Gradle app/build.gradle.kts versionCode and versionName are updated when you save. Version code should increase for every published release.</div>
                <div className="release-history"><strong>Version history</strong>{(selectedProject.releaseHistory ?? []).length ? selectedProject.releaseHistory.map((item,index)=><div className="release-history-row" key={item.versionCode+"-"+item.versionName}><div><b>v{item.versionName} · {item.versionCode}</b><small>{item.releaseChannel} · {new Date(item.createdAt).toLocaleString()}</small>{item.changelog&&<small>{item.changelog}</small>}</div>{index===0&&<span>Latest</span>}</div>) : <small>No saved release versions yet. Saving version settings records a snapshot.</small>}</div>
              </div>
              <div className="github-card">
                <div className="github-card-title"><Smartphone size={19}/><div><h2>Splash screen manager</h2><p>Separate from the launcher app icon.</p></div></div>
                <label className="field-label">Splash screen</label>
                <select className="modal-input" value={selectedProject.splash.enabled ? "enabled" : "disabled"} onChange={e => { const p = { ...selectedProject, splash: { ...selectedProject.splash, enabled: e.target.value === "enabled" } }; setProjects(items => items.map(item => item.id === p.id ? p : item)); }}>
                  <option value="enabled">Enabled</option><option value="disabled">Disabled</option>
                </select>
                <label className="field-label">Logo / image project path</label>
                <input className="modal-input" value={selectedProject.splash.logoPath} onChange={e => { const p = { ...selectedProject, splash: { ...selectedProject.splash, logoPath: e.target.value } }; setProjects(items => items.map(item => item.id === p.id ? p : item)); }} placeholder="app/src/main/res/drawable/splash_logo.xml"/>
                <label className="field-label">Background color</label>
                <input className="modal-input" type="color" value={selectedProject.splash.backgroundColor} onChange={e => { const p = { ...selectedProject, splash: { ...selectedProject.splash, backgroundColor: e.target.value } }; setProjects(items => items.map(item => item.id === p.id ? p : item)); }}/>
                <label className="field-label">Icon background color</label>
                <input className="modal-input" type="color" value={selectedProject.splash.iconBackgroundColor} onChange={e => { const p = { ...selectedProject, splash: { ...selectedProject.splash, iconBackgroundColor: e.target.value } }; setProjects(items => items.map(item => item.id === p.id ? p : item)); }}/>
                <label className="field-label">Theme mode</label>
                <select className="modal-input" value={selectedProject.splash.themeMode} onChange={e => { const p = { ...selectedProject, splash: { ...selectedProject.splash, themeMode: e.target.value as DroidProject["splash"]["themeMode"] } }; setProjects(items => items.map(item => item.id === p.id ? p : item)); }}>
                  <option value="system">Follow system</option><option value="light">Light</option><option value="dark">Dark</option>
                </select>
                <label className="field-label">Android 12+ SplashScreen API</label>
                <select className="modal-input" value={selectedProject.splash.android12Api ? "yes" : "no"} onChange={e => { const p = { ...selectedProject, splash: { ...selectedProject.splash, android12Api: e.target.value === "yes" } }; setProjects(items => items.map(item => item.id === p.id ? p : item)); }}>
                  <option value="yes">Use platform SplashScreen API</option><option value="no">Do not configure API</option>
                </select>
                <div className="splash-preview" style={{background:selectedProject.splash.backgroundColor, color:selectedProject.splash.iconBackgroundColor}}><div style={{background:selectedProject.splash.iconBackgroundColor,color:selectedProject.splash.backgroundColor}}>DL</div><strong>{selectedProject.name}</strong><small>Splash preview · {selectedProject.splash.themeMode}</small></div>
                <button className="primary-btn" style={{marginTop:14}} onClick={() => void persistAppSettings(selectedProject, { splash: selectedProject.splash })}><Save size={15}/> Save splash settings</button>
                <div className="github-footer-note">These settings are saved in the project. Android resource/theme generation and on-device launch verification are a later build-engine step.</div>
              </div>
            </div>
          </> : <div className="empty-state">Create or select a project to manage its version and splash screen.</div>}
        </section> : active === "GitHub Bridge" ? <section className="github-page">
          <div className="welcome-row"><div><div className="eyebrow"><Github size={14}/> SOURCE CONTROL</div><h1>GitHub <span>Bridge.</span></h1><p>Connect a repository, sync a local project, and dispatch GitHub Actions workflows.</p></div><div className={`github-connection-pill ${githubUser ? "connected" : ""}`}><i/>{githubUser ? `@${githubUser.login}` : "Not connected"}</div></div>
          <div className="github-security-note"><KeyRound size={17}/><div><strong>Temporary token session</strong><span>Your token stays in page memory only. It is not saved to IndexedDB or localStorage. Disconnect or close this page to clear it.</span></div></div>
          {!githubUser ? <div className="github-card"><div className="github-card-title"><Github size={20}/><div><h2>Connect your GitHub account</h2><p>Use a fine-grained personal access token created on GitHub.</p></div></div><label className="field-label">Personal access token</label><input className="modal-input github-token-input" type="password" autoComplete="off" value={githubToken} onChange={e => setGithubToken(e.target.value)} placeholder="github_pat_••••••••••••"/><div className="github-help"><strong>Required token permissions</strong><span>Repository access: choose the repositories you want.</span><span>Contents: Read and write.</span><span>Actions: Read and write.</span><span>Metadata: Read-only (automatic).</span><a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noreferrer">Create a fine-grained token <ExternalLink size={13}/></a></div><button className="primary-btn" disabled={githubBusy || !githubToken.trim()} onClick={connectGitHub}>{githubBusy ? <RefreshCw size={15}/> : <Github size={16}/>} Verify and connect</button></div> :
          <div className="github-grid">
            <div className="github-card"><div className="github-card-title"><Github size={19}/><div><h2>Repository</h2><p>Select a repository with write access.</p></div><button className="text-btn" onClick={disconnectGitHub}><LogOut size={14}/> Disconnect</button></div><label className="field-label">GitHub repository</label><select className="modal-input github-select" value={githubRepoId} onChange={e => { const nextRepo = githubRepos.find(repo => String(repo.id) === e.target.value); setGithubRepoId(e.target.value); setGithubRef(nextRepo?.default_branch ?? ""); setGithubWorkflows([]); setGithubRuns([]); }}><option value="">Select repository</option>{githubRepos.map(repo => <option key={repo.id} value={String(repo.id)}>{repo.full_name}{repo.private ? " · Private" : ""}</option>)}</select>{selectedGitHubRepo && <div className="github-repo-meta"><span>{selectedGitHubRepo.private ? "Private" : "Public"} repository</span><span>Default branch: {selectedGitHubRepo.default_branch}</span><a href={selectedGitHubRepo.html_url} target="_blank" rel="noreferrer">Open on GitHub <ExternalLink size={12}/></a></div>}<button className="outline-btn" disabled={!selectedGitHubRepo || githubBusy} onClick={refreshGitHubRepoData}><RefreshCw size={14}/> Load workflows & runs</button></div>
            <div className="github-card"><div className="github-card-title"><FolderGit2 size={19}/><div><h2>Sync local project</h2><p>Publish files into a dedicated project folder.</p></div></div><label className="field-label">Local DroidLab project</label><select className="modal-input github-select" value={githubProjectId} onChange={e => setGithubProjectId(e.target.value)}><option value="">Select local project</option>{projects.map(project => <option key={project.id} value={project.id}>{project.name} · {project.language}</option>)}</select><div className="github-sync-path"><span>Repository path</span><code>droidlab-projects/{githubProjectId || "project-id"}/</code><small>Only this project folder is updated. Other repository files are preserved.</small></div><button className="primary-btn" disabled={!selectedGitHubRepo || !selectedGitHubProject || githubBusy} onClick={syncSelectedProject}>{githubBusy ? <RefreshCw size={15}/> : <GitCommit size={16}/>} Sync project source</button>{githubSyncPath && <a className="github-result-link" href={githubSyncPath} target="_blank" rel="noreferrer">View synced project <ExternalLink size={13}/></a>}</div>
            <div className="github-card"><div className="github-card-title"><Workflow size={19}/><div><h2>GitHub Actions</h2><p>Dispatch an existing workflow manually.</p></div></div><label className="field-label">Active workflow</label><select className="modal-input github-select" value={githubWorkflowId} onChange={e => setGithubWorkflowId(e.target.value)}><option value="">Select workflow</option>{githubWorkflows.map(workflow => <option key={workflow.id} value={String(workflow.id)}>{workflow.name} · {workflow.path}</option>)}</select><label className="field-label">Branch or tag ref</label><input className="modal-input github-token-input" value={githubRef} onChange={e => setGithubRef(e.target.value)} placeholder={selectedGitHubRepo?.default_branch ?? "main"}/><div className="github-repo-meta"><span>Default: {selectedGitHubRepo?.default_branch ?? "—"}</span><span>Workflow file must already exist on the selected ref.</span></div><button className="outline-btn" disabled={!githubWorkflowId || githubBusy} onClick={runSelectedWorkflow}><Workflow size={15}/> Dispatch workflow</button></div>
            <div className="github-card"><div className="github-card-title"><Activity size={19}/><div><h2>Recent workflow runs</h2><p>Latest Actions activity.</p></div><button className="text-btn" disabled={!selectedGitHubRepo || githubBusy} onClick={refreshGitHubRepoData}><RefreshCw size={14}/></button></div>{githubRuns.length ? <div className="github-run-list">{githubRuns.map(run => <div className="github-run-row" key={run.id}><div><strong>{run.name}</strong><span>{run.display_title || run.head_branch} · {new Date(run.created_at).toLocaleString()}</span></div><span className={`github-run-status ${run.conclusion === "success" ? "ok" : run.conclusion === "failure" ? "failed" : ""}`}>{run.status === "completed" ? run.conclusion : run.status}</span><a href={run.html_url} target="_blank" rel="noreferrer" aria-label="Open workflow run"><ExternalLink size={14}/></a></div>)}</div> : <div className="empty-state compact-empty">Load repository workflows and runs to see activity.</div>}</div>
          </div>}
          {githubMessage && <div className="github-feedback"><CheckCircle2 size={15}/>{githubMessage}</div>}
          <div className="github-footer-note"><ShieldCheck size={15}/> Phase 3 source bridge only. Android SDK/Gradle APK and AAB build pipelines are Phase 4; syncing source does not create an APK.</div>
        </section> : active === "Build Center" ? <section className="github-page">
          <div className="welcome-row"><div><div className="eyebrow"><Hammer size={14}/> NATIVE BUILD ENGINE</div><h1>Build <span>Center.</span></h1><p>Sync your selected Android project and run a real Gradle build on a JDK + Android SDK runner.</p></div></div>
          {!githubUser ? <div className="github-card"><h2>GitHub connection required</h2><p>Connect your personal GitHub account to dispatch builds and retrieve workflow artifacts.</p><button className="primary-btn" onClick={() => setActive("GitHub Bridge")}>Open GitHub Bridge <ArrowRight size={15}/></button></div> : <>
          <div className="github-card"><div className="github-card-title"><Hammer size={18}/><div><h2>Configure Android build</h2><p>The source project is synced first; then GitHub Actions runs Gradle.</p></div></div>
            <label className="field-label">GitHub repository</label><select className="modal-input github-select" value={githubRepoId} onChange={e=>setGithubRepoId(e.target.value)}><option value="">Select repository</option>{githubRepos.map(repo=><option key={repo.id} value={String(repo.id)}>{repo.full_name}</option>)}</select>
            <label className="field-label">Local Android project</label><select className="modal-input github-select" value={releaseProjectId} onChange={e=>setReleaseProjectId(e.target.value)}><option value="">Select project</option>{projects.map(project=><option key={project.id} value={project.id}>{project.name} · {project.packageName}</option>)}</select>
            <label className="field-label">Build type</label><div className="language-switch"><button className={androidBuildType==="debug"?"language-active":""} onClick={()=>setAndroidBuildType("debug")}>Debug APK</button><button className={androidBuildType==="release"?"language-active":""} onClick={()=>setAndroidBuildType("release")}>Release APK + AAB</button></div>
            <div className="library-notice"><ShieldCheck size={16}/><span>Release mode currently creates unsigned release APK/AAB unless signing secrets and signing configuration are added to the Android project. Do not distribute unsigned release files.</span></div>
            <button className="primary-btn" disabled={githubBusy||!selectedGitHubRepo||!releaseProjectId} onClick={()=>void runAndroidBuild()}>{githubBusy?<RefreshCw size={15}/>:<Hammer size={15}/>} Sync project & build</button>
          </div>
          <div className="github-card"><div className="github-card-title"><Activity size={18}/><div><h2>Recent build activity</h2><p>GitHub Actions runs for the selected repository.</p></div><button className="text-btn" onClick={()=>void refreshGitHubRepoData()}><RefreshCw size={14}/></button></div>{githubRuns.length?<div className="github-run-list">{githubRuns.map(run=><div className="github-run-row" key={run.id}><div><strong>{run.name}</strong><span>{run.display_title||run.head_branch} · {new Date(run.created_at).toLocaleString()}</span></div><span className={"github-run-status "+(run.conclusion==="success"?"ok":run.conclusion==="failure"?"failed":"")}>{run.status==="completed"?run.conclusion:run.status}</span><a href={run.html_url} target="_blank" rel="noreferrer">Open logs <ExternalLink size={13}/></a></div>)}</div>:<div className="empty-state compact-empty">No build runs loaded yet.</div>}</div>
          </>}
          {githubMessage&&<div className="github-feedback"><CheckCircle2 size={15}/>{githubMessage}</div>}
        </section> : active === "Release Manager" ? <section className="github-page">
          <div className="welcome-row"><div><div className="eyebrow"><ArrowDownToLine size={14}/> APP RELEASES</div><h1>Release <span>Manager.</span></h1><p>Per-app release versions, channels and changelog snapshots.</p></div></div>
          <div className="github-card"><label className="field-label">Select Android app</label><select className="modal-input github-select" value={releaseProjectId} onChange={e=>setReleaseProjectId(e.target.value)}><option value="">Select project</option>{projects.map(project=><option key={project.id} value={project.id}>{project.name} · v{project.version.versionName} ({project.version.versionCode})</option>)}</select></div>
          {projects.find(project=>project.id===releaseProjectId) ? <div className="github-card"><h2>Release history</h2>{(projects.find(project=>project.id===releaseProjectId)?.releaseHistory??[]).length ? projects.find(project=>project.id===releaseProjectId)!.releaseHistory.map(record=><div className="release-history-row" key={record.versionCode+"-"+record.versionName}><div><b>v{record.versionName} · code {record.versionCode}</b><small>{record.releaseChannel} · {new Date(record.createdAt).toLocaleString()}</small><small>{record.changelog}</small></div><span>Saved</span></div>) : <div className="empty-state compact-empty">No release snapshots yet. Update and save this app's version in App Setup.</div>}<button className="primary-btn" onClick={()=>{setActive("App Setup");setSelectedId(releaseProjectId);}}>Manage app version <ArrowRight size={15}/></button><button className="outline-btn" onClick={()=>{setActive("Build Center");setAndroidBuildType("release");}}>Prepare release build <Hammer size={15}/></button></div> : <div className="empty-state">Select an app to view its version history.</div>}
        </section> : <DeveloperTools module={active} selectedProject={selectedProject ?? projects.find(project => project.id === releaseProjectId)} onProjectUpdated={updated => { setProjects(items => items.map(item => item.id === updated.id ? updated : item)); if (selectedId === updated.id) { setSelectedId(updated.id); } }} onRunTask={runGradleTask} notify={notify}/>}
        <section className="bottom-grid"><div className="quick-card"><div className="quick-icon"><Blocks size={19}/></div><div><h3>Native project templates</h3><p>Create Kotlin or Java Android starter projects with Gradle and Manifest files.</p><button onClick={() => setShowCreate(true)}>Create a project <ArrowRight size={14}/></button></div></div><div className="quick-card"><div className="quick-icon purple"><Activity size={19}/></div><div><h3>Remote build pipeline</h3><p>GitHub Actions Android SDK build integration is the next milestone.</p><button onClick={() => setActive("Build Center")}>View Build Center <ArrowRight size={14}/></button></div></div></section>
        <footer><span>© 2026 DroidLab</span><span>Build native. Build anywhere.</span><span><i/> Project engine foundation</span></footer>
      </div>
    </main>
    {showCreate && <div className="modal-backdrop" onClick={() => setShowCreate(false)}><div className="modal" onClick={e => e.stopPropagation()}><button className="icon-btn modal-close" onClick={() => setShowCreate(false)}><X size={18}/></button><div className="modal-symbol"><FilePlus2 size={23}/></div><div className="eyebrow">NEW ANDROID PROJECT</div><h2>Create a native app</h2><p>Generate a starter project with source code, AndroidManifest.xml and Gradle configuration. It will be saved locally on this device.</p><label className="field-label">Project name</label><input className="modal-input" value={newName} onChange={e => setNewName(e.target.value)} placeholder="e.g. My Awesome App" autoFocus/><label className="field-label language-label">Programming language</label><div className="language-switch"><button className={newLanguage === "Kotlin" ? "language-active" : ""} onClick={() => setNewLanguage("Kotlin")}><Code2 size={15}/> Kotlin</button><button className={newLanguage === "Java" ? "language-active" : ""} onClick={() => setNewLanguage("Java")}><Braces size={15}/> Java</button></div><div className="template-choice"><div className="template-logo"><Smartphone size={17}/></div><div><strong>Empty Activity · {newLanguage}</strong><span>Android Gradle project · min SDK 23</span></div><CheckCircle2 size={17}/></div><button className="primary-btn modal-submit" onClick={createProject} disabled={!newName.trim()}>Create native project <ArrowRight size={16}/></button></div></div>}
    {toast && <div className="toast"><CheckCircle2 size={17}/>{toast}</div>}
  </div>;
}

function ProjectList({ projects, loading, openProject, removeProject, downloadProject, downloadJsonBackup, renameProject }: { projects: DroidProject[]; loading: boolean; openProject: (p: DroidProject) => void; removeProject: (p: DroidProject) => void; downloadProject: (p: DroidProject) => void; downloadJsonBackup: (p: DroidProject) => void; renameProject: (p: DroidProject) => void }) {
  if (loading) return <div className="empty-state">Loading local projects…</div>;
  if (!projects.length) return <div className="empty-state">No projects yet. Create your first native Android app.</div>;
  return <div className="project-list">{projects.map((project, index) => <div className="project-row" key={project.id}><button className={`project-icon project-icon-${index % 3}`} onClick={() => openProject(project)}>{project.name[0]?.toUpperCase() ?? "A"}</button><button className="project-info project-open" onClick={() => openProject(project)}><strong>{project.name}</strong><span>{project.packageName}</span></button><span className="project-language">{project.language}</span><span className="status-pill ready"><i/> Local</span><span className="project-updated">{new Date(project.updatedAt).toLocaleDateString()}</span><button className="row-action" aria-label="Export ZIP" title="Export ZIP" onClick={() => downloadProject(project)}><Download size={15}/></button><button className="row-action" aria-label="Export JSON backup" title="Export JSON backup" onClick={() => downloadJsonBackup(project)}><FileCode2 size={15}/></button><button className="row-action" aria-label="Rename project" title="Rename project" onClick={() => renameProject(project)}><Settings2 size={15}/></button><button className="row-action danger" aria-label="Delete project" onClick={() => removeProject(project)}><Trash2 size={15}/></button><button className="row-action" aria-label="Open project" onClick={() => openProject(project)}><ArrowRight size={16}/></button></div>)}</div>;
}

export default App;