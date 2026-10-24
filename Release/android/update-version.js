import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const targetVersion = process.argv[2];
if (!targetVersion) {
  console.error("No target version provided");
  process.exit(1);
}

const root = path.resolve(__dirname, "../..");

// 1. package.json
const pkgPath = path.join(root, "package.json");
if (fs.existsSync(pkgPath)) {
  const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf8"));
  pkg.version = targetVersion;
  fs.writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + "\n", "utf8");
}

// 2. package-lock.json
const lockPath = path.join(root, "package-lock.json");
if (fs.existsSync(lockPath)) {
  const lock = JSON.parse(fs.readFileSync(lockPath, "utf8"));
  lock.version = targetVersion;
  if (lock.packages && lock.packages[""]) {
    lock.packages[""].version = targetVersion;
  }
  fs.writeFileSync(lockPath, JSON.stringify(lock, null, 2) + "\n", "utf8");
}

// 3. src-tauri/tauri.conf.json
const tauriPath = path.join(root, "src-tauri", "tauri.conf.json");
if (fs.existsSync(tauriPath)) {
  const tauri = JSON.parse(fs.readFileSync(tauriPath, "utf8"));
  tauri.version = targetVersion;
  fs.writeFileSync(tauriPath, JSON.stringify(tauri, null, 2) + "\n", "utf8");
}

// 4. src-tauri/Cargo.toml
const cargoPath = path.join(root, "src-tauri", "Cargo.toml");
if (fs.existsSync(cargoPath)) {
  let cargo = fs.readFileSync(cargoPath, "utf8");
  cargo = cargo.replace(/^version\s*=\s*"[^"]+"/m, `version = "${targetVersion}"`);
  fs.writeFileSync(cargoPath, cargo, "utf8");
}

console.log(`Successfully updated version to ${targetVersion} across package.json, package-lock.json, tauri.conf.json, and Cargo.toml.`);
