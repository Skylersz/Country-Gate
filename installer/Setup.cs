using System;
using System.IO;
using System.IO.Compression;
using System.Threading.Tasks;
using System.Diagnostics;
using System.Reflection;
using System.Security.Cryptography;
using System.Windows.Forms;
using System.Drawing;
using System.Text;
using Microsoft.Win32;
using System.Linq;
using System.Web.Script.Serialization;
[assembly: AssemblyTitle("CountryGate Setup")]
[assembly: AssemblyVersion("5.2.0.0")]
[assembly: AssemblyProduct("CountryGate")]
class Setup : Form {
 static readonly string home=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"CountryGate","Desktop");
 static readonly string sys=Environment.SystemDirectory, wsl=Path.Combine(sys,"wsl.exe"), curl=Path.Combine(sys,"curl.exe");
 const string extId="hmnojamilcdalagcpkbagfglddbjapbh";
 readonly Color green=Color.FromArgb(19,95,78);
 ComboBox edition=new ComboBox(), browser=new ComboBox();
 Button action=new Button(),folder=new Button();
 Label note=new Label(),device=new Label();
 TextBox progress=new TextBox();
 bool working=false;
 string installPath;
 static string Q(string s){return "\""+s+"\"";}
 static string Hash(string s){using(var sha=SHA256.Create())using(var f=File.OpenRead(s))return BitConverter.ToString(sha.ComputeHash(f)).Replace("-","");}
 static string Run(string exe,string args,string cwd,int seconds=900){
  var a=new ProcessStartInfo(exe,args){WorkingDirectory=cwd,UseShellExecute=false,CreateNoWindow=true,RedirectStandardOutput=true,RedirectStandardError=true};
  a.EnvironmentVariables["UV_PYTHON_INSTALL_DIR"]=Path.Combine(home,"python");
  a.EnvironmentVariables["UV_CACHE_DIR"]=Path.Combine(home,"cache");
  a.EnvironmentVariables["UV_HTTP_TIMEOUT"]="180";
  a.EnvironmentVariables["UV_LINK_MODE"]="copy";
  using(var p=Process.Start(a)){
   var stdout=p.StandardOutput.ReadToEndAsync();var stderr=p.StandardError.ReadToEndAsync();
   if(!p.WaitForExit(seconds*1000)){try{p.Kill();}catch{}throw new Exception(Path.GetFileName(exe)+" timed out. Retry when ready.");}
   string text=(stdout.Result+"\n"+stderr.Result).Replace("\0","").Trim();
   if(p.ExitCode!=0)throw new Exception(Path.GetFileName(exe)+" failed. "+text.Substring(Math.Max(0,text.Length-390)));
   return text;
  }
 }
 static void Unpack(string target,string kind){
  string prefix=kind+"/";Directory.CreateDirectory(target);
  using(var stream=Assembly.GetExecutingAssembly().GetManifestResourceStream("payload"))
  using(var zip=new ZipArchive(stream,ZipArchiveMode.Read)){
   foreach(var e in zip.Entries){
    string n=e.FullName.Replace('\\','/');
    if(!n.StartsWith(prefix,StringComparison.Ordinal)||n.EndsWith("/"))continue;
    string file=Path.GetFullPath(Path.Combine(target,n.Substring(prefix.Length)));
    if(!file.StartsWith(Path.GetFullPath(target)+Path.DirectorySeparatorChar,StringComparison.OrdinalIgnoreCase))throw new Exception("Invalid package path.");
    Directory.CreateDirectory(Path.GetDirectoryName(file));e.ExtractToFile(file,true);
   }
  }
  if(!Directory.EnumerateFileSystemEntries(target).Any())throw new Exception("Package missing "+kind);
 }
 static void Download(string url,string dest,string sha){
  if(File.Exists(dest)&&Hash(dest)==sha)return;
  string tmp=dest+".part";
  for(int i=0;i<3;i++){
   if(!File.Exists(tmp)||Hash(tmp)!=sha){
    try{Run(curl,"--proto =https --proto-redir =https -fsSL --retry 3 --connect-timeout 20 --speed-time 90 --speed-limit 2048 -C - -o "+Q(tmp)+" "+Q(url),home,3600);}
    catch{if(i==2)throw;continue;}
   }
   if(Hash(tmp)==sha){File.Copy(tmp,dest,true);File.Delete(tmp);return;}
   File.Delete(tmp);
  }
  throw new Exception("Could not verify "+Path.GetFileName(dest));
 }
 void Status(string s){Invoke(new Action(()=>{progress.AppendText(s+Environment.NewLine);progress.ScrollToCaret();}));}
 void Register(string feature,string dir){
  string name="com.countrygate."+feature,path=Path.Combine(dir,name+".json");
  File.WriteAllText(path,new JavaScriptSerializer().Serialize(new{name=name,description="CountryGate local "+feature,path=Path.Combine(dir,"host.cmd"),type="stdio",allowed_origins=new[]{"chrome-extension://"+extId+"/"}}));
  foreach(string vendor in new[]{"Microsoft\\Edge","Google\\Chrome"}){
   using(var k=Registry.CurrentUser.CreateSubKey(@"Software\"+vendor+@"\NativeMessagingHosts\"+name))k.SetValue("",path);
  }
 }
 void AI(bool wear){
  if(!Environment.Is64BitOperatingSystem||!File.Exists(curl))throw new Exception("Windows x64 and curl are required for local AI.");
  Status("Preparing private Python tools...");
  var tools=Path.Combine(home,"tools");Directory.CreateDirectory(tools);
  string wheel=Path.Combine(tools,"uv.zip"),uv=Path.Combine(tools,"uv.exe");
  Download("https://files.pythonhosted.org/packages/c6/3b/0c1e2fe29bb0d87f6ba80b278c70f1d6b773646b548c56e8c99c5e48ac4c/uv-0.13.15-py3-none-win_amd64.whl",wheel,"6183584B554EE33119F58FDE4FB7B30BBABC31515A8B4F6BCC7933DC9810C97B");
  using(var zip=ZipFile.OpenRead(wheel))zip.Entries.First(e=>e.FullName.EndsWith("/scripts/uv.exe")).ExtractToFile(uv,true);
  var venv=Path.Combine(home,".venv");var py=Path.Combine(venv,"Scripts","python.exe");
  var cap=Path.Combine(home,"captions");Unpack(cap,"captions");
  Run(uv,"--no-config python install 3.12.16 --no-bin --no-registry",home);
  if(!File.Exists(py))Run(uv,"--no-config venv --python 3.12.16 --managed-python "+Q(venv),home);
  Status("Installing verified speech dependencies...");
  Run(uv,"--no-config pip install --python "+Q(py)+" --only-binary :all: --require-hashes --no-deps -r requirements.txt",cap,3600);
  Run(uv,"--no-config pip check --python "+Q(py),cap);
  foreach(var line in File.ReadAllLines(Path.Combine(cap,"checksums.txt"))){
   if(String.IsNullOrWhiteSpace(line))continue;
   string part=line.Substring(65);string file=Path.Combine(cap,part);
   Directory.CreateDirectory(Path.GetDirectoryName(file));Status("Checking "+part+"...");
   string repo=part.StartsWith("whisper")?"Systran/faster-whisper-large-v3/resolve/edaa852ec7e145841d8ffdb056a99866b5f0a478":"michaelfeil/ct2fast-opus-mt-en-es/resolve/76ec296588e2234f9b7dfad5254219a0f5ecb7af";
   Download("https://huggingface.co/"+repo+"/"+Path.GetFileName(file),file,line.Substring(0,64));
  }
  Status("Verifying captions with synthetic silence...");
  Run(py,"-I -B verify.py",cap,300);Register("captions",cap);
  if(wear){
   string outfit=Path.Combine(home,"wearact");Unpack(outfit,"wear");
   Status("Downloading and verifying WearAct in Ubuntu. This may take several minutes...");
   Run(wsl,"-d Ubuntu-24.04 --cd "+Q(outfit)+" -e python3 -B setup.py",outfit,7200);
   Register("wearact",outfit);
  }
 }
 bool InstallRelay(){
  string node=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles),"nodejs","node.exe");
  if(!File.Exists(node)||FileVersionInfo.GetVersionInfo(node).FileMajorPart<20||!File.Exists(Path.Combine(sys,"OpenSSH","ssh.exe")))return false;
  string dir=Path.Combine(home,"relay");
  Unpack(dir,"relay");
  File.WriteAllText(Path.Combine(dir,"host.cmd"),"@echo off\r\n"+Q(node)+" "+Q("%~dp0host.cjs")+"\r\n",Encoding.Default);
  Register("relay",dir);
  return true;
 }
 void Install(int level){
  Directory.CreateDirectory(home);
  if(level>0)AI(level==2);
  Status("Installing camera rooms and browser tools...");
  installPath=Path.Combine(home,"extension");
  bool relay=InstallRelay();
  Status(relay?"Private relay available.":"Joining works. Hosting a private relay requires Node 20+ and Windows OpenSSH.");
  Unpack(installPath,new[]{relay?"desktop":"portable","speech","full"}[level]);
  if(!File.Exists(Path.Combine(installPath,"manifest.json")))throw new Exception("Manifest missing");
 }
 void Put(Control c,string s,int x,int y,int width,int height){
  c.Text=s;c.SetBounds(x,y,width,height);Controls.Add(c);
 }
 void Options(){
  note.Text=edition.SelectedIndex==2?"NVIDIA + Ubuntu 24.04 in WSL 2. Allow 28 GB free. Includes LocAvatar under BUSL 1.1 for personal use.":"";
  if(edition.SelectedIndex==1)note.Text="NVIDIA speech and translation. Allow 10 GB free for verified downloads. No clothing model.";
  if(edition.SelectedIndex==0)note.Text="Rooms, effects and freeze. Enables private hosting with Node 20+ and Windows OpenSSH. Guests need neither.";
 }
 void Detect(){
  string gpu="";
  bool available=false,wear=false;
  try{
   string smi=Path.Combine(sys,"nvidia-smi.exe");
   if(!File.Exists(smi))smi=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles),"NVIDIA Corporation","NVSMI","nvidia-smi.exe");
   var info=Run(smi,"--query-gpu=name,memory.total,compute_cap --format=csv,noheader,nounits",sys,12).Split('\n')[0].Split(',');
   int mem=int.Parse(info[1].Trim());gpu=info[0].Trim();
   available=mem>=6144&&Environment.GetEnvironmentVariable("PROCESSOR_ARCHITECTURE")=="AMD64";
   if(available&&mem>=11900&&info[2].Trim()=="8.9"&&File.Exists(wsl)){
    var distros=Run(wsl,"--list --verbose",sys,12);
    wear=System.Text.RegularExpressions.Regex.IsMatch(distros,@"(?m)Ubuntu-24\.04[^\r\n]*\s2\s*$");
   }
  }catch{}
  if(IsDisposed)return;
  BeginInvoke(new Action(()=>{
   device.Text=String.IsNullOrEmpty(gpu)?"Browser features available. No NVIDIA setup required.":gpu+"   ·   "+(wear?"Full AI available":available?"Captions available":"Browser features available");
   if(available)edition.Items.Add("Rooms + NVIDIA captions");
   if(wear)edition.Items.Add("Rooms + NVIDIA captions + WearAct");
  }));
 }
 Setup(){
  Text="CountryGate 5   /   Setup";ClientSize=new Size(530,482);StartPosition=FormStartPosition.CenterScreen;
  Font=new Font("Segoe UI",10);BackColor=Color.White;ForeColor=Color.FromArgb(24,45,41);
  FormBorderStyle=FormBorderStyle.FixedDialog;MaximizeBox=false;AutoScaleMode=AutoScaleMode.Dpi;
  Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);
  var title=new Label{Font=new Font("Segoe UI",20,FontStyle.Bold)};Put(title,"CountryGate   /   5.2",26,20,490,48);
  Put(device,"Checking optional hardware...",29,76,483,28);
  Put(new Label(),"Browser",29,115,130,23);Put(new Label(),"Features",176,115,310,23);
  browser.DropDownStyle=edition.DropDownStyle=ComboBoxStyle.DropDownList;
  Put(browser,"",29,141,132,32);Put(edition,"",176,141,325,32);
  browser.Items.AddRange(new[]{"Edge","Chrome"});browser.SelectedIndex=0;
  edition.Items.Add("Camera rooms + core tools");edition.SelectedIndexChanged+=(s,e)=>Options();edition.SelectedIndex=0;
  Put(note,note.Text,29,183,475,53);Options();
  progress.Multiline=true;progress.ReadOnly=true;progress.BorderStyle=BorderStyle.None;progress.BackColor=Color.FromArgb(242,246,244);progress.ScrollBars=ScrollBars.Vertical;
  Put(progress,"The room tools are bundled. You finish by loading the extension folder in your browser. Use one CountryGate copy per browser.",29,244,472,124);
  Put(folder,"Open folder",29,397,174,48);folder.Enabled=false;
  Put(action,"Install CountryGate",216,397,285,48);action.FlatStyle=FlatStyle.Flat;action.BackColor=green;action.ForeColor=Color.White;
  folder.Click+=(s,e)=>Process.Start("explorer.exe",Q(installPath));
  action.Click+=async(s,e)=>{
   if(action.Text=="Done"){Close();return;}
   int level=edition.SelectedIndex;string url=browser.SelectedIndex==0?"edge://extensions":"chrome://extensions";
   working=true;action.Enabled=browser.Enabled=edition.Enabled=false;progress.Clear();
   try{
    await Task.Run(()=>Install(level));
    progress.Text="Files installed. Open "+url+" and enable Developer mode. Click Load unpacked and select this folder. If it is already loaded, click Reload.\r\n\r\n"+installPath;
    folder.Enabled=true;action.Text="Done";Process.Start("explorer.exe",Q(installPath));
   }catch(Exception ex){
    progress.Text="Setup stopped. "+ex.Message+"\r\nRetry or choose the core tools without AI.";
    browser.Enabled=edition.Enabled=true;
   }finally{action.Enabled=true;working=false;}
  };
  FormClosing+=(s,e)=>{if(working)e.Cancel=true;};
  Shown+=(s,e)=>Task.Run((Action)Detect);
 }
 [STAThread]static int Main(string[] args){
  if(args.Length==2&&args[0]=="--verify"&&!Directory.Exists(args[1])){
   foreach(var kind in new[]{"portable","speech","full","captions","wear","desktop","relay"})Unpack(Path.Combine(args[1],kind),kind);
   return 0;
  }
  Application.EnableVisualStyles();Application.SetCompatibleTextRenderingDefault(false);Application.Run(new Setup());return 0;
 }
}
