import React, { useMemo, useState } from 'react';

const seed = [
  {id:1,name:'MH SPOT 01',type:'Robe MegaPointe',group:'Stage Left',uni:1,addr:1,dim:82,pan:128,tilt:142,color:'#4b78ff',gobo:'Open',beam:'Spot'},
  {id:2,name:'MH SPOT 02',type:'Robe MegaPointe',group:'Stage Left',uni:1,addr:33,dim:82,pan:150,tilt:142,color:'#4b78ff',gobo:'Open',beam:'Spot'},
  {id:3,name:'MH SPOT 03',type:'Robe MegaPointe',group:'Stage Right',uni:1,addr:65,dim:82,pan:180,tilt:142,color:'#4b78ff',gobo:'Open',beam:'Spot'},
  {id:4,name:'MH SPOT 04',type:'Robe MegaPointe',group:'Stage Right',uni:1,addr:97,dim:82,pan:202,tilt:142,color:'#4b78ff',gobo:'Open',beam:'Spot'},
  {id:5,name:'WASH 01',type:'Martin MAC Aura',group:'Front Truss',uni:1,addr:129,dim:100,pan:110,tilt:80,color:'#ffb45c',gobo:'—',beam:'Wash'},
  {id:6,name:'WASH 02',type:'Martin MAC Aura',group:'Front Truss',uni:1,addr:153,dim:100,pan:140,tilt:80,color:'#ffb45c',gobo:'—',beam:'Wash'},
  {id:7,name:'WASH 03',type:'Martin MAC Aura',group:'Front Truss',uni:1,addr:177,dim:100,pan:170,tilt:80,color:'#ffb45c',gobo:'—',beam:'Wash'},
  {id:8,name:'WASH 04',type:'Martin MAC Aura',group:'Front Truss',uni:1,addr:201,dim:100,pan:200,tilt:80,color:'#ffb45c',gobo:'—',beam:'Wash'},
  {id:9,name:'LED BAR 01',type:'Chauvet COLORado',group:'Upstage',uni:2,addr:1,dim:65,pan:0,tilt:0,color:'#00c9a7',gobo:'—',beam:'Pixel'},
  {id:10,name:'LED BAR 02',type:'Chauvet COLORado',group:'Upstage',uni:2,addr:17,dim:65,pan:0,tilt:0,color:'#00c9a7',gobo:'—',beam:'Pixel'},
  {id:11,name:'BLINDER 01',type:' audience blinder',group:'Audience',uni:2,addr:33,dim:0,pan:0,tilt:0,color:'#fff1d2',gobo:'—',beam:'Flood'},
  {id:12,name:'BLINDER 02',type:' audience blinder',group:'Audience',uni:2,addr:41,dim:0,pan:0,tilt:0,color:'#fff1d2',gobo:'—',beam:'Flood'},
];
const palette = [{n:'Open White',c:'#f4f1e8'},{n:'Warm White',c:'#ffc58a'},{n:'Red',c:'#f04452'},{n:'Deep Blue',c:'#3157ed'},{n:'Cyan',c:'#00c9d8'},{n:'Magenta',c:'#d83fc5'},{n:'Violet',c:'#8055db'},{n:'Green',c:'#46bf78'},{n:'Amber',c:'#ff9d32'},{n:'UV',c:'#874cff'},{n:'Pink',c:'#ff6cae'},{n:'Lime',c:'#b8d84a'}];
const initialCues = [{n:'01',name:'OPENING LOOK',time:'2.0s',state:'PLAYING'},{n:'02',name:'VERSE / BLUE',time:'1.5s',state:'READY'},{n:'03',name:'CHORUS HIT',time:'0.3s',state:'READY'},{n:'04',name:'BREAKDOWN',time:'4.0s',state:'READY'},{n:'05',name:'OUTRO',time:'2.0s',state:'READY'}];
const initialScenes=[{id:1,name:'OPEN WHITE',color:'#f4f1e8',dim:100},{id:2,name:'DEEP BLUE',color:'#3157ed',dim:82},{id:3,name:'WARM WASH',color:'#ffc58a',dim:75},{id:4,name:'CYAN LOOK',color:'#00c9d8',dim:85},{id:5,name:'MAGENTA',color:'#d83fc5',dim:80},{id:6,name:'BLACKOUT',color:'#171a20',dim:0},{id:7,name:'RED HIT',color:'#f04452',dim:100},{id:8,name:'UV',color:'#874cff',dim:70}];
const hslHex=(h,s,l)=>{s/=100;l/=100;const k=n=>(n+h/30)%12;const a=s*Math.min(l,1-l);const f=n=>Math.round(255*(l-a*Math.max(-1,Math.min(k(n)-3,Math.min(9-k(n),1))))).toString(16).padStart(2,'0');return '#'+f(0)+f(8)+f(4)};
const css = `
*{box-sizing:border-box} :root{font-family:Inter,ui-sans-serif,system-ui,-apple-system,Segoe UI,sans-serif;color:#d9dce1;background:#0b0d10;font-size:12px} body{margin:0;background:#0b0d10} button,input{font:inherit} button{cursor:pointer;color:inherit} .app{height:100vh;min-height:680px;display:flex;flex-direction:column;background:#0b0d10;overflow:hidden}.top{height:48px;display:flex;align-items:center;border-bottom:1px solid #252a31;background:#111419;flex-shrink:0}.brand{width:180px;padding:0 16px;font-weight:800;letter-spacing:2.5px;font-size:14px;color:#f5f6f7}.brand i{display:inline-block;width:7px;height:7px;background:#d6d9df;border-radius:50%;margin-right:9px;box-shadow:0 0 10px #d6d9df}.tabs{display:flex;height:100%;gap:2px}.tab{border:0;background:transparent;padding:0 15px;color:#828994;border-bottom:2px solid transparent;font-size:11px;letter-spacing:.3px}.tab.active{color:#f3f4f6;border-bottom-color:#e4e7eb;background:#ffffff08}.topright{margin-left:auto;display:flex;align-items:center;gap:8px;padding:0 14px;color:#8e96a1}.statusdot{width:6px;height:6px;border-radius:50%;background:#c5cbd3}.btn{border:1px solid #343a43;background:#191e25;padding:6px 10px;border-radius:4px;color:#cbd0d7}.btn:hover{background:#242b34}.btn.primary{background:#e5e8ed;color:#11151a;border-color:#e5e8ed;font-weight:700}.btn.small{padding:4px 7px;font-size:10px}.btn.active{background:#303945;border-color:#697483;color:#fff}.toolbar{height:39px;border-bottom:1px solid #252a31;background:#101318;display:flex;align-items:center;padding:0 12px;gap:7px;flex-shrink:0}.crumb{color:#737c87;font-size:10px}.sep{width:1px;height:18px;background:#2c323b;margin:0 4px}.toolbar strong{font-size:11px;letter-spacing:.5px;color:#e3e6eb}.toolbar .right{margin-left:auto;display:flex;gap:7px;align-items:center}.workspace{display:grid;grid-template-columns:190px minmax(520px,1fr) 290px;gap:7px;padding:7px;min-height:0;flex:1}.panel{background:#12161c;border:1px solid #292f38;border-radius:4px;min-width:0;min-height:0;display:flex;flex-direction:column;overflow:hidden}.ph{height:34px;border-bottom:1px solid #292f38;display:flex;align-items:center;padding:0 10px;gap:8px;flex-shrink:0}.ph strong{font-size:10px;letter-spacing:1px;color:#dfe3e8}.ph .meta{margin-left:auto;color:#737c88;font-size:10px}.pbody{padding:9px;overflow:auto;min-height:0}.group{height:31px;display:flex;align-items:center;padding:0 8px;border:1px solid transparent;border-radius:3px;color:#9da5af;gap:8px;margin-bottom:2px}.group:hover{background:#1b2028}.group.sel{background:#252c35;border-color:#3b444f;color:#f0f2f5}.group .count{margin-left:auto;color:#747e89;font-variant-numeric:tabular-nums}.gicon{width:17px;height:17px;border:1px solid #505966;border-radius:3px;display:grid;place-items:center;font-size:9px;color:#aab2bd}.subhead{color:#68727e;font-size:9px;letter-spacing:1px;font-weight:700;margin:14px 0 6px;padding:0 5px}.sidefoot{margin-top:auto;border-top:1px solid #292f38;padding:10px;color:#7e8792;font-size:10px;line-height:1.6}.center{display:flex;flex-direction:column;gap:7px;min-width:0;min-height:0}.sheet{flex:1.1;min-height:240px}.sheettools{display:flex;align-items:center;gap:5px;padding:6px 8px;border-bottom:1px solid #252b33}.search{background:#0d1014;border:1px solid #303741;border-radius:3px;color:#e2e5e9;padding:5px 7px;min-width:130px;outline:none}.tablewrap{overflow:auto;flex:1}.fixturetable{border-collapse:collapse;width:100%;white-space:nowrap;font-size:10px}.fixturetable th{position:sticky;top:0;background:#171c23;color:#7e8995;text-align:left;font-size:9px;letter-spacing:.5px;font-weight:700;padding:8px 8px;border-bottom:1px solid #303741}.fixturetable td{padding:7px 8px;border-bottom:1px solid #20262e;color:#b9c0c9;font-variant-numeric:tabular-nums}.fixturetable tr{cursor:pointer}.fixturetable tr:hover td{background:#1b2129}.fixturetable tr.selected td{background:#252e39;color:#f4f6f8}.fixturetable tr.selected td:first-child{box-shadow:inset 2px 0 #e1e5ea}.checkbox{width:12px;height:12px;border:1px solid #596472;border-radius:2px;display:inline-grid;place-items:center}.selected .checkbox{background:#e3e7ed;color:#111}.swatch{display:inline-block;width:13px;height:13px;border-radius:2px;vertical-align:middle;border:1px solid #ffffff44;margin-right:6px}.fnum{color:#727d89}.lower{display:grid;grid-template-columns:minmax(0,1.15fr) minmax(240px,.85fr);gap:7px;min-height:230px;flex:.9}.proggrid{display:grid;grid-template-columns:1fr 1fr;gap:7px}.attr{background:#0f1318;border:1px solid #29313a;border-radius:3px;padding:8px}.attrtop{display:flex;align-items:center;justify-content:space-between;color:#8f99a5;font-size:9px;letter-spacing:.7px;margin-bottom:8px}.value{color:#f2f4f7;font-size:13px;font-weight:700;font-variant-numeric:tabular-nums}.range{width:100%;accent-color:#cdd3db;height:14px}.encoderrow{display:flex;gap:6px}.encoder{flex:1;text-align:center;border:1px solid #343d48;background:#171d25;border-radius:3px;padding:8px 3px}.dial{width:31px;height:31px;border:3px solid #596472;border-right-color:#d5dae1;border-radius:50%;margin:0 auto 6px;transform:rotate(-30deg)}.encname{color:#7d8793;font-size:9px}.encval{font-weight:700;margin-top:3px}.palettegrid{display:grid;grid-template-columns:repeat(4,1fr);gap:5px}.pal{border:1px solid #303741;background:#171c23;border-radius:3px;padding:5px 3px;text-align:center;font-size:9px;color:#aeb6c0}.pal:hover,.pal.chosen{border-color:#e1e5eb;background:#222a34;color:#fff}.pal .chip{height:20px;border-radius:2px;margin-bottom:5px;border:1px solid #ffffff30}.rightcol{display:flex;flex-direction:column;gap:7px;min-height:0}.presetpanel{flex:1.1;min-height:270px}.presetgrid{display:grid;grid-template-columns:repeat(3,1fr);gap:5px}.preset{height:57px;border:1px solid #303741;background:#181e25;border-radius:3px;padding:6px;text-align:left;display:flex;flex-direction:column;justify-content:space-between}.preset:hover{border-color:#c4cbd4;background:#242c36}.preset b{font-size:10px}.preset small{font-size:8px;color:#7f8995}.preset .mini{width:100%;height:8px;border-radius:2px}.executors{flex:1;min-height:240px}.execgrid{display:grid;grid-template-columns:repeat(2,1fr);gap:6px}.exec{height:66px;background:#191f27;border:1px solid #353d48;border-radius:3px;padding:7px;text-align:left;position:relative;overflow:hidden}.exec.playing{border-color:#d4d9e0;background:#252d37}.exec b{display:block;font-size:10px;margin-bottom:5px}.exec small{color:#818c99;font-size:9px}.execbar{position:absolute;bottom:0;left:0;height:3px;background:#d6dbe2}.bottom{height:28px;border-top:1px solid #282e37;background:#101318;display:flex;align-items:center;padding:0 12px;gap:15px;color:#747e89;font-size:9px;flex-shrink:0}.bottom b{color:#c6cbd2;font-weight:600}.master{margin-left:auto;display:flex;align-items:center;gap:7px}.master input{width:85px;accent-color:#d5dbe3}.cmd{height:33px;border:1px solid #313943;background:#0c1015;border-radius:3px;display:flex;align-items:center;padding:0 8px;gap:7px;color:#6f7a86}.cmd input{flex:1;background:transparent;border:0;outline:0;color:#e8ebef;min-width:0}.key{border:1px solid #3c4652;border-radius:2px;padding:2px 5px;color:#aeb7c2;font-size:9px}.viewtabs{display:flex;gap:3px}.viewtabs button{border:0;background:transparent;color:#7f8995;padding:5px 8px;font-size:9px}.viewtabs button.active{background:#28313b;color:#f4f6f8;border-radius:3px}.hint{color:#707a86;font-size:9px}.pill{padding:3px 6px;border:1px solid #3b444f;border-radius:3px;color:#aab3be;font-size:9px}.meter{height:5px;background:#252c35;border-radius:5px;overflow:hidden}.meter i{display:block;height:100%;background:#cfd5dc}.blank{padding:18px;color:#727d88;text-align:center;font-size:10px}@media(max-width:1100px){.workspace{grid-template-columns:155px minmax(440px,1fr)}.rightcol{display:none}.brand{width:145px}.tab{padding:0 9px}}@media(max-width:760px){.app{height:auto;min-height:100vh;overflow:visible}.top{overflow-x:auto}.brand{min-width:125px}.tabs{min-width:max-content}.workspace{display:flex;flex-direction:column}.workspace>.panel:first-child{min-height:180px}.center{min-height:900px}.lower{grid-template-columns:1fr}.bottom{position:sticky;bottom:0}.topright{display:none}}

/* Console-first full-screen layout and command keypad */
html,body,#root{width:100%;height:100%;margin:0;overflow:hidden}.app{height:100dvh;width:100vw;min-height:0;min-width:0}.top{height:42px}.toolbar{height:34px}.workspace{padding:5px;gap:5px;grid-template-columns:176px minmax(420px,1fr) 260px}.center,.rightcol{gap:5px}.panel{border-radius:2px}.ph{height:30px}.bottom{height:25px}
.commandDock{position:fixed;z-index:20;left:10px;bottom:34px;width:282px;background:#10151c;border:1px solid #58616d;box-shadow:0 12px 35px #000b;border-radius:4px;overflow:hidden}.commandDock.collapsed{width:230px}.commandHead{height:34px;display:flex;align-items:center;justify-content:space-between;padding:0 9px;background:#1a212a;border-bottom:1px solid #343d48}.commandHead b{font-size:10px;letter-spacing:1px;color:#eef1f4}.commandHead small{display:block;color:#778391;font-size:8px;margin-top:2px;max-width:215px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.dockToggle{border:1px solid #46515e;background:#252e39;color:#e1e6eb;width:24px;height:22px;border-radius:3px}.commandInput{height:37px;display:flex;align-items:center;gap:6px;padding:4px 7px;border-bottom:1px solid #2a333e}.cmdPrompt{font-size:18px;color:#dfe4ea}.commandInput input{min-width:0;flex:1;background:#080b0f;border:1px solid #303a46;border-radius:2px;padding:7px;color:#f3f5f7;outline:none;font-size:10px}.commandInput button{height:28px;width:30px;border:1px solid #7d8793;background:#dce1e7;color:#101419;border-radius:2px;font-weight:800}.commandKeys{padding:7px;display:grid;grid-template-columns:repeat(4,1fr);gap:4px}.commandKeys button{height:29px;border:1px solid #343e4a;background:#202832;color:#d9dfe6;border-radius:2px;font-size:9px;font-weight:700}.commandKeys button:hover{background:#34404d;border-color:#778493}.commandKeys button.keyFn{background:#303b48;border-color:#596777;color:#fff}.commandKeys button.keyWide{grid-column:span 2;height:25px;background:#151c24;color:#aeb8c3}.commandDock:not(.collapsed)~.bottom{padding-left:305px}
@media(max-width:1050px){.workspace{grid-template-columns:145px minmax(350px,1fr) 220px}.commandDock{width:250px}.tabs .tab{padding:0 8px}}
@media(max-height:760px){.lower{min-height:190px}.presetpanel{min-height:220px}.executors{min-height:190px}}
/* Dedicated command workspace */
.commandDock{position:relative;z-index:2;left:auto;bottom:auto;width:auto;margin:0 5px 5px;flex-shrink:0;background:#11161d;border:1px solid #303945;border-radius:3px;box-shadow:none;display:grid;grid-template-columns:150px minmax(260px,1fr) minmax(360px,1.2fr);align-items:stretch;min-height:76px}
.commandDock.collapsed{width:auto;min-height:35px;grid-template-columns:1fr}
.commandHead{height:auto;min-height:74px;border:0;border-right:1px solid #2a333e;padding:0 12px;background:#171d25}
.commandHead small{max-width:118px;white-space:normal;line-height:1.35}
.commandInput{height:auto;min-height:74px;border:0;padding:10px;gap:9px}
.commandInput input{font-size:12px;padding:10px 11px;height:38px}
.commandInput button{height:38px;width:40px}
.commandKeys{padding:8px;grid-template-columns:repeat(9,minmax(0,1fr));align-content:center;gap:4px}
.commandKeys button{height:26px;font-size:9px}
.commandKeys button.keyWide{grid-column:span 1;height:26px}
.commandDock.collapsed .commandHead{min-height:34px;border:0}
.commandDock:not(.collapsed)~.bottom{padding-left:12px}
.fixtureGrid{padding:9px;display:grid;grid-template-columns:repeat(auto-fill,minmax(145px,1fr));gap:7px;align-content:start}
.fixtureTile{min-width:0;min-height:142px;text-align:left;background:#171c23;border:1px solid #303843;border-radius:3px;padding:8px;display:flex;flex-direction:column;position:relative;overflow:hidden}
.fixtureTile:hover{background:#202731;border-color:#687483}
.fixtureTile.selected{background:#222a34;border-color:#d0d6de;box-shadow:inset 0 0 0 1px #d0d6de22}
.fixtureTile.selected:before{content:'';position:absolute;left:0;top:0;bottom:0;width:2px;background:#e2e6eb}
.fixtureTileTop{display:flex;justify-content:space-between;align-items:center;color:#87919d}
.tileId{font-size:9px;letter-spacing:1px;font-variant-numeric:tabular-nums}
.tileSelect{width:17px;height:17px;border:1px solid #46515e;border-radius:2px;display:grid;place-items:center;font-size:10px;color:#cbd2db}
.fixtureVisual{height:38px;display:flex;align-items:center;justify-content:center;position:relative;margin:3px 0 5px}
.fixtureBeam{position:absolute;width:52px;height:20px;opacity:.22;filter:blur(8px);border-radius:50%}
.fixtureLens{width:20px;height:20px;border:4px solid #697482;border-radius:50%;box-shadow:0 0 0 5px #303944,0 0 16px #000;z-index:1}
.fixtureName{font-size:10px;letter-spacing:.35px;color:#f0f2f5;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.fixtureType{font-size:9px;color:#818c98;margin-top:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.fixtureTileBottom{display:flex;justify-content:space-between;gap:4px;margin-top:auto;padding-top:8px;color:#7e8995;font-size:8px;white-space:nowrap}
.fixtureMeters{display:flex;align-items:center;gap:6px;margin-top:7px}
.fixtureMeters>span{height:3px;background:#303843;flex:1;border-radius:4px;overflow:hidden}
.fixtureMeters i{display:block;height:100%;background:#cbd2da}
.fixtureMeters small{font-size:8px;color:#aab3be;min-width:24px;text-align:right}
@media(max-width:1100px){.commandDock{grid-template-columns:125px minmax(210px,1fr)}.commandKeys{grid-column:1/-1;grid-template-columns:repeat(9,minmax(0,1fr));border-top:1px solid #2a333e}.commandHead{min-height:65px}.commandInput{min-height:65px}}
@media(max-width:760px){html,body,#root{height:auto;min-height:100%;overflow:auto}.app{height:auto;min-height:100dvh;overflow:visible}.commandDock{grid-template-columns:1fr;margin:5px}.commandHead{min-height:34px;border-right:0}.commandInput{min-height:58px}.commandKeys{grid-template-columns:repeat(4,minmax(0,1fr))}.fixtureGrid{grid-template-columns:repeat(auto-fill,minmax(130px,1fr))}.workspace{padding-bottom:5px}}

/* Unified black console surface: panels meet edge-to-edge and use divider lines only. */
:root,body,#root,.app{background:#000;color:#d9dce1}
.top,.toolbar,.bottom{background:#050505;border-color:#303030}
.workspace{padding:0;gap:0;grid-template-columns:176px minmax(420px,1fr) 260px}
.panel{background:#050505;border:0;border-right:1px solid #383838;border-bottom:1px solid #383838;border-radius:0}
.center,.rightcol{gap:0}
.lower{gap:0}
.ph{background:#050505;border-bottom:1px solid #383838}
.pbody{background:#050505}
.sheettools{border-bottom:1px solid #383838}
.group,.group.sel{border-radius:0}
.group.sel{background:#181818;border-color:#3a3a3a}
.attr,.encoder,.preset,.exec,.pal{background:#050505;border:0;border-radius:0;box-shadow:none}
.attr{border-right:1px solid #333;border-bottom:1px solid #333;padding:8px}
.encoder{border-right:1px solid #333}
.preset,.exec{border-right:1px solid #383838;border-bottom:1px solid #383838}
.preset:hover,.exec:hover,.pal:hover{background:#151515}
.exec.playing{background:#171717;border-color:#777}
.palettegrid,.presetgrid,.execgrid,.proggrid{gap:0}
.pal{border-right:1px solid #383838;border-bottom:1px solid #383838;padding:5px 4px}
.pal.chosen{background:#191919;box-shadow:inset 0 0 0 1px #777}
.fixtureGrid{padding:0;grid-template-columns:repeat(auto-fill,minmax(112px,1fr));gap:0}
.fixtureTile{min-height:108px;padding:6px;background:#050505;border:0;border-right:1px solid #383838;border-bottom:1px solid #383838;border-radius:0}
.fixtureTile:hover{background:#151515;border-color:#666}
.fixtureTile.selected{background:#1b1b1b;border-color:#777;box-shadow:inset 0 0 0 1px #777}
.fixtureTile.selected:before{width:2px;background:#eee}
.fixtureVisual{height:25px;margin:1px 0 3px}
.fixtureBeam{width:40px;height:15px}
.fixtureLens{width:16px;height:16px;border-width:3px;box-shadow:0 0 0 3px #303030,0 0 12px #000}
.fixtureName{font-size:9px}
.fixtureType{font-size:8px}
.fixtureTileBottom{padding-top:5px;font-size:7px}
.fixtureMeters{margin-top:5px}
.commandDock{background:#050505;border:0;border-top:1px solid #444;border-bottom:1px solid #444;border-radius:0;margin:0}
.commandHead{background:#050505;border-right:1px solid #383838}
.commandInput input{background:#000;border-color:#444;border-radius:0}
.commandInput button,.dockToggle{border-radius:0}
.commandKeys button{background:#101010;border-color:#383838;border-radius:0}
.commandKeys button.keyFn{background:#202020;border-color:#555}
.commandKeys button.keyWide{background:#080808}
.btn,.search{border-radius:0}
@media(max-width:1100px){.workspace{grid-template-columns:145px minmax(350px,1fr) 220px}}
@media(max-width:760px){.fixtureGrid{grid-template-columns:repeat(auto-fill,minmax(105px,1fr))}.workspace{padding-bottom:0}}


/* Rounded console details + cool blue selection accent (no warm/brown highlights). */
:root{--accent:#4b83ff;--accent-soft:#14213a;--accent-line:#416fd0;--surface:#050505;--line:#34383f}
.panel{border-radius:10px;overflow:hidden;border:1px solid #292d34}
.workspace{gap:6px;padding:6px}
.center,.rightcol{gap:6px}
.lower{gap:6px}
.ph{border-radius:9px 9px 0 0}
.btn,.search,.cmd,.commandInput input,.commandInput button,.dockToggle,.commandKeys button,.group,.gicon,.attr,.encoder,.preset,.exec,.pal,.fixtureTile,.viewtabs button,.pill,.key{border-radius:7px}
.fixtureGrid{padding:7px;gap:6px;grid-template-columns:repeat(auto-fill,minmax(112px,1fr))}
.fixtureTile{border:1px solid #292f38;border-radius:8px;min-height:108px;background:#080a0d;padding:7px}
.fixtureTile:hover{background:#101722;border-color:#53627a}
.fixtureTile.selected{background:var(--accent-soft);border-color:var(--accent);box-shadow:inset 0 0 0 1px #4b83ff55}
.fixtureTile.selected:before{width:3px;background:var(--accent);border-radius:0 3px 3px 0}
.tileSelect{border-radius:5px}
.group.sel,.btn.active,.viewtabs button.active{background:#17243a;border-color:#416fd0;color:#eaf1ff}
.tab.active{background:#101a2b;border-bottom-color:var(--accent);color:#fff}
.pal.chosen{background:#14213a;border:1px solid var(--accent);box-shadow:inset 0 0 0 1px #4b83ff44;color:#fff}
.pal:hover,.preset:hover,.exec:hover{background:#111a28;border-color:#536b92}
.exec.playing{background:#14213a;border:1px solid var(--accent);color:#f4f7ff}
.commandDock{border:1px solid #343b46;border-radius:10px;margin:6px;background:#050505;overflow:hidden}
.commandHead{border-radius:9px 0 0 9px}
.commandInput input:focus,.search:focus{border-color:var(--accent);box-shadow:0 0 0 2px #4b83ff22}
.commandInput button{background:#dfe8ff;border-color:#9bb8ff;color:#101827}
.commandKeys button.keyFn{background:#17243a;border-color:#416fd0;color:#eaf1ff}
.btn.primary{background:#dfe8ff;border-color:#dfe8ff;color:#101827}
.range{accent-color:var(--accent)}
@media(max-width:760px){.workspace{padding:5px;gap:5px}.fixtureGrid{padding:6px;gap:5px}}

/* Compact grandMA-style fixture sheet: fixed square cells and reserved empty slots. */
.tablewrap{overflow:hidden;min-height:0}
.squareFixtureGrid{height:100%;width:100%;padding:6px;display:grid;grid-template-columns:repeat(8,minmax(0,1fr));grid-template-rows:repeat(4,minmax(0,1fr));gap:5px;align-content:stretch;overflow:hidden}
.squareFixture{aspect-ratio:1/1;min-height:0;height:100%;padding:6px;display:flex;flex-direction:column;justify-content:center;align-items:center;text-align:center;gap:6px;border:1px solid #343a44;border-radius:7px;background:#080a0d;box-shadow:none}
.squareFixture .fixtureName{font-size:clamp(8px,.72vw,10px);font-weight:700;letter-spacing:.15px;max-width:100%;}
.squareFixture .fixtureAddress{font-size:9px;color:#818b98;font-variant-numeric:tabular-nums;letter-spacing:.5px}
.squareFixture.selected{background:#14213a;border-color:#4b83ff;box-shadow:inset 0 0 0 1px #4b83ff55}
.squareFixture.selected .fixtureAddress{color:#b9ccff}
.emptyTile{aspect-ratio:1/1;min-height:0;height:100%;border:1px dashed #242a32;border-radius:7px;background:#030405;opacity:.8}
.sheet{min-height:0;min-width:0}
.pbody{overflow:hidden;padding:7px}
.subhead{margin:8px 0 4px}
.group{height:27px;margin-bottom:1px}
.sidefoot{padding:7px;font-size:9px;line-height:1.45}
.lower{min-height:0;flex:.82}
.presetpanel,.executors{min-height:0}
.preset{height:48px}
.exec{height:54px}
@media(max-width:1250px){.squareFixtureGrid{grid-template-columns:repeat(7,minmax(0,1fr));grid-template-rows:repeat(5,minmax(0,1fr))}}
@media(max-width:1000px){.squareFixtureGrid{grid-template-columns:repeat(6,minmax(0,1fr));grid-template-rows:repeat(6,minmax(0,1fr))}.workspace{grid-template-columns:150px minmax(0,1fr) 220px}}
@media(max-width:760px){.squareFixtureGrid{grid-template-columns:repeat(4,minmax(0,1fr));grid-auto-rows:auto;grid-template-rows:none;overflow:auto}.squareFixture,.emptyTile{height:auto;min-height:72px;aspect-ratio:1/1}.tablewrap{overflow:auto}}


/* Practical Full-HD console layout: dense matrix and compact controls. */
.workspace{grid-template-columns:154px minmax(0,1fr) 238px;padding:0;gap:0;min-height:0}
.center,.rightcol{gap:0;min-height:0}.sheet{flex:1.08;min-height:0}.lower{flex:.92;min-height:0;grid-template-columns:minmax(0,1.05fr) minmax(210px,.95fr)}
.presetpanel,.executors{min-height:0;flex:1}.pbody{padding:6px;overflow:hidden}.ph{height:27px;min-height:27px;padding:0 8px}
.top{height:38px;min-height:38px}.brand{width:125px;padding:0 12px}.tab{padding:0 10px;font-size:10px}.toolbar{height:30px;min-height:30px;padding:0 9px}
.sheettools{height:32px;min-height:32px;padding:3px 6px}.search{min-width:100px;padding:4px 6px}
.tablewrap{display:flex;flex:1;min-height:0;overflow:hidden}
.fixtureGrid.squareFixtureGrid{padding:0;display:grid;grid-template-columns:repeat(8,minmax(0,1fr));grid-template-rows:repeat(4,minmax(0,1fr));gap:0;align-content:stretch;flex:1;min-height:0}
.fixtureTile.squareFixture,.fixtureTile.emptyTile{width:100%;height:100%;min-height:0;aspect-ratio:1/1;padding:3px 2px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;border:0;border-right:1px solid #383838;border-bottom:1px solid #383838;border-radius:0;background:#030303;text-align:center;overflow:hidden}
.fixtureTile.squareFixture .fixtureName{display:block;width:100%;font-size:clamp(7px,.55vw,10px);line-height:1.15;letter-spacing:0;text-align:center}.fixtureAddress{display:block;color:#828b96;font-size:clamp(7px,.5vw,9px);font-variant-numeric:tabular-nums;line-height:1.1}
.fixtureTile.squareFixture.selected{background:#1b1b1b;box-shadow:inset 0 0 0 1px #bfc6cf}.fixtureTile.squareFixture.selected:before{display:none}.fixtureTile.emptyTile{background:#020202;cursor:default}.fixtureTile.emptyTile:after{content:'';width:5px;height:5px;border:1px solid #252a30;border-radius:50%;opacity:.55}
.group{height:25px;margin:0;font-size:10px;padding:0 5px}.gicon{width:15px;height:15px}.subhead{margin:8px 0 4px;padding:0 3px;font-size:8px}.sidefoot{display:none}
.workspace>aside.panel .pbody>.subhead:nth-of-type(2),.workspace>aside.panel .pbody>.subhead:nth-of-type(3),.workspace>aside.panel .pbody>.subhead:nth-of-type(3)+div{display:none}
.lower .pbody{padding:6px}.lower .viewtabs{margin-bottom:4px!important}.attr{padding:6px}.attrtop{margin-bottom:5px;font-size:8px}.encoder{padding:5px 2px}.dial{width:24px;height:24px;margin-bottom:4px}.encoderrow{gap:3px}
.palettegrid{grid-template-columns:repeat(4,minmax(0,1fr))}.pal{font-size:8px;padding:3px 2px}.pal .chip{height:15px;margin-bottom:3px}
.presetgrid{grid-template-columns:repeat(3,minmax(0,1fr))}.preset{height:42px;padding:4px}.preset small{display:none}.execgrid{grid-template-columns:repeat(2,minmax(0,1fr))}.exec{height:46px;padding:5px}.exec b{font-size:9px;margin-bottom:3px}.exec small{font-size:8px}
.commandDock{min-height:52px;grid-template-columns:115px minmax(220px,.8fr) minmax(330px,1.2fr);margin:0;flex-shrink:0;border-left:0;border-right:0}.commandHead,.commandInput{min-height:50px}.commandHead{padding:0 8px}.commandInput{padding:5px 8px}.commandKeys{padding:5px;gap:3px;grid-template-columns:repeat(9,minmax(0,1fr))}.commandKeys button,.commandKeys button.keyWide{height:21px;padding:0 2px;font-size:8px}.bottom{height:23px;min-height:23px}
.sheettools>.right.hint,.toolbar>.crumb,.toolbar>.crumb+.sep,.toolbar>strong{display:none}
@media(max-height:900px){.commandDock{min-height:46px}.commandHead,.commandInput{min-height:44px}.commandKeys button,.commandKeys button.keyWide{height:19px}.ph{height:25px;min-height:25px}.sheettools{height:28px;min-height:28px}.group{height:23px}.exec{height:41px}.preset{height:37px}}
@media(max-width:1250px){.workspace{grid-template-columns:135px minmax(0,1fr) 210px}.commandDock{grid-template-columns:100px minmax(180px,.8fr) minmax(260px,1.2fr)}}
@media(max-width:900px){.workspace{grid-template-columns:120px minmax(0,1fr)}.rightcol{display:none}}


/* Live page: compact fixture matrix, visual color wheel, scene pads and bottom preset pool. */
.workspace{grid-template-columns:154px minmax(0,1fr) 238px;gap:0;padding:0}
.center{gap:0}.sheet{flex:1.08;min-height:0}.lower{flex:.92;min-height:0}
.fixtureGrid.squareFixtureGrid{grid-template-columns:repeat(6,minmax(0,1fr));grid-template-rows:repeat(4,minmax(0,1fr));gap:0}
.fixtureTile.squareFixture,.fixtureTile.emptyTile{aspect-ratio:1/1;width:100%;height:auto;min-height:0;align-self:center;justify-self:center;max-width:100%;border:1px solid #252a31;border-radius:0;gap:3px}
.fixtureTile.squareFixture{position:relative}.fixtureDot{display:block;width:clamp(12px,1.15vw,19px);height:clamp(12px,1.15vw,19px);border-radius:50%;background:var(--fixture-color);border:1px solid #ffffff88;box-shadow:0 0 13px var(--fixture-color);margin-bottom:2px}
.fixtureTile.squareFixture .fixtureName{font-size:clamp(7px,.48vw,9px)}.fixtureAddress{font-size:clamp(7px,.44vw,8px)}
.fixtureTile.squareFixture.selected{background:#171c23;box-shadow:inset 0 0 0 1px #8e9aaa}
.emptyTile{border:1px solid #1c222a!important}.fixtureTile.emptyTile:after{width:4px;height:4px}
.rightcol{gap:0}.scenePanel{flex:1.2;min-height:0}.presetpanel{flex:.8;min-height:0}.sceneGrid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:5px}.scenePad{min-width:0;height:53px;border:1px solid #303741;border-radius:5px;background:#11161c;display:grid;grid-template-columns:23px 1fr;grid-template-rows:1fr 1fr;align-items:center;text-align:left;padding:5px;column-gap:5px}.scenePad:hover,.scenePad.active{border-color:#8794a5;background:#202833}.sceneDot{grid-row:1/3;width:17px;height:17px;border-radius:50%;border:1px solid #ffffff55}.scenePad b{font-size:9px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.scenePad small{font-size:8px;color:#818c99}.sceneActions{display:flex;gap:4px;margin-top:6px}.sceneActions .btn{flex:1}.presetgrid{grid-template-columns:repeat(3,minmax(0,1fr));gap:4px}.preset{height:34px;padding:3px 4px;gap:2px}.preset .mini{height:7px}.preset b{font-size:8px}.presetpanel .pbody{padding:5px}.presetpanel .subhead{display:none}
.colorWheelRow{display:flex;align-items:center;justify-content:center;gap:18px;min-height:155px}.colorWheel{width:142px;height:142px;flex:0 0 142px;border:0;border-radius:50%;padding:0;position:relative;background:conic-gradient(#ff0000,#ffff00,#00ff00,#00ffff,#0000ff,#ff00ff,#ff0000);box-shadow:0 0 0 5px #252c35,0 0 0 6px #566171;cursor:crosshair}.colorWheel:before{content:'';position:absolute;inset:0;border-radius:50%;background:radial-gradient(circle,#fff 0%,transparent 72%)}.colorWheel:after{content:'';position:absolute;inset:35%;border-radius:50%;background:#10151b;border:2px solid #7d8998}.wheelInfo{display:flex;flex-direction:column;align-items:center;gap:6px;color:#cbd2db}.wheelPreview{width:28px;height:28px;border-radius:50%;border:2px solid #ffffff88}.wheelInfo b{font-size:10px}.wheelInfo small{font-size:8px;color:#7e8996}.wheelInfo input{width:36px;height:26px;padding:0;border:0;background:transparent}
@media(max-width:1250px){.workspace{grid-template-columns:135px minmax(0,1fr) 210px}.fixtureGrid.squareFixtureGrid{grid-template-columns:repeat(10,minmax(0,1fr))}}
@media(max-width:1000px){.workspace{grid-template-columns:120px minmax(0,1fr)}.rightcol{display:none}}
@media(max-height:900px){.scenePad{height:44px}.colorWheel{width:118px;height:118px;flex-basis:118px}.colorWheelRow{min-height:128px}.preset{height:30px}}


/* Split live workspace: fixture sheet and scene pool share the upper work area. */
.liveSplit{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);flex:1.08;min-height:0;gap:0;border-bottom:1px solid #303741}
.liveSplit>.panel{border-radius:0;min-height:0}
.liveSplit .sheet{min-height:0;flex:1;border-right:1px solid #303741}
.splitScenePanel{flex:1;min-width:0}
.sceneSheetGrid{flex:1;min-height:0;padding:0;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));grid-template-rows:repeat(3,minmax(0,1fr));gap:0;align-content:stretch}
.sceneSquare{width:100%;height:100%;min-width:0;min-height:0;aspect-ratio:1/1;border:0;border-right:1px solid #303741;border-bottom:1px solid #303741;border-radius:0;background:#030303;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:5px;padding:4px;text-align:center;overflow:hidden}
.sceneSquare:hover,.sceneSquare.active{background:#191f27;box-shadow:inset 0 0 0 1px #aeb8c5}
.sceneSquare .sceneDot{width:clamp(14px,1.3vw,22px);height:clamp(14px,1.3vw,22px);border-radius:50%;border:1px solid #ffffff88;flex:none}
.sceneSquare b{font-size:clamp(7px,.5vw,10px);line-height:1.15;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%}
.sceneSquare small{font-size:clamp(7px,.45vw,9px);color:#87919d}
.emptyScene{background:#020202;cursor:default}
.emptyScene:after{content:'';width:4px;height:4px;border:1px solid #252a30;border-radius:50%;opacity:.5}
.splitSceneActions{margin:0;padding:5px;border-top:1px solid #252b33}
.rightcol .presetpanel{flex:1;min-height:0}
@media(max-width:1250px){.liveSplit{grid-template-columns:minmax(0,1fr) minmax(0,1fr)}.sceneSheetGrid{grid-template-columns:repeat(3,minmax(0,1fr));grid-template-rows:repeat(4,minmax(0,1fr))}}
@media(max-width:1000px){.liveSplit{grid-template-columns:1fr 1fr}.sceneSheetGrid{grid-template-columns:repeat(3,minmax(0,1fr))}}

/* Modern scene pool: same compact square-cell language as the fixture sheet. */
.panel{border-radius:9px}
.ph{border-radius:8px 8px 0 0}
.btn,.search,.viewtabs button,.group,.attr,.encoder,.pal,.preset{border-radius:7px}
.liveSplit{gap:6px;border:0}
.liveSplit>.panel{border:1px solid #303741;border-radius:9px;overflow:hidden}
.liveSplit .sheet{border-right:1px solid #303741}
.fixtureGrid.squareFixtureGrid{gap:3px;padding:4px;grid-template-columns:repeat(6,minmax(0,1fr));grid-template-rows:repeat(4,minmax(0,1fr))}
.fixtureTile.squareFixture,.fixtureTile.emptyTile{border:1px solid #303741;border-radius:7px;overflow:hidden}
.fixtureTile.squareFixture.selected{border-color:#9eabbc;background:#1a222d;box-shadow:inset 0 0 0 1px #8e9aaa}
.sceneTools{height:31px;min-height:31px;padding:3px 7px}
.sceneSheetGrid{padding:4px;gap:3px;grid-template-columns:repeat(6,minmax(0,1fr));grid-template-rows:repeat(4,minmax(0,1fr));align-content:stretch}
.sceneSquare{aspect-ratio:1/1;width:100%;height:auto;align-self:center;justify-self:center;border:1px solid #303741;border-radius:7px;background:#090b0e;gap:4px;padding:3px}
.sceneSquare:hover,.sceneSquare.active{border-color:#aab6c5;background:#1b2430;box-shadow:inset 0 0 0 1px #77879a}
.sceneSquare .sceneDot{width:clamp(12px,1vw,17px);height:clamp(12px,1vw,17px)}
.sceneSquare b{font-size:clamp(7px,.43vw,9px)}
.sceneSquare small{font-size:clamp(7px,.38vw,8px)}
.emptyScene{border-style:dashed;border-color:#252c35;background:#07090c}
@media(max-width:1250px){.sceneSheetGrid{grid-template-columns:repeat(4,minmax(0,1fr));grid-template-rows:repeat(6,minmax(0,1fr))}}


/* Matched upper/lower workspace columns and unified fixture/scene pool cells. */
.liveSplit{
  grid-template-columns:minmax(0,1.05fr) minmax(210px,.95fr);
  gap:6px;
  align-items:stretch;
}
.lower{
  grid-template-columns:minmax(0,1.05fr) minmax(210px,.95fr);
  gap:6px;
}
.fixtureGrid.squareFixtureGrid,
.sceneSheetGrid{
  grid-template-columns:repeat(6,minmax(0,1fr));
  grid-template-rows:repeat(4,minmax(0,1fr));
  gap:4px;
  padding:6px;
  min-width:0;
  min-height:0;
  align-content:stretch;
  overflow:hidden;
}
.fixtureTile.squareFixture,
.fixtureTile.emptyTile,
.sceneSquare,
.emptyScene{
  width:100%;
  height:100%;
  min-width:0;
  min-height:0;
  max-width:none;
  aspect-ratio:auto;
  align-self:stretch;
  justify-self:stretch;
  box-sizing:border-box;
  overflow:hidden;
  border:1px solid #303741;
  border-radius:7px;
  background:#080a0d;
  box-shadow:none;
}
.fixtureTile.squareFixture{
  display:flex;
  align-items:center;
  justify-content:center;
}
.sceneSquare{
  display:flex;
  align-items:center;
  justify-content:center;
}
.fixtureTile.squareFixture:hover,
.sceneSquare:hover{
  background:#101722;
  border-color:#53627a;
  box-shadow:inset 0 0 0 1px #53627a55;
}
.fixtureTile.squareFixture.selected,
.sceneSquare.active{
  background:#14213a;
  border-color:#4b83ff;
  box-shadow:inset 0 0 0 1px #4b83ff55;
}
.fixtureTile.squareFixture.selected .fixtureAddress,
.sceneSquare.active small{
  color:#b9ccff;
}
.fixtureTile.emptyTile,
.emptyScene{
  background:#050608;
  border:1px dashed #252c35;
  cursor:default;
}
.fixtureTile.emptyTile:hover,
.emptyScene:hover{
  background:#050608;
  border-color:#252c35;
  box-shadow:none;
}
@media(max-width:1250px){
  .liveSplit{grid-template-columns:minmax(0,1.05fr) minmax(210px,.95fr)}
  .fixtureGrid.squareFixtureGrid,
  .sceneSheetGrid{
    grid-template-columns:repeat(6,minmax(0,1fr));
    grid-template-rows:repeat(4,minmax(0,1fr));
  }
}
@media(max-width:1000px){
  .liveSplit{grid-template-columns:minmax(0,1.05fr) minmax(210px,.95fr)}
}
@media(max-width:760px){
  .liveSplit{grid-template-columns:1fr 1fr}
  .fixtureGrid.squareFixtureGrid,
  .sceneSheetGrid{
    grid-template-columns:repeat(4,minmax(0,1fr));
    grid-template-rows:repeat(6,minmax(0,1fr));
    overflow:auto;
  }
  .fixtureTile.squareFixture,
  .fixtureTile.emptyTile,
  .sceneSquare,
  .emptyScene{height:auto;min-height:72px;aspect-ratio:1/1}
}

/* Compact live workspace: groups-only rail, sheet-owned selection and right-side command console. */
.workspace{grid-template-columns:154px minmax(420px,1fr) 260px}
.workspace>.center{min-height:0}
.workspace>.rightcol{display:grid;grid-template-rows:minmax(0,1.08fr) minmax(0,.9fr);gap:5px;min-height:0}
.workspace>.rightcol>.presetpanel{min-height:0;flex:none;height:100%}
.workspace>.rightcol>.commandDock{min-height:0;height:100%;margin:0;display:flex;flex-direction:column;align-self:stretch;border:0;border-left:1px solid #383838;border-top:1px solid #383838;background:#050505}
.workspace>.rightcol>.commandDock .commandHead{min-height:34px;height:34px;flex-shrink:0;border-right:0;border-bottom:1px solid #383838;padding:0 9px}
.workspace>.rightcol>.commandDock .commandHead small{max-width:180px;white-space:nowrap}
.workspace>.rightcol>.commandDock .commandInput{min-height:52px;height:52px;flex-shrink:0;padding:7px}
.workspace>.rightcol>.commandDock .commandInput input{height:34px;padding:7px;font-size:10px}
.workspace>.rightcol>.commandDock .commandInput button{height:34px;width:32px}
.workspace>.rightcol>.commandDock .commandKeys{grid-template-columns:repeat(4,minmax(0,1fr));grid-auto-rows:30px;align-content:start;gap:4px;padding:7px;overflow:auto}
.workspace>.rightcol>.commandDock .commandKeys button{height:28px;font-size:9px}
.workspace>.rightcol>.commandDock .commandKeys button.keyWide{grid-column:span 2;height:28px}
.workspace>.rightcol>.commandDock.collapsed{min-height:34px;height:34px}
.workspace>.rightcol>.commandDock.collapsed .commandHead{min-height:34px}
.workspace>.rightcol>.commandDock.collapsed .commandInput,
.workspace>.rightcol>.commandDock.collapsed .commandKeys{display:none}
.groupOnly{padding:5px 0}
.groupOnly .group{height:34px;margin:0;padding:0 10px;border-bottom:1px solid #202020}
.groupOnly .group:first-child{margin-top:0}
.groupOnly .group.sel{background:#191919;border-color:#3a3a3a}
.sheettools .right{margin-left:auto}
.poolPager{display:flex;align-items:center;gap:4px;margin-left:auto;white-space:nowrap;color:#8993a0;font-size:9px;letter-spacing:.5px}
.poolPager b{min-width:36px;text-align:center;color:#d9dee5;font-size:10px;font-variant-numeric:tabular-nums}
.poolPager .btn{min-width:24px;padding:3px 6px}
.poolPager .btn:disabled{opacity:.3;cursor:default}
.sheettools .poolPager{margin-left:auto}
.sceneTools .poolPager{margin-left:0}
@media(max-width:1250px){.sheettools{flex-wrap:wrap}.sheettools .poolPager{margin-left:auto}}
@media(max-width:1100px){
 .workspace{grid-template-columns:135px minmax(350px,1fr) 220px}
 .workspace>.rightcol{display:grid}
 .workspace>.rightcol>.commandDock{width:auto}
}
@media(max-width:760px){
 .workspace>.rightcol{display:flex;flex-direction:column}
 .workspace>.rightcol>.presetpanel{min-height:240px;height:auto}
 .workspace>.rightcol>.commandDock{height:auto;min-height:220px}
 .workspace>.rightcol>.commandDock .commandKeys{grid-template-columns:repeat(4,minmax(0,1fr))}
}

/* Final compact header and fixture-sheet control bar */
.toolbar{display:none!important}
.sheettools:not(.sceneTools){
  height:34px;
  min-height:34px;
  padding:3px 6px;
  gap:4px;
  flex-wrap:nowrap;
  overflow:hidden;
}
.sheettools:not(.sceneTools) .viewtabs{
  flex:0 0 auto;
  height:25px;
  align-items:center;
  gap:2px;
}
.sheettools:not(.sceneTools) .viewtabs button{
  flex:0 0 auto;
  height:24px;
  min-height:24px;
  padding:0 7px;
  line-height:1;
  white-space:nowrap;
  border-radius:4px;
}
.sheettools:not(.sceneTools) .search{
  flex:1 1 90px;
  width:100%;
  min-width:65px;
  max-width:150px;
  height:24px;
  padding:3px 6px;
}
.sheettools:not(.sceneTools)>.btn.small{
  flex:0 0 auto;
  height:24px;
  min-height:24px;
  padding:0 6px;
  line-height:1;
  white-space:nowrap;
  font-size:9px;
}
.sheettools:not(.sceneTools) .poolPager{
  flex:0 0 auto;
  gap:3px;
  margin-left:auto;
  font-size:8px;
}
.sheettools:not(.sceneTools) .poolPager .btn{
  height:23px;
  min-height:23px;
  min-width:21px;
  padding:0 4px;
}
.sheettools:not(.sceneTools) .poolPager b{min-width:30px;font-size:9px}
@media(max-width:1250px){
  .sheettools:not(.sceneTools){flex-wrap:nowrap}
  .sheettools:not(.sceneTools) .poolPager{margin-left:auto}
}
@media(max-width:900px){
  .sheettools:not(.sceneTools){gap:3px}
  .sheettools:not(.sceneTools) .search{max-width:100px}
  .sheettools:not(.sceneTools)>.btn.small{padding:0 4px;font-size:8px}
  .sheettools:not(.sceneTools) .viewtabs button{padding:0 5px;font-size:8px}
}

/* Fixture toolbar: page control left, filter in the middle, actions grouped right */
.fixtureTools .search{flex:1 1 auto;max-width:none;min-width:80px}
.fixtureTools .fixtureActionStart{margin-left:auto}

/* Single fixture view; pagination leads both compact pool toolbars */
.fixtureTools{display:flex;align-items:center;gap:5px;flex-wrap:nowrap;overflow:hidden}
.fixtureTools .poolPager{order:0;margin:0 3px 0 0;flex:0 0 auto}
.fixtureTools .search{order:1;flex:1 1 100px;min-width:65px;max-width:150px}
.fixtureTools>.btn.small{order:2;flex:0 0 auto}
.sceneTools .hint{display:none}
.sceneTools{display:flex;align-items:center;gap:5px;flex-wrap:nowrap}
.sceneTools .poolPager{order:0;margin:0 auto 0 0}
.sceneTools>.btn.small{flex:0 0 auto}


/* Patch workspace */
.patchWorkspace{display:grid;grid-template-columns:270px minmax(0,1fr);grid-template-rows:minmax(0,1fr) 25px;gap:0;min-height:0;flex:1;background:#000}
.patchLibrary{border-right:1px solid #383838}
.patchProfileList{overflow:auto;flex:1}
.patchProfile{width:100%;display:flex;align-items:center;gap:10px;padding:12px 10px;text-align:left;background:#050505;border:0;border-bottom:1px solid #292929;color:#cbd0d7}
.patchProfile:hover,.patchProfile.active{background:#1b1b1b}
.patchProfile.active{box-shadow:inset 2px 0 #e4e7eb}
.patchProfile b,.patchProfile small{display:block}
.patchProfile b{font-size:10px}
.patchProfile small{font-size:9px;color:#7e8792;margin-top:4px}
.profileGlyph{width:27px;height:27px;display:grid;place-items:center;border:1px solid #444;color:#d9dee5;font-size:15px}
.profileArrow{margin-left:auto;color:#737d88}
.patchLibraryFoot{margin-top:auto;border-top:1px solid #383838;padding:10px;color:#7e8792;font-size:9px;display:grid;gap:5px}
.patchLibraryFoot b{color:#dce1e7;font-size:9px}
.patchLibraryFoot small{font-size:9px;line-height:1.5}
.patchMain{display:grid;grid-template-rows:auto minmax(0,1fr);min-width:0;min-height:0}
.patchSetup{border-bottom:1px solid #383838}
.patchForm{display:grid;grid-template-columns:repeat(6,minmax(100px,1fr));gap:8px;padding:10px;align-items:end}
.patchForm label,.patchEditBar label{display:flex;flex-direction:column;gap:5px;color:#858e99;font-size:8px;letter-spacing:.7px}
.patchForm input,.patchForm select,.patchEditBar input,.patchEditBar select{width:100%;height:29px;background:#090909;border:1px solid #3b3b3b;border-radius:0;color:#e1e5ea;padding:0 7px;font:inherit;font-size:10px;min-width:0}
.patchProfileInfo{grid-column:span 2;display:grid;grid-template-columns:auto auto;gap:4px 10px;align-content:center;color:#777f89;font-size:8px}
.patchProfileInfo b{color:#e0e4e9;font-size:10px}
.patchAction{height:29px;grid-column:span 2;white-space:nowrap}
.patchGridPanel{min-height:0}
.patchUniverseNav{margin-left:auto;display:flex;align-items:center;gap:6px;color:#dfe3e8}
.patchUniverseNav b{font-size:10px}
.patchTools{height:35px;display:flex;align-items:center;gap:9px;padding:0 10px;border-bottom:1px solid #383838;color:#818a95;font-size:8px}
.patchUsage{height:5px;background:#242424;flex:1;max-width:260px}
.patchUsage i{display:block;height:100%;background:#cbd1d9}
.patchTools>b{color:#cbd1d9;font-size:9px}
.patchTableWrap{overflow:auto;min-height:0;flex:1}
.patchTable{width:100%;border-collapse:collapse;white-space:nowrap;font-size:10px}
.patchTable th{position:sticky;top:0;background:#101010;color:#77818d;text-align:left;padding:9px 10px;font-size:8px;letter-spacing:.6px;border-bottom:1px solid #3b3b3b}
.patchTable td{padding:9px 10px;border-bottom:1px solid #242424;color:#aeb6c0}
.patchTable tbody tr{cursor:pointer}
.patchTable tbody tr:hover td{background:#151515}
.patchTable tbody tr.selected td{background:#222;border-color:#555;color:#f0f2f5}
.patchTable td b{color:#e3e7ec}
.patchEmpty{text-align:center!important;padding:35px!important;color:#6f7883!important}
.patchEditBar{min-height:53px;display:flex;align-items:center;gap:8px;padding:6px 10px;border-top:1px solid #383838;color:#929aa4;font-size:9px}
.patchEditBar>span{margin-right:auto;white-space:nowrap}
.patchEditBar label{width:85px}
.patchEditBar input,.patchEditBar select{height:25px}
.btn.danger{border-color:#684343;color:#e3bcbc}
.patchStatus{grid-column:1/-1;display:flex;align-items:center;justify-content:space-between;padding:0 10px;border-top:1px solid #383838;color:#aab2bc;font-size:9px;background:#050505}
.patchStatus span{color:#6e7884;font-size:8px;letter-spacing:.6px}
@media(max-width:1100px){.patchWorkspace{grid-template-columns:220px minmax(0,1fr)}.patchForm{grid-template-columns:repeat(3,minmax(100px,1fr))}}
@media(max-width:760px){.patchWorkspace{display:flex;flex-direction:column;overflow:auto}.patchLibrary{min-height:210px}.patchMain{min-height:650px}.patchForm{grid-template-columns:repeat(2,minmax(0,1fr))}.patchEditBar{flex-wrap:wrap}.patchStatus{min-height:25px}}


`;

