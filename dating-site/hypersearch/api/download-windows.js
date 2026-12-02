// Exact target release: never silently redirect to an older build with the known DLR startup bug.
export const access='public';
export default async function(req,res){
 if(req.method!=='GET')return res.status(405).json({error:'Method not allowed'});
 res.setHeader('Cache-Control','no-store');
 const tag='qtc-v0.1.32', base='https://github.com/virus53111/Qubic-HyperSearch/releases', url=base+'/download/'+tag+'/HyperSearchQuantus-Setup.exe';
 try{
  const response=await fetch('https://api.github.com/repos/virus53111/Qubic-HyperSearch/releases/tags/'+tag,{headers:{Accept:'application/vnd.github+json','User-Agent':'HyperSearch-release-check'},signal:AbortSignal.timeout(7000)});
  if(response.ok){
   const release=await response.json();
   const assets=Array.isArray(release.assets)?release.assets:[];
   const valid=(a,name)=>a.name===name&&a.state==='uploaded'&&a.size>0&&/^sha256:[a-f0-9]{64}$/.test(a.digest||'');
   if(release.tag_name===tag&&!release.draft&&release.published_at&&assets.some(a=>valid(a,'HyperSearchQuantus-Setup.exe')&&a.browser_download_url===url)&&assets.some(a=>valid(a,'SHA256SUMS.txt')))return res.redirect(url,302);
  }
 }catch(e){}
 return res.status(503).json({error:'Версия 0.1.32 ещё не подтверждена или GitHub временно недоступен. Версия 0.1.31 с QU 90% остаётся доступной на странице релизов.',build:'https://github.com/virus53111/Qubic-HyperSearch/actions/workflows/qtc-windows.yml',releases:base});
}