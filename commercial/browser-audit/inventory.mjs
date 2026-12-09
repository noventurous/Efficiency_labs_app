import {readFileSync,writeFileSync} from 'node:fs';
const lock=JSON.parse(readFileSync(new URL('./package-lock.json',import.meta.url),'utf8'));
const rows=Object.entries(lock.packages).filter(([path])=>path).map(([path,p])=>({path,version:p.version??null,license:p.license??'UNKNOWN',integrity:p.integrity??null}));
const report={scope:'npm registry resolution only; not CDN byte provenance or legal clearance',packages:rows,missingLicenseMetadata:rows.filter(p=>p.license==='UNKNOWN').length};
writeFileSync(new URL('./license-inventory.json',import.meta.url),JSON.stringify(report,null,2)+'\n');
console.log('Registry package records:',rows.length,'Missing license metadata:',report.missingLicenseMetadata);