export default function App(){
 const [fixtures,setFixtures]=useState(seed),[selected,setSelected]=useState([1,2,3,4]),[group,setGroup]=useState('All Fixtures'),[tab,setTab]=useState('LIVE'),[attribute,setAttribute]=useState('Dimmer'),[activePalette,setActivePalette]=useState('Deep Blue'),[master,setMaster]=useState(100),[filter,setFilter]=useState(''),[cues,setCues]=useState(initialCues),[activeExec,setActiveExec]=useState(0),[command,setCommand]=useState(''),[bpm,setBpm]=useState(124),[flash,setFlash]=useState(false),[cmdOpen,setCmdOpen]=useState(true),[fullscreen,setFullscreen]=useState(false),[cmdHistory,setCmdHistory]=useState('Ready'),[scenes,setScenes]=useState(initialScenes),[activeScene,setActiveScene]=useState(2),[fixturePage,setFixturePage]=useState(0),[scenePage,setScenePage]=useState(0);

 const profiles=[
  {name:'Robe MegaPointe',manufacturer:'Robe',channels:32,modes:['Standard','Basic']},
  {name:'Martin MAC Aura',manufacturer:'Martin',channels:24,modes:['Standard','Extended']},
  {name:'Chauvet COLORado',manufacturer:'Chauvet',channels:16,modes:['Standard','Pixel']},
  {name:'Audience Blinder',manufacturer:'Generic',channels:8,modes:['Dimmer']},
  {name:'Generic LED PAR RGBW',manufacturer:'Generic',channels:8,modes:['RGBW']},
  {name:'Generic Dimmer',manufacturer:'Generic',channels:1,modes:['Dimmer']}
 ];
 const activeProfile=profiles.find(p=>p.name===patchProfile)||profiles[0];
 const patchedFixtures=fixtures.filter(f=>f.uni===patchUniverse).filter(f=>!patchSearch||(`${f.name} ${f.type} ${f.group} ${f.addr}`.toLowerCase().includes(patchSearch.toLowerCase())));
 const patchChosen=fixtures.filter(f=>patchSelected.includes(f.id));
 const addressUsed=(universe,address,channels,ignore=[])=>fixtures.some(f=>f.uni===universe&&!ignore.includes(f.id)&&address<=f.addr+(f.channels||({ 'Robe MegaPointe':32,'Martin MAC Aura':24,'Chauvet COLORado':16,' audience blinder':8 }[f.type]||8))-1&&address+channels-1>=f.addr);
 const patchNewFixtures=()=>{
  const qty=Math.max(1,Math.min(48,Number(patchQuantity)||1)),start=Math.max(1,Number(patchAddress)||1);
  if(start>512||start+(qty*activeProfile.channels)-1>512){setPatchMessage('Patch rejected · address range exceeds DMX 512');return}
  for(let i=0;i<qty;i++){const addr=start+i*activeProfile.channels;if(addressUsed(patchUniverse,addr,activeProfile.channels)){setPatchMessage(`Patch rejected · U${patchUniverse} / ${addr} overlaps an existing fixture`);return}}
  const base=Math.max(0,...fixtures.map(f=>f.id));
  const short=activeProfile.name.toUpperCase().replace(/[^A-Z0-9]+/g,' ').trim();
  const added=Array.from({length:qty},(_,i)=>({id:base+i+1,name:`${short} ${String(fixtures.filter(f=>f.type===activeProfile.name).length+i+1).padStart(2,'0')}`,type:activeProfile.name,group:patchGroup,uni:patchUniverse,addr:start+i*activeProfile.channels,channels:activeProfile.channels,dim:0,pan:128,tilt:128,color:'#f4f1e8',gobo:'Open',beam:'Spot'}));
  setFixtures(fs=>[...fs,...added]);setPatchSelected(added.map(f=>f.id));setSelected(added.map(f=>f.id));setPatchMessage(`Patched ${qty} × ${activeProfile.name} · U${patchUniverse} / ${start}`);
 };
 const updatePatchAddress=()=>{
  if(!patchChosen.length){setPatchMessage('Select fixture(s) to edit first');return}
  const start=Math.max(1,Number(patchAddress)||1),ids=patchChosen.map(f=>f.id),sorted=[...patchChosen].sort((a,b)=>a.addr-b.addr);
  const changes=sorted.map((f,i)=>({...f,uni:patchUniverse,addr:start+i*(f.channels||activeProfile.channels)}));
  if(changes.some(f=>f.addr+(f.channels||activeProfile.channels)-1>512)||changes.some(f=>addressUsed(f.uni,f.addr,f.channels||activeProfile.channels,ids))){setPatchMessage('Address change rejected · DMX range is occupied or exceeds 512');return}
  setFixtures(fs=>fs.map(f=>{const changed=changes.find(x=>x.id===f.id);return changed||f}));setPatchMessage(`Updated ${changes.length} fixture address(es)`);
 };
 const deletePatched=()=>{if(!patchSelected.length)return;setFixtures(fs=>fs.filter(f=>!patchSelected.includes(f.id)));setSelected(s=>s.filter(id=>!patchSelected.includes(id)));setPatchMessage(`Deleted ${patchSelected.length} fixture(s) from patch`);setPatchSelected([])};

 const groups=['All Fixtures','Stage Left','Stage Right','Front Truss','Upstage','Audience'];
 const visible=useMemo(()=>fixtures.filter(f=>(group==='All Fixtures'||f.group===group)&&(`${f.name} ${f.type} ${f.group}`.toLowerCase().includes(filter.toLowerCase()))),[fixtures,group,filter]);
 const chosen=fixtures.filter(f=>selected.includes(f.id));
 const fixturePageCount=Math.max(10,Math.ceil(visible.length/24));
 const scenePageCount=Math.max(10,Math.ceil(scenes.length/24));
 const pageFixtures=visible.slice(fixturePage*24,(fixturePage+1)*24);
 const pageScenes=scenes.slice(scenePage*24,(scenePage+1)*24);
 const update=(key,val)=>setFixtures(fs=>fs.map(f=>selected.includes(f.id)?{...f,[key]:val}:f));
 const chooseGroup=g=>{setGroup(g);setFixturePage(0);setSelected(g==='All Fixtures'?fixtures.map(f=>f.id):fixtures.filter(f=>f.group===g).map(f=>f.id));};
 const toggle=id=>setSelected(s=>s.includes(id)?s.filter(x=>x!==id):[...s,id]);
 const applyColor=p=>{setActivePalette(p.n);update('color',p.c)};
 const pickWheel=e=>{const r=e.currentTarget.getBoundingClientRect(),x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2;const hue=(Math.atan2(y,x)*180/Math.PI+360)%360;const sat=Math.min(100,Math.sqrt(x*x+y*y)/(r.width/2)*100);const c=hslHex(hue,sat,50);setActivePalette('CUSTOM');update('color',c)};
 const recallScene=sc=>{setActiveScene(sc.id);setFixtures(fs=>fs.map(f=>selected.includes(f.id)?{...f,color:sc.color,dim:sc.dim}:f));setActivePalette(sc.name)};
 const playCue=i=>{setActiveExec(i);setCues(cs=>cs.map((c,j)=>({...c,state:j===i?'PLAYING':'READY'})))};
 const runCommand=()=>{
  const raw=command.trim(); if(!raw)return; const v=raw.toLowerCase();
  const done=(msg)=>{setCmdHistory(msg);setCommand('')};
  if(v==='clear selection'||v==='select none'){setSelected([]);done('Selection cleared');return}
  if(v==='clear'){done('Programmer clear requested · selection kept');return}
  if(v==='full'||v==='at full'){update('dim',100);done(`Dimmer FULL · ${selected.length} fixtures`);return}
  if(v==='zero'||v==='at 0'){update('dim',0);done(`Dimmer 0 · ${selected.length} fixtures`);return}
  const fixtureMatch=v.match(/^(?:fixture|fixtures|fi)\s+(\d+)(?:\s+(?:thru|through|t)\s+(\d+))?$/);
  if(fixtureMatch){const a=Number(fixtureMatch[1]),b=Number(fixtureMatch[2]||a);setSelected(fixtures.filter(f=>f.id>=Math.min(a,b)&&f.id<=Math.max(a,b)).map(f=>f.id));done(`Selected fixtures ${a}${fixtureMatch[2]?` thru ${b}`:''}`);return}
  const groupMatch=groups.find(g=>g.toLowerCase()===v.replace(/^group\s+/,''));
  if(groupMatch){chooseGroup(groupMatch);done(`Group ${groupMatch} selected`);return}
  const colorMatch=palette.find(p=>p.n.toLowerCase()===v.replace(/^color\s+/,''));
  if(colorMatch){applyColor(colorMatch);done(`Color ${colorMatch.n} · ${selected.length} fixtures`);return}
  const attrMatch=v.match(/^(?:at\s+)?(dim|dimmer|pan|tilt)\s+(-?\d+(?:\.\d+)?)$/);
  const atMatch=v.match(/^at\s+(-?\d+(?:\.\d+)?)$/);
  if(attrMatch||atMatch){const key=attrMatch?(attrMatch[1].startsWith('dim')?'dim':attrMatch[1]):attribute.toLowerCase()==='position'?'pan':'dim';const n=Number((attrMatch||atMatch)[2]??(atMatch||[])[1]);const max=key==='dim'?100:255;update(key,Math.max(0,Math.min(max,n)));done(`${key.toUpperCase()} ${n} · ${selected.length} fixtures`);return}
  if(v==='go'){playCue((activeExec+1)%cues.length);done('Playback GO');return}
  done(`Unknown command: ${raw}`);
 };
 const addKey=(k)=>{if(k==='ENTER'){runCommand();return}if(k==='BACK'){setCommand(c=>c.slice(0,-1));return}if(k==='CLEAR'){setCommand('');return}setCommand(c=>c+(k==='SPACE'?' ':k))};
 const toggleFullscreen=async()=>{try{if(!document.fullscreenElement){await document.documentElement.requestFullscreen();setFullscreen(true)}else{await document.exitFullscreen();setFullscreen(false)}}catch(e){setCmdHistory('Fullscreen unavailable in this window')}};
 return <div className="app"><style>{css}</style>
  <header className="top"><div className="brand"><i/>LUMEN</div><nav className="tabs">{['PATCH','LIVE','OUTPUT'].map(t=><button key={t} className={'tab '+(tab===t?'active':'')} onClick={()=>setTab(t)}>{t}</button>)}</nav><div className="topright"><span className="statusdot"/> SHOW FILE: <b>FESTIVAL_2026</b><span className="sep"/> <span>SESSION 01</span><button className="btn small">Save show</button><button className="btn small" onClick={toggleFullscreen}>{fullscreen?'EXIT FULLSCREEN':'⛶ FULLSCREEN'}</button></div></header>
  <div className="toolbar"><span className="crumb">SHOW / LIVE</span><span className="sep"/><strong>LIVE PROGRAMMER</strong></div>
  {tab==='PATCH'?<main className="patchWorkspace">
   <section className="panel patchLibrary">
    <div className="ph"><strong>FIXTURE LIBRARY</strong><span className="meta">{profiles.length} PROFILES</span></div>
    <div className="sheettools"><input className="search" value={patchSearch} onChange={e=>setPatchSearch(e.target.value)} placeholder="Search patched fixtures…"/></div>
    <div className="patchProfileList">{profiles.map(p=><button key={p.name} className={'patchProfile '+(patchProfile===p.name?'active':'')} onClick={()=>{setPatchProfile(p.name);setPatchMode(p.modes[0])}}><span className="profileGlyph">◈</span><span><b>{p.name}</b><small>{p.manufacturer} · {p.channels} DMX channels</small></span><span className="profileArrow">›</span></button>)}</div>
    <div className="patchLibraryFoot">PROFILE LIBRARY <b>BUILT-IN</b><small>Fixture profiles define the DMX footprint and control mode.</small></div>
   </section>
   <section className="patchMain">
    <div className="panel patchSetup">
     <div className="ph"><strong>PATCH FIXTURES</strong><span className="meta">{activeProfile.manufacturer.toUpperCase()} / {activeProfile.name.toUpperCase()}</span></div>
     <div className="patchForm">
      <label>FIXTURE PROFILE<select value={patchProfile} onChange={e=>{setPatchProfile(e.target.value);setPatchMode((profiles.find(p=>p.name===e.target.value)||profiles[0]).modes[0])}}>{profiles.map(p=><option key={p.name} value={p.name}>{p.name}</option>)}</select></label>
      <label>MODE<select value={patchMode} onChange={e=>setPatchMode(e.target.value)}>{activeProfile.modes.map(m=><option key={m}>{m}</option>)}</select></label>
      <label>DMX UNIVERSE<select value={patchUniverse} onChange={e=>setPatchUniverse(Number(e.target.value))}>{Array.from({length:8},(_,i)=><option key={i+1} value={i+1}>Universe {i+1}</option>)}</select></label>
      <label>START ADDRESS<input type="number" min="1" max="512" value={patchAddress} onChange={e=>setPatchAddress(e.target.value)}/></label>
      <label>QUANTITY<input type="number" min="1" max="48" value={patchQuantity} onChange={e=>setPatchQuantity(e.target.value)}/></label>
      <label>FIXTURE GROUP<select value={patchGroup} onChange={e=>setPatchGroup(e.target.value)}>{groups.filter(g=>g!=='All Fixtures').map(g=><option key={g}>{g}</option>)}</select></label>
      <div className="patchProfileInfo"><span>DMX FOOTPRINT</span><b>{activeProfile.channels} CH</b><span>END ADDRESS</span><b>{Math.min(512,(Number(patchAddress)||1)+(Number(patchQuantity)||1)*activeProfile.channels-1)}</b></div>
      <button className="btn primary patchAction" onClick={patchNewFixtures}>＋ PATCH FIXTURE{Number(patchQuantity)>1?'S':''}</button>
     </div>
    </div>
    <div className="panel patchGridPanel">
     <div className="ph"><strong>PATCH VIEW</strong><span className="meta">{patchedFixtures.length} FIXTURES ON UNIVERSE {patchUniverse}</span><div className="patchUniverseNav"><button className="btn small" onClick={()=>setPatchUniverse(u=>Math.max(1,u-1))}>‹</button><b>U{patchUniverse}</b><button className="btn small" onClick={()=>setPatchUniverse(u=>Math.min(8,u+1))}>›</button></div></div>
     <div className="patchTools"><span>UNIVERSE {patchUniverse}</span><div className="patchUsage"><i style={{width:`${Math.min(100,fixtures.filter(f=>f.uni===patchUniverse).reduce((a,f)=>a+(f.channels||8),0)/512*100)}%`}}/></div><b>{fixtures.filter(f=>f.uni===patchUniverse).reduce((a,f)=>a+(f.channels||8),0)} / 512 CH</b><button className="btn small" onClick={()=>setPatchSelected(patchedFixtures.map(f=>f.id))}>SELECT ALL</button><button className="btn small" onClick={()=>setPatchSelected([])}>CLEAR</button></div>
     <div className="patchTableWrap"><table className="patchTable"><thead><tr><th></th><th>FIXTURE</th><th>PROFILE / MODE</th><th>GROUP</th><th>UNIVERSE</th><th>ADDRESS</th><th>FOOTPRINT</th></tr></thead><tbody>{patchedFixtures.map(f=><tr key={f.id} className={patchSelected.includes(f.id)?'selected':''} onClick={()=>setPatchSelected(s=>s.includes(f.id)?s.filter(x=>x!==f.id):[...s,f.id])}><td><span className="checkbox">{patchSelected.includes(f.id)?'✓':''}</span></td><td><b>{f.name}</b></td><td>{f.type}</td><td>{f.group}</td><td>U{f.uni}</td><td>{String(f.addr).padStart(3,'0')}</td><td>{f.channels||({'Robe MegaPointe':32,'Martin MAC Aura':24,'Chauvet COLORado':16,' audience blinder':8}[f.type]||8)} CH</td></tr>)}{!patchedFixtures.length&&<tr><td colSpan="7" className="patchEmpty">No fixtures patched in this universe.</td></tr>}</tbody></table></div>
     <div className="patchEditBar"><span>{patchSelected.length} SELECTED</span><label>MOVE TO U<select value={patchUniverse} onChange={e=>setPatchUniverse(Number(e.target.value))}>{Array.from({length:8},(_,i)=><option key={i+1} value={i+1}>{i+1}</option>)}</select></label><label>START AT<input type="number" min="1" max="512" value={patchAddress} onChange={e=>setPatchAddress(e.target.value)}/></label><button className="btn small" onClick={updatePatchAddress}>UPDATE ADDRESS</button><button className="btn small danger" onClick={deletePatched}>DELETE SELECTED</button></div>
    </div>
   </section>
   <div className="patchStatus">{patchMessage}<span>DMX PATCH EDITOR · OFFLINE PROJECT DATA</span></div>
  </main>:<main className="workspace">

   <aside className="panel"><div className="pbody groupOnly">{groups.map((g,i)=><div key={g} className={'group '+(group===g?'sel':'')} onClick={()=>chooseGroup(g)}><span className="gicon">{i===0?'▦':i===1?'L':i===2?'R':i===3?'F':i===4?'U':'A'}</span>{g}<span className="count">{g==='All Fixtures'?fixtures.length:fixtures.filter(f=>f.group===g).length}</span></div>)}</div></aside>
   <section className="center">
    <div className="liveSplit">
    <div className="panel sheet"><div className="ph"><strong>FIXTURE SHEET</strong><span className="meta">{visible.length} FIXTURES · {selected.length} SELECTED</span></div><div className="sheettools fixtureTools"><div className="poolPager"><span>PAGE</span><button className="btn small" disabled={fixturePage===0} onClick={()=>setFixturePage(p=>Math.max(0,p-1))}>‹</button><b>{fixturePage+1} / {fixturePageCount}</b><button className="btn small" disabled={fixturePage>=fixturePageCount-1} onClick={()=>setFixturePage(p=>Math.min(fixturePageCount-1,p+1))}>›</button></div><input className="search" value={filter} onChange={e=>{setFilter(e.target.value);setFixturePage(0)}} placeholder="Filter fixtures…"/><button className="btn small fixtureActionStart" onClick={()=>setSelected(fixtures.map(f=>f.id))}>Select all</button><button className="btn small" onClick={()=>setSelected(visible.map(f=>f.id))}>Select visible</button><button className="btn small" onClick={()=>setSelected([])}>Clear</button></div><div className="tablewrap"><div className="fixtureGrid squareFixtureGrid">{[...pageFixtures,...Array.from({length:Math.max(0,24-pageFixtures.length)},(_,i)=>({empty:true,key:`empty-${i}`}))].map((f,i)=>f.empty?<div key={f.key} className="fixtureTile emptyTile" aria-hidden="true"/>:<button key={f.id} className={'fixtureTile squareFixture '+(selected.includes(f.id)?'selected':'')} onClick={()=>toggle(f.id)} title={`${f.name} · U${f.uni} / ${f.addr}`}><span className="fixtureDot" style={{'--fixture-color':f.color,opacity:Math.max(.18,f.dim/100)}}/><b className="fixtureName">{f.name}</b><span className="fixtureAddress">{String(f.addr).padStart(3,'0')}</span></button>)}</div></div></div>
    <div className="panel scenePanel splitScenePanel"><div className="ph"><strong>SCENES</strong><span className="meta">{scenes.length} LOOKS</span></div><div className="sheettools sceneTools"><div className="poolPager"><span>PAGE</span><button className="btn small" disabled={scenePage===0} onClick={()=>setScenePage(p=>Math.max(0,p-1))}>‹</button><b>{scenePage+1} / {scenePageCount}</b><button className="btn small" disabled={scenePage>=scenePageCount-1} onClick={()=>setScenePage(p=>Math.min(scenePageCount-1,p+1))}>›</button></div><button className="btn small" onClick={()=>{const sc={id:Math.max(0,...scenes.map(x=>x.id))+1,name:`SCENE ${String(scenes.length+1).padStart(2,'0')}`,color:chosen[0]?.color||'#ffffff',dim:chosen[0]?.dim??100};setScenes(a=>[...a,sc]);setActiveScene(sc.id)}}>＋ STORE LOOK</button><button className="btn small" onClick={()=>setScenes(initialScenes)}>RESET</button></div><div className="sceneSheetGrid">{[...pageScenes,...Array.from({length:Math.max(0,24-pageScenes.length)},(_,i)=>({empty:true,id:`scene-empty-${i}`}))].map(sc=>sc.empty?<div key={sc.id} className="sceneSquare emptyScene"/>:<button key={sc.id} className={'sceneSquare '+(activeScene===sc.id?'active':'')} onClick={()=>recallScene(sc)} title={`${sc.name} · ${sc.dim}%`}><span className="sceneDot" style={{background:sc.color,boxShadow:`0 0 12px ${sc.color}66`}}/><b>{sc.name}</b><small>{sc.dim===0?'BLACKOUT':`${sc.dim}%`}</small></button>)}</div></div>
    </div>
    <div className="lower"><div className="panel"><div className="ph"><strong>PROGRAMMER</strong><span className="meta">{selected.length?`${selected.length} FIXTURES IN SELECTION`:'NO FIXTURES SELECTED'}</span></div><div className="pbody"><div className="viewtabs" style={{marginBottom:8}}>{['Dimmer','Position','Color','Beam'].map(a=><button className={attribute===a?'active':''} onClick={()=>setAttribute(a)} key={a}>{a.toUpperCase()}</button>)}</div>{attribute==='Dimmer'?<div className="proggrid"><div className="attr"><div className="attrtop">INTENSITY <span className="value">{chosen.length?Math.round(chosen.reduce((a,f)=>a+f.dim,0)/chosen.length):'—'}%</span></div><input className="range" type="range" min="0" max="100" value={chosen.length?Math.round(chosen.reduce((a,f)=>a+f.dim,0)/chosen.length):0} onChange={e=>update('dim',Number(e.target.value))}/><div className="attrtop"><span>0</span><span>50</span><span>100</span></div></div><div className="attr"><div className="attrtop">SHUTTER / STROBE <span className="value">OPEN</span></div><div className="encoderrow"><div className="encoder"><div className="dial"/><div className="encname">RATE</div><div className="encval">0 Hz</div></div><div className="encoder"><div className="dial"/><div className="encname">MODE</div><div className="encval">Open</div></div></div></div></div>:attribute==='Position'?<div className="proggrid"><div className="attr"><div className="attrtop">PAN <span className="value">{chosen[0]?.pan??'—'}°</span></div><input className="range" type="range" min="0" max="255" value={chosen[0]?.pan??0} onChange={e=>update('pan',Number(e.target.value))}/></div><div className="attr"><div className="attrtop">TILT <span className="value">{chosen[0]?.tilt??'—'}°</span></div><input className="range" type="range" min="0" max="255" value={chosen[0]?.tilt??0} onChange={e=>update('tilt',Number(e.target.value))}/></div><div className="attr" style={{gridColumn:'1/-1'}}><div className="attrtop">POSITION ENCODERS</div><div className="encoderrow">{['PAN','TILT','PAN FINE','TILT FINE'].map(t=><div className="encoder" key={t}><div className="dial"/><div className="encname">{t}</div><div className="encval">0.0°</div></div>)}</div></div></div>:attribute==='Color'?<><div className="attr colorWheelWrap" style={{marginBottom:7}}><div className="attrtop">COLOR WHEEL <span className="value">{activePalette}</span></div><div className="colorWheelRow"><button className="colorWheel" onClick={pickWheel} aria-label="Choose hue and saturation" title="Click the wheel to choose a color"><span/></button><div className="wheelInfo"><span className="wheelPreview" style={{background:chosen[0]?.color||'#3157ed'}}/><b>{chosen[0]?.color?.toUpperCase()||'—'}</b><small>HUE · SATURATION</small><input type="color" value={chosen[0]?.color||'#3157ed'} onChange={e=>{setActivePalette('CUSTOM');update('color',e.target.value)}} aria-label="Custom color"/></div></div></div><div className="palettegrid">{palette.slice(0,8).map(p=><button key={p.n} className={'pal '+(activePalette===p.n?'chosen':'')} onClick={()=>applyColor(p)}><div className="chip" style={{background:p.c}}/>{p.n}</button>)}</div></>:<div className="proggrid"><div className="attr"><div className="attrtop">GOBO</div><div className="encoderrow">{['OPEN','BREAKUP','DOT'].map(t=><button className="btn" key={t}>{t}</button>)}</div></div><div className="attr"><div className="attrtop">BEAM</div><div className="encoderrow">{['ZOOM','FOCUS','PRISM'].map(t=><button className="btn" key={t}>{t}</button>)}</div></div></div>}
</div></div>
     <div className="panel"><div className="ph"><strong>ATTRIBUTE ENCODERS</strong><span className="meta">BANK A</span></div><div className="pbody"><div className="encoderrow">{(attribute==='Position'?['PAN','TILT']:attribute==='Color'?['HUE','SAT']:attribute==='Beam'?['GOBO','ZOOM']:['DIM','SHUTTER']).map((t,i)=><div className="encoder" key={t}><div className="dial"/><div className="encname">{t}</div><div className="encval">{attribute==='Dimmer'?'100':i===0?'128':'64'}</div></div>)}</div><div className="subhead">ATTRIBUTE BANKS</div><div style={{display:'grid',gridTemplateColumns:'repeat(4,1fr)',gap:5}}>{['DIM','POS','COLOR','BEAM','GOBO','FOCUS','SHAPE','CONTROL'].map(a=><button key={a} className={'btn small '+(attribute.toUpperCase()===a?'active':'')} onClick={()=>setAttribute(a==='POS'?'Position':a==='COLOR'?'Color':a==='BEAM'||a==='GOBO'?'Beam':'Dimmer')}>{a}</button>)}</div><div className="subhead">PROGRAMMER ACTIONS</div><div style={{display:'flex',flexWrap:'wrap',gap:5}}><button className="btn small" onClick={()=>update('dim',100)}>FULL</button><button className="btn small" onClick={()=>update('dim',0)}>ZERO</button><button className="btn small" onClick={()=>setSelected([])}>CLEAR SEL</button><button className="btn small" onClick={()=>setFlash(!flash)}>HIGHLIGHT</button></div></div></div>
    </div>
   </section>
   <aside className="rightcol">
    <div className="panel presetpanel"><div className="ph"><strong>PRESET POOLS</strong><span className="meta">RECALL / STORE</span></div><div className="pbody"><div className="viewtabs" style={{marginBottom:5}}>{['Color','Position','Gobo','Beam'].map(a=><button key={a} className={attribute===a?'active':''} onClick={()=>setAttribute(a)}>{a.toUpperCase()}</button>)}</div><div className="presetgrid">{(attribute==='Color'?palette:attribute==='Position'?[{n:'DOWNSTAGE',c:'#4b5563'},{n:'UPSTAGE',c:'#697482'},{n:'AUDIENCE',c:'#46566b'},{n:'CENTER',c:'#87919c'},{n:'STAGE L',c:'#596778'},{n:'STAGE R',c:'#596778'}]:[{n:'OPEN',c:'#68727e'},{n:'GOBO 1',c:'#4c5662'},{n:'GOBO 2',c:'#4c5662'},{n:'NARROW',c:'#78828d'},{n:'WIDE',c:'#78828d'},{n:'PRISM',c:'#78828d'}]).map(p=><button key={p.n} className="preset" onClick={()=>attribute==='Color'?applyColor(p):null}><span className="mini" style={{background:p.c}}/><b>{p.n.toUpperCase()}</b></button>)}</div><div className="sceneActions"><button className="btn small">STORE</button><button className="btn small">UPDATE</button><button className="btn small">DELETE</button></div></div></div>
    <div className={'commandDock '+(!cmdOpen?'collapsed':'')}>
   
   <div className="commandHead"><span><b>COMMAND LINE</b><small>{cmdHistory}</small></span><button className="dockToggle" onClick={()=>setCmdOpen(!cmdOpen)}>{cmdOpen?'−':'⌃'}</button></div>
   {cmdOpen&&<><div className="commandInput"><span className="cmdPrompt">›</span><input aria-label="Console command" value={command} onChange={e=>setCommand(e.target.value)} onKeyDown={e=>e.key==='Enter'&&runCommand()} placeholder="Fixture 1 Thru 4 · At 75 · Full"/><button onClick={runCommand}>↵</button></div><div className="commandKeys">{['1','2','3','FIXTURE','4','5','6','THRU','7','8','9','AT','0','SPACE','BACK','ENTER'].map(k=><button key={k} className={['AT','THRU','FIXTURE','ENTER'].includes(k)?'keyFn':''} onClick={()=>addKey(k)}>{k==='SPACE'?'SPACE':k==='BACK'?'⌫':k}</button>)}<button className="keyWide" onClick={()=>addKey('FULL')}>FULL</button><button className="keyWide" onClick={()=>addKey('CLEAR')}>CLEAR INPUT</button></div></>}
    </div>
   </aside>
  </main>}
  <footer className="bottom"><span><b>PROGRAMMER</b> {selected.length?'ACTIVE':'CLEAR'}</span><span>SELECTED <b>{selected.length}</b></span><span>DMX UNIVERSES <b>02</b></span><span>FPS <b>60</b></span><span>SYNC <b>INTERNAL</b></span><div className="master">GRAND MASTER <b>{master}%</b><input type="range" min="0" max="100" value={master} onChange={e=>setMaster(Number(e.target.value))}/></div></footer>
 </div>
}
