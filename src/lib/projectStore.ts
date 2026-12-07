export type ProjectFile = { path: string; content: string; language: string };
export type DroidProject = {
  id: string;
  name: string;
  packageName: string;
  language: "Kotlin" | "Java";
  updatedAt: number;
  createdAt: number;
  files: ProjectFile[];
};

const DB_NAME = "droidlab-workspace";
const DB_VERSION = 1;
const STORE = "projects";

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

export async function listProjects(): Promise<DroidProject[]> {
  const db = await openDatabase();
  try {
    const tx = db.transaction(STORE, "readonly");
    const request = tx.objectStore(STORE).getAll() as IDBRequest<DroidProject[]>;
    const result = await new Promise<DroidProject[]>((resolve, reject) => {
      request.onsuccess = () => resolve(request.result ?? []);
      request.onerror = () => reject(request.error);
    });
    return result.sort((a, b) => b.updatedAt - a.updatedAt);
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
  const safe = name.trim().toLowerCase().replace(/[^a-z0-9]+/g, "").slice(0, 28) || "myapp";
  const now = Date.now();
  const packageName = `app.droidlab.${safe}`;
  const mainFile = language === "Kotlin" ? "MainActivity.kt" : "MainActivity.java";
  const source = language === "Kotlin"
    ? `package ${packageName}\n\nimport android.os.Bundle\nimport androidx.activity.ComponentActivity\n\nclass MainActivity : ComponentActivity() {\n    override fun onCreate(savedInstanceState: Bundle?) {\n        super.onCreate(savedInstanceState)\n    }\n}\n`
    : `package ${packageName};\n\nimport android.os.Bundle;\nimport androidx.appcompat.app.AppCompatActivity;\n\npublic class MainActivity extends AppCompatActivity {\n    @Override\n    protected void onCreate(Bundle savedInstanceState) {\n        super.onCreate(savedInstanceState);\n    }\n}\n`;
  const project: DroidProject = {
    id: `dl_${crypto.randomUUID()}`,
    name: name.trim(),
    packageName,
    language,
    createdAt: now,
    updatedAt: now,
    files: [
      { path: "app/src/main/java/" + packageName.replace(/\\./g, "/") + "/" + mainFile, content: source, language: language.toLowerCase() },
      { path: "app/src/main/AndroidManifest.xml", content: `<manifest xmlns:android="http://schemas.android.com/apk/res/android">\n    <application android:label="${name.trim()}" android:theme="@android:style/Theme.Material.Light.NoActionBar">\n        <activity android:name=".MainActivity" android:exported="true">\n            <intent-filter>\n                <action android:name="android.intent.action.MAIN" />\n                <category android:name="android.intent.category.LAUNCHER" />\n            </intent-filter>\n        </activity>\n    </application>\n</manifest>\n`, language: "xml" },
      { path: "settings.gradle.kts", content: `pluginManagement { repositories { google(); mavenCentral(); gradlePluginPortal() } }\ndependencyResolutionManagement { repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS); repositories { google(); mavenCentral() } }\nrootProject.name = "${name.trim()}"\ninclude(":app")\n`, language: "kotlin" },
      { path: "build.gradle.kts", content: `plugins { id("com.android.application") version "8.7.3" apply false; id("org.jetbrains.kotlin.android") version "2.0.21" apply false }\n`, language: "kotlin" },
      { path: "app/build.gradle.kts", content: `plugins { id("com.android.application"); id("org.jetbrains.kotlin.android") }\n\nandroid { namespace = "${packageName}"; compileSdk = 35; defaultConfig { applicationId = "${packageName}"; minSdk = 23; targetSdk = 35; versionCode = 1; versionName = "1.0" } }\n\ndependencies { implementation("androidx.core:core-ktx:1.15.0"); implementation("androidx.appcompat:appcompat:1.7.0"); implementation("androidx.activity:activity-ktx:1.10.0") }\n`, language: "kotlin" },
      { path: "gradle.properties", content: "org.gradle.jvmargs=-Xmx2g -Dfile.encoding=UTF-8\nandroid.useAndroidX=true\nkotlin.code.style=official\n", language: "properties" }
    ]
  };
  await saveProject(project);
  return project;
}

export async function exportProject(project: DroidProject): Promise<void> {
  const blob = new Blob([JSON.stringify({ schemaVersion: 1, project }, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `${project.name.replace(/[^a-z0-9-_]+/gi, "-")}.droidlab.json`;
  anchor.click();
  URL.revokeObjectURL(url);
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