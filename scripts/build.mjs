import {mkdirSync,readFileSync,writeFileSync,cpSync} from 'node:fs';
mkdirSync('dist/server',{recursive:true});mkdirSync('dist/.openai',{recursive:true});
let source=['domain.mjs','page.mjs','api.mjs'].map(f=>readFileSync(f,'utf8').replace(/^import .*;\r?\n/gm,'')).join('\n');writeFileSync('dist/server/index.js',source);cpSync('.openai/hosting.json','dist/.openai/hosting.json');
console.log('Built self-contained Worker');
