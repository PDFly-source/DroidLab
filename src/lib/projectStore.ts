import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";

export type ProjectFile = { path: string; content: string; language: string };
export type AppVersionMetadata = { versionName: string; versionCode: number; releaseChannel: "development" | "internal" | "beta" | "production"; changelog: string };
export type SplashScreenConfig = { enabled: boolean; logoPath: string; backgroundColor: string; iconBackgroundColor: string; themeMode: "system" | "light" | "dark"; android12Api: boolean };
export type AppReleaseRecord = { versionName: string; versionCode: number; releaseChannel: "development" | "internal" | "beta" | "production"; changelog: string; createdAt: number };
export type DroidProject = {
  id: string;
  name: string;
  packageName: string;
  language: "Kotlin" | "Java";
  updatedAt: number;
  createdAt: number;
  files: ProjectFile[];
  version: AppVersionMetadata;
  splash: SplashScreenConfig;
  releaseHistory: AppReleaseRecord[];
};

const DB_NAME = "droidlab-workspace";
const DB_VERSION = 1;
const STORE = "projects";
const MAX_ARCHIVE_BYTES = 25 * 1024 * 1024;
const MAX_TOTAL_FILE_BYTES = 20 * 1024 * 1024;
const MAX_SINGLE_FILE_BYTES = 5 * 1024 * 1024;
const MAX_FILES = 200;

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (!("indexedDB" in window)) {
      reject(new Error("IndexedDB is not available in this browser."));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) {
        const store = db.createObjectStore(STORE, { keyPath: "id" });
        store.createIndex("updatedAt", "updatedAt");
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Could not open local project database."));
  });
}

function transactionDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error("Database transaction failed."));
    tx.onabort = () => reject(tx.error ?? new Error("Database transaction was cancelled."));
  });
}

function safeProjectFilePath(path: string): string {
  const normalized = path.replace(/\\/g, "/");
  if (!normalized || normalized.startsWith("/") || /^[a-zA-Z]:/.test(normalized) ||
      normalized.split("/").some(part => !part || part === "." || part === "..") ||
      normalized.includes("\0")) {
    throw new Error("Archive contains an unsafe project file path.");
  }
  return normalized;
}

function inferLanguage(path: string): string {
  const extension = path.split(".").pop()?.toLowerCase();
  const languages: Record<string, string> = {
    kt: "kotlin", java: "java", xml: "xml", kts: "kotlin", gradle: "groovy",
    properties: "properties", json: "json", md: "markdown", txt: "text",
    pro: "proguard", yml: "yaml", yaml: "yaml"
  };
  return languages[extension ?? ""] ?? "text";
}

function defaultVersion(): AppVersionMetadata { return { versionName: "1.0.0", versionCode: 1, releaseChannel: "development", changelog: "Initial development version" }; }
function defaultSplash(): SplashScreenConfig { return { enabled: true, logoPath: "", backgroundColor: "#101827", iconBackgroundColor: "#ffffff", themeMode: "system", android12Api: true }; }

