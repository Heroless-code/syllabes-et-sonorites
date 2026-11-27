import fs from 'node:fs';
import path from 'node:path';
import {createHash, randomUUID} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const catalogPath = path.join(root, 'versions.json');
const historyPath = path.join(root, 'HISTORIQUE_VERSIONS.md');
const standalonePath = 'downloads/syllaber.html';
const archivePrefix = 'Syllaber - Strophes - version locale ';
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const quote = value => "'" + String(value).replaceAll("'", "''") + "'";

function readCatalog() {
  if (!fs.existsSync(catalogPath)) {
    throw new Error('Catalogue absent. Restaurer versions.json avant de créer une nouvelle archive.');
  }
  const catalog = JSON.parse(fs.readFileSync(catalogPath, 'utf8'));
  if (catalog.schemaVersion !== 1 || !Array.isArray(catalog.versions)) {
    throw new Error('Catalogue des versions locales invalide.');
  }
  const numbers = catalog.versions.map(version => version.version);
  if (numbers.some(number => !Number.isSafeInteger(number) || number < 1)
      || new Set(numbers).size !== numbers.length) {
    throw new Error('Numéros de versions invalides.');
  }
  return catalog;
}

function isExcluded(relativePath) {
  return relativePath === 'versions.json'
    || relativePath === 'HISTORIQUE_VERSIONS.md'
    || relativePath.startsWith('.archive-local-')
    || /^versions\..+\.tmp$/u.test(relativePath)
    || relativePath.endsWith('.zip')
    || relativePath.startsWith('validation/archive-work-')
    || relativePath === 'validation/archive-local.json'
    || /^validation\/[^/]*isolated(?:\/|$)/iu.test(relativePath);
}

function collectFiles(directory = root, relativeDirectory = '') {
  const files = [];
  for (const entry of fs.readdirSync(directory, {withFileTypes: true})) {
    if (entry.name === '.git' || entry.name === 'node_modules') continue;
    const relativePath = relativeDirectory ? `${relativeDirectory}/${entry.name}` : entry.name;
    if (isExcluded(relativePath)) continue;
    if (entry.isSymbolicLink()) throw new Error('Lien symbolique à examiner avant archivage : ' + relativePath);
    const absolutePath = path.join(directory, entry.name);
    if (entry.isDirectory()) files.push(...collectFiles(absolutePath, relativePath));
    else {
      const bytes = fs.readFileSync(absolutePath);
      files.push({path: relativePath, bytes: bytes.length, sha256: digest(bytes)});
    }
  }
  return files.sort((first, second) => first.path.localeCompare(second.path, 'en'));
}

function nextNumber(catalog) {
  const recorded = catalog.versions.map(version => version.version);
  const existing = fs.readdirSync(root).map(name => {
    if (!name.startsWith(archivePrefix) || !name.endsWith('.zip')) return 0;
    return Number(name.slice(archivePrefix.length, -4));
  }).filter(Number.isSafeInteger);
  return Math.max(0, ...recorded, ...existing) + 1;
}

function historyText(catalog) {
  const formatDate = value => new Intl.DateTimeFormat('fr-FR', {
    dateStyle: 'short', timeStyle: 'short', timeZone: catalog.timezone
  }).format(new Date(value));
  const lines = [
    '# Versions locales de Syllaber — Strophes', '',
    'L’utilisateur peut supprimer les ZIP librement. Leur numéro reste réservé et aucune archive supprimée n’est recréée automatiquement.', '',
    'Les dates suivent le fuseau Europe/Paris. Chaque ZIP contient son manifeste LIVRAISON_LOCALE.json et une copie du catalogue. Dans cette copie embarquée, la taille et l’empreinte du ZIP courant restent nulles pour éviter une empreinte circulaire. Le catalogue extérieur les renseigne après création.', '',
    '| Version | Date | Livraison | Archive |',
    '| --- | --- | --- | --- |'
  ];
  for (const version of catalog.versions) {
    const present = fs.existsSync(path.join(root, version.archive.filename));
    const archive = present ? `[Télécharger](<${version.archive.filename}>)` : 'ZIP absent';
    const note = version.description.replace(/[|\r\n]/gu, ' ');
    lines.push(`| ${version.version} | ${formatDate(version.createdAt)} | ${note} | ${archive} |`);
  }
  for (const version of catalog.versions) {
    lines.push('', `## Version locale ${version.version}`, '',
      `- HTML autonome — ${version.html.filename}, ${version.html.bytes} octets.`,
      `- SHA-256 du HTML — ${version.html.sha256}.`,
      `- ZIP — ${version.archive.filename}, ${version.archive.bytes ?? 'taille finale consignée dans le catalogue extérieur'}${version.archive.bytes === null ? '' : ' octets'}.`,
      `- SHA-256 du ZIP — ${version.archive.sha256 ?? 'empreinte finale consignée dans le catalogue extérieur'}.`,
      `- ${version.filesVerified} fichiers contrôlés dans le ZIP, manifeste compris.`);
  }
  lines.push('', 'La publication sur GitHub et la mise en ligne attendent une demande explicite de l’utilisateur.', '');
  return lines.join('\n');
}

