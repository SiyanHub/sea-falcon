import {build} from 'esbuild';
import {mkdir,readFile,writeFile,copyFile} from 'node:fs/promises';
await mkdir('dist',{recursive:true});
const app=await build({entryPoints:['public/app.mjs'],bundle:true,minify:true,write:false,format:'iife',target:'es2022',legalComments:'none'});
const css=await readFile('public/interface.css','utf8');
const html=(await readFile('public/index.html','utf8')).replace('/*INTERFACE*/',()=>css);await writeFile('dist/海隼.html',html.replace('/*APP*/',()=>app.outputFiles[0].text.replace(/<\/script/gi,'<\\/script')));
await build({entryPoints:['server.mjs'],bundle:true,platform:'node',format:'cjs',minify:true,external:['bufferutil','utf-8-validate'],outfile:'dist/room.cjs'});
await writeFile('dist/启动联机.cmd','@echo off\r\nchcp 65001 >nul\r\ncd /d "%~dp0"\r\nwhere node >nul 2>nul || (echo 请先安装 Node.js 20 或更新版本 & pause & exit /b 1)\r\nnode room.cjs --open\r\npause\r\n');
await copyFile('试玩说明.txt','dist/试玩说明.txt');
const license=await Promise.all(['three','ws'].map(async n=>n+'\n'+await readFile('node_modules/'+n+'/LICENSE','utf8')));await writeFile('dist/LICENSES.txt',license.join('\n\n'));

