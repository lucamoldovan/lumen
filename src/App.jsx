import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createProgrammer, setProgrammerValue, clearProgrammer } from './core/programmer.js';
import { buildDmxUniverses, applyGrandMaster } from './core/dmxEngine.js';
import { createShowSnapshot, loadShowFromBrowser, saveShowToBrowser, exportShowFile, importShowFile } from './core/showStorage.js';
import { parseCommand } from './core/commands.js';
import { GENERIC_PROFILES, LOCAL_SHOW_PROFILES, normalizeProfile, validateProfile, getProfile } from './core/fixtureProfiles.js';
import { createPhaser, applyPhaser } from './core/phaser.js';
import { trackCueSnapshots, mergeCueValues } from './core/playback.js';
import { LocalDmxBridge, buildArtDmxPacket, buildSacnDataPacket } from './core/protocols.js';
import { validateOutputConfig } from './core/outputSafety.js';
import { convertOflFixtureToProfiles } from './core/oflImport.js';
import { parseMidiMessage, createMidiBinding, matchMidiBinding } from './core/midi.js';
import { importMvrFile, exportMvrFile } from './core/mvr.js';
import { createOscBinding, matchOscBinding } from './core/osc.js';

const seed = [
  {id:1,name:'stage wash1',type:'Stage Wash',profileId:'local-stage-wash-8ch',personalityConfirmed:false,group:'Stage Wash',uni:1,addr:1,dim:0,pan:128,tilt:128,color:'#ffffff'},
  {id:2,name:'stage wash2',type:'Stage Wash',profileId:'local-stage-wash-8ch',personalityConfirmed:false,group:'Stage Wash',uni:1,addr:9,dim:0,pan:128,tilt:128,color:'#ffffff'},
  {id:3,name:'stage wash3',type:'Stage Wash',profileId:'local-stage-wash-8ch',personalityConfirmed:false,group:'Stage Wash',uni:1,addr:17,dim:0,pan:128,tilt:128,color:'#ffffff'},
  {id:4,name:'stage wash4',type:'Stage Wash',profileId:'local-stage-wash-8ch',personalityConfirmed:false,group:'Stage Wash',uni:1,addr:25,dim:0,pan:128,tilt:128,color:'#ffffff'},
  {id:5,name:'stage wash5',type:'Stage Wash',profileId:'local-stage-wash-8ch',personalityConfirmed:false,group:'Stage Wash',uni:1,addr:33,dim:0,pan:128,tilt:128,color:'#ffffff'},
  {id:6,name:'LS90 #1 (Set A)',type:'LS90 Moving Head',profileId:'local-ls90-16ch',personalityConfirmed:false,group:'Moving Heads',uni:1,addr:41,dim:0,pan:128,tilt:128,color:'#ffffff'},
  {id:7,name:'LS90 #2 (Set A)',type:'LS90 Moving Head',profileId:'local-ls90-16ch',personalityConfirmed:false,group:'Moving Heads',uni:1,addr:57,dim:0,pan:128,tilt:128,color:'#ffffff'},
  {id:8,name:'LS90 #1 (Set B)',type:'LS90 Moving Head',profileId:'local-ls90-16ch',personalityConfirmed:false,group:'Moving Heads',uni:1,addr:78,dim:0,pan:128,tilt:128,color:'#ffffff'},
  {id:9,name:'LS90 #2 (Set B)',type:'LS90 Moving Head',profileId:'local-ls90-16ch',personalityConfirmed:false,group:'Moving Heads',uni:1,addr:94,dim:0,pan:128,tilt:128,color:'#ffffff'},
  {id:10,name:'Wall Wash LED Bar 1',type:'Wall Wash LED Bar',profileId:'local-tobe-front-26ch',personalityConfirmed:false,group:'Wall Wash',uni:1,addr:110,dim:0,pan:128,tilt:128,color:'#ffffff'},
  {id:11,name:'Wall Wash LED Bar 2',type:'Wall Wash LED Bar',profileId:'local-wall-wash-26ch',personalityConfirmed:false,group:'Wall Wash',uni:1,addr:136,dim:0,pan:128,tilt:128,color:'#ffffff'},
  {id:12,name:'Wall Wash LED Bar 3',type:'Wall Wash LED Bar',profileId:'local-wall-wash-26ch',personalityConfirmed:false,group:'Wall Wash',uni:1,addr:162,dim:0,pan:128,tilt:128,color:'#ffffff'},
  {id:13,name:'Wall Wash LED Bar 4',type:'Wall Wash LED Bar',profileId:'local-wall-wash-26ch',personalityConfirmed:false,group:'Wall Wash',uni:1,addr:188,dim:0,pan:128,tilt:128,color:'#ffffff'},
  {id:14,name:'Wall Wash LED Bar 5',type:'Wall Wash LED Bar',profileId:'local-wall-wash-26ch',personalityConfirmed:false,group:'Wall Wash',uni:1,addr:214,dim:0,pan:128,tilt:128,color:'#ffffff'},
  {id:15,name:'Wall Wash LED Bar 6',type:'Wall Wash LED Bar',profileId:'local-wall-wash-26ch',personalityConfirmed:false,group:'Wall Wash',uni:1,addr:240,dim:0,pan:128,tilt:128,color:'#ffffff'},
  {id:16,name:'Wall Wash LED Bar 7',type:'Wall Wash LED Bar',profileId:'local-wall-wash-26ch',personalityConfirmed:false,group:'Wall Wash',uni:1,addr:266,dim:0,pan:128,tilt:128,color:'#ffffff'},
  {id:17,name:'Wall Wash LED Bar 8',type:'Wall Wash LED Bar',profileId:'local-wall-wash-26ch',personalityConfirmed:false,group:'Wall Wash',uni:1,addr:292,dim:0,pan:128,tilt:128,color:'#ffffff'},
  {id:18,name:'Wall Wash LED Bar 9',type:'Wall Wash LED Bar',profileId:'local-wall-wash-26ch',personalityConfirmed:false,group:'Wall Wash',uni:1,addr:318,dim:0,pan:128,tilt:128,color:'#ffffff'},
  {id:19,name:'Wall Wash LED Bar 10',type:'Wall Wash LED Bar',profileId:'local-pian-backlight-26ch',personalityConfirmed:false,group:'Wall Wash',uni:1,addr:344,dim:0,pan:128,tilt:128,color:'#ffffff'},
  {id:20,name:'front light spot1',type:'Front Light Spot 1',profileId:'local-front-spot-8ch',personalityConfirmed:false,group:'Front Lights',uni:1,addr:370,dim:0,pan:128,tilt:128,color:'#ffffff'},
  {id:21,name:'front light spot2',type:'Front Light Spot 2',profileId:'local-front-spot2-8ch',personalityConfirmed:false,group:'Front Lights',uni:1,addr:378,dim:0,pan:128,tilt:128,color:'#ffffff'},
  {id:22,name:'Front Light #1',type:'Generic Dimmer',profileId:'generic-dimmer-1ch',personalityConfirmed:false,group:'Front Lights',uni:1,addr:500,dim:0,color:'#ffffff'},
  {id:23,name:'Front Light #2',type:'Generic Dimmer',profileId:'generic-dimmer-1ch',personalityConfirmed:false,group:'Front Lights',uni:1,addr:503,dim:0,color:'#ffffff'},
  {id:24,name:'Front Light #3',type:'Generic Dimmer',profileId:'generic-dimmer-1ch',personalityConfirmed:false,group:'Front Lights',uni:1,addr:507,dim:0,color:'#ffffff'},
  {id:25,name:'Front Light — Generic Dimmer [28]',type:'Generic Dimmer',profileId:'generic-dimmer-1ch',personalityConfirmed:false,group:'Front Lights',uni:1,addr:509,dim:0,color:'#ffffff'},
  {id:26,name:'Front Light — Generic Dimmer [25]',type:'Generic Dimmer',profileId:'generic-dimmer-1ch',personalityConfirmed:false,group:'Front Lights',uni:1,addr:510,dim:0,color:'#ffffff'},
  {id:27,name:'Front Light — Generic Dimmer [26]',type:'Generic Dimmer',profileId:'generic-dimmer-1ch',personalityConfirmed:false,group:'Front Lights',uni:1,addr:511,dim:0,color:'#ffffff'},
  {id:28,name:'Front Light — Generic Dimmer [27]',type:'Generic Dimmer',profileId:'generic-dimmer-1ch',personalityConfirmed:false,group:'Front Lights',uni:1,addr:512,dim:0,color:'#ffffff'},
];
// Merge the QLC+ starter patch into an existing browser show without deleting user fixtures.
const hydrateShowFixtures = (saved) => {
  if (!Array.isArray(saved) || !saved.length) return seed;
  let nextId = Math.max(0, ...saved.map(f => Number(f.id) || 0)) + 1;
  const remaining = [...saved];
  // The QLC+ patch defines the canonical order and identity for these addresses.
  const patched = seed.map(template => {
    const index = remaining.findIndex(f => Number(f.uni || 1) === template.uni && Number(f.addr) === template.addr);
    if (index < 0) return { ...template, id: nextId++ };
    const [existing] = remaining.splice(index, 1);
    return { ...existing, ...template, id: existing.id, dim: existing.dim ?? template.dim, color: existing.color ?? template.color };
  });
  return [...patched, ...remaining];
};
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