function writeHistory(catalog) {
  fs.writeFileSync(historyPath, historyText(catalog));
}

function createAndVerifyZip(archivePath, manifestPath, snapshots) {
  const pending = path.join(root, `.archive-local-${randomUUID()}.zip`);
  const script = [
    "$ErrorActionPreference = 'Stop'",
    '[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false)',
    'Add-Type -AssemblyName System.IO.Compression',
    'Add-Type -AssemblyName System.IO.Compression.FileSystem',
    '$root = ' + quote(root),
    '$archive = ' + quote(archivePath),
    '$pending = ' + quote(pending),
    '$manifestPath = ' + quote(manifestPath),
    '$snapshotSources = @{' + Object.entries(snapshots).map(([target, source]) => quote(target) + '=' + quote(source)).join(';') + '}',
    '$prefix = [System.IO.Path]::GetFullPath($root).TrimEnd([System.IO.Path]::DirectorySeparatorChar) + [System.IO.Path]::DirectorySeparatorChar',
    '$manifest = Get-Content -Raw -LiteralPath $manifestPath | ConvertFrom-Json',
    'function Get-SourcePath($relative) {',
    '  $candidate = [System.IO.Path]::GetFullPath([System.IO.Path]::Combine($root, $relative))',
    '  if (-not $candidate.StartsWith($prefix, [System.StringComparison]::OrdinalIgnoreCase)) { throw "Chemin hors du projet." }',
    '  return $candidate',
    '}',
    '$stream = $null',
    '$zip = $null',
    'try {',
    '  $stream = [System.IO.File]::Open($pending, [System.IO.FileMode]::CreateNew, [System.IO.FileAccess]::ReadWrite, [System.IO.FileShare]::None)',
    '  try {',
    '    $zip = [System.IO.Compression.ZipArchive]::new($stream, [System.IO.Compression.ZipArchiveMode]::Create, $false)',
    '    foreach ($file in $manifest.files) {',
    '      $relative = if ($snapshotSources.ContainsKey($file.path)) { $snapshotSources[$file.path] } else { $file.path }',
    '      $source = Get-SourcePath $relative',
    '      [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, $source, $file.path, [System.IO.Compression.CompressionLevel]::Optimal) | Out-Null',
    '    }',
    '    [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, $manifestPath, "LIVRAISON_LOCALE.json", [System.IO.Compression.CompressionLevel]::Optimal) | Out-Null',
    '  } finally { if ($null -ne $zip) { $zip.Dispose() } elseif ($null -ne $stream) { $stream.Dispose() } }',
    '  $zip = [System.IO.Compression.ZipFile]::OpenRead($pending)',
    '  try {',
    '    if ($zip.Entries.Count -ne $manifest.files.Count + 1) { throw "Nombre de fichiers incorrect." }',
    '    foreach ($file in $manifest.files) {',
    '      $entry = $zip.GetEntry($file.path)',
    '      if ($null -eq $entry -or $entry.Length -ne $file.bytes) { throw "Fichier absent ou incomplet : $($file.path)" }',
    '      $inputStream = $entry.Open()',
    '      $sha = [System.Security.Cryptography.SHA256]::Create()',
    '      try { $actual = ([BitConverter]::ToString($sha.ComputeHash($inputStream))).Replace("-", "").ToLowerInvariant() } finally { $sha.Dispose(); $inputStream.Dispose() }',
    '      if ($actual -ne $file.sha256) { throw "Empreinte incorrecte : $($file.path)" }',
    '    }',
    '    $entry = $zip.GetEntry("LIVRAISON_LOCALE.json")',
    '    $reader = [System.IO.StreamReader]::new($entry.Open(), [System.Text.Encoding]::UTF8)',
    '    try { $inside = $reader.ReadToEnd() } finally { $reader.Dispose() }',
    '    if ($inside -ne [System.IO.File]::ReadAllText($manifestPath, [System.Text.Encoding]::UTF8)) { throw "Manifeste incorrect." }',
    '  } finally { $zip.Dispose() }',
    '  [System.IO.File]::Move($pending, $archive)',
    '  Write-Output ($manifest.files.Count + 1)',
    '} finally { if ([System.IO.File]::Exists($pending)) { [System.IO.File]::Delete($pending) } }'
  ].join('\n');
  const executable = process.platform === 'win32' ? 'powershell.exe' : 'pwsh';
  const result = spawnSync(executable, ['-NoProfile', '-NonInteractive', '-Command', script], {
    encoding: 'utf8', windowsHide: true, maxBuffer: 2 * 1024 * 1024
  });
  if (result.error || result.status !== 0) {
    throw new Error('Archivage interrompu : ' + String(result.error || result.stderr || result.stdout).trim());
  }
  const count = Number(result.stdout.trim());
  if (!Number.isSafeInteger(count) || count < 1) throw new Error('Résultat de vérification ZIP invalide.');
  return count;
}

