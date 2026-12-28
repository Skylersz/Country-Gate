// One ephemeral, authenticated video channel. No file serving, routing or frame logs.
'use strict';
const {WebSocketServer}=require('ws'),{spawn}=require('node:child_process'),path=require('node:path');
const http=require('node:http');
let ssh,peer,started=false,ending=false,buf=Buffer.alloc(0);
function send(obj){
  const b=Buffer.from(JSON.stringify(obj)),size=Buffer.alloc(4);
  size.writeUInt32LE(b.length);
  process.stdout.write(Buffer.concat([size,b]));
}
function stop(error){
  if(ending)return;
  ending=true;
  ssh?.kill();peer?.terminate();
  if(error)send({error});
  setTimeout(()=>process.exit(0),80);
}
process.on('exit',()=>ssh?.kill());
process.stdin.on('end',()=>stop());
process.stdout.on('error',()=>stop());
process.on('uncaughtException',()=>stop('The relay helper stopped.'));
setTimeout(()=>{if(!peer)stop('Unused invite expired.')},600000);
setTimeout(()=>stop('Session ended. Create a fresh room.'),3*3600000);
function start(token){
  started=true;
  const server=http.createServer((_,res)=>{res.writeHead(404);res.end()});
  server.maxConnections=12;
  server.headersTimeout=5000;
  const ws=new WebSocketServer({noServer:true,perMessageDeflate:false,maxPayload:100000});
  server.on('upgrade',(req,sock,head)=>{
    if(req.url!=='/room/'+token||peer||ending){sock.destroy();return}
    ws.handleUpgrade(req,sock,head,client=>{
      peer=client;
      let budget=80;
      setInterval(()=>{budget=80},1000);
      client.on('message',(data,binary)=>{
        if(!binary||--budget<0||process.stdout.writableLength>600000)return stop('Invalid relay traffic.');
        send({frame:data.toString('base64')});
      });
      client.on('close',()=>stop('Your friend disconnected.'));
      client.on('error',()=>stop('The relay connection was lost.'));
      setInterval(()=>{if(client.readyState===1)client.ping()},15000);
    });
  });
  server.listen(0,'127.0.0.1',()=>{
    const exe=path.join(process.env.SystemRoot,'System32','OpenSSH','ssh.exe');
    ssh=spawn(exe,['-F','none','-T','-o','StrictHostKeyChecking=yes','-o','HostKeyAlgorithms=ssh-ed25519',
      '-o','UserKnownHostsFile=known_hosts','-o','GlobalKnownHostsFile=none','-o','IdentityAgent=none',
      '-o','IdentityFile=none','-o','BatchMode=yes','-o','ExitOnForwardFailure=yes',
      '-o','ServerAliveInterval=15','-o','ServerAliveCountMax=3','-o','ConnectTimeout=15',
      '-R','80:127.0.0.1:'+server.address().port,'nokey@localhost.run'],
      {cwd:__dirname,windowsHide:true,stdio:['ignore','pipe','pipe']});
    let pending='',address='';
    const ondata=chunk=>{
      pending+=chunk;
      const host=pending.match(/https:\/\/([a-z0-9-]{6,63}(?:\.app)?)\.lhr\.life\b/i)?.[1];
      pending=host?'':pending.slice(-512);
      if(host&&!address){address=host;send({host})}
      if(host&&host!==address&&!peer)stop('Invite expired. Host a new room.');
    };
    ssh.stdout.on('data',ondata);ssh.stderr.on('data',ondata);
    ssh.on('error',()=>stop('Windows OpenSSH is unavailable.'));
    ssh.on('exit',()=>stop('Relay offline. Check whether your VPN allows SSH to localhost.run.'));
  });
}
process.stdin.on('data',data=>{
  buf=Buffer.concat([buf,data]);
  while(buf.length>=4){
    const len=buf.readUInt32LE();
    if(len>150000)return stop('Invalid packet.');
    if(buf.length<4+len)return;
    const msg=JSON.parse(buf.subarray(4,4+len));
    buf=buf.subarray(4+len);
    if(!started&&/^[a-f0-9]{32}$/.test(msg.token))start(msg.token);
    else if(msg.end)return stop();
    else if(typeof msg.frame==='string'&&peer?.readyState===1&&peer.bufferedAmount<240000)
      peer.send(Buffer.from(msg.frame,'base64'));
  }
});
