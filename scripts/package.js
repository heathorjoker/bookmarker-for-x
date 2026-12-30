// Stage only regular extension files with predictable permissions and timestamps.
// Use Info-ZIP on macOS or Linux. No npm packages are needed to build the ZIP.
import {execFileSync} from 'node:child_process';
import {mkdtempSync, readFileSync, readdirSync, mkdirSync, copyFileSync, chmodSync, utimesSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join, dirname} from 'node:path';
import {fileURLToPath} from 'node:url';

const root = fileURLToPath(new URL('../',import.meta.url));
const source = join(root,'extension');
const files = [];
const stage = mkdtempSync(join(tmpdir(),'bookmarker-'));
const out = join(root,'Bookmarker.zip');
const version = JSON.parse(readFileSync(join(source,'manifest.json'))).version;
if (version !== JSON.parse(readFileSync(join(root,'package.json'))).version) throw Error('Package and manifest versions differ');
function collect(dir='') {
  for(const entry of readdirSync(join(source,dir),{withFileTypes:true})) {
    if(entry.name.startsWith('.')) continue;
    const rel = join(dir,entry.name);
    if(entry.isDirectory()) { collect(rel); continue; }
    if(!entry.isFile() || !/\.(js|css|html|png|svg|webp|woff2|txt)$/.test(rel) && rel !== 'manifest.json') throw Error('Unexpected file: ' + rel);
    const dest = join(stage,rel);
    mkdirSync(dirname(dest),{recursive:true});
    copyFileSync(join(source,rel),dest);
    chmodSync(dest,0o644);
    utimesSync(dest,946684800,946684800);
    files.push(rel);
  }
}
try {
  collect();
  const pack = join(stage,'Bookmarker.zip');
  execFileSync('zip',['-qX',pack,...files.sort()],{cwd:stage,env:{...process.env,TZ:'UTC',COPYFILE_DISABLE:'1'}});
  execFileSync('unzip',['-tq',pack]);
  copyFileSync(pack,out);
  console.log('Packaged ' + files.length + ' files for version ' + version);
} finally {
  rmSync(stage,{recursive:true,force:true});
}