function validateProject(value: unknown): DroidProject {
  if (!value || typeof value !== "object") throw new Error("Invalid DroidLab project backup.");
  const input = value as Partial<DroidProject>;
  if (typeof input.name !== "string" || !input.name.trim() ||
      typeof input.packageName !== "string" || !/^[A-Za-z][A-Za-z0-9_]*(\.[A-Za-z][A-Za-z0-9_]*)+$/.test(input.packageName) ||
      (input.language !== "Kotlin" && input.language !== "Java") ||
      !Array.isArray(input.files) || input.files.length < 1 || input.files.length > MAX_FILES) {
    throw new Error("Project backup is missing required fields or exceeds the file limit.");
  }
  let total = 0;
  const seen = new Set<string>();
  const files = input.files.map((entry) => {
    if (!entry || typeof entry !== "object" || typeof entry.path !== "string" ||
        typeof entry.content !== "string") throw new Error("Project backup contains an invalid file entry.");
    const path = safeProjectFilePath(entry.path);
    if (seen.has(path)) throw new Error("Project backup contains duplicate file paths.");
    seen.add(path);
    const size = new TextEncoder().encode(entry.content).byteLength;
    if (size > MAX_SINGLE_FILE_BYTES) throw new Error(`File is too large: ${path}`);
    total += size;
    if (total > MAX_TOTAL_FILE_BYTES) throw new Error("Project exceeds the 20 MB uncompressed import limit.");
    return { path, content: entry.content, language: typeof entry.language === "string" ? entry.language : inferLanguage(path) };
  });
  const now = Date.now();
  return {
    id: `dl_${crypto.randomUUID()}`,
    name: input.name.trim().slice(0, 80),
    packageName: input.packageName.trim().slice(0, 180),
    language: input.language,
    createdAt: now,
    updatedAt: now,
    files,
    version: { ...defaultVersion(), ...((input as Partial<DroidProject>).version ?? {}) },
    splash: { ...defaultSplash(), ...((input as Partial<DroidProject>).splash ?? {}) },
    releaseHistory: Array.isArray((input as Partial<DroidProject>).releaseHistory) ? (input as Partial<DroidProject>).releaseHistory! : []
  };
}

export async function listProjects(): Promise<DroidProject[]> {
  const db = await openDatabase();
  try {
    const tx = db.transaction(STORE, "readonly");
    const request = tx.objectStore(STORE).getAll() as IDBRequest<DroidProject[]>;
    const result = await new Promise<DroidProject[]>((resolve, reject) => {
      request.onsuccess = () => resolve(request.result ?? []);
      request.onerror = () => reject(request.error);
    });
    return result.map(project => ({ ...project, version: { ...defaultVersion(), ...project.version }, splash: { ...defaultSplash(), ...project.splash }, releaseHistory: Array.isArray(project.releaseHistory) ? project.releaseHistory : [] })).sort((a, b) => b.updatedAt - a.updatedAt);
  } finally {
    db.close();
  }
}

export async function saveProject(project: DroidProject): Promise<void> {
  const db = await openDatabase();
  try {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).put(project);
    await transactionDone(tx);
  } finally {
    db.close();
  }
}

export async function createNativeProject(name: string, language: "Kotlin" | "Java" = "Kotlin"): Promise<DroidProject> {
  const cleaned = name.trim().toLowerCase().replace(/[^a-z0-9]+/g, "").slice(0, 28) || "myapp";
  const safe = /^[a-z]/.test(cleaned) ? cleaned : `app${cleaned}`;
  const now = Date.now();
  const packageName = `app.droidlab.${safe}`;
  const mainFile = language === "Kotlin" ? "MainActivity.kt" : "MainActivity.java";
  const source = language === "Kotlin"
    ? `package ${packageName}

import android.os.Bundle
import androidx.activity.ComponentActivity

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
    }
}
`
    : `package ${packageName};

import android.os.Bundle;
import androidx.appcompat.app.AppCompatActivity;

public class MainActivity extends AppCompatActivity {
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
    }
}
`;
  const xmlLabel = name.trim().replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\'/g, "&apos;");
  const project: DroidProject = {
    id: `dl_${crypto.randomUUID()}`,
    name: name.trim(),
    packageName,
    language,
    createdAt: now,
    updatedAt: now,
    version: defaultVersion(),
    splash: defaultSplash(),
    releaseHistory: [],
    files: [
      { path: "app/src/main/java/" + packageName.replace(/\./g, "/") + "/" + mainFile, content: source, language: language.toLowerCase() },
      { path: "app/src/main/AndroidManifest.xml", content: `<manifest xmlns:android="http://schemas.android.com/apk/res/android">
    <application android:label="${xmlLabel}" android:theme="@android:style/Theme.Material.Light.NoActionBar">
        <activity android:name=".MainActivity" android:exported="true">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity>
    </application>
</manifest>
`, language: "xml" },
      { path: "settings.gradle.kts", content: `pluginManagement { repositories { google(); mavenCentral(); gradlePluginPortal() } }
dependencyResolutionManagement { repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS); repositories { google(); mavenCentral() } }
rootProject.name = "${name.trim().replace(/\\/g, "").replace(/"/g, "\\\"")}"
include(":app")
`, language: "kotlin" },
      { path: "build.gradle.kts", content: `plugins { id("com.android.application") version "8.7.3" apply false; id("org.jetbrains.kotlin.android") version "2.0.21" apply false }
`, language: "kotlin" },
      { path: "app/build.gradle.kts", content: `plugins { id("com.android.application"); id("org.jetbrains.kotlin.android") }

android { namespace = "${packageName}"; compileSdk = 35; defaultConfig { applicationId = "${packageName}"; minSdk = 23; targetSdk = 35; versionCode = 1; versionName = "1.0" } }

dependencies { implementation("androidx.core:core-ktx:1.15.0"); implementation("androidx.appcompat:appcompat:1.7.0"); implementation("androidx.activity:activity-ktx:1.10.0") }
`, language: "kotlin" },
      { path: "gradle.properties", content: "org.gradle.jvmargs=-Xmx2g -Dfile.encoding=UTF-8\nandroid.useAndroidX=true\nkotlin.code.style=official\n", language: "properties" }
    ]
  };
  await saveProject(project);
  return project;
}