function archiveLocal() {
  const noteIndex = process.argv.indexOf('--note');
  const description = noteIndex >= 0 ? process.argv[noteIndex + 1] : 'Sonorités par strophe et passage — livraison locale.';
  if (!description || description.startsWith('--')) throw new Error('Préciser le résumé après --note.');
  const catalog = readCatalog();
  const html = fs.readFileSync(path.join(root, standalonePath));
  const htmlHash = digest(html);
  const last = [...catalog.versions].sort((first, second) => second.version - first.version)[0];
  if (last?.html.sha256 === htmlHash) {
    if (!process.argv.includes('--dry-run')) writeHistory(catalog);
    return {created: false, version: last.version, archive: last.archive.filename,
      archivePresent: fs.existsSync(path.join(root, last.archive.filename)), htmlSha256: htmlHash};
  }

  const number = nextNumber(catalog);
  const archiveName = `${archivePrefix}${number}.zip`;
  const files = collectFiles();
  const record = {
    version: number,
    createdAt: new Date().toISOString(),
    description,
    baseCommit: catalog.baseCommit,
    html: {filename: standalonePath, bytes: html.length, sha256: htmlHash},
    archive: {filename: archiveName, bytes: null, sha256: null},
    filesVerified: files.length + 3
  };
  const snapshotCatalog = {...catalog, versions: [...catalog.versions, record]};
  const snapshotContents = {
    'versions.json': JSON.stringify(snapshotCatalog, null, 2) + '\n',
    'HISTORIQUE_VERSIONS.md': historyText(snapshotCatalog)
  };
  for (const [name, content] of Object.entries(snapshotContents)) {
    const bytes = Buffer.from(content);
    files.push({path: name, bytes: bytes.length, sha256: digest(bytes)});
  }
  const manifest = {
    schemaVersion: 1,
    application: catalog.application,
    series: catalog.series,
    version: number,
    createdAt: record.createdAt,
    description,
    baseCommit: catalog.baseCommit,
    html: record.html,
    archive: {filename: archiveName},
    catalog: 'Les copies embarquées de versions.json et HISTORIQUE_VERSIONS.md réservent le numéro courant et son empreinte HTML. La taille et le SHA-256 du ZIP courant restent nulls dans la copie embarquée. Le catalogue extérieur les renseigne après création, sans modifier le ZIP.',
    files
  };
  if (process.argv.includes('--dry-run')) {
    return {created: false, dryRun: true, version: number, archive: archiveName,
      files: manifest.files.length + 1, htmlSha256: htmlHash};
  }

  const lockPath = path.join(root, '.archive-local-lock');
  const lock = fs.openSync(lockPath, 'wx');
  const manifestPath = path.join(root, 'validation', `archive-work-${randomUUID()}.json`);
  const temporaryCatalog = path.join(root, `versions.${randomUUID()}.tmp`);
  const snapshots = {};
  try {
    fs.mkdirSync(path.dirname(manifestPath), {recursive: true});
    for (const [name, content] of Object.entries(snapshotContents)) {
      const snapshotPath = path.join(root, 'validation', `archive-work-${randomUUID()}-${name}`);
      fs.writeFileSync(snapshotPath, content, {flag: 'wx'});
      snapshots[name] = path.relative(root, snapshotPath).split(path.sep).join('/');
    }
    fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n', {flag: 'wx'});
    const archivePath = path.join(root, archiveName);
    const filesVerified = createAndVerifyZip(archivePath, manifestPath, snapshots);
    const archive = fs.readFileSync(archivePath);
    record.archive = {filename: archiveName, bytes: archive.length, sha256: digest(archive)};
    record.filesVerified = filesVerified;
    catalog.versions.push(record);
    fs.writeFileSync(temporaryCatalog, JSON.stringify(catalog, null, 2) + '\n', {flag: 'wx'});
    fs.renameSync(temporaryCatalog, catalogPath);
    writeHistory(catalog);
    const report = {created: true, ...record};
    fs.writeFileSync(path.join(root, 'validation', 'archive-local.json'), JSON.stringify(report, null, 2) + '\n');
    return report;
  } finally {
    fs.closeSync(lock);
    fs.unlinkSync(lockPath);
    if (fs.existsSync(manifestPath)) fs.unlinkSync(manifestPath);
    if (fs.existsSync(temporaryCatalog)) fs.unlinkSync(temporaryCatalog);
    for (const relativePath of Object.values(snapshots)) {
      const snapshotPath = path.join(root, relativePath);
      if (fs.existsSync(snapshotPath)) fs.unlinkSync(snapshotPath);
    }
  }
}

try {
  console.log(JSON.stringify(archiveLocal(), null, 2));
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
