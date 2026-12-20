// Minimal App Store Connect API client (reads the key from ~/.appstoreconnect, never prints it).
// node scripts/asc.mjs GET "/v1/apps?filter[bundleId]=app.openrowapp"   ·   node scripts/asc.mjs POST /v1/profiles '{json}'
// OUT=file.json writes the full response to a file.
import crypto from 'node:crypto'; import fs from 'node:fs'; import os from 'node:os';
const KID='J4TGRH5447', ISS='29c1bfe0-93db-405b-93d8-89416e0e6e01';
const key=fs.readFileSync(os.homedir()+'/.appstoreconnect/private_keys/AuthKey_J4TGRH5447.p8','utf8');
const b64=o=>Buffer.from(JSON.stringify(o)).toString('base64url');
const now=Math.floor(Date.now()/1000);
const head=b64({alg:'ES256',kid:KID,typ:'JWT'}), body=b64({iss:ISS,iat:now,exp:now+1100,aud:'appstoreconnect-v1'});
const sig=crypto.sign('sha256',Buffer.from(head+'.'+body),{key,dsaEncoding:'ieee-p1363'}).toString('base64url');
const [method,path,data]=process.argv.slice(2);
const r=await fetch('https://api.appstoreconnect.apple.com'+path,{method,headers:{Authorization:`Bearer ${head}.${body}.${sig}`,'Content-Type':'application/json'},body:data});
console.log(r.status); const j=await r.json().catch(()=>null); if(process.env.OUT) fs.writeFileSync(process.env.OUT, JSON.stringify(j)); console.log(JSON.stringify(j,null,1).slice(0,1500));