export async function exportProject(project: DroidProject): Promise<void> {
  const entries: Record<string, Uint8Array> = {};
  const metadata = {
    format: "droidlab-project",
    schemaVersion: 1,
    name: project.name,
    packageName: project.packageName,
    language: project.language,
    createdAt: project.createdAt,
    exportedAt: Date.now(),
    files: project.files.map(file => ({ path: file.path, language: file.language })),
    version: project.version,
    splash: project.splash,
    releaseHistory: project.releaseHistory
  };
  entries["droidlab-project.json"] = strToU8(JSON.stringify(metadata, null, 2));
  for (const file of project.files) {
    const path = safeProjectFilePath(file.path);
    entries[path] = strToU8(file.content);
  }
  const bytes = zipSync(entries, { level: 6 });
  const blob = new Blob([bytes], { type: "application/zip" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `${project.name.replace(/[^a-z0-9-_]+/gi, "-") || "android-project"}.zip`;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function exportProjectJson(project: DroidProject): Promise<void> {
  const backup = {
    format: "droidlab-json-backup",
    schemaVersion: 1,
    exportedAt: Date.now(),
    project: {
      name: project.name,
      packageName: project.packageName,
      language: project.language,
      version: project.version,
      splash: project.splash,
      releaseHistory: project.releaseHistory,
      files: project.files.map(file => ({
        path: safeProjectFilePath(file.path),
        content: file.content,
        language: file.language
      }))
    }
  };
  const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `${project.name.replace(/[^a-z0-9-_]+/gi, "-") || "android-project"}.droidlab.json`;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function importProjectFile(file: File): Promise<DroidProject> {
  if (file.size > MAX_ARCHIVE_BYTES) throw new Error("Import file exceeds the 25 MB limit.");
  const buffer = new Uint8Array(await file.arrayBuffer());
  let project: DroidProject;
  if (file.name.toLowerCase().endsWith(".json")) {
    const parsed = JSON.parse(strFromU8(buffer)) as { format?: string; schemaVersion?: number; project?: unknown };
    if (parsed.format !== "droidlab-json-backup" || parsed.schemaVersion !== 1 || !parsed.project) throw new Error("Unsupported DroidLab JSON backup version.");
    project = validateProject(parsed.project);
  } else if (file.name.toLowerCase().endsWith(".zip")) {
    // Check the ZIP central directory before decompression to cap expanded sizes.
    const view = new DataView(buffer.buffer, buffer.byteOffset, buffer.byteLength);
    let endRecord = -1;
    for (let offset = Math.max(0, buffer.length - 65557); offset <= buffer.length - 22; offset++) {
      if (view.getUint32(offset, true) === 0x06054b50) endRecord = offset;
    }
    if (endRecord < 0) throw new Error("Invalid ZIP archive.");
    const entryCount = view.getUint16(endRecord + 10, true);
    let cursor = view.getUint32(endRecord + 16, true);
    if (entryCount < 1 || entryCount > MAX_FILES + 1 || cursor >= buffer.length) {
      throw new Error("ZIP archive has invalid directory metadata or too many entries.");
    }
    let expandedTotal = 0;
    for (let i = 0; i < entryCount; i++) {
      if (cursor + 46 > buffer.length || view.getUint32(cursor, true) !== 0x02014b50) throw new Error("Invalid ZIP central directory.");
      const compressed = view.getUint32(cursor + 20, true);
      const expanded = view.getUint32(cursor + 24, true);
      const nameLength = view.getUint16(cursor + 28, true);
      const extraLength = view.getUint16(cursor + 30, true);
      const commentLength = view.getUint16(cursor + 32, true);
      if (expanded > MAX_SINGLE_FILE_BYTES) throw new Error("ZIP contains a file larger than 5 MB.");
      expandedTotal += expanded;
      if (expandedTotal > MAX_TOTAL_FILE_BYTES) throw new Error("ZIP expands beyond the 20 MB import limit.");
      if (compressed > 0 && expanded / compressed > 200) throw new Error("ZIP compression ratio is too high.");
      cursor += 46 + nameLength + extraLength + commentLength;
      if (cursor > buffer.length) throw new Error("Invalid ZIP directory entry.");
    }
    const archive = unzipSync(buffer);
    const metaBytes = archive["droidlab-project.json"];
    if (!metaBytes) throw new Error("ZIP does not contain droidlab-project.json metadata.");
    const meta = JSON.parse(strFromU8(metaBytes)) as {
      format?: string; schemaVersion?: number; name?: string; packageName?: string;
      language?: "Kotlin" | "Java"; version?: AppVersionMetadata; splash?: SplashScreenConfig; releaseHistory?: AppReleaseRecord[]; files?: Array<{ path: string; language?: string }>;
    };
    if (meta.format !== "droidlab-project" || meta.schemaVersion !== 1 ||
        !meta.name || !meta.packageName || !Array.isArray(meta.files)) {
      throw new Error("Unsupported or invalid DroidLab ZIP archive.");
    }
    if (meta.files.length < 1 || meta.files.length > MAX_FILES) throw new Error("ZIP file count exceeds the import limit.");
    let total = 0;
    const files = meta.files.map(item => {
      const path = safeProjectFilePath(item.path);
      const bytesForFile = archive[path];
      if (!bytesForFile) throw new Error(`ZIP is missing project file: ${path}`);
      if (bytesForFile.byteLength > MAX_SINGLE_FILE_BYTES) throw new Error(`File is too large: ${path}`);
      total += bytesForFile.byteLength;
      if (total > MAX_TOTAL_FILE_BYTES) throw new Error("Project exceeds the 20 MB uncompressed import limit.");
      return { path, content: strFromU8(bytesForFile), language: item.language || inferLanguage(path) };
    });
    project = validateProject({
      name: meta.name, packageName: meta.packageName,
      language: meta.language === "Java" ? "Java" : "Kotlin", version: meta.version, splash: meta.splash, releaseHistory: meta.releaseHistory, files
    });
  } else {
    throw new Error("Choose a DroidLab .zip or .droidlab.json backup file.");
  }
  await saveProject(project);
  return project;
}

export async function deleteProject(id: string): Promise<void> {
  const db = await openDatabase();
  try {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).delete(id);
    await transactionDone(tx);
  } finally {
    db.close();
  }
}
