import Babel from '@babel/standalone';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';

const source=readFileSync(new URL('../../demo.html',import.meta.url),'utf8');
const scripts=[...source.matchAll(/<script type="text\/babel">([\s\S]*?)<\/script>/g)];
assert.equal(scripts.length,1);
const js=Babel.transform(scripts[0][1],{
 presets:[['react',{runtime:'classic'}]],filename:'demo.jsx',sourceMaps:false
}).code;
const html=source.replace(scripts[0][0],'<script src="demo-app.js"></script>')
 .replace(/<script src="https:\/\/unpkg\.com\/(react(?:-dom)?)@18\.3\.1\/umd\/\1\.production\.min\.js"/g,
  '<script src="vendor/$1.production.min.js"')
 .replace(/<script src="https:\/\/unpkg\.com\/@babel\/standalone@7\.26\.10\/babel\.min\.js"[^>]*><\/script>/,'');
assert.ok(!html.includes('unpkg.com')&&!html.includes('text/babel'));
for(const name of ['react','react-dom'])assert.ok(html.includes('src="vendor/'+name+'.production.min.js"'));
process.stdout.write(JSON.stringify({html,js}));
