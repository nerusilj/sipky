import{createServer}from'vite';import{mkdirSync,writeFileSync}from'node:fs';
const output=new URL('../../outputs/qa/board-preparation-20261222/',import.meta.url);mkdirSync(output,{recursive:true});
const plugin={name:'board-preparation-qa',configureServer(server){server.middlewares.use('/__board_preparation',(req,res)=>{let body='';req.on('data',c=>{body+=c;if(body.length>2000000)req.destroy();});req.on('end',()=>{try{writeFileSync(new URL('./ui-report.json',output),JSON.stringify(JSON.parse(body),null,2));res.end('saved');}catch{res.statusCode=400;res.end('invalid');}});});}};
const server=await createServer({plugins:[plugin],server:{host:'127.0.0.1',port:1467,strictPort:true}});await server.listen();console.log('http://127.0.0.1:1467/tests/board-preparation/index.html');
