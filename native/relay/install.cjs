// Run with Node on the Windows host. Guests do not install this component.
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process');
if(process.platform!=='win32'||Number(process.versions.node.split('.')[0])<20)throw Error('Requires Windows and Node 20+');
if(!fs.existsSync(path.join(process.env.SystemRoot,'System32','OpenSSH','ssh.exe')))throw Error('Enable the Windows OpenSSH client first.');
const dir=path.join(process.env.LOCALAPPDATA,'CountryGate','Relay');
fs.mkdirSync(dir,{recursive:true});
for(const name of ['host.cjs','known_hosts','package.json','package-lock.json'])fs.copyFileSync(path.join(__dirname,name),path.join(dir,name));
cp.execFileSync(process.execPath,[path.join(path.dirname(process.execPath),'node_modules/npm/bin/npm-cli.js'),'ci','--ignore-scripts','--no-fund','--no-audit'],{cwd:dir,stdio:'inherit'});
fs.writeFileSync(path.join(dir,'host.cmd'),'@echo off\r\n"'+process.execPath+'" "%~dp0host.cjs"\r\n');
const name='com.countrygate.relay',file=path.join(dir,name+'.json');
fs.writeFileSync(file,JSON.stringify({name,description:'CountryGate personal relay',path:path.join(dir,'host.cmd'),type:'stdio',allowed_origins:['chrome-extension://hmnojamilcdalagcpkbagfglddbjapbh/']}));
for(const vendor of ['Google\\Chrome','Microsoft\\Edge'])cp.execFileSync(path.join(process.env.SystemRoot,'System32','reg.exe'),['add','HKCU\\Software\\'+vendor+'\\NativeMessagingHosts\\'+name,'/ve','/t','REG_SZ','/d',file,'/f']);
