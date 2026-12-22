import {createServer} from 'vite';
import {mkdirSync,writeFileSync} from 'node:fs';
const output=new URL('../../outputs/qa/functionality-fixes-20261222/',import.meta.url);mkdirSync(output,{recursive:true});
const plugin={name:'functional-review',configureServer(server){server.middlewares.use('/__functional_report',(req,res)=>{
 if(req.method!=='POST'){res.statusCode=405;res.end();return;}
 let body='';req.on('data',c=>{body+=c;if(body.length>2000000)req.destroy();});
 req.on('end',()=>{try{writeFileSync(new URL('./ui-report.json',output),JSON.stringify(JSON.parse(body),null,2));res.end('saved');}catch{res.statusCode=400;res.end('invalid');}});
});}};
const server=await createServer({plugins:[plugin],server:{host:'127.0.0.1',port:1462,strictPort:true}});await server.listen();console.log('http://127.0.0.1:1462/tests/functional/index.html');
