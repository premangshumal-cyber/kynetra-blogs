const {app,BrowserWindow,Menu,dialog}=require('electron');
const {readFileSync,writeFileSync}=require('node:fs');
const path=require('node:path');
const origin='https://kynetra.in';
const file=()=>path.join(app.getPath('userData'),'workspace-window.json');
function windowState(){try{return JSON.parse(readFileSync(file(),'utf8'))}catch{return {}}}
function create(){
 const saved=windowState();
 const win=new BrowserWindow({title:'Kynetra Studio',width:Math.min(2600,Math.max(760,Number(saved.width)||1360)),height:Math.min(1800,Math.max(560,Number(saved.height)||900)),minWidth:680,minHeight:480,backgroundColor:'#faf9f5',webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false,webSecurity:true}});
 if(saved.maximized)win.maximize();
 win.on('close',()=>{try{writeFileSync(file(),JSON.stringify({...win.getNormalBounds(),maximized:win.isMaximized()}))}catch{}});
 const allowed=value=>{try{const u=new URL(value);return u.origin===origin&&['/studio','/studio/','/studio.html'].includes(u.pathname)}catch{return false}};
 const siteMenu={label:'Journal',click:()=>require('electron').shell.openExternal(origin)};
 win.webContents.setWindowOpenHandler(({url})=>{if(url===origin+'/')siteMenu.click();return {action:'deny'}});
 for(const event of ['will-navigate','will-redirect'])win.webContents.on(event,(e,url)=>{if(!allowed(url))e.preventDefault()});
 win.webContents.session.setPermissionRequestHandler((_wc,_permission,callback)=>callback(false));
 win.webContents.on('render-process-gone',(_e,details)=>{if(details.reason!=='clean-exit')dialog.showMessageBox({type:'error',message:'The publishing workspace stopped.',detail:'Reopen Studio and check Local drafts.',buttons:['Close']})});
 Menu.setApplicationMenu(Menu.buildFromTemplate([{label:'File',submenu:[siteMenu,{role:'close'}]},{role:'editMenu'},{label:'View',submenu:[{role:'resetZoom'},{role:'zoomIn'},{role:'zoomOut'},{type:'separator'},{role:'togglefullscreen'},{role:'reload'}]}]));
 win.loadURL(origin+'/studio').catch(()=>dialog.showMessageBox({type:'info',message:'Studio could not open.',detail:'An initial online launch is required to cache the workspace.'}));
}
app.whenReady().then(create);
app.on('activate',()=>{if(BrowserWindow.getAllWindows().length===0)create()});
app.on('window-all-closed',()=>{if(process.platform!=='darwin')app.quit()});
