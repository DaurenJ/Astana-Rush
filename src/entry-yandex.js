import { platform } from './platform.js';
    window.addEventListener('astana-ready',()=>platform.markReady(),{once:true});
    document.getElementById('game').addEventListener('contextmenu',e=>e.preventDefault());
    platform.init().then(()=>{window.__loaderLanguage?.(platform.language);return import('./main.js').then(m=>m.runGame());}).catch(error=>window.__boot.fail(error));