/* Dedicated cue-list workspace */
.cueWorkspace{display:flex;flex:1;min-height:0;flex-direction:column;background:#000;overflow:hidden}.cueTop{min-height:66px;padding:12px 16px;display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid #383838;background:#050505;gap:12px}.cueTop>div:first-child{display:flex;flex-direction:column;gap:4px}.cueTop b{font-size:15px;letter-spacing:1px;color:#f1f3f5}.cueTop small{font-size:10px;color:#7e8792}.cueTransport{display:flex;align-items:center;gap:6px}.cueLayout{display:grid;grid-template-columns:minmax(0,1.3fr) minmax(300px,.7fr);gap:0;flex:1;min-height:0}.cueListPanel,.cueEditor{border:0;border-right:1px solid #383838;border-radius:0;min-height:0}.cueRows{overflow:auto;flex:1}.cueRow{display:grid;grid-template-columns:minmax(0,1fr) auto auto;gap:6px;padding:7px;border-bottom:1px solid #292929;align-items:center}.cueRow.active{background:#171717}.cueSelect{display:grid;grid-template-columns:42px minmax(0,1fr) 70px;align-items:center;gap:9px;text-align:left;background:transparent;border:0;padding:7px;color:#dce1e6;min-width:0}.cueSelect b{font-variant-numeric:tabular-nums;color:#858f9b}.cueSelect span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.cueSelect small{color:#7b8793;text-align:right;font-size:9px}.cueListFoot{padding:10px;border-top:1px solid #383838;display:grid;grid-template-columns:1fr auto;gap:7px;align-items:center;color:#8b95a0;font-size:10px}.cueListFoot .range{grid-column:1/-1}.cueEditorBody{padding:14px;display:flex;flex-direction:column;gap:13px;overflow:auto}.cueEditorBody label{display:flex;flex-direction:column;gap:6px;color:#89939e;font-size:9px;letter-spacing:.7px}.cueEditorBody input,.cueEditorBody select{width:100%;height:34px;background:#0d0d0d;border:1px solid #3b3b3b;color:#e3e6e9;padding:6px 8px;border-radius:2px;outline:none}.cueTimingGrid{display:grid;grid-template-columns:1fr 1fr;gap:10px}.cueEditorActions{display:flex;gap:6px;flex-wrap:wrap;padding-top:5px}.cueEditorBody .hint{line-height:1.6}.cueBottom{height:28px;display:flex;justify-content:space-between;align-items:center;padding:0 12px;border-top:1px solid #383838;color:#77818c;font-size:9px}@media(max-width:850px){.cueLayout{grid-template-columns:1fr;overflow:auto}.cueListPanel{min-height:300px}.cueEditor{min-height:340px}.cueTop{align-items:flex-start;flex-direction:column}.cueTransport{flex-wrap:wrap}}

/* Compact rounded cue timeline */
.cueTimeline{flex:0 0 190px;width:calc(100% - 18px);max-width:1120px;align-self:center;min-height:160px;max-height:210px;margin:7px 9px 5px;background:#070707;border:1px solid #30343a;border-radius:10px;display:flex;flex-direction:column;overflow:hidden}.cueTimelineHead{height:39px;min-height:39px;display:flex;align-items:center;justify-content:space-between;padding:0 10px;border-bottom:1px solid #292d33;gap:8px}.cueTimelineHead>div:first-child{display:flex;flex-direction:column;gap:2px}.cueTimelineHead b{font-size:9px;letter-spacing:1px;color:#e5e8ec}.cueTimelineHead small{font-size:8px;color:#77818d}.cueTimelineTools{display:flex;align-items:center;gap:4px}.cueTimelineScroll{flex:1;min-height:0;overflow:auto}.cueTimelineCanvas{min-width:0;width:100%}.cueRuler,.cueTrackLane{display:grid;grid-template-columns:74px minmax(0,1fr)}.cueRuler{height:22px;border-bottom:1px solid #292d33}.cueTrackName{display:flex;flex-direction:column;justify-content:center;gap:1px;padding:0 7px;border-right:1px solid #292d33;background:#0b0b0b;color:#aab2bc;font-size:8px;letter-spacing:.4px}.cueTrackName small{font-size:7px;color:#65707c}.cueRulerScale,.cueTrackScale{position:relative;background-image:linear-gradient(90deg,#ffffff0b 1px,transparent 1px);background-size:16.6667% 100%}.cueRulerScale span{position:absolute;top:6px;transform:translateX(-3px);font-size:7px;color:#77818d}.cueTrackLane{height:48px;border-bottom:1px solid #282828}.cueTrackScale{min-width:0;position:relative;touch-action:pan-y}.cueGridLines i{position:absolute;top:0;bottom:0;border-left:1px solid #ffffff10;pointer-events:none}.cueClip{position:absolute;top:6px;height:34px;min-width:22px;border:1px solid #687584;background:#252e39;color:#eef1f4;border-radius:7px;display:flex;align-items:center;gap:4px;padding:0 7px;overflow:hidden;cursor:grab;z-index:2;touch-action:none;box-shadow:0 2px 6px #0008}.cueClip:active{cursor:grabbing}.cueClip.selected{border-color:#f1f3f5;background:#394451;box-shadow:0 0 0 1px #ffffff22,0 3px 8px #000a}.cueClipLabel{font-size:8px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0;z-index:1}.cueClipLabel b{color:#c3ccd6;margin-right:3px}.cueClip>small{font-size:7px;color:#b9c3ce;margin-left:auto;z-index:1}.cueClipFade{position:absolute;inset:0;background:linear-gradient(90deg,#ffffff20 0%,transparent var(--fade-in)),linear-gradient(270deg,#ffffff20 0%,transparent var(--fade-out));pointer-events:none}.cueResize{position:absolute;top:3px;bottom:3px;width:5px;z-index:3;cursor:ew-resize;background:#ffffff30;border-radius:5px}.cueResize.left{left:2px}.cueResize.right{right:2px}.cuePlayhead{position:absolute;top:0;bottom:0;width:1px;background:#f4f4f4;z-index:4;pointer-events:none;box-shadow:0 0 6px #fff}.cuePlayhead:before{content:'';position:absolute;top:0;left:-4px;border-left:4px solid transparent;border-right:4px solid transparent;border-top:6px solid #f4f4f4}.cueTimelineScrub{height:25px;min-height:25px;display:flex;align-items:center;gap:8px;padding:0 9px;color:#7e8995;font-size:7px;border-top:1px solid #252525}.cueTimelineScrub input{flex:1;accent-color:#e0e4e9;height:10px;min-width:30px}.cueTimelineScrub b{color:#d9dee4;font-variant-numeric:tabular-nums}.cueTimelineTools .btn{border-radius:7px}.cueTimelineTools select{height:23px;padding:0 6px}.cueLayout{min-height:220px}.cueListPanel,.cueEditor{border-radius:10px;overflow:hidden;border:1px solid #30343a}.cueRow{border-radius:7px;overflow:hidden}.cueRow .btn{border-radius:6px}
@media(max-width:850px){.cueTimeline{flex-basis:185px;max-height:220px;margin:5px}.cueTimelineHead{height:auto;min-height:42px;padding:6px 8px}.cueTimelineHead small{max-width:210px}.cueTimelineTools{flex-wrap:wrap}.cueRuler,.cueTrackLane{grid-template-columns:58px minmax(0,1fr)}.cueLayout{min-height:600px}}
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
.fixtureTile.squareFixture{position:relative}.fixtureDot{display:block;width:clamp(12px,1.15vw,19px);height:clamp(12px,1.15vw,19px);border-radius:50%;background:var(--fixture-color);border:1px solid color-mix(in srgb,var(--fixture-color) 75%,#111);box-shadow:0 0 13px var(--fixture-color);margin-bottom:2px}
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


.fixtureEmptyState{grid-column:1/-1;grid-row:1/-1;align-self:center;justify-self:center;min-width:0;min-height:0;padding:0;border:0;border-radius:0;background:transparent;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:7px;text-align:center;color:#e0e5eb}.fixtureEmptyIcon{width:27px;height:27px;border:1px solid #46515e;border-radius:7px;display:grid;place-items:center;color:#9da8b6;font-size:18px;line-height:1}.fixtureEmptyState b{font-size:10px;letter-spacing:1px}.fixtureEmptyState small{font-size:9px;color:#7f8995}\n\n/* Matched upper/lower workspace columns and unified fixture/scene pool cells. */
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


/* Patch-only styles */
.patchWorkspace{display:flex;flex:1 1 0;height:0;min-height:0;width:100%;gap:0;background:#0b0d10;overflow:hidden}
.patchDrawer{display:none!important;flex:0 0 245px;width:245px;min-height:0;border-right:1px solid #383838!important}
.patchDrawer.open{display:flex!important}
.patchMain{flex:1 1 0;width:0;min-width:0;height:100%;min-height:0;display:flex;flex-direction:column;overflow:hidden}
.patchSetup{flex:0 0 auto}
.patchPool{flex:1 1 0;min-height:0;display:flex;flex-direction:column;overflow:hidden}
.patchPool .tablewrap,.patchGrid{flex:1 1 0;min-height:0;overflow:auto}
.patchWorkspace .patchHeader,.patchWorkspace .patchStatus{flex-shrink:0}
.patchDrawer .pbody{display:flex;flex-direction:column;gap:8px}.patchLibrarySearch{width:100%;max-width:none;flex:none}
.patchProfileList{display:flex;flex-direction:column;overflow:auto;min-height:0}.patchProfile{display:flex;align-items:center;justify-content:space-between;gap:8px;text-align:left;padding:10px 8px;background:#050505;border:0;border-bottom:1px solid #303030;color:#d9dce1}.patchProfile:hover,.patchProfile.selected{background:#1b1b1b}.patchProfile b,.patchProfile small{display:block}.patchProfile b{font-size:10px}.patchProfile small{font-size:9px;color:#818b97;margin-top:4px}.patchProfile em{font-size:9px;color:#aab3be;font-style:normal;white-space:nowrap}
.patchMain{display:flex;flex-direction:column;gap:6px;padding:7px;min-width:0;min-height:0;overflow:hidden}.patchHeader{display:flex;align-items:center;justify-content:space-between;min-height:48px;flex-shrink:0}.patchHeader h2{font-size:15px;letter-spacing:1.5px;margin:3px 0;color:#f1f3f5}.patchHeader small{color:#7d8793;font-size:9px}.patchHeaderActions{display:flex;align-items:center;gap:8px}
.patchSetup{flex-shrink:0}.patchForm{display:grid;grid-template-columns:minmax(150px,1.5fr) repeat(4,minmax(80px,.7fr)) minmax(120px,1fr) auto;gap:7px;align-items:end;padding:10px}.patchForm label,.patchPoolTools label{display:flex;flex-direction:column;gap:5px;color:#818b97;font-size:8px;letter-spacing:.6px;min-width:0}.patchForm input,.patchForm select,.patchPoolTools select{height:29px;min-width:0;width:100%;background:#090909;border:1px solid #414141;color:#e3e6eb;padding:0 7px;border-radius:0;font:inherit;font-size:10px}.patchProfileButton{height:29px;display:flex;align-items:center;justify-content:space-between;text-align:left;white-space:nowrap;overflow:hidden}.patchAddButton{height:29px;white-space:nowrap}
.patchPool{flex:1;min-height:0}.patchPool>.ph{gap:12px}.patchPoolTools{margin-left:auto;display:flex;align-items:center;gap:12px}.patchPoolTools label{flex-direction:row;align-items:center;white-space:nowrap}.patchPoolTools select{width:65px}.patchActions{height:32px;display:flex;align-items:center;justify-content:space-between;padding:0 9px;border-bottom:1px solid #333;color:#828c98;font-size:9px}.patchTable{font-size:10px}.patchTable tr{cursor:pointer}.patchAddressInput{width:72px;max-width:100%;background:#090909;border:1px solid #333;border-radius:4px;padding:4px;color:#ddd;font-size:10px}
.patchGrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(155px,1fr));align-content:start;gap:0;overflow:auto;flex:1}.patchFixtureTile{min-height:100px;padding:10px;text-align:left;display:flex;flex-direction:column;gap:6px;background:#050505;border:0;border-right:1px solid #383838;border-bottom:1px solid #383838;color:#dce0e5}.patchFixtureTile:hover,.patchFixtureTile.selected{background:#1b1b1b}.patchFixtureTile b{font-size:10px}.patchFixtureTile span,.patchFixtureTile small{font-size:9px;color:#828c98}.patchFixtureTile strong{font-size:10px;margin-top:auto}.patchStatus{height:23px;display:flex;align-items:center;gap:18px;color:#7e8995;font-size:8px;flex-shrink:0}
@media(max-width:1100px){.patchForm{grid-template-columns:repeat(3,minmax(100px,1fr))}.patchAddButton{width:100%}}
@media(max-width:760px){.patchWorkspace{display:block;overflow:auto}.patchDrawer.open{position:absolute;z-index:10;inset:42px 0 25px;width:min(310px,85vw);box-shadow:18px 0 45px #000b}.patchMain{overflow:visible}.patchPool{min-height:420px}.patchForm{grid-template-columns:repeat(2,minmax(0,1fr))}.patchHeader{min-height:58px}.patchStatus{flex-wrap:wrap;height:auto}}

/* LUMEN 2D stage plan */
.visualizerWorkspace{display:flex;flex:1 1 0;height:0;width:100%;min-width:0;min-height:0;flex-direction:column;background:#050505;overflow:hidden}.visualizerHeader{height:auto;min-height:48px;display:flex;align-items:center;justify-content:space-between;padding:6px 12px;border-bottom:1px solid #303741;gap:8px;flex-wrap:wrap}.visualizerHeader>div:first-child{display:flex;align-items:center;gap:12px}.visualizerHeader b{font-size:11px;letter-spacing:1px}.visualizerHeader small{font-size:9px;color:#778391}.visualizerTools{display:flex;gap:5px;align-items:center;flex-wrap:wrap}.stageSizeField{display:flex;align-items:center;gap:4px;color:#7f8a98;font-size:8px;letter-spacing:.5px;white-space:nowrap}.stageSizeField input{width:48px;height:24px;padding:3px 5px;background:#050505;color:#e3e8ef;border:1px solid #303741;border-radius:5px;font:inherit;font-size:9px}.stageEditGroup{display:flex;flex-direction:column;gap:6px;padding:8px 0;border-top:1px solid #282f38;margin-top:10px}.stageEditGroup>b{font-size:8px;letter-spacing:.7px;color:#cbd5e1}.stageEditGroup label{display:flex;align-items:center;justify-content:space-between;gap:8px;color:#7f8a98;font-size:8px}.stageEditGroup input{width:90px;min-width:0;height:25px;padding:4px 6px;background:#050505;color:#e3e8ef;border:1px solid #303741;border-radius:5px;font:inherit;font-size:9px}.visualizerBody{display:grid;grid-template-columns:minmax(0,1fr) 230px;flex:1;min-height:0}.stageCanvas{position:relative;flex:1;min-width:0;min-height:0;width:100%;overflow:hidden;background-color:#080b10;background-image:linear-gradient(#26303d22 1px,transparent 1px),linear-gradient(90deg,#26303d22 1px,transparent 1px),radial-gradient(ellipse at 50% 45%,#15202d 0%,#080b10 72%);background-size:5% 5%,5% 5%,100% 100%;touch-action:none}.stageCanvas[style*="--stage-grid: 0"]{background-image:radial-gradient(ellipse at 50% 45%,#15202d 0%,#080b10 72%)}.stageFloor{position:absolute;left:8%;right:8%;top:24%;bottom:18%;border:1px solid #455363;border-radius:4px;background:linear-gradient(145deg,#101923aa,#080d14aa);box-shadow:inset 0 0 45px #0008;display:grid;place-items:center;color:#394655;font-size:12px;letter-spacing:8px;pointer-events:none}.stageTopLabel,.stageFrontLabel{position:absolute;left:50%;transform:translateX(-50%);font-size:8px;letter-spacing:2px;color:#687687;pointer-events:none}.stageTopLabel{top:7px}.stageFrontLabel{bottom:7px}.stageElement{position:absolute;z-index:3;height:9px;min-width:28px;display:flex;align-items:center;justify-content:center;border:1px solid #8a9bad;background:linear-gradient(180deg,#596879,#202a35);border-radius:4px;box-shadow:0 2px 9px #000b;cursor:grab;touch-action:none;user-select:none}.stageElement span{position:absolute;top:11px;left:50%;transform:translateX(-50%);font-size:7px;letter-spacing:1px;color:#9eacbd;white-space:nowrap;pointer-events:none}.stageElement.riser{height:22px;background:#242a32;border-color:#626d7a;border-radius:3px}.stageElement.screen{height:5px;background:#aeb8c4;border-color:#e0e6ed;border-radius:2px}.stageElement.selected{border-color:#e6efff;box-shadow:0 0 0 3px #4b83ff55,0 0 15px #4b83ff66}.stageElement:active{cursor:grabbing}.stageFloor{left:50%;right:auto;top:50%;bottom:auto;transform:translate(-50%,-50%);display:grid;place-items:center;pointer-events:none;max-width:84%;max-height:66%}.stageFloor span{font-size:10px;letter-spacing:2px;white-space:nowrap}.visualizerTools .btn{white-space:nowrap}.beamCone{position:absolute;width:0;height:0;border-left:38px solid transparent;border-right:38px solid transparent;border-bottom:150px solid var(--fixture-color,#fff);filter:blur(13px);transform-origin:50% 0;pointer-events:none;z-index:2}.stageFixture{position:absolute;z-index:4;transform:translate(-50%,-50%);width:28px;height:28px;border:1px solid #8997a8;background:#111923;border-radius:50%;display:grid;place-items:center;padding:0;box-shadow:0 3px 12px #000b;touch-action:none}.stageFixture:hover,.stageFixture.selected{border:2px solid #e6efff;background:#172b49;box-shadow:0 0 0 3px #4b83ff55,0 0 18px #4b83ff66}.stageIcon{display:block;width:12px;height:12px;background:var(--fixture-color);border:1px solid color-mix(in srgb,var(--fixture-color) 72%,#111);box-shadow:0 0 9px var(--fixture-color),inset 0 0 0 1px color-mix(in srgb,var(--fixture-color) 45%,#000)}.spotIcon{border-radius:50%}.washIcon{width:13px;height:13px;border-radius:4px}.blinderIcon{width:13px;height:7px;border-radius:2px}.stageFixtureLabel{position:absolute;top:30px;left:50%;transform:translateX(-50%);white-space:nowrap;font-size:8px;color:#c5cfdb;text-shadow:0 1px 3px #000;pointer-events:none}.stageRotateRing{position:absolute;z-index:6;width:58px;height:58px;border:1px solid #dce8f566;border-radius:50%;transform:translate(-50%,-50%);pointer-events:none;box-shadow:0 0 0 1px #0008,inset 0 0 12px #7aa9ff18}.stageRotateHandle{position:absolute;left:50%;top:-5px;transform:translateX(-50%);width:11px;height:11px;padding:0;border:2px solid #0a0d12;border-radius:50%;background:#e8f1ff;box-shadow:0 0 0 2px #6c9fff,0 0 12px #8bb5ff;pointer-events:auto;touch-action:none;cursor:grab}.stageRotateHandle:active{cursor:grabbing;background:#7daeff}.visualizerInspector{border-left:1px solid #303741;display:flex;flex-direction:column;min-height:0;background:#07090c}.visualizerInspector .pbody{padding:9px;overflow:auto}.inspectorHint{font-size:9px;line-height:1.6;color:#788595;margin:5px 0 12px}.positionRow{display:flex;justify-content:space-between;gap:8px;padding:8px 0;border-bottom:1px solid #242c36;font-size:9px}.positionRow b{color:#dce4ef}.positionRow span{color:#8e9db0;font-variant-numeric:tabular-nums}.inspectorLegend{display:flex;flex-direction:column;gap:8px;margin:18px 0;color:#9aa7b7;font-size:8px}.inspectorLegend span{display:flex;align-items:center;gap:8px}.inspectorLegend i{display:inline-block;width:10px;height:10px;background:#a9b8cb;border:1px solid #fff5}.legendSpot{border-radius:50%}.legendWash{border-radius:3px}.legendBlinder{width:14px!important;height:7px!important;border-radius:2px}.workspaceCommand{position:relative;left:auto;bottom:auto;width:auto;margin:0;flex-shrink:0;min-height:58px;border:0;border-top:1px solid #343b46;border-radius:0;display:grid;grid-template-columns:125px minmax(240px,.8fr) minmax(330px,1.2fr);background:#050505}.workspaceCommand .commandHead,.workspaceCommand .commandInput{min-height:56px;height:56px}.workspaceCommand .commandHead{border-right:1px solid #303741}.workspaceCommand .commandKeys{grid-template-columns:repeat(9,minmax(0,1fr));align-content:center}.workspaceCommand .commandKeys button{height:25px}.workspaceCommand.collapsed{min-height:34px;grid-template-columns:1fr}.workspaceCommand.collapsed .commandHead{min-height:34px;height:34px;border:0}.workspaceCommand.collapsed .commandInput,.workspaceCommand.collapsed .commandKeys{display:none}.patchMain>.workspaceCommand{margin:0;min-height:55px;flex:0 0 55px}.patchMain>.workspaceCommand .commandHead,.patchMain>.workspaceCommand .commandInput{min-height:53px;height:53px}@media(max-width:900px){.visualizerBody{grid-template-columns:minmax(0,1fr) 190px}.workspaceCommand{grid-template-columns:100px minmax(180px,.8fr) minmax(240px,1.2fr)}}@media(max-width:700px){.visualizerHeader{height:auto;min-height:55px;align-items:flex-start;padding:8px;flex-direction:column}.visualizerHeader>div:first-child{flex-wrap:wrap;gap:6px}.visualizerBody{grid-template-columns:1fr;grid-template-rows:minmax(400px,1fr) 150px}.visualizerInspector{border-left:0;border-top:1px solid #303741}.workspaceCommand{grid-template-columns:1fr!important}.workspaceCommand .commandHead{min-height:34px;height:34px;border:0}.workspaceCommand .commandInput{min-height:48px;height:48px}.workspaceCommand .commandKeys{grid-template-columns:repeat(4,minmax(0,1fr))!important}.patchMain>.workspaceCommand{flex-basis:auto}}


/* Output workspace */
.outputWorkspace{display:flex;flex:1;min-height:0;flex-direction:column;padding:7px;gap:7px;overflow:hidden}.outputHeader{height:48px;min-height:48px;display:flex;align-items:center;justify-content:space-between;padding:0 6px}.outputHeader>div:first-child{display:flex;align-items:center;gap:12px}.outputHeader b{font-size:12px;letter-spacing:1px}.outputHeader small{font-size:9px;color:#778391}.outputHeaderRight{display:flex;align-items:center;gap:10px}.outputState{font-size:9px;letter-spacing:.8px;color:#89929d}.outputState.on{color:#dce2e9}.outputContent{display:grid;grid-template-columns:minmax(0,1fr) 260px;gap:7px;flex:1;min-height:0}.outputMainCol,.outputSide{display:flex;flex-direction:column;gap:7px;min-width:0;min-height:0}.outputProtocolPanel{flex:0 0 auto}.outputSettings{padding:10px}.outputProtocolChoices{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}.outputProtocol{background:#0e1217;border:1px solid #303741;border-radius:3px;padding:10px;text-align:left;display:flex;flex-direction:column;gap:5px}.outputProtocol b{font-size:11px;letter-spacing:.6px}.outputProtocol small{font-size:9px;color:#7e8995}.outputProtocol.selected{border-color:#d6dce4;background:#222a34}.outputFields{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin-top:12px}.outputFields label{display:flex;flex-direction:column;gap:5px;color:#87919d;font-size:9px;letter-spacing:.5px}.outputFields input,.outputFields select,.outputTable select,.outputIpCell{width:100%;min-width:0;background:#0d1116;color:#dce1e7;border:1px solid #343d48;border-radius:3px;padding:7px;font:inherit}.outputNote{margin-top:10px;padding:8px;background:#0e1217;border:1px solid #252d37;color:#8994a0;font-size:10px}.universePanel{flex:1;min-height:180px}.universePanel>.ph .viewtabs{margin-left:auto}.outputTable td{padding:6px 8px}.outputToggle{border:1px solid #3b444f;background:#171c23;color:#89929d;border-radius:3px;padding:4px 8px;font-size:9px}.outputToggle.enabled{background:#dfe4ea;color:#11161c;border-color:#dfe4ea}.portTag{color:#aab3be;font-size:9px}.outputIpCell{max-width:145px}.outputStatusGrid{padding:10px;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;overflow:auto}.outputStatusRow{border:1px solid #2b333d;background:#0e1217;padding:10px;display:grid;grid-template-columns:10px 1fr auto;align-items:center;gap:7px}.outputStatusRow small{grid-column:2/-1;color:#778391;font-size:9px}.outputStatusRow>span:last-of-type{font-size:8px;color:#89939f}.statusLed{display:inline-block;width:7px;height:7px;border-radius:50%;background:#515b67}.statusLed.live{background:#dce2e9;box-shadow:0 0 9px #dce2e988}.outputSummary{flex:1;min-height:240px}.outputSummary .pbody{padding:12px}.outputBigStatus{display:flex;align-items:center;gap:9px;padding:10px;background:#0d1116;border:1px solid #303741;margin-bottom:12px}.outputBigStatus b{font-size:11px;letter-spacing:1px}.outputMetric{display:flex;justify-content:space-between;gap:8px;padding:9px 0;border-bottom:1px solid #252c35;font-size:9px;color:#7d8793}.outputMetric b{color:#d1d7df;text-align:right}.outputSafety{flex:0 0 auto}.outputSafety .pbody{display:flex;flex-direction:column;gap:8px}.outputSafety p{font-size:10px;color:#929ca8;line-height:1.55;margin:0 0 5px}.outputFooter{height:24px;min-height:24px;border-top:1px solid #292f38;display:flex;align-items:center;gap:20px;padding:0 5px;color:#77818d;font-size:9px;letter-spacing:.4px}
@media(max-width:950px){.outputContent{grid-template-columns:1fr}.outputSide{display:grid;grid-template-columns:1fr 1fr}.outputFields{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(max-width:650px){.outputWorkspace{overflow:auto}.outputContent{display:flex;flex-direction:column}.outputSide{display:flex}.outputProtocolChoices{grid-template-columns:1fr}.outputFields{grid-template-columns:1fr 1fr}.outputHeader{align-items:flex-start;height:auto;min-height:55px;gap:8px}.outputHeader>div:first-child{flex-wrap:wrap;gap:5px}.outputStatusGrid{grid-template-columns:1fr}.outputFooter{flex-wrap:wrap;height:auto}}


/* Busking matrix */
.buskingWorkspace{display:flex;flex:1;min-height:0;flex-direction:column;padding:7px;gap:7px;overflow:hidden}.buskingHeader{display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:52px;padding:0 5px}.buskingHeader>div:first-child{display:flex;align-items:center;gap:11px}.buskingHeader b{font-size:12px;letter-spacing:1px}.buskingHeader small{font-size:9px;color:#7e8995}.buskingActions{display:flex;align-items:center;gap:6px}.buskingActions .search{width:150px}.buskingInfo{height:30px;min-height:30px;display:flex;align-items:center;gap:18px;border-top:1px solid #252c35;border-bottom:1px solid #252c35;padding:0 7px;color:#87919d;font-size:9px;letter-spacing:.5px}.buskingNotice{color:#d2d8e0}.buskingInfo button{margin-left:auto}.buskingColumns{display:flex;align-items:stretch;gap:0;flex:1;min-height:0;min-width:0;overflow-x:auto;overflow-y:hidden;border-top:1px solid #262626;border-bottom:1px solid #262626}.buskColumn{display:flex;flex:0 0 180px;min-width:180px;min-height:0;height:100%;flex-direction:column;background:#000;border:0;border-right:1px solid #292929;border-radius:0;overflow:hidden}.buskColumnHead{height:43px;min-height:43px;padding:0 9px;display:flex;align-items:center;gap:7px;border-bottom:1px solid #292929;background:#000}.buskColumnHead b{font-size:10px;letter-spacing:.6px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.buskColumnHead small{margin-left:auto;color:#777;font-size:8px;white-space:nowrap}.buskColumnHead button{border:0;background:transparent;color:#999;font-size:17px}.buskTarget{margin:7px;background:#000;color:#d9dfe6;border:1px solid #333;padding:6px;font-size:9px}.buskPresetList{padding:7px;display:grid;grid-template-rows:repeat(6,minmax(0,1fr));grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);gap:5px;flex:1;min-height:0;overflow:hidden}.buskPreset{height:auto;min-height:0;min-width:0;display:grid;grid-template-columns:22px minmax(0,1fr) auto;align-items:center;gap:6px;text-align:left;background:#000;border:1px solid #292929;border-radius:7px;padding:5px 7px;transition:border-color .16s ease,background .16s ease,box-shadow .16s ease;overflow:hidden}.buskPreset>span{width:18px;height:18px;border-radius:5px;border:1px solid #ffffff55}.buskPreset b{font-size:9px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.buskPreset small{font-size:8px;color:#aaa}.buskPreset:hover{border-color:#777;background:#080808}.buskPreset.active{border-color:#ddd;background:#111}.buskStore{margin:7px;margin-top:auto;padding:8px;background:#000;border:1px dashed #383838;border-radius:0;color:#aaa;font-size:9px}.buskStore:hover{border-color:#bbb;color:#fff}.buskEmpty{padding:30px;color:#888;min-width:240px;flex:0 0 240px}.buskingFooter{height:25px;min-height:25px;display:flex;align-items:center;gap:20px;border-top:1px solid #292f38;padding:0 5px;color:#76818d;font-size:8px;letter-spacing:.5px}
@media(max-width:850px){.buskingWorkspace{overflow:auto}.buskingHeader{align-items:flex-start;flex-direction:column;padding:5px}.buskingHeader>div:first-child{flex-wrap:wrap}.buskingActions{flex-wrap:wrap}.buskingColumns{min-height:480px;overflow-x:auto;overflow-y:hidden}.buskColumn{height:100%;min-height:480px;flex-shrink:0}.buskingFooter{flex-wrap:wrap;height:auto}}


/* Consistent per-fixture / per-scene color framing, matching Busking preset treatment. */
.fixtureGrid .fixtureTile.squareFixture{
  border:1px solid color-mix(in srgb,var(--fixture-color) 78%,#20242b)!important;
  border-radius:9px!important;
  background:linear-gradient(145deg,color-mix(in srgb,var(--fixture-color) 19%,#050505),#050505 78%)!important;
  box-shadow:inset 0 0 20px color-mix(in srgb,var(--fixture-color) 18%,transparent),0 0 8px color-mix(in srgb,var(--fixture-color) 18%,transparent)!important;
}
.fixtureGrid .fixtureTile.squareFixture:hover,.fixtureGrid .fixtureTile.squareFixture.selected{
  border-color:var(--fixture-color)!important;
  background:linear-gradient(145deg,color-mix(in srgb,var(--fixture-color) 31%,#080808),#080808 78%)!important;
  box-shadow:inset 0 0 25px color-mix(in srgb,var(--fixture-color) 25%,transparent),0 0 16px color-mix(in srgb,var(--fixture-color) 42%,transparent)!important;
}
.sceneSheetGrid .sceneSquare{
  border:1px solid color-mix(in srgb,var(--scene-color) 78%,#20242b)!important;
  border-radius:9px!important;
  background:linear-gradient(145deg,color-mix(in srgb,var(--scene-color) 18%,#030303),#030303 78%)!important;
  box-shadow:inset 0 0 19px color-mix(in srgb,var(--scene-color) 16%,transparent),0 0 8px color-mix(in srgb,var(--scene-color) 17%,transparent)!important;
  margin:2px;width:calc(100% - 4px);height:calc(100% - 4px);
}
.sceneSheetGrid .sceneSquare:hover,.sceneSheetGrid .sceneSquare.active{
  border-color:var(--scene-color)!important;
  background:linear-gradient(145deg,color-mix(in srgb,var(--scene-color) 30%,#080808),#080808 78%)!important;
  box-shadow:inset 0 0 24px color-mix(in srgb,var(--scene-color) 24%,transparent),0 0 15px color-mix(in srgb,var(--scene-color) 40%,transparent)!important;
}
.patchWorkspace .patchPool,.patchWorkspace .patchSetup,.patchWorkspace .patchDrawer{
  border:1px solid #303741!important;border-radius:11px!important;overflow:hidden;
  background:#080a0d;box-shadow:inset 0 1px #ffffff08,0 8px 22px #0005;
}
.patchWorkspace .patchFixtureTile{
  border:1px solid color-mix(in srgb,var(--fixture-color) 75%,#20242b)!important;
  border-radius:9px!important;margin:3px;
  background:linear-gradient(145deg,color-mix(in srgb,var(--fixture-color) 18%,#050505),#050505 78%)!important;
  box-shadow:inset 0 0 18px color-mix(in srgb,var(--fixture-color) 15%,transparent),0 0 8px color-mix(in srgb,var(--fixture-color) 17%,transparent)!important;
}
.patchWorkspace .patchFixtureTile:hover,.patchWorkspace .patchFixtureTile.selected{
  border-color:var(--fixture-color)!important;
  box-shadow:inset 0 0 24px color-mix(in srgb,var(--fixture-color) 24%,transparent),0 0 15px color-mix(in srgb,var(--fixture-color) 38%,transparent)!important;
}
.patchTable tbody tr{border-left:2px solid var(--fixture-color);background:linear-gradient(90deg,color-mix(in srgb,var(--fixture-color) 12%,transparent),transparent 70%)}
.outputWorkspace .panel{
  border:1px solid #343c47!important;border-radius:11px!important;overflow:hidden;
  background:linear-gradient(145deg,#11161d,#080a0d 78%);
  box-shadow:inset 0 1px #ffffff0a,0 8px 24px #0006;
}
.outputWorkspace .outputProtocol,.outputWorkspace .outputStatusRow,.outputWorkspace .outputBigStatus,.outputWorkspace .outputNote{
  border-radius:9px!important;border:1px solid #343c47;
  box-shadow:inset 0 1px #ffffff08,0 4px 12px #0004;
}
.outputWorkspace .outputProtocol.selected{
  border-color:#e5e9ef!important;
  box-shadow:inset 0 0 20px #dce5f018,0 0 13px #dce5f02a!important;
}
.outputWorkspace input,.outputWorkspace select,.outputWorkspace .outputToggle,.outputWorkspace .btn{border-radius:8px!important}
.outputWorkspace .outputContent{gap:10px}
/* Keep fixture-sheet grid cells visible; their border follows each fixture's live colour. */
.liveSplit .fixtureGrid.squareFixtureGrid .fixtureTile.squareFixture{
  border:1px solid color-mix(in srgb,var(--fixture-color,#777) 82%,#202020)!important;
  border-radius:9px!important;
  background:linear-gradient(145deg,color-mix(in srgb,var(--fixture-color,#777) 16%,#000),#000 78%)!important;
  box-shadow:inset 0 0 16px color-mix(in srgb,var(--fixture-color,#777) 13%,transparent),0 0 5px color-mix(in srgb,var(--fixture-color,#777) 15%,transparent)!important;
}
.liveSplit .fixtureGrid.squareFixtureGrid .fixtureTile.squareFixture:hover,
.liveSplit .fixtureGrid.squareFixtureGrid .fixtureTile.squareFixture.selected{
  border-color:var(--fixture-color,#aaa)!important;
  background:linear-gradient(145deg,color-mix(in srgb,var(--fixture-color,#777) 27%,#080808),#080808 78%)!important;
  box-shadow:inset 0 0 22px color-mix(in srgb,var(--fixture-color,#777) 20%,transparent),0 0 12px color-mix(in srgb,var(--fixture-color,#777) 34%,transparent)!important;
}
/* Patch, Output and Visualizer use the same black workspace surface as LIVE and BUSKING. */
.patchWorkspace,.patchWorkspace .patchMain,.patchWorkspace .patchPool,.patchWorkspace .patchSetup,.patchWorkspace .patchDrawer,
.outputWorkspace,.outputWorkspace .outputContent,.outputWorkspace .outputMainCol,.outputWorkspace .outputSide,
.outputWorkspace .panel,.outputWorkspace .outputSettings,.outputWorkspace .outputRouting,.outputWorkspace .outputOverview,
.visualizerWorkspace,.visualizerBody,.visualizerInspector,.visualizerInspector .pbody{
  background-color:#000!important;
}
.visualizerWorkspace .stageCanvas{background-color:#000!important}
.outputWorkspace .panel{border-color:#292929!important}
.patchWorkspace .panel{background-color:#000!important;border-color:#292929!important}

/* Output: true neutral-black surfaces throughout, including nested controls and buttons. */
.outputWorkspace,
.outputWorkspace .outputContent,
.outputWorkspace .outputMainCol,
.outputWorkspace .outputSide,
.outputWorkspace .panel,
.outputWorkspace .ph,
.outputWorkspace .pbody,
.outputWorkspace .outputSettings,
.outputWorkspace .outputRouting,
.outputWorkspace .outputOverview,
.outputWorkspace .outputStatusGrid,
.outputWorkspace .outputTableWrap,
.outputWorkspace .outputTable,
.outputWorkspace .outputProtocol,
.outputWorkspace .outputStatusRow,
.outputWorkspace .outputBigStatus,
.outputWorkspace .outputNote,
.outputWorkspace .outputFields input,
.outputWorkspace .outputFields select,
.outputWorkspace .outputTable select,
.outputWorkspace .outputIpCell,
.outputWorkspace .outputToggle,
.outputWorkspace button,
.outputWorkspace .btn{
  background-color:#000!important;
  background-image:none!important;
}
.outputWorkspace .panel,
.outputWorkspace .outputProtocol,
.outputWorkspace .outputStatusRow,
.outputWorkspace .outputBigStatus,
.outputWorkspace .outputNote,
.outputWorkspace input,
.outputWorkspace select,
.outputWorkspace .outputToggle,
.outputWorkspace button,
.outputWorkspace .btn{
  border-color:#242424!important;
  box-shadow:none!important;
}
.outputWorkspace .outputProtocol.selected,
.outputWorkspace .btn.active,
.outputWorkspace .outputToggle.enabled,
.outputWorkspace button:focus-visible{
  background:#101010!important;
  border-color:#777!important;
  color:#f2f2f2!important;
  box-shadow:inset 0 0 0 1px #ffffff12!important;
}
.outputWorkspace button:hover,.outputWorkspace .btn:hover,.outputWorkspace .outputToggle:hover{
  background:#111!important;border-color:#555!important;
}
.outputWorkspace input,.outputWorkspace select,.outputWorkspace .outputIpCell{
  color:#e5e5e5!important;
}
.outputWorkspace .outputState.on,.outputWorkspace .statusLed.live{color:#eee!important}
/* Visualizer: remove the blue-grey cast and keep only a very subtle dark grid. */
.visualizerWorkspace,.visualizerBody,.visualizerInspector,.visualizerInspector .pbody,
.visualizerWorkspace .stageCanvas{
  background-color:#000!important;
}
.visualizerWorkspace .stageCanvas{
  background-image:
    linear-gradient(#101010 1px,transparent 1px),
    linear-gradient(90deg,#101010 1px,transparent 1px),
    radial-gradient(ellipse at 50% 45%,#080808 0%,#000 76%)!important;
}
.visualizerWorkspace .stageCanvas[style*="--stage-grid: 0"]{
  background-image:radial-gradient(ellipse at 50% 45%,#050505 0%,#000 76%)!important;
}
.visualizerWorkspace .stageFloor{
  background:#030303!important;
  border-color:#292929!important;
  box-shadow:inset 0 0 45px #000!important;
  color:#292929!important;
}
.visualizerWorkspace .stageRail{background:#050505!important;border-color:#292929!important}


.outputTokenLabel{display:flex;flex-direction:column;gap:6px;color:#929ca8;font-size:9px;letter-spacing:.6px}.outputTokenLabel input{background:#050505;color:#e5e7eb;border:1px solid #343a42;border-radius:4px;padding:8px;min-width:0}.outputSafety .btn:disabled{opacity:.35;cursor:not-allowed}
.outputMidiPanel{flex:1;min-height:240px}.outputMidiBody{padding:12px;display:flex;flex-direction:column;gap:10px;overflow:auto}.outputMidiToolbar{display:flex;align-items:center;gap:9px}.outputMidiToolbar button{margin-left:auto}.outputMidiBindings{display:flex;flex-direction:column;gap:5px}.outputMidiBinding{display:grid;grid-template-columns:220px 1fr auto;align-items:center;gap:9px;padding:8px;border:1px solid #252b33;background:#050505}.outputMidiBinding b{font-size:9px;color:#aab3be}.outputMidiBinding span{font-size:10px}.outputMidiLearn{display:flex;align-items:end;gap:5px}.outputMidiPanel .outputFields{align-items:end}
.execRow{display:flex;align-items:stretch;gap:4px;min-width:0}.execRow .exec{flex:1;min-width:0}.execTrack{width:58px;flex:none;border:1px solid #252b33;background:#050505;color:#77818d;font-size:8px;letter-spacing:.06em}.execTrack.off{color:#d19a58;border-color:#5b4327;background:#120d08}
.outputRdmPanel{flex:1;min-height:240px}.outputRdmBody{padding:12px;display:flex;flex-direction:column;gap:10px;overflow:auto}.outputRdmTable{display:flex;flex-direction:column;gap:4px}.outputRdmHead,.outputRdmRow{display:grid;grid-template-columns:1.2fr 1.3fr .7fr .5fr .7fr;gap:8px;align-items:center;padding:9px;border-bottom:1px solid #20252c;font-size:9px}.outputRdmHead{color:#7d8794;letter-spacing:.08em}.outputRdmRow{background:#050505;color:#c5ccd5}.outputRdmRow b{font-variant-numeric:tabular-nums;letter-spacing:.06em}
.patchProfileEditor{display:flex;flex-direction:column;gap:7px;padding:8px;border:1px solid #252b33;border-radius:8px;background:#030303}.patchProfileEditor textarea{width:100%;min-height:180px;resize:vertical;background:#050505;color:#cbd2db;border:1px solid #242a32;border-radius:6px;padding:8px;font:10px/1.45 ui-monospace,monospace}.patchProfileEditor>div{display:flex;gap:6px;flex-wrap:wrap}.patchProfileEditor small{color:#7d8794;font-size:9px;line-height:1.5}

/* Cue page: timeline-led console layout */
.cueConsole{background:#080a0d}
.cueConsole .cueTop{min-height:58px;padding:8px 14px;background:#0d1116;border-color:#262d36}
.cueConsole .cueTop b{font-size:13px;letter-spacing:1.2px}
.cueConsoleBody{display:grid;grid-template-columns:minmax(0,1fr) 330px;gap:7px;padding:7px;flex:1;min-height:0;overflow:hidden}
.cueTimelineMain{width:100%;max-width:none;min-height:0;max-height:none;flex:1;margin:0;border-radius:8px;background:#0b0e12;border-color:#303844}
.cueTimelineMain .cueTimelineHead{height:44px;min-height:44px;padding:0 12px}
.cueTimelineMain .cueTimelineHead b{font-size:10px}
.cueTimelineMain .cueTimelineHead small{font-size:9px}
.cueTimelineMain .cueRuler,.cueTimelineMain .cueTrackLane{grid-template-columns:90px minmax(0,1fr)}
.cueTimelineMain .cueRuler{height:30px}
.cueTimelineMain .cueTrackName{padding:0 10px;font-size:9px}
.cueTimelineMain .cueTrackName small{font-size:8px}
.cueTimelineMain .cueTrackLane{height:76px}
.cueTimelineMain .cueClip{top:12px;height:50px;border-radius:8px;padding:0 10px;gap:7px}
.cueTimelineMain .cueClipLabel{font-size:10px}
.cueTimelineMain .cueClip>small{font-size:9px}
.cueTimelineMain .cueTimelineScrub{height:34px}
.cueSide{display:grid;grid-template-rows:minmax(150px,1.05fr) minmax(190px,1.2fr) minmax(85px,.55fr);gap:7px;min-height:0;overflow:hidden}
.cueSidePanel{min-height:0;border-radius:7px;border:1px solid #2a313b;background:#101419}
.cueSideCues .cueRows{min-height:0}
.cueSideCues .cueRow{grid-template-columns:minmax(0,1fr) auto auto;padding:4px 6px;gap:4px}
.cueSideCues .cueSelect{grid-template-columns:25px minmax(0,1fr);gap:6px;padding:5px 3px}
.cueSideCues .cueSelect small{display:none}
.cueSideCues .cueListFoot{padding:5px 8px;display:flex;flex-direction:column;align-items:stretch;gap:3px}
.cueSideAttributes .cueEditorBody{padding:8px;gap:7px}
.cueSideAttributes .cueEditorBody label{gap:3px;font-size:8px}
.cueSideAttributes .cueEditorBody input,.cueSideAttributes .cueEditorBody select{height:27px;padding:4px 6px;font-size:10px}
.cueSideAttributes .cueTimingGrid{gap:6px}
.cueSideAttributes .cueEditorActions{padding-top:0}
.cueSideSequences .ph{height:28px}
.sequenceItem{display:flex;align-items:center;gap:9px;width:100%;padding:8px 10px;text-align:left;background:#1a2028;border:1px solid #424c59;border-radius:6px;color:#e3e7ec}
.sequenceIcon{width:25px;height:25px;display:grid;place-items:center;background:#303a47;border-radius:5px;font-size:14px}
.sequenceItem>span:nth-child(2){display:flex;flex-direction:column;gap:3px;min-width:0}
.sequenceItem b{font-size:9px;letter-spacing:.5px}
.sequenceItem small,.sequenceCount,.sequenceFoot{font-size:8px;color:#8994a1}
.sequenceCount{margin-left:auto;font-variant-numeric:tabular-nums}
.sequenceFoot{padding:6px 10px;line-height:1.4}
.cueConsole .cueBottom{background:#0d1116;border-color:#262d36;flex-shrink:0}
@media(max-width:980px){.cueConsoleBody{grid-template-columns:minmax(0,1fr) 285px}.cueSide{grid-template-rows:minmax(130px,1fr) minmax(175px,1.2fr) minmax(75px,.5fr)}}
@media(max-width:720px){.cueConsole{overflow:auto}.cueConsoleBody{display:flex;flex-direction:column;overflow:visible}.cueTimelineMain{min-height:330px;flex:none}.cueSide{display:flex;flex-direction:column;overflow:visible}.cueSideCues{min-height:240px}.cueSideAttributes{min-height:310px}.cueSideSequences{min-height:90px}.cueConsole .cueTop{flex-wrap:wrap}.cueConsole .cueTransport{flex-wrap:wrap}}



/* CUES workspace: match the neutral-black surface used across the console. */
.cueConsole,
.cueConsole .cueTop,
.cueConsole .cueConsoleBody,
.cueConsole .cueTimelineMain,
.cueConsole .cueTimelineHead,
.cueConsole .cueTimelineScroll,
.cueConsole .cueTimelineCanvas,
.cueConsole .cueRuler,
.cueConsole .cueRulerScale,
.cueConsole .cueTrackLane,
.cueConsole .cueTrackName,
.cueConsole .cueTrackScale,
.cueConsole .cueTimelineScrub,
.cueConsole .cueSide,
.cueConsole .cueSidePanel,
.cueConsole .cueSidePanel .ph,
.cueConsole .cueSidePanel .pbody,
.cueConsole .cueRows,
.cueConsole .cueRow,
.cueConsole .cueEditorBody,
.cueConsole .cueListFoot,
.cueConsole .cueBottom,
.cueConsole .sequenceItem,
.cueConsole .sequenceIcon,
.cueConsole .cueEditorBody input,
.cueConsole .cueEditorBody select,
.cueConsole .trackAssign,
.cueConsole .cueTransport .btn,
.cueConsole .cueTimelineTools .btn,
.cueConsole .cueTimelineTools select {
  background-color:#000!important;
  background-image:none!important;
}
.cueConsole .cueRow.active,
.cueConsole .sequenceItem:hover,
.cueConsole .cueTransport .btn:hover,
.cueConsole .cueTimelineTools .btn:hover,
.cueConsole .trackAssign:hover,
.cueConsole .cueEditorBody input:focus,
.cueConsole .cueEditorBody select:focus {
  background-color:#111!important;
}
.cueConsole .cueTimelineMain,
.cueConsole .cueSidePanel,
.cueConsole .cueEditorBody input,
.cueConsole .cueEditorBody select,
.cueConsole .sequenceItem,
.cueConsole .trackAssign,
.cueConsole .cueTransport .btn,
.cueConsole .cueTimelineTools .btn,
.cueConsole .cueTimelineTools select {
  border-color:#292929!important;
  box-shadow:none!important;
}
.cueConsole .cueClip{background:#171717;border-color:#555}
.cueConsole .cueClip.selected{background:#242424;border-color:#eee}

/* Expanded multi-track timeline */
.cueConsoleBody{grid-template-columns:minmax(0,1fr) 330px}
.cueTimelineMain{display:flex;flex-direction:column;min-height:0;height:100%;max-height:none;flex:1}
.cueTimelineMain .cueTimelineScroll{flex:1;min-height:0;overflow:auto}
.cueTimelineMain .cueTimelineCanvas{display:flex;flex-direction:column;min-height:100%;height:100%;width:100%}
.cueTimelineMain .cueRuler{flex:0 0 32px}
.cueTimelineMain .cueTrackLane{height:auto;min-height:76px;flex:1 1 0}
.cueTimelineMain .cueTrackScale{min-height:0}
.cueTimelineMain .cueClip{top:12px;height:calc(100% - 24px);min-height:42px}
.cueTimelineMain .cueTimelineHead{flex:0 0 44px}
.cueTimelineMain .cueTimelineScrub{flex:0 0 38px}
.trackAssign{margin-top:3px;width:17px;height:17px;line-height:13px;border:1px solid #343d48;border-radius:5px;background:#171d24;color:#8e9aa8;font-size:12px;cursor:pointer}
.trackAssign:disabled{opacity:.15;cursor:default}
.cueSideAttributes .cueTimingGrid{grid-template-columns:repeat(2,minmax(0,1fr))}
@media(max-width:720px){.cueTimelineMain{min-height:520px}.cueTimelineMain .cueTimelineCanvas{height:auto;min-height:0}.cueTimelineMain .cueTrackLane{min-height:78px;flex:0 0 78px}}

/* Stage plan editor controls */
.visualizerTools .btn{white-space:nowrap}
.groupManagerHead{display:flex;align-items:center;justify-content:space-between;padding:3px 4px 8px;color:#8f9aa8;font-size:9px;letter-spacing:1px;border-bottom:1px solid #252b33;margin-bottom:5px}.groupTools{display:none;margin-left:auto;gap:2px}.group:hover .groupTools,.group.sel .groupTools{display:flex}.groupTools button{border:1px solid #343d48;background:#151b23;color:#b9c3cf;border-radius:4px;width:19px;height:19px;line-height:15px;padding:0;cursor:pointer}.sceneGlyph{width:26px;height:26px;display:grid;place-items:center;filter:drop-shadow(0 0 7px currentColor)}.sceneGlyph svg{width:23px;height:23px;stroke:currentColor;fill:none;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}.sceneColorTool{width:25px;height:23px;display:grid;place-items:center;border:1px solid #343d48;border-radius:6px;background:#151b23;cursor:pointer}.sceneColorTool input{width:19px;height:17px;padding:0;border:0;background:transparent;cursor:pointer}.sceneIconSelect{max-width:76px;padding:0 4px}

`;

const SceneGlyph=({name='palette'})=>{const paths={palette:<><path d="M12 3a9 9 0 1 0 0 18h1.2a2 2 0 0 0 1.4-3.4 1.8 1.8 0 0 1 1.3-3.1H18a3 3 0 0 0 3-3c0-4.7-4-8.5-9-8.5Z"/><path d="M7.5 10h.01M10 7h.01M15 7.5h.01M17 11h.01"/></>,zap:<path d="m13 2-3 9h7l-6 11 1-9H5l8-11Z"/>,rainbow:<><path d="M3 19a9 9 0 0 1 18 0"/><path d="M6 19a6 6 0 0 1 12 0M9 19a3 3 0 0 1 6 0"/></>,sun:<><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"/></>,moon:<path d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5 8.5 8.5 0 1 0 20.5 14.5Z"/>,waves:<><path d="M2 8c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 5 2M2 13c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 5 2M2 18c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 5 2"/></>,sparkles:<><path d="m12 3 1.5 6.5L20 11l-6.5 1.5L12 19l-1.5-6.5L4 11l6.5-1.5L12 3Z"/><path d="m19 15 .8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8L19 15Z"/></>,music:<><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></>,flame:<path d="M12 22c4.5 0 7-3 7-7 0-3-2-5-4-7 0 3-1 4-2 4 0-4-2-7-5-10 1 5-3 7-3 12 0 5 3 8 7 8Z"/>,snowflake:<><path d="M12 2v20M4 6l16 12M20 6 4 18M8 3l4 3 4-3M8 21l4-3 4 3"/></>,pulse:<path d="M2 12h4l3-8 5 16 3-8h5"/>,spotlight:<><path d="M4 4h16l-3 8H7L4 4Z"/><path d="m9 12-4 9m10-9 4 9M12 12v9"/></>,'circle-off':<><circle cx="12" cy="12" r="9"/><path d="m5 5 14 14"/></>};return <svg viewBox="0 0 24 24" aria-hidden="true">{paths[name]||paths.palette}</svg>};

export default function App(){
 const [restoredShow]=useState(()=>loadShowFromBrowser());
 const bridgeRef=useRef(null),sacnCidRef=useRef(null),outputSequenceRef=useRef(new Map()),midiAccessRef=useRef(null),midiCommandRef=useRef(()=>{}),oscBindingsRef=useRef([]);const dmxPreviewRef=useRef([]);
 if(!bridgeRef.current)bridgeRef.current=new LocalDmxBridge();
 const [bridgeToken]=useState(import.meta.env.VITE_LUMEN_BRIDGE_TOKEN||''),[bridgeConnected,setBridgeConnected]=useState(false),[outputArmed,setOutputArmed]=useState(false),[outputBlackout,setOutputBlackout]=useState(false),[bridgeStatus,setBridgeStatus]=useState('BRIDGE DISCONNECTED'),[midiBindings,setMidiBindings]=useState(()=>restoredShow?.midiBindings||[]),[midiInputs,setMidiInputs]=useState([]),[midiInputId,setMidiInputId]=useState(''),[midiConnected,setMidiConnected]=useState(false),[midiLearning,setMidiLearning]=useState(false),[midiCommandDraft,setMidiCommandDraft]=useState(''),[midiLastMessage,setMidiLastMessage]=useState('NO MIDI INPUT'),[oscBindings,setOscBindings]=useState(()=>restoredShow?.oscBindings||[]),[oscAddressDraft,setOscAddressDraft]=useState('/lumen/go'),[oscCommandDraft,setOscCommandDraft]=useState('Go'),[oscLastMessage,setOscLastMessage]=useState('NO OSC INPUT'),[rdmDevices,setRdmDevices]=useState([]),[artnetNodes,setArtNetNodes]=useState([]),[rdmStatus,setRdmStatus]=useState('RDM NOT SCANNED'),[rdmUniverse,setRdmUniverse]=useState(1),[rdmBroadcast,setRdmBroadcast]=useState('2.255.255.255');
 const cueAnimationRef=useRef(new Map()),cueBaseRef=useRef({}),cueStackBaseRef=useRef(null);
 const cueDelayTimerRef=useRef(new Map());
 const cueTimelineDragRef=useRef(null); const cueTimelineLastRef=useRef(0),cueTimelinePlayCueRef=useRef(()=>{});
 const [customProfiles,setCustomProfiles]=useState(()=> (restoredShow?.customProfiles||[]).map(profile=>({...profile,verified:false}))),[phasers,setPhasers]=useState(()=>restoredShow?.phasers||[]),[activePhaser,setActivePhaser]=useState(null),[phaserRunning,setPhaserRunning]=useState(false),[phaserStartedAt,setPhaserStartedAt]=useState(0),[phaserAttribute,setPhaserAttribute]=useState('dim'),[phaserLow,setPhaserLow]=useState(0),[phaserHigh,setPhaserHigh]=useState(100),[phaserRate,setPhaserRate]=useState(1),[phaserSteps,setPhaserSteps]=useState(8),[phaserWaveform,setPhaserWaveform]=useState('sine'),[phaserPhase,setPhaserPhase]=useState(0),[phaserSpread,setPhaserSpread]=useState(1);
 const [fixtures,setFixtures]=useState(()=>hydrateShowFixtures(restoredShow?.fixtures)),[selected,setSelected]=useState([1,2,3,4]),[group,setGroup]=useState('All Fixtures'),[tab,setTab]=useState('LIVE'),[attribute,setAttribute]=useState('Dimmer'),[activePalette,setActivePalette]=useState('Deep Blue'),[master,setMaster]=useState(100),[filter,setFilter]=useState(''),[cues,setCues]=useState(()=>restoredShow?.cues||initialCues),[attributePresets,setAttributePresets]=useState(()=>restoredShow?.attributePresets||[]),[selectedAttributePreset,setSelectedAttributePreset]=useState(null),[activeExec,setActiveExec]=useState(0),[playbackMaster,setPlaybackMaster]=useState(100),[cueTimelineRange,setCueTimelineRange]=useState(30),[cuePlayhead,setCuePlayhead]=useState(0),[cueTracks,setCueTracks]=useState(()=>Math.max(1,Number(restoredShow?.cueTracks)||1,Math.max(0,...(restoredShow?.cues||[]).map(cue=>Number(cue.track||0)+1)))),[cuePlaying,setCuePlaying]=useState(false),[command,setCommand]=useState(''),[bpm,setBpm]=useState(124),[flash,setFlash]=useState(false),[cmdOpen,setCmdOpen]=useState(true),[fullscreen,setFullscreen]=useState(false),[cmdHistory,setCmdHistory]=useState('Ready'),[scenes,setScenes]=useState(()=>restoredShow?.scenes||initialScenes),[activeScene,setActiveScene]=useState(2),[fixturePage,setFixturePage]=useState(0),[scenePage,setScenePage]=useState(0),[sceneClipboard,setSceneClipboard]=useState(null),[customFixtureGroups,setCustomFixtureGroups]=useState(()=>restoredShow?.fixtureGroups||[]);
 oscBindingsRef.current=oscBindings;
 const savedOutput=restoredShow?.output||{};
 const [outputProtocol,setOutputProtocol]=useState(savedOutput.protocol||'ART-NET'),[outputEnabled,setOutputEnabled]=useState(savedOutput.enabled||false),[outputInterface,setOutputInterface]=useState(savedOutput.interface||'Auto'),[outputIp,setOutputIp]=useState('OS ROUTED'),[outputMode,setOutputMode]=useState(savedOutput.mode||'Unicast'),[outputDelay,setOutputDelay]=useState(savedOutput.delay||0),[outputRows,setOutputRows]=useState(savedOutput.rows||Array.from({length:8},(_,i)=>({id:i+1,enabled:i<2,universe:i+1,port:i+1,destination:'2.0.0.'+(10+i),mode:'Unicast'}))),[outputTab,setOutputTab]=useState('UNIVERSES'),[outputUsbPort,setOutputUsbPort]=useState(''),[outputUsbDevices,setOutputUsbDevices]=useState([]);
 const [buskSelections,setBuskSelections]=useState({}),[buskManualColumns,setBuskManualColumns]=useState(()=>restoredShow?.buskManualColumns||[]),[buskNewGroup,setBuskNewGroup]=useState(''),[buskTarget,setBuskTarget]=useState('All Fixtures'),[buskPresets,setBuskPresets]=useState(()=>restoredShow?.buskPresets||[]),[buskNotice,setBuskNotice]=useState('Ready');
 const [programmer,setProgrammer]=useState(createProgrammer());
 const [fixtureUndo,setFixtureUndo]=useState([]),[fixtureRedo,setFixtureRedo]=useState([]);
 const [showGrid,setShowGrid]=useState(true),[showLabels,setShowLabels]=useState(true),[showBeams,setShowBeams]=useState(true),[dragFixture,setDragFixture]=useState(null),[rotateFixture,setRotateFixture]=useState(null);
 const savedStage=restoredShow?.layouts?.stage||{};
 const [stageWidth,setStageWidth]=useState(Number(savedStage.width)||12),[stageDepth,setStageDepth]=useState(Number(savedStage.depth)||8),[stageElements,setStageElements]=useState(()=>Array.isArray(savedStage.elements)?savedStage.elements:[{id:'truss-upstage',type:'TRUSS',name:'UPSTAGE TRUSS',x:50,y:18,length:76,angle:0},{id:'truss-front',type:'TRUSS',name:'FRONT TRUSS',x:50,y:78,length:76,angle:0}]),[selectedStageElement,setSelectedStageElement]=useState(null),[dragStageElement,setDragStageElement]=useState(null);

 const addStageElement=type=>{const count=stageElements.filter(item=>item.type===type).length+1;const element={id:'stage-'+Date.now()+'-'+Math.random().toString(36).slice(2,7),type,name:type==='TRUSS'?`TRUSS ${count}`:type==='RISER'?`RISER ${count}`:`SCREEN ${count}`,x:50,y:type==='TRUSS'?Math.max(12,24+count*9):type==='RISER'?48:12,length:type==='TRUSS'?70:type==='RISER'?22:42,angle:0};setStageElements(items=>[...items,element]);setSelectedStageElement(element.id);setCmdHistory(`${element.name} added · drag to position`)};
 const updateStageElement=(key,value)=>setStageElements(items=>items.map(item=>item.id===selectedStageElement?{...item,[key]:value}:item));
 const patchProfiles=[...GENERIC_PROFILES.map(p=>({...p,category:p.id.includes('dimmer')?'Dimmer':p.id.includes('moving')?'Moving Head':'LED'})),...LOCAL_SHOW_PROFILES.map(p=>({...p,category:p.id.includes('moving')?'Moving Head':p.id.includes('dimmer')?'Dimmer':'LUMI DUMINICA'})),...customProfiles.map(p=>({...p,category:'Custom'}))];
 const [patchDrawer,setPatchDrawer]=useState(false),[patchView,setPatchView]=useState('TABLE'),[patchSearch,setPatchSearch]=useState(''),[profileEditorOpen,setProfileEditorOpen]=useState(false),[profileJsonDraft,setProfileJsonDraft]=useState(''),[patchProfile,setPatchProfile]=useState('generic-moving-head-6ch'),[patchMode,setPatchMode]=useState('Standard'),[patchUniverse,setPatchUniverse]=useState(1),[patchAddress,setPatchAddress]=useState(225),[patchQuantity,setPatchQuantity]=useState(1),[patchGroup,setPatchGroup]=useState('Stage Left'),[patchSelected,setPatchSelected]=useState([]);
 const selectedPatchProfile=patchProfiles.find(p=>p.id===patchProfile)||patchProfiles[0],patchRows=fixtures.filter(f=>f.uni===patchUniverse),filteredPatchProfiles=patchProfiles.filter(p=>(p.name+' '+p.manufacturer+' '+p.category).toLowerCase().includes(patchSearch.toLowerCase()));
 const dmxBuild=useMemo(()=>buildDmxUniverses(fixtures,customProfiles,{requireOperatorConfirmation:true}),[fixtures,customProfiles]);
 const dmxPreview=useMemo(()=>applyGrandMaster(dmxBuild.universes,master),[dmxBuild,master]);
 const dmxWarnings=dmxBuild.warnings;
 useEffect(()=>{dmxPreviewRef.current=dmxPreview},[dmxPreview]);
 const showSnapshot=()=>createShowSnapshot({fixtures,scenes,fixtureGroups:customFixtureGroups,cues,cueTracks,attributePresets,midiBindings,oscBindings,buskPresets,buskManualColumns,customProfiles,phasers,layouts:{stage:{width:stageWidth,depth:stageDepth,elements:stageElements}},output:{protocol:outputProtocol,enabled:false,interface:outputInterface,ip:outputIp,mode:outputMode,delay:outputDelay,rows:outputRows}});
 const saveShowNow=()=>{const result=saveShowToBrowser(showSnapshot());setCmdHistory(result.ok?'Show saved locally · '+new Date(result.savedAt).toLocaleTimeString():`Save failed · ${result.error}`)};
 const exportShowNow=()=>{try{exportShowFile(showSnapshot());setCmdHistory('Show exported · LUMEN JSON')}catch(error){setCmdHistory('Export failed · '+error.message)}};
 const importShowNow=()=>{const picker=document.createElement('input');picker.type='file';picker.accept='.json,.lumen.json,application/json';picker.onchange=async()=>{const file=picker.files?.[0];if(!file)return;const result=await importShowFile(file);if(!result.ok){setCmdHistory('Import rejected · '+result.errors.join(' / '));return}const show=result.snapshot;setFixtures(show.fixtures);setScenes(show.scenes);setCustomFixtureGroups(show.fixtureGroups||[...new Set((show.fixtures||[]).map(f=>f.group).filter(Boolean))]);setCues(show.cues||initialCues);setCueTracks(Math.max(1,Number(show.cueTracks)||1,Math.max(0,...(show.cues||[]).map(cue=>Number(cue.track||0)+1))));setAttributePresets(show.attributePresets||[]);setMidiBindings(show.midiBindings||[]);setOscBindings(show.oscBindings||[]);setSelectedAttributePreset(null);setCustomProfiles((show.customProfiles||[]).map(profile=>({...profile,verified:false})));setPhasers(show.phasers||[]);setBuskPresets(show.buskPresets||[]);setBuskManualColumns(show.buskManualColumns||[]);const stage=show.layouts?.stage||{};setStageWidth(Number(stage.width)||12);setStageDepth(Number(stage.depth)||8);setStageElements(Array.isArray(stage.elements)?stage.elements:[{id:'truss-upstage',type:'TRUSS',name:'UPSTAGE TRUSS',x:50,y:18,length:76,angle:0},{id:'truss-front',type:'TRUSS',name:'FRONT TRUSS',x:50,y:78,length:76,angle:0}]);setSelectedStageElement(null);const out=show.output||{},protocol=out.protocol==='sACN'?'sACN':'ART-NET',allowedModes=protocol==='ART-NET'?['Unicast','Broadcast']:['Unicast','Multicast'],fallbackMode=protocol==='ART-NET'?'Unicast':'Multicast',mode=allowedModes.includes(out.mode)?out.mode:fallbackMode;setOutputProtocol(protocol);setOutputEnabled(false);setOutputArmed(false);setOutputBlackout(false);if(out.interface)setOutputInterface(out.interface);setOutputIp('OS ROUTED');setOutputMode(mode);setOutputDelay([0,5,10,20,30].includes(Number(out.delay))?Number(out.delay):0);if(out.rows)setOutputRows(out.rows.map(row=>({...row,mode:allowedModes.includes(row.mode)?row.mode:mode})));setSelected([]);setCmdHistory('Show imported · '+file.name)};picker.click()};
 useEffect(()=>{const unsubscribe=bridgeRef.current.subscribe(event=>{if(event.connected===false){setBridgeConnected(false);setOutputArmed(false);setOutputBlackout(false);setOutputEnabled(false);setBridgeStatus('BRIDGE DISCONNECTED')}if(event.connected===true)setBridgeConnected(true);const message=event.message;if(message&&typeof message==='object'){if(message.type==='artnet-discovery'){setRdmStatus(message.message||'Art-Net node discovery request sent')}if(message.type==='artnet-node'){setArtNetNodes(current=>{const key=message.ip+':'+message.bindIndex;return [...current.filter(node=>node.key!==key),{...message,key}]})}if(message.type==='rdm-discovery'){setRdmStatus(message.message||'RDM discovery request sent')}if(message.type==='rdm-tod'){setRdmStatus(message.response===255?'Gateway reports RDM discovery incomplete':'RDM table received · '+message.total+' device(s)');setRdmDevices(current=>{const map=new Map(current.map(device=>[device.key,device]));for(const uid of message.uids||[]){const key=message.source+':'+message.universe+':'+message.port+':'+uid;map.set(key,{key,uid,source:message.source,universe:message.universe,port:message.port,bindIndex:message.bindIndex,rdmVersion:message.rdmVersion})}return [...map.values()]})}if(message.type==='osc'){setOscLastMessage(message.address+' · '+(message.args||[]).join(', ')+' · '+message.source);const binding=matchOscBinding(oscBindingsRef.current,message);if(binding){const command=binding.command.replaceAll('{value}',String(message.args?.[0]??''));midiCommandRef.current(command)}}if(message.type==='connected')setBridgeStatus('BRIDGE READY');if(message.type==='usb-devices'){setOutputUsbDevices(message.devices||[]);if(message.matchedSerial)setOutputUsbPort(message.matchedSerial);else if((message.devices||[]).length===1)setOutputUsbPort(message.devices[0].port);setBridgeStatus(message.ok?(message.devices?.length?('USB PORTS FOUND · '+message.devices.map(item=>item.port).join(', ')):'NO SERIAL PORTS FOUND'):'USB SCAN FAILED · '+(message.message||'Unknown error'))}if(message.type==='armed'){setOutputArmed(message.ok===true);setOutputBlackout(false);setOutputEnabled(message.ok===true);setBridgeStatus(message.ok?(message.protocol==='DMX-USB'?'USB SERIAL OPEN · '+message.port+' · '+message.framing+' · DMX SIGNAL UNVERIFIED':'OUTPUT ARMED'):message.disarmed?'OUTPUT DISARMED':(message.errors||['ARM FAILED']).join(' · '))}if(message.type==='blackout'){setOutputBlackout(true);setBridgeStatus('BLACKOUT ACTIVE')}if(message.type==='watchdog'){setBridgeStatus('WATCHDOG · '+message.message+' · U'+message.universe)}if(message.type==='resumed'){setOutputBlackout(false);setBridgeStatus('OUTPUT RESUMED')}if(message.type==='error'){setBridgeStatus('OUTPUT ERROR · '+message.message);setOutputArmed(false);setOutputEnabled(false);try{bridgeRef.current.disarm()}catch{}}}});return()=>{unsubscribe();bridgeRef.current.close()}},[]);
 const connectOutputBridge=async()=>{try{await bridgeRef.current.connect(bridgeToken);setBridgeConnected(true);setBridgeStatus('BRIDGE READY')}catch(error){setBridgeConnected(false);setBridgeStatus(error.message);setCmdHistory(error.message)}};
 useEffect(()=>{if(!bridgeToken)return;bridgeRef.current.connect(bridgeToken).then(()=>{setBridgeConnected(true);setBridgeStatus('BRIDGE READY · LOCAL LUMEN SESSION')}).catch(error=>{setBridgeStatus('LOCAL AGENT · '+error.message)})},[]);
 const disconnectOutputBridge=()=>{try{if(bridgeConnected)bridgeRef.current.disarm()}catch{}bridgeRef.current.close();setOutputArmed(false);setOutputBlackout(false);setOutputEnabled(false);setBridgeConnected(false);setBridgeStatus('BRIDGE DISCONNECTED')};
 const changeOutputProtocol=protocol=>{const mode=protocol==='ART-NET'||protocol==='DMX-USB'?'Unicast':'Multicast';setOutputProtocol(protocol);setOutputMode(mode);setOutputRows(rows=>{const firstEnabled=rows.find(row=>row.enabled)?.id??rows[0]?.id;return rows.map(row=>({...row,mode,enabled:protocol==='DMX-USB'?row.id===firstEnabled:row.enabled}))})};
 const changeOutputMode=mode=>{setOutputMode(mode);setOutputRows(rows=>rows.map(row=>({...row,mode})))};
 const armPhysicalOutput=()=>{const routes=outputRows.filter(row=>row.enabled).map(row=>({universe:Number(row.universe),enabled:true,mode:row.mode,destination:row.destination}));const config={protocol:outputProtocol,routes};if(outputProtocol==='DMX-USB'){if(!/^COM[0-9]{1,3}$/i.test(outputUsbPort.trim())){setBridgeStatus('Enter the FT232R COM port, e.g. COM3');return}if(routes.length!==1){setBridgeStatus('Open TX is a single-universe output. Enable exactly one universe for this USB adapter.');return}}else{const validation=validateOutputConfig(config);if(!validation.valid){setBridgeStatus(validation.errors.join(' · '));return}}if(dmxWarnings.length){setBridgeStatus('ARM BLOCKED · '+dmxWarnings.slice(0,3).join(' · '));return}const routedUniverses=new Set(routes.map(route=>route.universe));const missingRoutes=outputProtocol==='DMX-USB'?[]:dmxPreview.filter(universe=>universe.patched>0&&!routedUniverses.has(universe.universe)).map(universe=>'U'+universe.universe);if(missingRoutes.length){setBridgeStatus('ARM BLOCKED · add output routes for '+missingRoutes.join(', '));return}if(!bridgeConnected){setBridgeStatus('Connect the local bridge first');return}if(!window.confirm('ARM REAL DMX OUTPUT? This will transmit to the configured lighting network. Confirm that the universes, destinations and fixture patch are correct.'))return;try{bridgeRef.current.arm(outputProtocol==='DMX-USB'?{protocol:'DMX-USB',port:outputUsbPort.trim().toUpperCase(),universe:routes[0].universe}:config,true);setBridgeStatus(outputProtocol==='DMX-USB'?'OPEN TX DEVICE OPEN REQUEST SENT':'ARM REQUEST SENT')}catch(error){setBridgeStatus(error.message)}};
 const blackoutOutput=()=>{try{if(bridgeConnected)bridgeRef.current.blackout();setOutputBlackout(true);setBridgeStatus('BLACKOUT REQUESTED')}catch(error){setBridgeStatus(error.message)}};
 const resumePhysicalOutput=()=>{try{if(!bridgeConnected||!outputArmed)return;bridgeRef.current.resume();setBridgeStatus('RESUME REQUESTED')}catch(error){setBridgeStatus(error.message)}};
 const disarmPhysicalOutput=()=>{try{if(bridgeConnected)bridgeRef.current.disarm()}catch(error){setBridgeStatus(error.message)}setOutputArmed(false);setOutputBlackout(false);setOutputEnabled(false);setBridgeStatus('OUTPUT DISARMED')};
 useEffect(()=>{if(!outputArmed||!bridgeConnected||outputBlackout)return;let timer;const delayed=new Set();try{if(!sacnCidRef.current&&globalThis.crypto?.getRandomValues){sacnCidRef.current=crypto.getRandomValues(new Uint8Array(16))}timer=setInterval(()=>{try{for(const route of outputRows.filter(row=>row.enabled)){const universe=Number(route.universe);const data=dmxPreviewRef.current.find(item=>item.universe===universe)?.slots||new Uint8Array(512);const sequence=((outputSequenceRef.current.get(universe)||0)+1)&255;outputSequenceRef.current.set(universe,sequence);const packet=outputProtocol==='DMX-USB'?data:outputProtocol==='ART-NET'?buildArtDmxPacket({universe,slots:data,sequence}):buildSacnDataPacket({universe,slots:data,cid:sacnCidRef.current,sourceName:'LUMEN',sequence});if(outputDelay>0){const task=setTimeout(()=>{delayed.delete(task);if(bridgeRef.current.connected)bridgeRef.current.send(packet)},outputDelay);delayed.add(task)}else bridgeRef.current.send(packet)}}catch(error){setBridgeStatus('TRANSMISSION STOPPED · '+error.message);setOutputArmed(false);setOutputEnabled(false);try{bridgeRef.current.disarm()}catch{}}},25)}catch(error){setBridgeStatus(error.message);setOutputArmed(false)}return()=>{clearInterval(timer);for(const task of delayed)clearTimeout(task)}},[outputArmed,outputBlackout,bridgeConnected,outputRows,outputProtocol,outputDelay]);
 useEffect(()=>{const timer=setTimeout(()=>saveShowToBrowser(showSnapshot()),300);return()=>clearTimeout(timer)},[fixtures,scenes,cues,cueTracks,attributePresets,midiBindings,oscBindings,buskPresets,buskManualColumns,customProfiles,phasers,outputProtocol,outputEnabled,outputInterface,outputIp,outputMode,outputDelay,outputRows,stageWidth,stageDepth,stageElements]);
 useEffect(()=>{if(!phaserRunning)return;const phaser=phasers.find(item=>item.id===activePhaser);if(!phaser){setPhaserRunning(false);return}let frame,last=0;const tick=now=>{if(now-last>=33){setFixtures(fs=>{const changed=applyPhaser(fs.filter(f=>selected.includes(f.id)),phaser,phaserStartedAt,Date.now());const byId=new Map(changed.map(f=>[f.id,f]));return fs.map(f=>byId.get(f.id)||f)});last=now}frame=requestAnimationFrame(tick)};frame=requestAnimationFrame(tick);return()=>cancelAnimationFrame(frame)},[phaserRunning,activePhaser,phaserStartedAt,selected.join(',')]);
 useEffect(()=>{const onKey=e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s'){e.preventDefault();saveShowNow()}else if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();undoLast()}else if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='y'){e.preventDefault();redoLast()}};window.addEventListener('keydown',onKey);return()=>window.removeEventListener('keydown',onKey)},[fixtures,scenes,cues,buskPresets,buskManualColumns,outputProtocol,outputEnabled,outputInterface,outputIp,outputMode,outputRows]);
 const patchFootprint=f=>getProfile(f.profileId,customProfiles)?.channels||0;
 const patchConflict=(u,a,ch,ignore=[])=>fixtures.some(f=>f.uni===u&&!ignore.includes(f.id)&&(!patchFootprint(f)?a===f.addr:(a<=f.addr+patchFootprint(f)-1&&a+ch-1>=f.addr)));
 const assignFixtureProfile=(fixtureId,profileId)=>{const fixture=fixtures.find(f=>f.id===fixtureId);if(!fixture)return;const profile=getProfile(profileId,customProfiles);if(!profileId){setFixtures(list=>list.map(f=>f.id===fixtureId?{...f,profileId:undefined,needsPersonality:true}:f));setCmdHistory('Fixture personality unassigned · '+fixture.name);return}if(!profile){setCmdHistory('Personality assignment rejected · profile missing');return}if(!window.confirm('Confirm the exact '+profile.name+' / '+profile.mode+' channel map for '+fixture.name+'. Check the fixture manual and operating mode before enabling physical DMX.'))return;if(fixture.addr+profile.channels-1>512){setCmdHistory('Personality assignment rejected · footprint crosses universe boundary');return}const conflict=fixtures.some(other=>other.id!==fixtureId&&other.uni===fixture.uni&&(!patchFootprint(other)?other.addr>=fixture.addr&&other.addr<=fixture.addr+profile.channels-1:(fixture.addr<=other.addr+patchFootprint(other)-1&&fixture.addr+profile.channels-1>=other.addr)));if(conflict){setCmdHistory('Personality assignment rejected · address footprint overlaps another fixture');return}setFixtures(list=>list.map(f=>f.id===fixtureId?{...f,profileId:profile.id,type:profile.name,needsPersonality:false,personalityConfirmed:true}:f));setCmdHistory('Personality assigned · '+profile.name+' / '+profile.mode)};
 const patchMove=(fixtureId,universe,address)=>{const fixture=fixtures.find(f=>f.id===fixtureId);if(!fixture)return false;if(Number(universe)===fixture.uni&&Number(address)===fixture.addr)return true;const footprint=patchFootprint(fixture);if(!footprint){setCmdHistory('Readdress rejected · assign a fixture personality first');return false}if(!Number.isInteger(universe)||universe<1||universe>63999||!Number.isInteger(address)||address<1||address+footprint-1>512){setCmdHistory('Readdress rejected · invalid universe or address range');return false}if(fixtures.some(other=>other.id!==fixtureId&&other.uni===universe&&!patchFootprint(other))){setCmdHistory('Readdress rejected · assign personalities to fixtures in the destination universe first');return false}const conflict=fixtures.some(other=>{if(other.id===fixtureId||other.uni!==universe)return false;const otherFootprint=patchFootprint(other);return otherFootprint>0&&address<=other.addr+otherFootprint-1&&address+footprint-1>=other.addr});if(conflict){setCmdHistory('Readdress rejected · DMX footprint overlaps another fixture');return false}setFixtures(list=>list.map(f=>f.id===fixtureId?{...f,uni:universe,addr:address}:f));setPatchUniverse(universe);setCmdHistory('Fixture '+fixture.name+' moved to U'+universe+' / '+String(address).padStart(3,'0'));return true};
 const patchAdd=(opts={})=>{const profile=opts.profile||selectedPatchProfile,count=Math.max(1,Math.min(24,Number(opts.quantity??patchQuantity)||1)),ch=profile.channels,start=Number(opts.address??patchAddress),universe=Number(opts.universe??patchUniverse),fixtureGroup=opts.group||patchGroup;if(!Number.isInteger(ch)||ch<1||ch>512){setCmdHistory('Patch rejected · invalid profile footprint');return false}if(profile.id.startsWith('custom-')&&!customProfiles.some(p=>p.id===profile.id)){setCmdHistory('Patch rejected · custom profile is not stored');return false}if(fixtures.some(f=>f.uni===universe&&(f.multiBreak||!patchFootprint(f)))){setCmdHistory('Patch rejected · assign known personalities to existing fixtures in this universe first');return false}if(!Number.isInteger(start)||start<1||start+(count-1)*ch+ch-1>512){setCmdHistory('Patch rejected · address range exceeds universe');return false}const additions=[];for(let i=0;i<count;i++){const addr=start+i*ch;if(patchConflict(universe,addr,ch)||additions.some(f=>addr<=f.addr+ch-1&&addr+ch-1>=f.addr)){setCmdHistory('Patch rejected · DMX address conflict');return false}const id=Math.max(0,...fixtures.map(f=>f.id),...additions.map(f=>f.id))+1;additions.push({id,name:profile.name.toUpperCase().replace(/[^A-Z0-9]+/g,' ').trim()+' '+String(fixtures.length+additions.length+1).padStart(2,'0'),type:profile.name,profileId:getProfile(profile.id,customProfiles)?.id||undefined,personalityConfirmed:true,group:fixtureGroup,uni:universe,addr,dim:0,pan:128,tilt:128,color:hslHex(((id-1)*30)%360,86,60),gobo:'Open',beam:profile.category})}setFixtures(fs=>[...fs,...additions]);setPatchSelected(additions.map(f=>f.id));setPatchAddress(start+count*ch<=512?start+count*ch:1);setCmdHistory(count+' fixture'+(count===1?'':'s')+' patched · U'+universe);return true};
 const patchDelete=()=>{if(!patchSelected.length)return;setFixtures(fs=>fs.filter(f=>!patchSelected.includes(f.id)));setPatchSelected([]);setCmdHistory('Removed patched fixtures')};
 const importFixtureProfile=()=>{const picker=document.createElement('input');picker.type='file';picker.accept='.json,application/json';picker.onchange=async()=>{const file=picker.files?.[0];if(!file)return;try{const raw=JSON.parse(await file.text());const manufacturer=raw.manufacturer||raw.manufacturerName||raw.manufacturerKey||(raw.availableChannels?window.prompt('Fixture manufacturer name (verify before output)', ''):'Custom');const imported=raw.availableChannels&&Array.isArray(raw.modes)?convertOflFixtureToProfiles(raw,{manufacturer:manufacturer||'Custom',manufacturerKey:raw.manufacturerKey,fixtureKey:raw.fixtureKey||file.name.replace(/\.json$/i,''),oflUrl:raw.oflURL}):[normalizeProfile(raw)];const existing=new Set([...GENERIC_PROFILES,...LOCAL_SHOW_PROFILES,...customProfiles].map(p=>p.id));if(imported.some(profile=>existing.has(profile.id))){setCmdHistory('Profile import rejected · one or more mode IDs already exist');return}setCustomProfiles(list=>[...list,...imported]);setPatchProfile(imported[0].id);setPatchMode(imported[0].mode);setProfileJsonDraft(JSON.stringify(imported[0],null,2));setProfileEditorOpen(true);setCmdHistory('Fixture personality imported · '+imported.length+' mode'+(imported.length===1?'':'s')+' · assign in Patch table')}catch(error){setCmdHistory('Profile import rejected · '+error.message)}};picker.click()};
 const saveProfileJsonDraft=()=>{try{const raw=JSON.parse(profileJsonDraft);const normalized=normalizeProfile(raw);const profile={...normalized,id:String(normalized.id).startsWith('custom-')?normalized.id:'custom-'+normalized.id,verified:false};const errors=validateProfile(profile);if(errors.length)throw new Error(errors.join(' · '));if([...GENERIC_PROFILES,...LOCAL_SHOW_PROFILES].some(item=>item.id===profile.id))throw new Error('Profile ID conflicts with a built-in personality');setCustomProfiles(list=>list.some(item=>item.id===profile.id)?list.map(item=>item.id===profile.id?profile:item):[...list,profile]);setPatchProfile(profile.id);setPatchMode(profile.mode);setProfileJsonDraft(JSON.stringify(profile,null,2));setCmdHistory('Custom fixture profile saved · '+profile.name+' · unverified until manufacturer map is checked')}catch(error){setCmdHistory('Profile editor rejected · '+error.message)}};
 const exportProfileJson=()=>{const profile=[...GENERIC_PROFILES,...LOCAL_SHOW_PROFILES,...customProfiles].find(item=>item.id===patchProfile);if(!profile){setCmdHistory('Select a fixture profile first');return}const blob=new Blob([JSON.stringify(profile,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),anchor=document.createElement('a');anchor.href=url;anchor.download=(profile.id||'fixture-profile')+'.json';document.body.appendChild(anchor);anchor.click();anchor.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);setCmdHistory('Fixture profile JSON exported')};
 const exportMvrPatch=()=>{try{exportMvrFile(fixtures,'LUMEN-patch.mvr');setCmdHistory('MVR patch exported · fixture addresses and groups · GDTF personalities not embedded')}catch(error){setCmdHistory('MVR export failed · '+error.message)}};
 const importMvrPatch=()=>{const picker=document.createElement('input');picker.type='file';picker.accept='.mvr,application/zip';picker.onchange=async()=>{const file=picker.files?.[0];if(!file)return;try{const result=await importMvrFile(file);const offset=Math.max(0,...fixtures.map(f=>Number(f.id)||0));const additions=result.fixtures.map((fixture,index)=>({...fixture,id:offset+index+1}));const importedPoints=additions.flatMap(fixture=>(fixture.multiBreak?fixture.mvrAddresses:[{universe:fixture.uni,address:fixture.addr}]).map(point=>({fixture,universe:Number(point.universe??fixture.uni),address:Number(point.address??fixture.addr),break:Number(point.break||0)})));const seenPoints=new Set();let conflictCount=0;for(const point of importedPoints){const key=point.break+':'+point.universe+':'+point.address;if(seenPoints.has(key)){conflictCount++;continue}seenPoints.add(key);if(fixtures.some(current=>current.uni===point.universe&&(current.addr===point.address||(patchFootprint(current)>0&&point.address>=current.addr&&point.address<current.addr+patchFootprint(current)))))conflictCount++}if(conflictCount){setCmdHistory('MVR import rejected · '+conflictCount+' address conflict(s)');return}setFixtures(current=>[...current,...additions]);setPatchSelected(additions.map(f=>f.id));setPatchUniverse(additions[0]?.uni||patchUniverse);setCmdHistory('MVR patch imported · '+additions.length+' fixtures · unassigned until personalities are mapped')}catch(error){setCmdHistory('MVR import failed · '+error.message)}};picker.click()};
 const createDimmerPhaser=()=>{const phaser=createPhaser({name:phaserAttribute.toUpperCase()+' '+phaserWaveform.toUpperCase(),attribute:phaserAttribute,low:phaserLow,high:phaserHigh,rate:phaserRate,phase:phaserPhase,spread:phaserSpread,waveform:phaserWaveform,steps:phaserSteps});setPhasers(list=>[...list,phaser]);setActivePhaser(phaser.id);setCmdHistory('Phaser created · '+phaser.name)};
 const togglePhaser=()=>{if(phaserRunning){setPhaserRunning(false);setCmdHistory('Phaser stopped · values held');return}if(!phasers.some(item=>item.id===activePhaser)||!selected.length){setCmdHistory('Select fixtures and a phaser first');return}setFixtureUndo(stack=>[...stack,fixtures].slice(-40));setFixtureRedo([]);setPhaserStartedAt(Date.now());setPhaserRunning(true);setCmdHistory('Phaser running · '+selected.length+' fixtures')};
 const poolKeys=attribute==='Color'?['color']:attribute==='Position'?['pan','tilt']:attribute==='Gobo'?['gobo']:attribute==='Beam'?['beam','zoom','focus','strobe','shutter','prism']:['dim'];
 const storeAttributePreset=()=>{const first=fixtures.find(f=>selected.includes(f.id));if(!first){setCmdHistory('Select fixtures before storing a preset');return}const values=Object.fromEntries(poolKeys.filter(key=>first[key]!==undefined).map(key=>[key,first[key]]));if(!Object.keys(values).length){setCmdHistory('No values available for this preset');return}const id=Math.max(0,...attributePresets.map(p=>Number(p.id)||0))+1,preset={id,name:attribute.toUpperCase()+' '+String(attributePresets.filter(p=>p.attribute===attribute).length+1).padStart(2,'0'),attribute,values};setAttributePresets(list=>[...list,preset]);setSelectedAttributePreset(id);setCmdHistory('Stored '+attribute+' preset')};
 const updateAttributePreset=()=>{const first=fixtures.find(f=>selected.includes(f.id)),preset=attributePresets.find(p=>p.id===selectedAttributePreset);if(!first||!preset||preset.attribute!==attribute){setCmdHistory('Select a stored preset from this attribute and fixtures first');return}const values=Object.fromEntries(poolKeys.filter(key=>first[key]!==undefined).map(key=>[key,first[key]]));setAttributePresets(list=>list.map(p=>p.id===preset.id?{...p,values}:p));setCmdHistory('Updated '+preset.name)};
 const deleteAttributePreset=()=>{if(!selectedAttributePreset)return;setAttributePresets(list=>list.filter(p=>p.id!==selectedAttributePreset));setSelectedAttributePreset(null);setCmdHistory('Preset deleted')};
 const applyPoolPreset=p=>{if(!selected.length){setCmdHistory('Select fixtures before recalling a preset');return}if(p.values){setSelectedAttributePreset(p.id);setFixtures(fs=>fs.map(f=>selected.includes(f.id)?{...f,...p.values}:f));setProgrammer(pr=>Object.entries(p.values).reduce((state,[key,value])=>setProgrammerValue(state,selected,key,value),pr));setCmdHistory('Preset recalled · '+p.name);return}setSelectedAttributePreset(null);if(attribute==='Color'){applyColor(p);return}if(attribute==='Position'){const values=p.values||({DOWNSTAGE:{pan:128,tilt:200},UPSTAGE:{pan:128,tilt:50},AUDIENCE:{pan:128,tilt:30},CENTER:{pan:128,tilt:128},'STAGE L':{pan:64,tilt:128},'STAGE R':{pan:192,tilt:128}}[p.n]||{});for(const [key,value] of Object.entries(values))update(key,value);return}if(attribute==='Gobo')update('gobo',p.n==='OPEN'?'Open':p.n);else if(attribute==='Beam'){if(p.n==='NARROW')update('zoom',0);else if(p.n==='WIDE')update('zoom',255);else if(p.n==='PRISM')update('prism','Insert');else if(p.n==='PRISM OUT')update('prism','Open');else if(p.n==='STROBE')update('shutter','Strobe');else update('shutter','Open')}};
 const fixtureGroups=[...new Set([...fixtures.map(f=>f.group).filter(Boolean),...customFixtureGroups])].sort(); const groups=['All Fixtures',...fixtureGroups];
 const visible=useMemo(()=>fixtures.filter(f=>(group==='All Fixtures'||f.group===group)&&(`${f.name} ${f.type} ${f.group}`.toLowerCase().includes(filter.toLowerCase()))),[fixtures,group,filter]);
 const chosen=fixtures.filter(f=>selected.includes(f.id));
 const fixturePageCount=Math.max(10,Math.ceil(visible.length/24));
 const scenePageCount=Math.max(10,Math.ceil(scenes.length/24));
 const pageFixtures=visible.slice(fixturePage*24,(fixturePage+1)*24);
 const pageScenes=scenes.slice(scenePage*24,(scenePage+1)*24);
 const update=(key,val)=>{setFixtureUndo(stack=>[...stack,fixtures].slice(-40));setFixtureRedo([]);setProgrammer(p=>setProgrammerValue(p,selected,key,val));setFixtures(fs=>fs.map(f=>selected.includes(f.id)?{...f,[key]:val}:f))};
 const undoLast=()=>{if(!fixtureUndo.length)return false;setFixtureRedo(stack=>[...stack,fixtures].slice(-40));setFixtures(fixtureUndo[fixtureUndo.length-1]);setFixtureUndo(stack=>stack.slice(0,-1));setProgrammer(createProgrammer());return true};
 const redoLast=()=>{if(!fixtureRedo.length)return false;setFixtureUndo(stack=>[...stack,fixtures].slice(-40));setFixtures(fixtureRedo[fixtureRedo.length-1]);setFixtureRedo(stack=>stack.slice(0,-1));setProgrammer(createProgrammer());return true};
 const chooseGroup=g=>{setGroup(g);setFixturePage(0);setSelected(g==='All Fixtures'?fixtures.map(f=>f.id):fixtures.filter(f=>f.group===g).map(f=>f.id));};
 const toggle=id=>setSelected(s=>s.includes(id)?s.filter(x=>x!==id):[...s,id]);
 const applyColor=p=>{setActivePalette(p.n);update('color',p.c)};
 const pickWheel=e=>{const r=e.currentTarget.getBoundingClientRect(),x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2;const hue=(Math.atan2(y,x)*180/Math.PI+360)%360;const sat=Math.min(100,Math.sqrt(x*x+y*y)/(r.width/2)*100);const c=hslHex(hue,sat,50);setActivePalette('CUSTOM');update('color',c)};
 const recallScene=sc=>{setActiveScene(sc.id);const targets=new Set((sc.fixtureIds?.length?sc.fixtureIds:selected).map(String));setFixtures(fs=>fs.map(f=>{if(!targets.has(String(f.id)))return f;const stored=sc.fixtureValues?.[String(f.id)];return stored?{...f,...stored}:{...f,color:sc.color,dim:sc.dim}}));setActivePalette(sc.name)};
 const storeScene=()=>{const id=Math.max(0,...scenes.map(x=>x.id))+1;const fixtureValues=Object.fromEntries(fixtures.filter(f=>selected.includes(f.id)).map(f=>[String(f.id),{dim:f.dim,pan:f.pan,tilt:f.tilt,color:f.color,gobo:f.gobo,beam:f.beam,zoom:f.zoom,focus:f.focus}]));const first=fixtures.find(f=>selected.includes(f.id));const scene={id,name:`SCENE ${String(id).padStart(2,'0')}`,color:first?.color||'#ffffff',dim:first?.dim??100,fixtureValues,fixtureIds:selected.slice()};setScenes(a=>[...a,scene]);setActiveScene(id);setCmdHistory(`Stored scene ${id} · ${Object.keys(fixtureValues).length} fixtures`)};
 const updateScene=(id,patch)=>setScenes(items=>items.map(scene=>scene.id===id?{...scene,...patch}:scene));
 const renameScene=id=>{const scene=scenes.find(item=>item.id===id);if(!scene)return;const name=window.prompt('Rename scene',scene.name);if(name&&name.trim())updateScene(id,{name:name.trim()})};
 const duplicateScene=id=>{const source=scenes.find(item=>item.id===id);if(!source)return;const nextId=Math.max(0,...scenes.map(item=>Number(item.id)||0))+1;setScenes(items=>[...items,{...source,id:nextId,name:source.name+' COPY',fixtureIds:[...(source.fixtureIds||[])],fixtureValues:{...(source.fixtureValues||{})}}]);setActiveScene(nextId)};
 const copyScene=id=>{const source=scenes.find(item=>item.id===id);if(source)setSceneClipboard({...source,fixtureIds:[...(source.fixtureIds||[])],fixtureValues:{...(source.fixtureValues||{})}})};
 const pasteSceneToTimeline=()=>{if(!sceneClipboard){setCmdHistory('Copy a scene first');return}const id=Math.max(0,...cues.map(cue=>Number(cue.n)||0))+1;const cue={n:String(id).padStart(2,'0'),name:sceneClipboard.name,time:'1.0s',duration:2,state:'READY',fixtureValues:{...(sceneClipboard.fixtureValues||{})},sceneId:sceneClipboard.id,fadeIn:1,fadeOut:1,delay:0,flashMode:'HTP',priority:'LTP',timelineStart:Math.max(0,Number(cuePlayhead)||0),track:0};setCues(items=>[...items,cue]);setActiveExec(cues.length);setCmdHistory('Pasted scene into show timeline')};
 const createFixtureGroup=()=>{const name=window.prompt('New fixture group name');if(!name||!name.trim())return;const clean=name.trim();if(groups.some(item=>item.toLowerCase()===clean.toLowerCase()))return;setCustomFixtureGroups(items=>[...items,clean]);setGroup(clean);setSelected([])};
 const renameFixtureGroup=name=>{if(!name||name==='All Fixtures')return;const next=window.prompt('Rename fixture group',name);if(!next||!next.trim())return;const clean=next.trim();if(groups.some(item=>item.toLowerCase()===clean.toLowerCase()))return;setFixtures(items=>items.map(f=>f.group===name?{...f,group:clean}:f));setCustomFixtureGroups(items=>[...items.filter(item=>item!==name),clean]);setGroup(clean)};
 const deleteFixtureGroup=name=>{if(!name||name==='All Fixtures'||!window.confirm('Delete group '+name+'? Its fixtures will move to Unassigned.'))return;setFixtures(items=>items.map(f=>f.group===name?{...f,group:'Unassigned'}:f));setCustomFixtureGroups(items=>items.filter(item=>item!==name));setGroup('All Fixtures')};
 const animateCueValues=(values,seconds=0,key='global')=>{const running=cueAnimationRef.current.get(key);if(running)cancelAnimationFrame(running);const from=Object.fromEntries(fixtures.map(f=>[String(f.id),f]));const started=Date.now(),duration=Math.max(0,Number(seconds)||0)*1000;const tick=()=>{const progress=duration===0?1:Math.min(1,(Date.now()-started)/duration);setFixtures(current=>current.map(f=>{const target=values[String(f.id)];if(!target)return f;const origin=from[String(f.id)]||f,next={...f};for(const [key,value] of Object.entries(target)){const initial=origin[key];if(typeof initial==='number'&&typeof value==='number')next[key]=initial+(value-initial)*progress;else if(key==='color'&&/^#[0-9a-f]{6}$/i.test(String(initial))&&/^#[0-9a-f]{6}$/i.test(String(value))){const a=[1,3,5].map(i=>parseInt(initial.slice(i,i+2),16)),b=[1,3,5].map(i=>parseInt(value.slice(i,i+2),16));next[key]='#'+a.map((v,j)=>Math.round(v+(b[j]-v)*progress).toString(16).padStart(2,'0')).join('')}else if(progress>=1)next[key]=value}return next}));if(progress<1)cueAnimationRef.current.set(key,requestAnimationFrame(tick));else cueAnimationRef.current.delete(key)};tick()};
 const changePlaybackMaster=value=>{const next=Math.max(0,Math.min(100,Number(value)||0));setPlaybackMaster(next);const cue=cues[activeExec];if(!cue)return;let values=trackCueSnapshots(cues)[activeExec]?.trackedValues||cue.fixtureValues;if(cue.track===false&&cueStackBaseRef.current)values=Object.fromEntries(Object.entries(cueStackBaseRef.current).map(([id,attrs])=>[id,{...attrs,...(cue.fixtureValues[String(id)]||{})}]));if(!values){const scene=cue?.sceneId?scenes.find(item=>item.id===cue.sceneId):scenes[activeExec];if(scene){const ids=new Set((scene.fixtureIds?.length?scene.fixtureIds:selected).map(String));values=Object.fromEntries(fixtures.filter(f=>ids.has(String(f.id))).map(f=>[String(f.id),scene.fixtureValues?.[String(f.id)]||{color:scene.color,dim:scene.dim}]))}}if(!values)return;const mastered=Object.fromEntries(Object.entries(values).map(([id,attrs])=>[id,{...attrs,...(attrs.dim===undefined?{}:{dim:Number(attrs.dim)*next/100})}]));animateCueValues(mastered,0,cue.n)};
 const releaseActiveCue=()=>{const cue=cues[activeExec];if(!cue)return;const pending=cueDelayTimerRef.current.get(cue.n);if(pending){clearTimeout(pending);cueDelayTimerRef.current.delete(cue.n)}const base=cueBaseRef.current[cue.n];if(base)animateCueValues(base,cue.fadeOut??1,cue.n);if(!cues.some((item,index)=>index!==activeExec&&item.state==='PLAYING'))cueStackBaseRef.current=null;setCues(list=>list.map((item,index)=>index===activeExec?{...item,state:'READY'}:item));setCmdHistory('Cue released · '+(cue.name||cue.n))};
 const playCue=(i,momentary=false)=>{if(!cues.length)return;const index=(i+cues.length)%cues.length;setActiveExec(index);setCues(cs=>cs.map((c,j)=>j===index?{...c,state:'PLAYING'}:c));const cue=cues[index];const pending=cueDelayTimerRef.current.get(cue.n);if(pending){clearTimeout(pending);cueDelayTimerRef.current.delete(cue.n)}const execute=()=>{if(cue?.fixtureValues){if(!cueStackBaseRef.current)cueStackBaseRef.current=Object.fromEntries(fixtures.map(f=>[String(f.id),{dim:f.dim,pan:f.pan,tilt:f.tilt,color:f.color,gobo:f.gobo,beam:f.beam,zoom:f.zoom,focus:f.focus,shutter:f.shutter,strobe:f.strobe}]));const tracked=trackCueSnapshots(cues)[index];let values=tracked?.trackedValues||cue.fixtureValues;if(cue.track===false)values=Object.fromEntries(Object.entries(cueStackBaseRef.current).map(([id,attrs])=>[id,{...attrs,...(cue.fixtureValues[String(id)]||{})}]));cueBaseRef.current[cue.n]=Object.fromEntries(fixtures.filter(f=>values[String(f.id)]).map(f=>[String(f.id),Object.fromEntries(Object.keys(values[String(f.id)]).map(key=>[key,f[key]]))]));const mastered=mergeCueValues(fixtures,values,{priority:cue.priority||'LTP',flashMode:cue.flashMode||'HTP',master:playbackMaster,momentary});animateCueValues(mastered,momentary?0:(cue.fadeIn??(Number.parseFloat(cue.time)||0)),cue.n);setCmdHistory('Cue '+cue.n+' · '+cue.name)}else{const targetScene=cue?.sceneId?scenes.find(scene=>scene.id===cue.sceneId):scenes[index];if(targetScene){const targets=targetScene.fixtureIds?.length?targetScene.fixtureIds:selected;const targetIds=new Set(targets.map(String));const sceneValues=Object.fromEntries(fixtures.filter(f=>targetIds.has(String(f.id))).map(f=>[String(f.id),targetScene.fixtureValues?.[String(f.id)]||{color:targetScene.color,dim:targetScene.dim}]));cueBaseRef.current[cue.n]=Object.fromEntries(fixtures.filter(f=>sceneValues[String(f.id)]).map(f=>[String(f.id),Object.fromEntries(Object.keys(sceneValues[String(f.id)]).map(key=>[key,f[key]]))]));setActiveScene(targetScene.id);setActivePalette(targetScene.name);const sceneOutput=mergeCueValues(fixtures,sceneValues,{priority:cue.priority||'LTP',flashMode:cue.flashMode||'HTP',master:playbackMaster,momentary});animateCueValues(sceneOutput,momentary?0:(cue.fadeIn??(Number.parseFloat(cue.time)||0)),cue.n)}}};const delay=momentary?0:Math.max(0,Number(cue?.delay)||0)*1000;if(delay>0){setCmdHistory('Cue '+(cue.n||index+1)+' delayed · '+delay/1000+'s');cueDelayTimerRef.current.set(cue.n,setTimeout(()=>{cueDelayTimerRef.current.delete(cue.n);execute()},delay))}else execute()};
 cueTimelinePlayCueRef.current=playCue;
 useEffect(()=>{if(!cuePlaying)return;cueTimelineLastRef.current=cuePlayhead-0.001;const timer=setInterval(()=>{const previous=cueTimelineLastRef.current,next=Math.min(cueTimelineRange,previous+.05);cues.forEach((cue,index)=>{const start=Math.max(0,Number(cue.timelineStart??index*2));if(start>previous&&start<=next)cueTimelinePlayCueRef.current(index)});cueTimelineLastRef.current=next;setCuePlayhead(next);if(next>=cueTimelineRange)setCuePlaying(false)},50);return()=>clearInterval(timer)},[cuePlaying,cueTimelineRange,cues]);
 const deleteCue=index=>{const cue=cues[index];if(!cue)return;const pending=cueDelayTimerRef.current.get(cue.n);if(pending)clearTimeout(pending);cueDelayTimerRef.current.delete(cue.n);const frame=cueAnimationRef.current.get(cue.n);if(frame)cancelAnimationFrame(frame);cueAnimationRef.current.delete(cue.n);setCues(list=>list.filter((_,i)=>i!==index));setActiveExec(current=>Math.max(0,Math.min(current>index?current-1:current,cues.length-2)));setCmdHistory('Deleted cue '+(cue.name||cue.n))};
 const storeCue=()=>{if(!selected.length){setCmdHistory('Select fixtures before storing a cue');return}const id=Math.max(0,...cues.map(cue=>Number(cue.n)||0))+1;const fixtureValues=Object.fromEntries(fixtures.filter(f=>selected.includes(f.id)).map(f=>{const programmed=programmer.values[String(f.id)];return [String(f.id),programmed&&Object.keys(programmed).length?{...programmed}:{dim:f.dim,pan:f.pan,tilt:f.tilt,color:f.color,gobo:f.gobo,beam:f.beam,zoom:f.zoom,focus:f.focus}]}));const cue={n:String(id).padStart(2,'0'),name:'CUE '+String(id).padStart(2,'0'),time:'1.0s',duration:2,state:'READY',fixtureValues,fadeIn:1,fadeOut:1,delay:0,flashMode:'HTP',priority:'LTP'};setCues(a=>[...a,cue]);setProgrammer(p=>clearProgrammer(p,selected));setCmdHistory('Stored tracked cue '+cue.n+' · '+Object.keys(fixtureValues).length+' fixtures')};
 const runCommand=(commandOverride)=>{
  const raw=String(commandOverride??command).trim();if(!raw)return;
  const parsed=parseCommand(raw);
  const done=message=>{setCmdHistory(message);setCommand('')};
  if(parsed.type==='selectFixtures'){
    const low=Math.min(parsed.from,parsed.to),high=Math.max(parsed.from,parsed.to);
    const ids=fixtures.filter(f=>f.id>=low&&f.id<=high).map(f=>f.id);
    setSelected(ids);done(`Selected ${ids.length} fixtures · ${low} thru ${high}`);return;
  }
  if(parsed.type==='selectGroup'){
    const found=groups.find(g=>g.toLowerCase()===parsed.name);
    if(!found){done('Unknown group: '+parsed.name);return}
    chooseGroup(found);done('Group '+found+' selected');return;
  }
  if(parsed.type==='setAttribute'){
    const max=parsed.attribute==='dim'?100:255;
    update(parsed.attribute,Math.max(0,Math.min(max,parsed.value)));
    done(parsed.attribute.toUpperCase()+' '+Math.max(0,Math.min(max,parsed.value))+' · '+selected.length+' fixtures');return;
  }
  if(parsed.type==='setColor'){
    const color=palette.find(item=>item.n.toLowerCase()===parsed.name);
    if(!color){done('Unknown color palette: '+parsed.name);return}
    applyColor(color);done('Color '+color.n+' · '+selected.length+' fixtures');return;
  }
  if(parsed.type==='patch'){
    const profile=patchProfiles.find(item=>item.name.toLowerCase()===parsed.profile);
    if(!profile){done('Unknown fixture profile: '+parsed.profile);return}
    const ok=patchAdd({profile,quantity:parsed.quantity,address:parsed.address,universe:parsed.universe});
    if(ok)done('Patch command · '+parsed.quantity+' × '+profile.name);else setCommand('');
    return;
  }
  if(parsed.type==='moveFixture'){
    const fixture=fixtures.find(item=>item.id===parsed.id);
    if(!fixture){done('Fixture '+parsed.id+' not found');return}
    const x=Math.max(2,Math.min(98,parsed.x)),y=Math.max(2,Math.min(98,parsed.y));
    setFixtures(items=>items.map(item=>item.id===parsed.id?{...item,x,y}:item));
    setSelected([parsed.id]);done('Moved fixture '+parsed.id+' · '+x+'% / '+y+'%');return;
  }
  if(parsed.type==='full'||parsed.type==='zero'){
    const value=parsed.type==='full'?100:0;update('dim',value);done('Dimmer '+value+' · '+selected.length+' fixtures');return;
  }
  if(parsed.type==='clearProgrammer'){setProgrammer(p=>clearProgrammer(p));done('Programmer cleared · live values held');return}
  if(parsed.type==='clearSelection'){setSelected([]);done('Selection cleared');return}
  if(parsed.type==='undo'){done(undoLast()?'Undo · programmer change reverted':'Nothing to undo');return}
  if(parsed.type==='redo'){done(redoLast()?'Redo · programmer change restored':'Nothing to redo');return}
  if(parsed.type==='blackout'){setMaster(0);done('Grand Master BLACKOUT');return}
  if(parsed.type==='release'){setProgrammer(p=>clearProgrammer(p));done('Programmer released · fixture values held');return}
  if(parsed.type==='back'||parsed.type==='go'){
    if(!cues.length){done('No cues in playback list');return}
    const next=(activeExec+(parsed.type==='go'?1:-1)+cues.length)%cues.length;
    playCue(next);done('Playback '+parsed.type.toUpperCase());return;
  }
  if(parsed.type==='layoutReset'){setFixtures(items=>items.map(f=>({...f,x:undefined,y:undefined})));done('Visualizer layout reset');return}
  if(parsed.type==='beamsOn'||parsed.type==='beamsOff'){setShowBeams(parsed.type==='beamsOn');done(parsed.type==='beamsOn'?'Beam preview enabled':'Beam preview disabled');return}
  done('Unknown command: '+raw);
 };
 midiCommandRef.current=runCommand;
 const refreshMidiInputs=access=>{const inputs=[...access.inputs.values()].map(input=>({id:input.id,name:input.name||input.manufacturer||'MIDI Input'}));setMidiInputs(inputs);setMidiInputId(current=>inputs.some(input=>input.id===current)?current:(inputs[0]?.id||''))};
 const connectMidi=async()=>{try{if(!navigator.requestMIDIAccess)throw new Error('Web MIDI is not supported in this browser');const access=await navigator.requestMIDIAccess({sysex:false});midiAccessRef.current=access;refreshMidiInputs(access);access.onstatechange=()=>refreshMidiInputs(access);setMidiConnected(true);setCmdHistory('MIDI connected · '+access.inputs.size+' inputs')}catch(error){setMidiConnected(false);setCmdHistory(error.message);setMidiLastMessage(error.message)}};
 useEffect(()=>{const access=midiAccessRef.current;if(!midiConnected||!access)return;const attached=[];for(const input of access.inputs.values()){const handler=event=>{const message=parseMidiMessage(event.data);if(!message)return;setMidiLastMessage((input.name||'MIDI')+' · '+message.type+' · CH '+message.channel+' · '+message.number+' / '+message.value);if(midiInputId&&input.id!==midiInputId)return;if(midiLearning){try{const binding=createMidiBinding(message,midiCommandDraft,input.id);setMidiBindings(list=>[...list,binding]);setMidiLearning(false);setCmdHistory('MIDI learned · '+binding.command)}catch(error){setCmdHistory('MIDI learn failed · '+error.message)}return}const binding=matchMidiBinding(midiBindings,message,input.id);if(binding)midiCommandRef.current(binding.command.replaceAll('{value}',String(message.value)))};input.onmidimessage=handler;attached.push([input,handler])}return()=>{for(const [input,handler] of attached)if(input.onmidimessage===handler)input.onmidimessage=null}},[midiConnected,midiInputId,midiLearning,midiCommandDraft,midiBindings]);
 const startMidiLearn=()=>{if(!midiConnected){setCmdHistory('Connect MIDI before learning');return}if(!midiCommandDraft.trim()){setCmdHistory('Enter a LUMEN command before learning');return}setMidiLearning(true);setCmdHistory('MIDI learn active · move a fader or press a button')};
 const discoverRdm=()=>{try{if(!bridgeConnected)throw new Error('Connect the local bridge first');setRdmDevices([]);setRdmStatus('REQUESTING RDM TABLE · '+rdmBroadcast+' / U'+rdmUniverse);bridgeRef.current.discoverRdm({universe:rdmUniverse,broadcast:rdmBroadcast})}catch(error){setRdmStatus(error.message)}};
 const discoverArtNetNodes=()=>{try{if(!bridgeConnected)throw new Error('Connect the local bridge first');setArtNetNodes([]);setRdmStatus('POLLING ART-NET NODES · '+rdmBroadcast);bridgeRef.current.discoverArtNetNodes({broadcast:rdmBroadcast})}catch(error){setRdmStatus(error.message)}};
 const addOscBinding=()=>{try{const binding=createOscBinding(oscAddressDraft,oscCommandDraft);if(oscBindings.some(item=>item.address===binding.address)){setCmdHistory('OSC address already mapped');return}setOscBindings(list=>[...list,binding]);setCmdHistory('OSC mapping added · '+binding.address)}catch(error){setCmdHistory('OSC mapping rejected · '+error.message)}};
 const disconnectMidi=()=>{if(midiAccessRef.current){for(const input of midiAccessRef.current.inputs.values())input.onmidimessage=null;midiAccessRef.current.onstatechange=null}midiAccessRef.current=null;setMidiConnected(false);setMidiLearning(false);setMidiInputs([]);setMidiInputId('');setMidiLastMessage('MIDI DISCONNECTED')};
 const addKey=(k)=>{if(k==='ENTER'){runCommand();return}if(k==='BACK'){setCommand(c=>c.slice(0,-1));return}if(k==='CLEAR'){setCommand('');return}setCommand(c=>c+(k==='SPACE'?' ':k))};
 const toggleFullscreen=async()=>{try{if(!document.fullscreenElement){await document.documentElement.requestFullscreen();setFullscreen(true)}else{await document.exitFullscreen();setFullscreen(false)}}catch(e){setCmdHistory('Fullscreen unavailable in this window')}};
 return <div className="app"><style>{css}</style>
  <header className="top"><div className="brand"><i/>LUMEN</div><nav className="tabs"><button className={"tab "+(tab==="PATCH"?"active":"")} onClick={()=>setTab("PATCH")}>PATCH</button><button className={"tab "+(tab==="LIVE"?"active":"")} onClick={()=>setTab("LIVE")}>LIVE</button><button className={"tab "+(tab==="VISUALIZER"?"active":"")} onClick={()=>setTab("VISUALIZER")}>VISUALIZER</button><button className={"tab "+(tab==="BUSKING"?"active":"")} onClick={()=>setTab("BUSKING")}>BUSKING</button><button className={"tab "+(tab==="CUES"?"active":"")} onClick={()=>setTab("CUES")}>CUES</button><button className={"tab "+(tab==="OUTPUT"?"active":"")} onClick={()=>setTab("OUTPUT")}>OUTPUT</button></nav><div className="topright"><span className="statusdot"/> SHOW FILE: <b>LIVE SESSION</b><span className="sep"/> <span>SESSION 01</span><button className="btn small" onClick={saveShowNow}>Save show</button><button className="btn small" onClick={importShowNow}>Import</button><button className="btn small" onClick={exportShowNow}>Export</button><button className="btn small" onClick={toggleFullscreen}>{fullscreen?'EXIT FULLSCREEN':'⛶ FULLSCREEN'}</button></div></header>
  <div className="toolbar"><span className="crumb">LUMEN / LIVE</span><span className="sep"/><strong>LIVE PROGRAMMER</strong></div>
  {tab==='BUSKING'?<main className="buskingWorkspace"><div className="buskingHeader"><div><span className="crumb">LIVE / PERFORMANCE</span><b>BUSKING</b><small>Build live looks by combining one preset from each fixture group</small></div><div className="buskingActions"><input className="search" value={buskNewGroup} onChange={e=>setBuskNewGroup(e.target.value)} placeholder="New group name"/><button className="btn small" onClick={()=>{const name=buskNewGroup.trim();if(!name){setBuskNotice('Enter a group name');return}if(!selected.length){setBuskNotice('Select fixtures in LIVE first');return}setFixtures(fs=>fs.map(f=>selected.includes(f.id)?{...f,group:name}:f));setGroup(name);setBuskNewGroup('');setBuskNotice(`${selected.length} fixtures assigned to ${name}`)}}>＋ CREATE GROUP FROM LIVE SELECTION</button><button className="btn small" onClick={()=>{setBuskManualColumns(a=>[...a,{id:Date.now(),name:'MANUAL COLUMN',target:fixtureGroups[0]||'All Fixtures'}]);setBuskNotice('Manual column added')}}>＋ ADD COLUMN</button></div></div><div className="buskingInfo"><span>{fixtureGroups.length} FIXTURE GROUPS</span><span>{fixtureGroups.reduce((n,g)=>n+fixtures.filter(f=>f.group===g).length,0)} FIXTURES</span><span className="buskingNotice">{buskNotice}</span><button className="btn small" onClick={()=>{setBuskSelections({});setBuskNotice('All group selections cleared')}}>CLEAR ALL</button></div><div className="buskingColumns">{[...fixtureGroups.map(g=>({id:'group-'+g,name:g,target:g,automatic:true})),...buskManualColumns.map(c=>({...c,automatic:false}))].map(col=>{const members=col.target==='All Fixtures'?fixtures:fixtures.filter(f=>f.group===col.target);const chosenPreset=buskSelections[col.id];const presets=[...palette.map(p=>({id:'color-'+p.n,name:p.n,color:p.c,dim:100})),...buskPresets.filter(p=>p.target===col.target||p.target==='All Fixtures')];return <section className="buskColumn" key={col.id} style={{width:`${Math.max(1,Math.ceil(presets.length/6))*180}px`,flex:`0 0 ${Math.max(1,Math.ceil(presets.length/6))*180}px`}}><div className="buskColumnHead"><b>{col.name.toUpperCase()}</b><small>{members.length} FIXTURES</small>{!col.automatic&&<button title="Remove column" onClick={()=>setBuskManualColumns(a=>a.filter(c=>c.id!==col.id))}>×</button>}</div>{!col.automatic&&<select className="buskTarget" value={col.target} onChange={e=>setBuskManualColumns(a=>a.map(c=>c.id===col.id?{...c,target:e.target.value}:c))}>{['All Fixtures',...fixtureGroups].map(g=><option key={g}>{g}</option>)}</select>}<div className="buskPresetList">{presets.map(p=><button key={p.id} className={'buskPreset '+(chosenPreset===p.id?'active':'')} style={{borderColor:chosenPreset===p.id?p.color+'cc':p.color+'55',boxShadow:chosenPreset===p.id?`0 0 15px ${p.color}88,inset 0 0 26px ${p.color}42`:`0 0 7px ${p.color}35,inset 0 0 17px ${p.color}20`}} onClick={()=>{setBuskSelections(a=>({...a,[col.id]:p.id}));setFixtures(fs=>fs.map(f=>{if(!members.some(m=>m.id===f.id))return f;const stored=p.fixtureValues?.[String(f.id)];return stored?{...f,...stored}:{...f,color:p.color,dim:p.dim}}));setBuskNotice(`${p.name} · ${col.name}`)}}><span style={{background:p.color,boxShadow:`0 0 10px ${p.color},0 0 18px ${p.color}88`}}/><b>{p.name.toUpperCase()}</b><small>{p.dim}%</small></button>)}</div><button className="buskStore" onClick={()=>{if(!members.length){setBuskNotice('No fixtures in this group');return}const f=members[0],p={id:'stored-'+Date.now(),name:'LOOK '+String(buskPresets.length+1).padStart(2,'0'),target:col.target,color:f.color,dim:f.dim,fixtureValues:Object.fromEntries(members.map(member=>[String(member.id),{dim:member.dim,pan:member.pan,tilt:member.tilt,color:member.color,gobo:member.gobo,beam:member.beam,zoom:member.zoom,focus:member.focus}]))};setBuskPresets(a=>[...a,p]);setBuskSelections(a=>({...a,[col.id]:p.id}));setBuskNotice(`Stored ${p.name} for ${col.name}`)}}>＋ STORE GROUP LOOK</button></section>})}{fixtureGroups.length===0&&<div className="buskEmpty">No fixture groups yet. Patch fixtures into groups or select fixtures in LIVE and create a group above.</div>}</div><div className="buskingFooter"><span>ONE ACTIVE PRESET PER COLUMN</span><span>GROUPS FOLLOW PATCH DATA AUTOMATICALLY</span><span>COMBINED LOOKS UPDATE THE SHARED FIXTURE STATE</span></div></main>:tab==='CUES'?<main className="cueWorkspace cueConsole"><header className="cueTop"><div><span className="crumb">SHOW / PLAYBACK</span><b>SHOW TIMELINE</b><small>Arrange and run the show · select a cue to edit its timing and attributes</small></div><div className="cueTransport"><span className="pill">{cues.length} CUES</span><button className="btn small" onClick={()=>playCue((activeExec-1+cues.length)%Math.max(1,cues.length))}>BACK</button><button className="btn small primary" onClick={()=>playCue((activeExec+1)%Math.max(1,cues.length))}>GO</button><button className="btn small" onClick={releaseActiveCue}>RELEASE</button><button className="btn small" onClick={storeCue}>＋ STORE CUE</button></div></header><div className="cueConsoleBody"><section className="cueTimeline cueTimelineMain">

    <div className="cueTimelineHead"><div><b>SHOW TIMELINE</b><small>Arrange cues across tracks · drag blocks to move · drag edges to change duration</small></div><div className="cueTimelineTools"><button className="btn small" onClick={()=>setCueTracks(n=>n+1)}>＋ ADD TRACK</button><button className="btn small" onClick={()=>setCuePlayhead(0)}>⟲ START</button><button className="btn small primary" onClick={()=>{if(cuePlaying){setCuePlaying(false);return}if(cuePlayhead>=cueTimelineRange)setCuePlayhead(0);const startAt=cuePlayhead>=cueTimelineRange?0:cuePlayhead;const first=cues.findIndex((cue,index)=>Math.max(0,Number(cue.timelineStart??index*2))<=startAt);if(first>=0)playCue(first);setCuePlaying(true)}}>{cuePlaying?'Ⅱ PAUSE':'▶ PLAY'}</button><select className="btn small" value={cueTimelineRange} onChange={e=>setCueTimelineRange(Number(e.target.value))}><option value="15">15 SEC</option><option value="30">30 SEC</option><option value="60">60 SEC</option><option value="120">120 SEC</option></select></div></div>
    <div className="cueTimelineScroll"><div className="cueTimelineCanvas">
      <div className="cueRuler"><div className="cueTrackName">TIME</div><div className="cueRulerScale">{Array.from({length:Math.floor(cueTimelineRange/5)+1},(_,i)=><span key={i} style={{left:(i*5/cueTimelineRange*100)+'%'}}>{i*5}s</span>)}</div></div>
      {Array.from({length:cueTracks},(_,track)=><div className="cueTrackLane" key={track}><div className="cueTrackName"><b>{track===0?'SEQUENCE':`TRACK ${track+1}`}</b><small>{cues.filter(cue=>Number(cue.track||0)===track).length} cues</small><button className="trackAssign" title="Remove last empty track" disabled={track===0||track!==cueTracks-1||cues.some(cue=>Number(cue.track||0)===track)} onClick={()=>setCueTracks(n=>Math.max(1,n-1))}>×</button></div><div className="cueTrackScale" onPointerMove={e=>{const drag=cueTimelineDragRef.current;if(!drag)return;const rect=e.currentTarget.getBoundingClientRect(),delta=(e.clientX-drag.startX)/rect.width*cueTimelineRange,snap=v=>Math.max(0,Math.round(v*4)/4);setCues(list=>list.map((cue,index)=>{if(index!==drag.index)return cue;const start=drag.startValue;if(drag.mode==='move')return {...cue,timelineStart:snap(start+delta)};if(drag.mode==='resize')return {...cue,duration:Math.max(.25,snap(drag.startDuration+delta))};if(drag.mode==='trim')return {...cue,timelineStart:snap(Math.min(start+delta,start+drag.startDuration-.25)),duration:Math.max(.25,snap(drag.startDuration-delta))};return cue}))}} onPointerUp={()=>{cueTimelineDragRef.current=null}} onPointerCancel={()=>{cueTimelineDragRef.current=null}}>
        <div className="cueGridLines">{Array.from({length:Math.floor(cueTimelineRange/5)+1},(_,i)=><i key={i} style={{left:(i*5/cueTimelineRange*100)+'%'}}/>)}</div>
        {cues.map((cue,i)=>Number(cue.track||0)===track?<div key={cue.n||i} className={'cueClip '+(activeExec===i?'selected':'')} style={{left:(Math.max(0,Number(cue.timelineStart??i*2))/cueTimelineRange*100)+'%',width:(Math.max(.25,Number(cue.duration??2))/cueTimelineRange*100)+'%'}} onPointerDown={e=>{e.stopPropagation();setActiveExec(i);e.currentTarget.parentElement.setPointerCapture(e.pointerId);cueTimelineDragRef.current={index:i,mode:'move',startX:e.clientX,startValue:Number(cue.timelineStart??i*2),startDuration:Number(cue.duration??2)}}} onDoubleClick={()=>playCue(i)} title={cue.name+' · '+(cue.duration??2)+'s · double-click to GO'}><span className="cueClipFade" style={{'--fade-in':Math.min(48,(Number(cue.fadeIn)||0)/Math.max(.25,Number(cue.duration)||2)*100)+'%','--fade-out':Math.min(48,(Number(cue.fadeOut)||0)/Math.max(.25,Number(cue.duration)||2)*100)+'%'}}/><span className="cueClipLabel"><b>{cue.n||String(i+1).padStart(2,'0')}</b> {cue.name||'CUE'}</span><small>{Number(cue.duration??2).toFixed(1)}s</small><span className="cueResize left" onPointerDown={e=>{e.stopPropagation();e.currentTarget.parentElement.parentElement.setPointerCapture(e.pointerId);cueTimelineDragRef.current={index:i,mode:'trim',startX:e.clientX,startValue:Number(cue.timelineStart??i*2),startDuration:Number(cue.duration??2)}}}/><span className="cueResize right" onPointerDown={e=>{e.stopPropagation();e.currentTarget.parentElement.parentElement.setPointerCapture(e.pointerId);cueTimelineDragRef.current={index:i,mode:'resize',startX:e.clientX,startValue:Number(cue.timelineStart??i*2),startDuration:Number(cue.duration??2)}}}/></div>:null)}
        <div className="cuePlayhead" style={{left:(cuePlayhead/cueTimelineRange*100)+'%'}}/>
      </div></div>)}
    </div></div><div className="cueTimelineScrub"><span>PLAYHEAD <b>{cuePlayhead.toFixed(2)}s</b></span><input type="range" min="0" max={cueTimelineRange} step=".05" value={cuePlayhead} onChange={e=>setCuePlayhead(Number(e.target.value))}/><span>END <b>{cueTimelineRange}s</b></span></div>
   
</section><aside className="cueSide"><section className="panel cueSidePanel cueSideCues"><div className="ph"><strong>CUES</strong><span className="meta">{cues.length} IN SEQUENCE</span></div><div className="cueRows">{cues.map((cue,i)=><div className={'cueRow '+(activeExec===i?'active':'')} key={cue.n||i}><button className="cueSelect" onClick={()=>setActiveExec(i)}><b>{cue.n||String(i+1).padStart(2,'0')}</b><span>{cue.name||'Unnamed cue'}</span><small>{cue.state||'READY'}</small></button><button className="btn small" onClick={()=>playCue(i)}>GO</button><button className="btn small" title="Momentary cue flash" onPointerDown={e=>{e.preventDefault();e.currentTarget.setPointerCapture(e.pointerId);playCue(i,true)}} onPointerUp={releaseActiveCue} onPointerCancel={releaseActiveCue} onPointerLeave={releaseActiveCue}>FLASH</button></div>)}</div><div className="cueListFoot"><span>PLAYBACK MASTER <b>{playbackMaster}%</b></span><input className="range" type="range" min="0" max="100" value={playbackMaster} onChange={e=>changePlaybackMaster(Number(e.target.value))}/></div></section><section className="panel cueSidePanel cueSideAttributes"><div className="ph"><strong>CUE ATTRIBUTES</strong><span className="meta">{cues[activeExec]?.n||'—'}</span></div>{cues[activeExec]?<div className="cueEditorBody"><label>CUE NAME<input value={cues[activeExec].name||''} onChange={e=>setCues(list=>list.map((cue,i)=>i===activeExec?{...cue,name:e.target.value}:cue))}/></label><div className="cueTimingGrid"><label>TRACK<select value={Number(cues[activeExec].track||0)} onChange={e=>setCues(list=>list.map((cue,i)=>i===activeExec?{...cue,track:Number(e.target.value)}:cue))}>{Array.from({length:cueTracks},(_,track)=><option key={track} value={track}>{track===0?'SEQUENCE':`TRACK ${track+1}`}</option>)}</select></label><label>START (SEC)<input type="number" min="0" step="0.25" value={cues[activeExec].timelineStart??activeExec*2} onChange={e=>setCues(list=>list.map((cue,i)=>i===activeExec?{...cue,timelineStart:Math.max(0,Number(e.target.value)||0)}:cue))}/></label><label>DURATION<input type="number" min="0.25" step="0.1" value={cues[activeExec].duration??2} onChange={e=>setCues(list=>list.map((cue,i)=>i===activeExec?{...cue,duration:Math.max(.25,Number(e.target.value)||.25)}:cue))}/></label><label>FADE IN<input type="number" min="0" step="0.1" value={cues[activeExec].fadeIn??1} onChange={e=>setCues(list=>list.map((cue,i)=>i===activeExec?{...cue,fadeIn:Math.max(0,Number(e.target.value)||0)}:cue))}/></label><label>FADE OUT<input type="number" min="0" step="0.1" value={cues[activeExec].fadeOut??1} onChange={e=>setCues(list=>list.map((cue,i)=>i===activeExec?{...cue,fadeOut:Math.max(0,Number(e.target.value)||0)}:cue))}/></label><label>DELAY<input type="number" min="0" step="0.1" value={cues[activeExec].delay??0} onChange={e=>setCues(list=>list.map((cue,i)=>i===activeExec?{...cue,delay:Math.max(0,Number(e.target.value)||0)}:cue))}/></label></div><label>FLASH MODE<select value={cues[activeExec].flashMode||'HTP'} onChange={e=>setCues(list=>list.map((cue,i)=>i===activeExec?{...cue,flashMode:e.target.value}:cue))}><option value="HTP">HTP</option><option value="LTP">LTP</option><option value="FLASH">FLASH</option></select></label><label>PRIORITY<select value={cues[activeExec].priority||'LTP'} onChange={e=>setCues(list=>list.map((cue,i)=>i===activeExec?{...cue,priority:e.target.value}:cue))}><option value="HTP">HTP</option><option value="LTP">LTP</option></select></label><div className="cueEditorActions"><button className="btn small primary" onClick={()=>playCue(activeExec)}>GO CUE</button><button className="btn small" onClick={releaseActiveCue}>RELEASE</button><button className="btn small" onClick={()=>deleteCue(activeExec)}>DELETE</button></div></div>:<div className="blank">Select a cue.</div>}</section><section className="panel cueSidePanel cueSideSequences"><div className="ph"><strong>SEQUENCES</strong><span className="meta">SHOW STRUCTURE</span></div><button className="sequenceItem active"><span className="sequenceIcon">▤</span><span><b>MAIN SHOW</b><small>Current sequence · {cues.length} cues</small></span><span className="sequenceCount">{cues.length}</span></button><div className="sequenceFoot">All cues are arranged in the active show sequence.</div></section></aside></div><div className="cueBottom"><span>SHOW TIMELINE · {cueTimelineRange} SECOND VIEW</span><span>ACTIVE CUE {cues[activeExec]?.name||'—'} · FIXTURES {Object.keys(cues[activeExec]?.fixtureValues||{}).length}</span></div></main>:tab==='OUTPUT'?<main className="outputWorkspace">
   <div className="outputHeader"><div><span className="crumb">SHOW / SYSTEM</span><b>DMX OUTPUT</b><small>Network protocols, universe routing and physical output status</small></div><div className="outputHeaderRight"><span className={'outputState '+(bridgeConnected?'on':'')}>{outputBlackout?'BLACKOUT ACTIVE':outputArmed?'REAL OUTPUT ARMED':bridgeConnected?'BRIDGE CONNECTED':'OUTPUT DISARMED'}</span><button className={'btn small '+(bridgeConnected?'active':'primary')} onClick={bridgeConnected?disconnectOutputBridge:connectOutputBridge}>{bridgeConnected?'DISCONNECT BRIDGE':'CONNECT LOCAL BRIDGE'}</button></div></div>
   <div className="outputContent"><section className="outputMainCol"><div className="panel outputProtocolPanel"><div className="ph"><strong>PROTOCOL CONFIGURATION</strong><span className="meta">TRANSMISSION SETTINGS</span></div><div className="outputSettings"><div className="outputProtocolChoices">{['ART-NET','sACN','DMX-USB'].map(p=><button key={p} className={'outputProtocol '+(outputProtocol===p?'selected':'')} onClick={()=>changeOutputProtocol(p)}><b>{p}</b><small>{p==='ART-NET'?'Art-Net 4 · UDP 6454':p==='sACN'?'ANSI E1.31 · UDP 5568':'FTDI Open TX · USB serial'}</small></button>)}</div><div className="outputFields">{outputProtocol==='DMX-USB'?<label>FTDI SERIAL PORT<div style={{display:'flex',gap:5}}><input list="lumen-usb-ports" value={outputUsbPort} onChange={e=>setOutputUsbPort(e.target.value.toUpperCase())} placeholder="COM3"/><datalist id="lumen-usb-ports">{outputUsbDevices.map(device=><option key={device.port} value={device.port} label={device.name}/>)}</datalist><button className="btn small" onClick={()=>{try{bridgeRef.current.sendControl('usb-list');setBridgeStatus('SCANNING USB SERIAL PORTS…')}catch(error){setBridgeStatus(error.message)}}} disabled={!bridgeConnected}>SCAN</button></div></label>:null}<label>NETWORK INTERFACE · OS ROUTED<select value={outputInterface} disabled><option value={outputInterface}>AUTOMATIC OS ROUTE</option></select></label><label>SOURCE ADDRESS · OS ROUTED<input value={outputIp} disabled/></label><label>TRANSMISSION MODE<select value={outputMode} disabled={outputProtocol==='DMX-USB'} onChange={e=>changeOutputMode(e.target.value)}>{(outputProtocol==='ART-NET'?['Unicast','Broadcast']:['Unicast','Multicast']).map(mode=><option key={mode}>{mode}</option>)}</select></label><label>OUTPUT DELAY<select value={outputDelay} disabled={outputProtocol==='DMX-USB'} onChange={e=>setOutputDelay(Number(e.target.value))}><option value={0}>0 ms</option><option value={5}>5 ms</option><option value={10}>10 ms</option><option value={20}>20 ms</option><option value={30}>30 ms</option></select></label></div><div className="outputNote">{outputProtocol==='DMX-USB'?'Open TX uses the FTDI virtual COM port at 250000 baud, 8N2, with a generated break and mark-after-break. Select the COM port shown for FT232R USB UART. Keep the fixture output disconnected until you have verified the adapter and DMX line.':outputProtocol==='DMX USB'?'Physical DMX output requires a supported USB-DMX interface and driver.':outputProtocol==='ART-NET'?'Art-Net output is configured per universe below. The local bridge uses the network routing of the computer running it.':'sACN uses E1.31 multicast or unicast delivery. Universe routing is configured below.'}</div></div></div>
   <div className="panel universePanel"><div className="ph"><strong>UNIVERSE ROUTING</strong><span className="meta">8 CONFIGURABLE OUTPUTS</span><div className="viewtabs"><button className={outputTab==='UNIVERSES'?'active':''} onClick={()=>setOutputTab('UNIVERSES')}>UNIVERSES</button><button className={outputTab==='STATUS'?'active':''} onClick={()=>setOutputTab('STATUS')}>STATUS</button><button className={outputTab==='MIDI'?'active':''} onClick={()=>setOutputTab('MIDI')}>MIDI / OSC</button><button className={outputTab==='RDM'?'active':''} onClick={()=>setOutputTab('RDM')}>RDM</button></div></div>{outputTab==='UNIVERSES'?<div className="tablewrap"><table className="fixturetable outputTable"><thead><tr><th>ACTIVE</th><th>DMX UNIVERSE</th><th>OUTPUT PORT</th><th>DESTINATION IP</th><th>MODE</th><th>PATCHED</th></tr></thead><tbody>{outputRows.map(row=><tr key={row.id}><td><button className={'outputToggle '+(row.enabled?'enabled':'')} onClick={()=>setOutputRows(rows=>rows.map(x=>x.id===row.id?{...x,enabled:!x.enabled}:x))}>{row.enabled?'ON':'OFF'}</button></td><td><input key={'outuni-'+row.id+'-'+row.universe} className="patchAddressInput" type="number" min="1" max={outputProtocol==='ART-NET'?32767:63999} defaultValue={row.universe} onClick={e=>e.stopPropagation()} onBlur={e=>{const value=Number(e.target.value),max=outputProtocol==='ART-NET'?32767:63999;if(Number.isInteger(value)&&value>=1&&value<=max)setOutputRows(rows=>rows.map(x=>x.id===row.id?{...x,universe:value}:x));else e.currentTarget.value=String(row.universe)}} onKeyDown={e=>{if(e.key==='Enter')e.currentTarget.blur()}}/></td><td><span className="portTag">{outputProtocol==='DMX-USB'?'USB SERIAL':outputProtocol==='ART-NET'?'UDP 6454':'UDP 5568'}</span></td><td><input className="outputIpCell" value={row.destination} onChange={e=>setOutputRows(rows=>rows.map(x=>x.id===row.id?{...x,destination:e.target.value}:x))} disabled={outputProtocol==='DMX USB'||outputProtocol==='DMX-USB'}/></td><td><select value={row.mode} disabled={outputProtocol==='DMX-USB'} onChange={e=>setOutputRows(rows=>rows.map(x=>x.id===row.id?{...x,mode:e.target.value}:x))}>{(outputProtocol==='ART-NET'?['Unicast','Broadcast']:['Unicast','Multicast']).map(mode=><option key={mode}>{mode}</option>)}</select></td><td>{fixtures.filter(f=>f.uni===row.universe).length} FIXTURES</td></tr>)}</tbody></table></div>:outputTab==='STATUS'?<div className="outputStatusGrid">{outputRows.map(row=><div className="outputStatusRow" key={row.id}><span className={'statusLed '+(outputArmed&&!outputBlackout&&row.enabled?'live':'')}/><b>UNIVERSE {row.universe}</b><span>{outputBlackout&&row.enabled?'BLACKOUT':outputArmed&&row.enabled?(outputProtocol==='DMX-USB'?'USB TX':'UDP STREAMING'):'STANDBY'}</span><small>{fixtures.filter(f=>f.uni===row.universe).length} patched fixtures · 512 slots</small></div>)}</div>:null}</div></section>
   <aside className="outputSide"><div className="panel outputSummary"><div className="ph"><strong>OUTPUT OVERVIEW</strong><span className="meta">LIVE STATUS</span></div><div className="pbody"><div className="outputBigStatus"><span className={'statusLed '+(outputEnabled?'live':'')}/><b>{outputBlackout?'BLACKOUT':outputArmed?(outputProtocol==='DMX-USB'?'OPEN TX ACTIVE':'UDP STREAMING'):bridgeConnected?'CONNECTED / DISARMED':'STANDBY'}</b></div><div className="outputMetric"><span>PROTOCOL</span><b>{outputProtocol}</b></div><div className="outputMetric"><span>ACTIVE UNIVERSES</span><b>{outputArmed?outputRows.filter(r=>r.enabled).length:0} / 8</b></div><div className="outputMetric"><span>PATCHED FIXTURES</span><b>{fixtures.length}</b></div><div className="outputMetric"><span>NETWORK INTERFACE</span><b>{outputInterface}</b></div><div className="outputMetric"><span>LOCAL ADDRESS</span><b>{outputIp}</b></div></div></div><div className="panel outputSafety"><div className="ph"><strong>OUTPUT SAFETY</strong></div><div className="pbody"><p>Physical output is handled by the authenticated local bridge. It remains disarmed until you connect and explicitly arm the configured routes. Verify every patch and destination before enabling.</p><div className="outputMetric"><span>AUTHENTICATION</span><b>{bridgeToken?'MANAGED BY LUMEN · SESSION SECURE':'WAITING FOR LOCAL LUMEN RUNTIME'}</b></div><div className="outputMetric"><span>BRIDGE</span><b>{bridgeStatus}</b></div><button className="btn small" onClick={armPhysicalOutput} disabled={!bridgeConnected||outputArmed}>ARM REAL OUTPUT</button><button className="btn small" onClick={blackoutOutput} disabled={!bridgeConnected||!outputArmed||outputBlackout}>BLACKOUT</button><button className="btn small" onClick={resumePhysicalOutput} disabled={!bridgeConnected||!outputArmed||!outputBlackout}>RESUME OUTPUT</button><button className="btn small" onClick={disarmPhysicalOutput} disabled={!bridgeConnected||!outputArmed}>DISARM OUTPUT</button><button className="btn small" onClick={()=>setOutputRows(rows=>rows.map(r=>({...r,enabled:false})))}>DISABLE ALL ROUTES</button></div></div></aside></div>
   {outputTab==='MIDI'?<section className="panel outputMidiPanel"><div className="ph"><strong>MIDI / OSC CONTROL</strong><span className="meta">HARDWARE INPUT MAPPING</span></div><div className="outputMidiBody"><div className="outputMidiToolbar"><span className={'statusLed '+(midiConnected?'live':'')}/><b>{midiConnected?'MIDI CONNECTED':'MIDI DISCONNECTED'}</b><button className="btn small" onClick={midiConnected?disconnectMidi:connectMidi}>{midiConnected?'DISCONNECT MIDI':'CONNECT MIDI'}</button></div><div className="outputFields"><label>MIDI INPUT<select value={midiInputId} onChange={e=>setMidiInputId(e.target.value)}><option value="">ALL INPUTS</option>{midiInputs.map(input=><option key={input.id} value={input.id}>{input.name}</option>)}</select></label><label>LUMEN COMMAND<input value={midiCommandDraft} onChange={e=>setMidiCommandDraft(e.target.value)} placeholder="Fixture 1 Thru 4 · Full · Color Red"/></label><div><button className={'btn small '+(midiLearning?'active':'')} onClick={startMidiLearn} disabled={!midiConnected}>{midiLearning?'MOVE CONTROL…':'LEARN MIDI'}</button><button className="btn small" onClick={()=>setMidiBindings([])}>CLEAR MAP</button></div></div><div className="outputNote">{midiLastMessage}{midiLearning?' · WAITING FOR MIDI MESSAGE':''}</div><div className="outputMidiBindings">{midiBindings.map(binding=><div className="outputMidiBinding" key={binding.id}><b>{binding.type.toUpperCase()} · CH {binding.channel} · {binding.number}</b><span>{binding.command}</span><button className="btn small" onClick={()=>setMidiBindings(list=>list.filter(item=>item.id!==binding.id))}>REMOVE</button></div>)}{!midiBindings.length&&<div className="outputNote">No MIDI mappings stored. Enter a console command, choose an input, press LEARN MIDI, then move a fader or press a button.</div>}</div><div className="outputMidiToolbar"><b>OSC INPUT · UDP 8001</b><span className="meta">LOCAL BRIDGE LISTENER</span></div><div className="outputFields"><label>OSC ADDRESS<input value={oscAddressDraft} onChange={e=>setOscAddressDraft(e.target.value)} placeholder="/lumen/go"/></label><label>LUMEN COMMAND<input value={oscCommandDraft} onChange={e=>setOscCommandDraft(e.target.value)} placeholder="Go · Full · Fixture 1 Thru 4"/></label><div><button className="btn small" onClick={addOscBinding}>＋ ADD OSC MAP</button></div></div><div className="outputNote">{oscLastMessage} · Use {'{value}'} as a command placeholder for the first OSC argument.</div><div className="outputMidiBindings">{oscBindings.map(binding=><div className="outputMidiBinding" key={binding.id}><b>{binding.address}</b><span>{binding.command}</span><button className="btn small" onClick={()=>setOscBindings(list=>list.filter(item=>item.id!==binding.id))}>REMOVE</button></div>)}{!oscBindings.length&&<div className="outputNote">No OSC mappings stored. The local bridge listens on UDP port 8001 by default.</div>}</div></div></section>:null}
   {outputTab==='RDM'?<section className="panel outputRdmPanel"><div className="ph"><strong>RDM DEVICE DISCOVERY</strong><span className="meta">ART-NET · READ ONLY</span></div><div className="outputRdmBody"><div className="outputFields"><label>ART-NET UNIVERSE<input type="number" min="1" max="32767" value={rdmUniverse} onChange={e=>setRdmUniverse(Number(e.target.value))}/></label><label>DIRECTED BROADCAST ADDRESS<input value={rdmBroadcast} onChange={e=>setRdmBroadcast(e.target.value)} placeholder="2.255.255.255"/></label><small className="outputNote">Use the broadcast address for the lighting subnet, such as 192.168.1.255.</small><div><button className="btn small primary" onClick={discoverArtNetNodes} disabled={!bridgeConnected}>POLL ART-NET NODES</button><button className="btn small" onClick={discoverRdm} disabled={!bridgeConnected}>DISCOVER RDM DEVICES</button><button className="btn small" onClick={()=>{setRdmDevices([]);setArtNetNodes([])}}>CLEAR TABLES</button></div></div><div className="outputNote">{rdmStatus}</div><div className="outputRdmTable"><div className="outputRdmHead"><span>NODE</span><span>IP ADDRESS</span><span>PORTS</span><span>UNIVERSES</span><span>STATUS</span></div>{artnetNodes.map(node=><div className="outputRdmRow" key={node.key}><b>{node.shortName||node.longName||'Art-Net Node'}</b><span>{node.ip}</span><span>{node.numPorts}</span><span>{node.portAddresses.slice(0,node.numPorts).join(', ')}</span><span>{node.report||'ONLINE'}</span></div>)}{!artnetNodes.length&&<div className="outputNote">No Art-Net nodes discovered yet. Poll the directed broadcast address for the lighting subnet.</div>}</div><div className="outputRdmTable"><div className="outputRdmHead"><span>RDM UID</span><span>GATEWAY</span><span>UNIVERSE</span><span>PORT</span><span>VERSION</span></div>{rdmDevices.map(device=><div className="outputRdmRow" key={device.key}><b>{device.uid}</b><span>{device.source}</span><span>{device.universe}</span><span>{device.port}</span><span>{device.rdmVersion===1?'RDM 1.0':'RDM draft'}</span></div>)}{!rdmDevices.length&&<div className="outputNote">No RDM devices received yet. Discovery reads the gateway's current Table of Devices; it does not force a full device rediscovery.</div>}</div><div className="outputNote">Requires an Art-Net 4 node with RDM gateway support. Device GET/SET parameters, RDMnet and USB-DMX RDM adapters are not enabled yet.</div></div></section>:null}
   <div className="outputFooter"><span>DMX512 · 512 CHANNELS / UNIVERSE</span><span>{outputRows.filter(r=>r.enabled).length} ROUTES ENABLED</span><span>ENGINE: {bridgeConnected?'LOCAL BRIDGE':'DISCONNECTED'}</span></div>
  </main>:tab==='PATCH'?<main className="patchWorkspace">
   <section className={'patchDrawer panel '+(patchDrawer?'open':'')}><div className="ph"><strong>FIXTURE LIBRARY</strong><button className="btn small" style={{marginLeft:'auto'}} onClick={()=>setPatchDrawer(false)}>CLOSE</button></div><div className="pbody"><input className="search patchLibrarySearch" value={patchSearch} onChange={e=>setPatchSearch(e.target.value)} placeholder="Search manufacturer or fixture…"/><button className="btn small" onClick={importFixtureProfile}>＋ IMPORT FIXTURE PROFILE JSON</button><button className="btn small" onClick={importMvrPatch}>＋ IMPORT MVR PATCH</button><button className="btn small" onClick={exportMvrPatch}>↓ EXPORT MVR PATCH</button><button className="btn small" onClick={exportProfileJson}>↓ EXPORT PROFILE JSON</button><button className="btn small" onClick={()=>setProfileEditorOpen(v=>!v)}>{profileEditorOpen?'HIDE':'OPEN'} PROFILE JSON EDITOR</button>{profileEditorOpen?<div className="patchProfileEditor"><textarea value={profileJsonDraft} onChange={e=>setProfileJsonDraft(e.target.value)} rows={10} spellCheck={false} placeholder="Paste a validated fixture personality JSON object…"/><div><button className="btn small primary" onClick={saveProfileJsonDraft}>SAVE CUSTOM PROFILE</button><button className="btn small" onClick={()=>{const profile=[...GENERIC_PROFILES,...customProfiles].find(item=>item.id===patchProfile);if(profile)setProfileJsonDraft(JSON.stringify(profile,null,2))}}>LOAD SELECTED</button></div><small>Custom profiles are always unverified. Confirm every channel, offset and mode against the manufacturer personality before enabling output.</small></div>:null}<div className="patchProfileList">{filteredPatchProfiles.map(p=><button key={p.id} className={'patchProfile '+(patchProfile===p.id?'selected':'')} onClick={()=>{setPatchProfile(p.id);setPatchMode(p.mode);setProfileJsonDraft(JSON.stringify(p,null,2))}}><span><b>{p.name}</b><small>{p.manufacturer} · {p.category} · {p.verified?'VERIFIED':'UNVERIFIED'}</small></span><em>{p.channels} CH</em></button>)}</div></div></section>
   <section className="patchMain"><div className="patchHeader"><div><span className="crumb">SHOW / PATCH</span><h2>PATCH</h2><small>Fixture addressing and universe management</small></div><div className="patchHeaderActions"><button className="btn small" onClick={()=>setPatchDrawer(v=>!v)}>{patchDrawer?'HIDE LIBRARY':'FIXTURE LIBRARY'}</button><span className="pill">{fixtures.length} PATCHED</span></div></div>
    <div className="panel patchSetup"><div className="ph"><strong>PATCH FIXTURES</strong><span className="meta">{selectedPatchProfile.name} · {selectedPatchProfile.channels} CHANNELS</span></div><div className="patchForm">
     <label>FIXTURE PROFILE<button className="btn patchProfileButton" onClick={()=>setPatchDrawer(true)}>{selectedPatchProfile.name} <span>⌄</span></button></label>
     <label>MODE<select value={patchMode} onChange={e=>setPatchMode(e.target.value)}><option>{selectedPatchProfile.mode}</option></select></label>
     <label>UNIVERSE<select value={patchUniverse} onChange={e=>setPatchUniverse(Number(e.target.value))}>{Array.from({length:64},(_,i)=>i+1).map(n=><option key={n}>{n}</option>)}</select></label>
     <label>START ADDRESS<input type="number" min="1" max="512" value={patchAddress} onChange={e=>setPatchAddress(e.target.value)}/></label>
     <label>QUANTITY<input type="number" min="1" max="24" value={patchQuantity} onChange={e=>setPatchQuantity(e.target.value)}/></label>
     <label>FIXTURE GROUP<select value={patchGroup} onChange={e=>setPatchGroup(e.target.value)}>{groups.slice(1).map(g=><option key={g}>{g}</option>)}</select></label><button className="btn primary patchAddButton" onClick={patchAdd}>＋ PATCH FIXTURE{Number(patchQuantity)>1?'S':''}</button>
    </div></div>
    <div className="panel patchPool"><div className="ph"><strong>PATCH VIEW</strong><span className="meta">{patchRows.length} FIXTURES · {patchRows.reduce((n,f)=>n+patchFootprint(f),0)} KNOWN CHANNELS USED</span><span className="patchPoolTools"><label>UNIVERSE <select value={patchUniverse} onChange={e=>setPatchUniverse(Number(e.target.value))}>{[1,2,3,4,5,6,7,8].map(n=><option key={n}>{n}</option>)}</select></label><div className="viewtabs"><button className={patchView==='TABLE'?'active':''} onClick={()=>setPatchView('TABLE')}>TABLE</button><button className={patchView==='GRID'?'active':''} onClick={()=>setPatchView('GRID')}>GRID</button></div></span></div>
     <div className="patchActions"><span>{patchSelected.length} SELECTED</span><button className="btn small" disabled={!patchSelected.length} onClick={patchDelete}>DELETE SELECTED</button></div>
     {patchView==='TABLE'?<div className="tablewrap"><table className="fixturetable patchTable"><thead><tr><th>FIXTURE</th><th>PROFILE</th><th>GROUP</th><th>UNIVERSE</th><th>ADDRESS</th><th>FOOTPRINT</th><th>END CHANNEL</th></tr></thead><tbody>{patchRows.map(f=><tr key={f.id} style={{'--fixture-color':f.color}} className={patchSelected.includes(f.id)?'selected':''} onClick={()=>setPatchSelected(a=>a.includes(f.id)?a.filter(x=>x!==f.id):[...a,f.id])}><td><span className="checkbox">{patchSelected.includes(f.id)?'✓':''}</span>　{f.name}</td><td><select value={f.profileId||''} onClick={e=>e.stopPropagation()} onChange={e=>assignFixtureProfile(f.id,e.target.value)}><option value="">UNASSIGNED / VISUAL ONLY</option>{[...GENERIC_PROFILES,...LOCAL_SHOW_PROFILES,...customProfiles].map(profile=><option key={profile.id} value={profile.id}>{profile.name} · {profile.mode}</option>)}</select>{f.profileId&&f.personalityConfirmed!==true?<button className="btn tiny" onClick={e=>{e.stopPropagation();assignFixtureProfile(f.id,f.profileId)}}>CONFIRM MAP</button>:null}</td><td>{f.group}</td><td><input key={'uni-'+f.id+'-'+f.uni} className="patchAddressInput" type="number" min="1" max="63999" defaultValue={f.uni} onClick={e=>e.stopPropagation()} onBlur={e=>{if(!patchMove(f.id,Number(e.target.value),f.addr))e.currentTarget.value=String(f.uni)}} onKeyDown={e=>{if(e.key==='Enter')e.currentTarget.blur()}}/></td><td><input key={'addr-'+f.id+'-'+f.addr} className="patchAddressInput" type="number" min="1" max="512" defaultValue={f.addr} onClick={e=>e.stopPropagation()} onBlur={e=>{if(!patchMove(f.id,f.uni,Number(e.target.value)))e.currentTarget.value=String(f.addr)}} onKeyDown={e=>{if(e.key==='Enter')e.currentTarget.blur()}}/></td><td>{patchFootprint(f)||'UNKNOWN'} {patchFootprint(f)?'CH':'CH'}</td><td>{patchFootprint(f)?f.addr+patchFootprint(f)-1:'—'}</td></tr>)}{!patchRows.length&&<tr><td colSpan="7" className="blank">No fixtures patched in this universe.</td></tr>}</tbody></table></div>:<div className="patchGrid">{patchRows.map(f=><button key={f.id} className={'patchFixtureTile '+(patchSelected.includes(f.id)?'selected':'')} style={{'--fixture-color':f.color}} onClick={()=>setPatchSelected(a=>a.includes(f.id)?a.filter(x=>x!==f.id):[...a,f.id])}><i className="patchFixtureHue"/><b>{f.name}</b><span>{f.type}</span><strong>U{f.uni} · {String(f.addr).padStart(3,'0')}</strong><small>{patchFootprint(f)} DMX CHANNELS</small></button>)}{!patchRows.length&&<div className="blank">No fixtures patched in this universe.</div>}</div>}
    </div><div className="patchStatus"><span>UNIVERSE {patchUniverse}</span><span>{512-patchRows.reduce((n,f)=>n+patchFootprint(f),0)} CHANNELS UNALLOCATED*</span><span>*Unknown personalities are not included; assign a profile before live output</span></div><div className={'commandDock workspaceCommand '+(!cmdOpen?'collapsed':'')}><div className="commandHead"><span><b>COMMAND LINE</b><small>{cmdHistory}</small></span><button className="dockToggle" onClick={()=>setCmdOpen(!cmdOpen)}>{cmdOpen?'−':'⌃'}</button></div>{cmdOpen&&<><div className="commandInput"><span className="cmdPrompt">›</span><input aria-label="Console command" value={command} onChange={e=>setCommand(e.target.value)} onKeyDown={e=>e.key==='Enter'&&runCommand()} placeholder="Fixture 1 Thru 4 · At 75 · Patch 4 Robe MegaPointe At 225"/><button onClick={runCommand}>↵</button></div><div className="commandKeys">{['1','2','3','FIXTURE','4','5','6','THRU','7','8','9','AT','0','SPACE','BACK','ENTER'].map(k=><button key={k} className={['AT','THRU','FIXTURE','ENTER'].includes(k)?'keyFn':''} onClick={()=>addKey(k)}>{k==='SPACE'?'SPACE':k==='BACK'?'⌫':k}</button>)}<button className="keyWide" onClick={()=>addKey('FULL')}>FULL</button><button className="keyWide" onClick={()=>addKey('CLEAR')}>CLEAR INPUT</button></div></>}</div></section></main>:tab==='VISUALIZER'?<main className="visualizerWorkspace">
<div className="visualizerHeader"><div><span className="crumb">SHOW / VISUALIZER</span><b>2D STAGE PLAN</b><small>{fixtures.length} FIXTURES · DRAG TO ARRANGE</small></div><div className="visualizerTools"><label className="stageSizeField">WIDTH <input aria-label="Stage width in metres" type="number" min="1" max="100" step="0.5" value={stageWidth} onChange={e=>setStageWidth(Math.max(1,Math.min(100,Number(e.target.value)||1)))}/> m</label><label className="stageSizeField">DEPTH <input aria-label="Stage depth in metres" type="number" min="1" max="100" step="0.5" value={stageDepth} onChange={e=>setStageDepth(Math.max(1,Math.min(100,Number(e.target.value)||1)))}/> m</label><button className="btn small" onClick={()=>addStageElement('TRUSS')}>＋ TRUSS</button><button className="btn small" onClick={()=>addStageElement('RISER')}>＋ RISER</button><button className="btn small" onClick={()=>addStageElement('SCREEN')}>＋ SCREEN</button><button className={'btn small '+(showGrid?'active':'')} onClick={()=>setShowGrid(v=>!v)}>GRID</button><button className={'btn small '+(showLabels?'active':'')} onClick={()=>setShowLabels(v=>!v)}>LABELS</button><button className={'btn small '+(showBeams?'active':'')} onClick={()=>setShowBeams(v=>!v)}>BEAMS</button><button className="btn small" onClick={()=>{setFixtures(fs=>fs.map(f=>({...f,x:undefined,y:undefined})));setStageElements([{id:'truss-upstage',type:'TRUSS',name:'UPSTAGE TRUSS',x:50,y:18,length:76,angle:0},{id:'truss-front',type:'TRUSS',name:'FRONT TRUSS',x:50,y:78,length:76,angle:0}]);setStageWidth(12);setStageDepth(8);setSelectedStageElement(null);setCmdHistory('Stage layout reset')}}>RESET</button></div></div>
<div className="visualizerBody"><div className="stageCanvas" onPointerMove={e=>{const r=e.currentTarget.getBoundingClientRect();if(dragFixture!==null){const x=Math.max(2,Math.min(98,(e.clientX-r.left)/r.width*100)),y=Math.max(2,Math.min(98,(e.clientY-r.top)/r.height*100));setFixtures(fs=>fs.map(f=>f.id===dragFixture?{...f,x,y}:f))}if(dragStageElement!==null){const x=Math.max(2,Math.min(98,(e.clientX-r.left)/r.width*100)),y=Math.max(2,Math.min(98,(e.clientY-r.top)/r.height*100));setStageElements(items=>items.map(item=>item.id===dragStageElement?{...item,x,y}:item))}if(rotateFixture!==null){const f=fixtures.find(v=>v.id===rotateFixture);if(f){const fx=r.left+r.width*(f.x??(f.group==='Stage Left'?17:f.group==='Stage Right'?62:f.group==='Front Truss'?40:f.group==='Upstage'?42:f.group==='Audience'?48:50))/100,fy=r.top+r.height*(f.y??(f.group==='Stage Left'?24:f.group==='Stage Right'?24:f.group==='Front Truss'?15:f.group==='Upstage'?70:f.group==='Audience'?88:25))/100;const desiredAngle=Math.atan2(e.clientX-fx,fy-e.clientY)*180/Math.PI,baseAngle=Math.atan2(50-(f.x??(f.group==='Stage Left'?17:f.group==='Stage Right'?62:f.group==='Front Truss'?40:f.group==='Upstage'?42:f.group==='Audience'?48:50)),50-(f.y??(f.group==='Stage Left'?24:f.group==='Stage Right'?24:f.group==='Front Truss'?15:f.group==='Upstage'?70:f.group==='Audience'?88:25)))*180/Math.PI,dmxAngle=baseAngle+((Number(f.pan??128)-128)/255)*180,orientationOffset=Math.round(desiredAngle-dmxAngle);setFixtures(fs=>fs.map(v=>v.id===rotateFixture?{...v,orientationOffset}:v))}}}} onPointerUp={()=>{setDragFixture(null);setRotateFixture(null);setDragStageElement(null)}} onPointerCancel={()=>{setDragFixture(null);setRotateFixture(null);setDragStageElement(null)}} onPointerLeave={()=>{setDragFixture(null);setRotateFixture(null);setDragStageElement(null)}} style={{'--stage-grid':showGrid?'1':'0'}}><div className="stageTopLabel">UPSTAGE</div><div className="stageFrontLabel">DOWNSTAGE / AUDIENCE</div><div className="stageFloor" style={{width:Math.min(84,stageWidth*5)+'%',height:Math.min(66,stageDepth*7)+'%'}}><span>STAGE · {stageWidth} × {stageDepth} m</span></div>{stageElements.map(item=><div key={item.id} className={'stageElement '+item.type.toLowerCase()+(selectedStageElement===item.id?' selected':'')} style={{left:item.x+'%',top:item.y+'%',width:item.length+'%',transform:`translate(-50%,-50%) rotate(${item.angle||0}deg)`}} onPointerDown={e=>{e.stopPropagation();e.currentTarget.setPointerCapture(e.pointerId);setSelectedStageElement(item.id);setDragStageElement(item.id)}} title={`${item.name} · drag to position`}><span>{item.name}</span></div>)}
{fixtures.map((f,i)=>{const x=f.x??(f.group==='Stage Left'?17+(i%4)*6:f.group==='Stage Right'?62+(i%4)*6:f.group==='Front Truss'?20+(i%4)*20:f.group==='Upstage'?25+(i%4)*17:f.group==='Audience'?42+(i%4)*6:20+(i%6)*12),y=f.y??(f.group==='Stage Left'?24+(i%2)*10:f.group==='Stage Right'?24+(i%2)*10:f.group==='Front Truss'?15:f.group==='Upstage'?70:f.group==='Audience'?88:25+Math.floor(i/6)*15),baseAngle=Math.atan2(50-x,50-y)*180/Math.PI,panOffset=((Number(f.pan??128)-128)/255)*180,angle=baseAngle+panOffset+Number(f.orientationOffset??0),tiltValue=Math.max(0,Math.min(255,Number(f.tilt??128))),tiltProjection=Math.max(.18,Math.sin((tiltValue/255)*Math.PI)),beamLength=Math.round(150*tiltProjection),isSelected=selected.includes(f.id);return <React.Fragment key={f.id}>{showBeams&&f.dim>0&&<div className="beamCone" style={{left:x+'%',top:y+'%','--fixture-color':f.color,borderBottomColor:f.color,opacity:Math.max(.06,Math.min(.22,f.dim/450)),borderBottomWidth:beamLength+'px',transform:'translate(-50%,-4%) rotate('+angle+'deg)'}}/>}<button className={'stageFixture '+(isSelected?'selected':'')} style={{left:x+'%',top:y+'%','--fixture-color':f.color,opacity:Math.max(.35,f.dim/100)}} onPointerDown={e=>{if(e.button!==0)return;e.currentTarget.setPointerCapture(e.pointerId);setDragFixture(f.id);setSelected(a=>a.includes(f.id)?a:[...a,f.id])}} title={f.name+' · '+f.group}><span className={'stageIcon '+(f.type.toLowerCase().includes('wash')||f.type.toLowerCase().includes('aura')?'washIcon':f.type.toLowerCase().includes('blinder')?'blinderIcon':'spotIcon')} style={{transform:'rotate('+angle+'deg)'}}/>{showLabels&&<span className="stageFixtureLabel">{f.name}</span>}</button>{isSelected&&<div className="stageRotateRing" style={{left:x+'%',top:y+'%'}}><button className="stageRotateHandle" aria-label={'Rotate '+f.name} title="Drag to rotate beam direction" onPointerDown={e=>{e.preventDefault();e.stopPropagation();e.currentTarget.setPointerCapture(e.pointerId);setDragFixture(null);setRotateFixture(f.id)}}/></div>}</React.Fragment>})}</div>
<aside className="visualizerInspector"><div className="ph"><strong>STAGE / FIXTURE EDITOR</strong><span className="meta">{chosen.length} FIXTURES</span></div><div className="pbody"><div className="inspectorHint">Drag fixtures and stage elements on the plan. Stage dimensions and element geometry are saved with the show file.</div>{chosen.slice(0,4).map(f=><div className="positionRow" key={f.id}><b>{f.name}</b><span>{f.x===undefined?'AUTO':Math.round(f.x)+'%'} / {f.y===undefined?'AUTO':Math.round(f.y)+'%'}</span></div>)}{chosen[0]&&<div className="stageEditGroup"><b>SELECTED FIXTURE · {chosen[0].name}</b><label>X % <input type="number" min="0" max="100" value={Math.round(chosen[0].x??50)} onChange={e=>setFixtures(fs=>fs.map(f=>f.id===chosen[0].id?{...f,x:Math.max(0,Math.min(100,Number(e.target.value)||0))}:f))}/></label><label>Y % <input type="number" min="0" max="100" value={Math.round(chosen[0].y??50)} onChange={e=>setFixtures(fs=>fs.map(f=>f.id===chosen[0].id?{...f,y:Math.max(0,Math.min(100,Number(e.target.value)||0))}:f))}/></label></div>}{selectedStageElement&&stageElements.find(item=>item.id===selectedStageElement)&&(()=>{const item=stageElements.find(value=>value.id===selectedStageElement);return <div className="stageEditGroup"><b>STAGE ELEMENT · {item.name}</b><label>NAME <input value={item.name} onChange={e=>updateStageElement('name',e.target.value)}/></label><label>X % <input type="number" min="0" max="100" value={Math.round(item.x)} onChange={e=>updateStageElement('x',Math.max(0,Math.min(100,Number(e.target.value)||0)))}/></label><label>Y % <input type="number" min="0" max="100" value={Math.round(item.y)} onChange={e=>updateStageElement('y',Math.max(0,Math.min(100,Number(e.target.value)||0)))}/></label><label>LENGTH % <input type="number" min="5" max="95" value={Math.round(item.length)} onChange={e=>updateStageElement('length',Math.max(5,Math.min(95,Number(e.target.value)||5)))}/></label><label>ANGLE ° <input type="number" min="-180" max="180" value={Math.round(item.angle||0)} onChange={e=>updateStageElement('angle',Math.max(-180,Math.min(180,Number(e.target.value)||0)))}/></label><button className="btn small" onClick={()=>{setStageElements(items=>items.filter(value=>value.id!==item.id));setSelectedStageElement(null)}}>REMOVE ELEMENT</button></div>})()}<div className="inspectorLegend"><span><i className="legendSpot"/> SPOT / PROFILE</span><span><i className="legendWash"/> WASH</span><span><i className="legendBlinder"/> BLINDER</span></div><div className="inspectorHint">Commands: <b>Move 1 To 25 40</b> · <b>Beams Off</b> · <b>Layout Reset</b></div></div></aside></div><div className={'commandDock workspaceCommand '+(!cmdOpen?'collapsed':'')}><div className="commandHead"><span><b>COMMAND LINE</b><small>{cmdHistory}</small></span><button className="dockToggle" onClick={()=>setCmdOpen(!cmdOpen)}>{cmdOpen?'−':'⌃'}</button></div>{cmdOpen&&<><div className="commandInput"><span className="cmdPrompt">›</span><input aria-label="Console command" value={command} onChange={e=>setCommand(e.target.value)} onKeyDown={e=>e.key==='Enter'&&runCommand()} placeholder="Fixture 1 Thru 4 · At 75 · Patch 4 Robe MegaPointe At 225"/><button onClick={runCommand}>↵</button></div><div className="commandKeys">{['1','2','3','FIXTURE','4','5','6','THRU','7','8','9','AT','0','SPACE','BACK','ENTER'].map(k=><button key={k} className={['AT','THRU','FIXTURE','ENTER'].includes(k)?'keyFn':''} onClick={()=>addKey(k)}>{k==='SPACE'?'SPACE':k==='BACK'?'⌫':k}</button>)}<button className="keyWide" onClick={()=>addKey('FULL')}>FULL</button><button className="keyWide" onClick={()=>addKey('CLEAR')}>CLEAR INPUT</button></div></>}</div></main>:<main className="workspace">
   <aside className="panel"><div className="pbody groupOnly"><div className="groupManagerHead"><b>FIXTURE GROUPS</b><button className="btn small" onClick={createFixtureGroup}>＋</button></div>{groups.map((g,i)=><div key={g} className={'group '+(group===g?'sel':'')} onClick={()=>chooseGroup(g)}><span className="gicon">{i===0?'▦':i===1?'L':i===2?'R':i===3?'F':i===4?'U':'A'}</span>{g}<span className="count">{g==='All Fixtures'?fixtures.length:fixtures.filter(f=>f.group===g).length}</span>{g!=='All Fixtures'&&<span className="groupTools"><button title="Rename group" onClick={e=>{e.stopPropagation();renameFixtureGroup(g)}}>✎</button><button title="Delete group" onClick={e=>{e.stopPropagation();deleteFixtureGroup(g)}}>×</button></span>}</div>)}</div></aside>
   <section className="center">
    <div className="liveSplit">
    <div className="panel sheet"><div className="ph"><strong>FIXTURE SHEET</strong><span className="meta">{visible.length} FIXTURES · {selected.length} SELECTED</span></div><div className="sheettools fixtureTools"><div className="poolPager"><span>PAGE</span><button className="btn small" disabled={fixturePage===0} onClick={()=>setFixturePage(p=>Math.max(0,p-1))}>‹</button><b>{fixturePage+1} / {fixturePageCount}</b><button className="btn small" disabled={fixturePage>=fixturePageCount-1} onClick={()=>setFixturePage(p=>Math.min(fixturePageCount-1,p+1))}>›</button></div><input className="search" value={filter} onChange={e=>{setFilter(e.target.value);setFixturePage(0)}} placeholder="Filter fixtures…"/><button className="btn small fixtureActionStart" onClick={()=>setSelected(fixtures.map(f=>f.id))}>Select all</button><button className="btn small" onClick={()=>setSelected(visible.map(f=>f.id))}>Select visible</button><button className="btn small" onClick={()=>setSelected([])}>Clear</button></div><div className="tablewrap"><div className="fixtureGrid squareFixtureGrid">{pageFixtures.length===0?<div className="fixtureEmptyState"><span className="fixtureEmptyIcon">＋</span><b>NO FIXTURES</b><small>{filter.trim()?'No fixtures match this filter.':'Patch fixtures to populate this sheet.'}</small></div>:[...pageFixtures,...Array.from({length:Math.max(0,24-pageFixtures.length)},(_,i)=>({empty:true,key:`empty-${i}`}))].map((f,i)=>f.empty?<div key={f.key} className="fixtureTile emptyTile" aria-hidden="true"/>:<button key={f.id} className={'fixtureTile squareFixture '+(selected.includes(f.id)?'selected':'')} style={{'--fixture-color':f.color}} onClick={()=>toggle(f.id)} title={`${f.name} · U${f.uni} / ${f.addr}`}><span className="fixtureDot" style={{'--fixture-color':f.color,opacity:1}}/><b className="fixtureName">{f.name}</b><span className="fixtureAddress">{String(f.addr).padStart(3,'0')}</span></button>)}</div></div></div>
    <div className="panel scenePanel splitScenePanel"><div className="ph"><strong>SCENES</strong><span className="meta">{scenes.length} LOOKS</span></div><div className="sheettools sceneTools"><div className="poolPager"><span>PAGE</span><button className="btn small" disabled={scenePage===0} onClick={()=>setScenePage(p=>Math.max(0,p-1))}>‹</button><b>{scenePage+1} / {scenePageCount}</b><button className="btn small" disabled={scenePage>=scenePageCount-1} onClick={()=>setScenePage(p=>Math.min(scenePageCount-1,p+1))}>›</button></div><button className="btn small" onClick={storeScene}>＋ STORE LOOK</button><button className="btn small" disabled={!scenes.some(scene=>scene.id===activeScene)} onClick={()=>renameScene(activeScene)}>RENAME</button><label className="sceneColorTool" title="Selected scene tile color"><input type="color" aria-label="Scene tile color" value={scenes.find(scene=>scene.id===activeScene)?.tileColor||scenes.find(scene=>scene.id===activeScene)?.color||"#ffffff"} onChange={e=>updateScene(activeScene,{tileColor:e.target.value})}/></label><select className="btn small sceneIconSelect" aria-label="Scene icon" value={scenes.find(scene=>scene.id===activeScene)?.icon||"palette"} onChange={e=>updateScene(activeScene,{icon:e.target.value})}><option value="palette">COLOR</option><option value="zap">FLASH</option><option value="rainbow">RAINBOW</option><option value="sun">SUN</option><option value="moon">MOON</option><option value="waves">WAVES</option><option value="sparkles">FX</option><option value="music">MUSIC</option><option value="flame">FIRE</option><option value="snowflake">SNOW</option><option value="pulse">PULSE</option><option value="spotlight">SPOT</option><option value="circle-off">BLACKOUT</option></select><button className="btn small" onClick={()=>duplicateScene(activeScene)}>DUPLICATE</button><button className="btn small" onClick={()=>copyScene(activeScene)}>COPY</button><button className="btn small" disabled={!sceneClipboard} onClick={pasteSceneToTimeline}>PASTE TO TIMELINE</button></div><div className="sceneSheetGrid">{[...pageScenes,...Array.from({length:Math.max(0,24-pageScenes.length)},(_,i)=>({empty:true,id:`scene-empty-${i}`}))].map(sc=>sc.empty?<div key={sc.id} className="sceneSquare emptyScene"/>:<button key={sc.id} className={'sceneSquare '+(activeScene===sc.id?'active':'')} style={{'--scene-color':sc.color}} onClick={()=>recallScene(sc)} title={`${sc.name} · ${sc.dim}%`}><span className="sceneGlyph" style={{color:sc.tileColor||sc.color}}><SceneGlyph name={sc.icon||"palette"}/></span><b>{sc.name}</b><small>{sc.dim===0?'BLACKOUT':`${sc.dim}%`}</small></button>)}</div></div>
    </div>
    <div className="lower"><div className="panel"><div className="ph"><strong>PROGRAMMER</strong><span className="meta">{selected.length?`${selected.length} FIXTURES IN SELECTION`:'NO FIXTURES SELECTED'}</span></div><div className="pbody"><div className="viewtabs" style={{marginBottom:8}}>{['Dimmer','Position','Color','Beam'].map(a=><button className={attribute===a?'active':''} onClick={()=>setAttribute(a)} key={a}>{a.toUpperCase()}</button>)}</div>{attribute==='Dimmer'?<div className="proggrid"><div className="attr"><div className="attrtop">INTENSITY <span className="value">{chosen.length?Math.round(chosen.reduce((a,f)=>a+f.dim,0)/chosen.length):'—'}%</span></div><input className="range" type="range" min="0" max="100" value={chosen.length?Math.round(chosen.reduce((a,f)=>a+f.dim,0)/chosen.length):0} onChange={e=>update('dim',Number(e.target.value))}/><div className="attrtop"><span>0</span><span>50</span><span>100</span></div></div><div className="attr"><div className="attrtop">SHUTTER / STROBE <span className="value">OPEN</span></div><div className="encoderrow"><div className="encoder"><div className="dial"/><div className="encname">RATE</div><div className="encval">0 Hz</div></div><div className="encoder"><div className="dial"/><div className="encname">MODE</div><div className="encval">Open</div></div></div></div></div>:attribute==='Position'?<div className="proggrid"><div className="attr"><div className="attrtop">PAN <span className="value">{chosen[0]?.pan??'—'}°</span></div><input className="range" type="range" min="0" max="255" value={chosen[0]?.pan??0} onChange={e=>update('pan',Number(e.target.value))}/></div><div className="attr"><div className="attrtop">TILT <span className="value">{chosen[0]?.tilt??'—'}°</span></div><input className="range" type="range" min="0" max="255" value={chosen[0]?.tilt??0} onChange={e=>update('tilt',Number(e.target.value))}/></div><div className="attr" style={{gridColumn:'1/-1'}}><div className="attrtop">POSITION ENCODERS</div><div className="encoderrow">{['PAN','TILT','PAN FINE','TILT FINE'].map(t=><div className="encoder" key={t}><div className="dial"/><div className="encname">{t}</div><div className="encval">0.0°</div></div>)}</div></div></div>:attribute==='Color'?<><div className="attr colorWheelWrap" style={{marginBottom:7}}><div className="attrtop">COLOR WHEEL <span className="value">{activePalette}</span></div><div className="colorWheelRow"><button className="colorWheel" onClick={pickWheel} aria-label="Choose hue and saturation" title="Click the wheel to choose a color"><span/></button><div className="wheelInfo"><span className="wheelPreview" style={{background:chosen[0]?.color||'#3157ed'}}/><b>{chosen[0]?.color?.toUpperCase()||'—'}</b><small>HUE · SATURATION</small><input type="color" value={chosen[0]?.color||'#3157ed'} onChange={e=>{setActivePalette('CUSTOM');update('color',e.target.value)}} aria-label="Custom color"/></div></div></div><div className="palettegrid">{palette.slice(0,8).map(p=><button key={p.n} className={'pal '+(activePalette===p.n?'chosen':'')} onClick={()=>applyColor(p)}><div className="chip" style={{background:p.c}}/>{p.n}</button>)}</div></>:<div className="proggrid"><div className="attr"><div className="attrtop">GOBO</div><div className="encoderrow">{['OPEN','BREAKUP','DOT'].map(t=><button className="btn" key={t}>{t}</button>)}</div></div><div className="attr"><div className="attrtop">BEAM</div><div className="encoderrow">{['ZOOM','FOCUS','PRISM'].map(t=><button className="btn" key={t}>{t}</button>)}</div></div></div>}
</div></div>
     <div className="panel"><div className="ph"><strong>ATTRIBUTE ENCODERS</strong><span className="meta">BANK A</span></div><div className="pbody"><div className="encoderrow">{(attribute==='Position'?['PAN','TILT']:attribute==='Color'?['HUE','SAT']:attribute==='Beam'?['GOBO','ZOOM']:['DIM','SHUTTER']).map((t,i)=><div className="encoder" key={t}><div className="dial"/><div className="encname">{t}</div><div className="encval">{attribute==='Dimmer'?'100':i===0?'128':'64'}</div></div>)}</div><div className="subhead">ATTRIBUTE BANKS</div><div style={{display:'grid',gridTemplateColumns:'repeat(4,1fr)',gap:5}}>{['DIM','POS','COLOR','BEAM','GOBO','FOCUS','SHAPE','CONTROL'].map(a=><button key={a} className={'btn small '+(attribute.toUpperCase()===a?'active':'')} onClick={()=>setAttribute(a==='POS'?'Position':a==='COLOR'?'Color':a==='BEAM'||a==='GOBO'?'Beam':'Dimmer')}>{a}</button>)}</div><div className="subhead">PROGRAMMER ACTIONS</div><div style={{display:'flex',flexWrap:'wrap',gap:5}}><button className="btn small" onClick={()=>update('dim',100)}>FULL</button><button className="btn small" onClick={()=>update('dim',0)}>ZERO</button><button className="btn small" onClick={()=>setSelected([])}>CLEAR SEL</button><button className="btn small" onClick={()=>setFlash(!flash)}>HIGHLIGHT</button><select className="btn small" value={phaserAttribute} onChange={e=>{setPhaserAttribute(e.target.value);setPhaserLow(0);setPhaserHigh(e.target.value==='dim'?100:255)}}><option value="dim">DIMMER</option><option value="pan">PAN</option><option value="tilt">TILT</option><option value="red">RED</option><option value="green">GREEN</option><option value="blue">BLUE</option><option value="white">WHITE</option><option value="zoom">ZOOM</option><option value="focus">FOCUS</option><option value="shutter">SHUTTER</option><option value="strobe">STROBE</option></select><input className="btn small" type="number" value={phaserLow} onChange={e=>setPhaserLow(Number(e.target.value))} aria-label="Phaser low value"/><input className="btn small" type="number" value={phaserHigh} onChange={e=>setPhaserHigh(Number(e.target.value))} aria-label="Phaser high value"/><input className="btn small" type="number" min="0.01" max="60" step="0.1" value={phaserRate} onChange={e=>setPhaserRate(Number(e.target.value))} aria-label="Phaser rate"/><input className="btn small" type="number" min="1" max="64" value={phaserSteps} onChange={e=>setPhaserSteps(Number(e.target.value))} aria-label="Phaser steps"/><select className="btn small" value={phaserWaveform} onChange={e=>setPhaserWaveform(e.target.value)}><option value="sine">SINE</option><option value="ramp">RAMP</option><option value="triangle">TRIANGLE</option><option value="square">SQUARE</option></select><input className="btn small" type="number" min="0" max="1" step="0.05" value={phaserPhase} onChange={e=>setPhaserPhase(Number(e.target.value))} aria-label="Phaser phase offset"/><input className="btn small" type="number" min="0" max="1" step="0.05" value={phaserSpread} onChange={e=>setPhaserSpread(Number(e.target.value))} aria-label="Phaser fixture spread"/><button className="btn small" onClick={createDimmerPhaser}>＋ CREATE PHASER</button><select className="btn small" value={activePhaser||""} onChange={e=>setActivePhaser(e.target.value||null)}><option value="">SELECT PHASER</option>{phasers.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select><button className="btn small" disabled={!selected.length||!activePhaser} onClick={togglePhaser}>{phaserRunning?'STOP PHASER':'START PHASER'}</button></div></div></div>
    </div>
   </section>
   <aside className="rightcol">
    <div className="panel presetpanel"><div className="ph"><strong>PRESET POOLS</strong><span className="meta">RECALL / STORE</span></div><div className="pbody"><div className="viewtabs" style={{marginBottom:5}}>{['Color','Position','Gobo','Beam'].map(a=><button key={a} className={attribute===a?'active':''} onClick={()=>setAttribute(a)}>{a.toUpperCase()}</button>)}</div><div className="presetgrid">{[...(attribute==='Color'?palette:attribute==='Position'?[{n:'DOWNSTAGE',c:'#4b5563'},{n:'UPSTAGE',c:'#697482'},{n:'AUDIENCE',c:'#46566b'},{n:'CENTER',c:'#87919c'},{n:'STAGE L',c:'#596778'},{n:'STAGE R',c:'#596778'}]:(attribute==='Gobo'?[{n:'OPEN',c:'#68727e'},{n:'GOBO 1',c:'#4c5662'},{n:'GOBO 2',c:'#4c5662'},{n:'GOBO 3',c:'#4c5662'},{n:'GOBO 4',c:'#4c5662'},{n:'GOBO 5',c:'#4c5662'}]:[{n:'OPEN',c:'#68727e'},{n:'STROBE',c:'#4c5662'},{n:'NARROW',c:'#78828d'},{n:'WIDE',c:'#78828d'},{n:'PRISM',c:'#78828d'},{n:'PRISM OUT',c:'#78828d'}])),...attributePresets.filter(p=>p.attribute===attribute)].map(p=><button key={p.id||p.n} className={'preset '+(selectedAttributePreset===p.id?'active':'')} onClick={()=>applyPoolPreset(p)}><span className="mini" style={{background:p.c||p.values?.color||'#626a75'}}/><b>{p.name||p.n.toUpperCase()}</b></button>)}</div><div className="sceneActions"><button className="btn small" onClick={storeAttributePreset}>STORE</button><button className="btn small" disabled={!selectedAttributePreset} onClick={updateAttributePreset}>UPDATE</button><button className="btn small" disabled={!selectedAttributePreset} onClick={deleteAttributePreset}>DELETE</button></div></div></div>
    <div className={'commandDock '+(!cmdOpen?'collapsed':'')}>
   
   <div className="commandHead"><span><b>COMMAND LINE</b><small>{cmdHistory}</small></span><button className="dockToggle" onClick={()=>setCmdOpen(!cmdOpen)}>{cmdOpen?'−':'⌃'}</button></div>
   {cmdOpen&&<><div className="commandInput"><span className="cmdPrompt">›</span><input aria-label="Console command" value={command} onChange={e=>setCommand(e.target.value)} onKeyDown={e=>e.key==='Enter'&&runCommand()} placeholder="Fixture 1 Thru 4 · At 75 · Full"/><button onClick={runCommand}>↵</button></div><div className="commandKeys">{['1','2','3','FIXTURE','4','5','6','THRU','7','8','9','AT','0','SPACE','BACK','ENTER'].map(k=><button key={k} className={['AT','THRU','FIXTURE','ENTER'].includes(k)?'keyFn':''} onClick={()=>addKey(k)}>{k==='SPACE'?'SPACE':k==='BACK'?'⌫':k}</button>)}<button className="keyWide" onClick={()=>addKey('FULL')}>FULL</button><button className="keyWide" onClick={()=>addKey('CLEAR')}>CLEAR INPUT</button></div></>}
    </div>
   </aside>
  </main>}
  <footer className="bottom"><span><b>PROGRAMMER</b> {Object.keys(programmer.values).length?'ACTIVE':'CLEAR'}</span><span>SELECTED <b>{selected.length}</b></span><span>DMX PREVIEW <b>{dmxPreview.length} U · {dmxWarnings.length} WARN</b></span><span>PATCHED <b>{fixtures.length}</b></span><span>SYNC <b>INTERNAL</b></span><div className="master">GRAND MASTER <b>{master}%</b><input type="range" min="0" max="100" value={master} onChange={e=>setMaster(Number(e.target.value))}/></div></footer>
 </div>
}