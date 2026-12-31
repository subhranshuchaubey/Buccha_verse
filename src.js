import { createClient } from '@supabase/supabase-js';
import './style.css';

const $ = s => document.querySelector(s);
const params = new URLSearchParams(location.search);
const roomFromUrl = params.get('room');
let supabase, channel, room = roomFromUrl || '', playerId = crypto.randomUUID(), name = '', partner = null;
let x = 48, y = 68, facing = 1, currentPlace = 'Snowglow Square', lastMove = 0, walkTimer;
let players = {}, messages = [];
let datePlan = {dateTime:'',kind:'Surprise date',note:'A little adventure, just for us.',updatedBy:'',updatedAt:0};
let appearance = null;
function defaultAppearance(forName=name){return forName==='Bubba'?{hairStyle:'long',hairColor:'plum',outfitColor:'rose',accessory:'bow'}:{hairStyle:'short',hairColor:'dark',outfitColor:'blue',accessory:'none'};}
function cleanAppearance(a,forName=name){const d=defaultAppearance(forName),ok=(v,arr,f)=>arr.includes(v)?v:f;return {hairStyle:ok(a?.hairStyle,['short','spiky','bob','long','twin','wavy'],d.hairStyle),hairColor:ok(a?.hairColor,['dark','brown','blonde','plum','pink','silver','blue'],d.hairColor),outfitColor:ok(a?.outfitColor,['blue','rose','purple','mint','red','black','yellow'],d.outfitColor),accessory:ok(a?.accessory,['none','bow','star','crown','cap'],d.accessory)};}
function characterMarkup(characterName,style){const girl=characterName==='Bubba',a=cleanAppearance(style,characterName);return `<div class="character ${girl?'girl':'boy'} hair-${a.hairStyle} haircolor-${a.hairColor} outfit-${a.outfitColor} accessory-${a.accessory}"><span class="hair"></span><span class="head-accessory"></span><span class="head"><i class="eye eye-left"></i><i class="eye eye-right"></i><i class="smile"></i></span><span class="scarf"></span><span class="coat"><i class="arm arm-left"></i><i class="arm arm-right"></i></span><span class="skirt"></span><span class="bow"></span><span class="legs"><i></i><i></i></span></div>`;}
const app = $('#app');

function configReady(){ return !!(import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_ANON_KEY); }
function esc(s=''){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function shell(content){app.innerHTML=content;}
function landing(){
 shell(`<main class="landing"><div class="moon"></div><div class="intro"><div class="eyebrow">A LITTLE WORLD, JUST FOR TWO</div><h1>Buccha <span>Verse</span></h1><p class="sub">Our forever date <i>♡</i></p><p class="lead">Two cities. One snowy little universe.<br>Meet me where the lights never go out.</p>
 <section class="panel"><div class="roles"><div class="role"><span>🧑🏻‍🎤</span><b>Buccha</b><small>Creates the date</small></div><div class="heart">♡</div><div class="role"><span>👩🏻‍🎤</span><b>Bubba</b><small>Joins the date</small></div></div><label>Room code <small>(only needed when joining)</small></label><input id="room" maxlength="12" placeholder="Enter Buccha's room code" value="${esc(room)}"><div class="actions"><button id="create">Enter as Buccha ♡</button><button class="ghost" id="join">Join as Bubba</button></div><small>Your character names are fixed: Buccha and Bubba. Share the invitation link after creating the room.</small></section>
 <div class="tiny">✦ snowfall • little adventures • heartfelt moments ✦</div></div></main>`);
 $('#create').onclick=()=>start(true); $('#join').onclick=()=>start(false);
}
async function start(create){
 name=create?'Buccha':'Bubba'; room=$('#room').value.trim().toUpperCase();
 try{appearance=cleanAppearance(JSON.parse(localStorage.getItem('bvStyle-'+room+'-'+name)||'null'),name);}catch{appearance=defaultAppearance(name);}
 if(!configReady()){alert('The game needs a Supabase project first. Follow SETUP.md in the project folder to connect realtime multiplayer.');return;}
 if(create && !room) room=Math.random().toString(36).slice(2,8).toUpperCase();
 if(!room){alert('Enter the room code from your invitation.');return;}
 localStorage.sgRoom=room;
 history.replaceState({},'',`?room=${encodeURIComponent(room)}`);
 supabase=createClient(import.meta.env.VITE_SUPABASE_URL,import.meta.env.VITE_SUPABASE_ANON_KEY);
 channel=supabase.channel('snowglow-'+room,{config:{presence:{key:playerId},broadcast:{self:false}}});
 channel.on('presence',{event:'sync'},()=>{const state=channel.presenceState();players={};Object.values(state).flat().forEach(p=>{players[p.id]=p;if(p.id!==playerId){partner=p;if(p.datePlan && p.datePlan.updatedAt>datePlan.updatedAt)datePlan=p.datePlan;}});renderPlayers();refreshDatePlanUI();});
 channel.on('broadcast',{event:'move'},({payload})=>{if(payload.id!==playerId){players[payload.id]=payload;renderPlayers();}});
 channel.on('broadcast',{event:'chat'},({payload})=>{addChat(payload,false);});
 channel.on('broadcast',{event:'activity'},({payload})=>{showToast(payload.text);});
 channel.on('broadcast',{event:'date-plan'},({payload})=>{if(payload && payload.updatedAt>=datePlan.updatedAt){datePlan=payload;refreshDatePlanUI();showToast('Your shared date plan was updated ♡');}});
 channel.on('broadcast',{event:'appearance'},({payload})=>{if(payload?.id && payload.id!==playerId){players[payload.id]={...(players[payload.id]||{}),id:payload.id,name:payload.name,appearance:cleanAppearance(payload.appearance,payload.name)};renderPlayers();showToast(payload.name+' changed their look ♡');}});
 await channel.subscribe(async status=>{if(status==='SUBSCRIBED'){await channel.track({id:playerId,name,x,y,place:currentPlace,avatar:create?'boy':'girl',facing,walking:false,appearance});hub();}});
}

function hub(){
 shell(`<main class="hub"><header><div><div class="brand">✦ BUCCHA VERSE</div><small>ONE LITTLE UNIVERSE · JUST FOR TWO</small></div><div class="online" id="online">♡ Waiting for your person…</div><div class="hub-actions"><button class="share" id="enterWorld">Enter winter world ❄</button><button class="share" id="hubShare">Invite ♡</button></div></header>
 <section class="hub-hero"><div class="hub-kicker">WELCOME TO OUR WORLD</div><h1>Every moment is <em>ours.</em></h1><p>Choose where our story goes next, Buccha & Bubba.</p><div class="hub-hearts">♡　✦　♡</div></section>
 <section class="mode-grid">
 <button class="mode-card date-mode" id="openDate"><span class="mode-art">🌙❄️</span><span class="mode-tag">OUR LITTLE ESCAPE</span><strong>Custom Date</strong><small>Plan a date, wander together and make memories in our winter world.</small><b>Enter our date　→</b></button>
 <button class="mode-card adventure-mode" id="openAdventure"><span class="mode-art">🏔️🧭</span><span class="mode-tag">A JOURNEY FOR TWO</span><strong>Adventure</strong><small>Explore snowy mountains, golden savannas and mysterious islands.</small><b>Explore together　→</b><i>Coming next</i></button>
 <button class="mode-card uno-mode" id="openUno"><span class="mode-art">🃏💗</span><span class="mode-tag">A LITTLE FRIENDLY RIVALRY</span><strong>UNO</strong><small>Play cards, change the colours and try not to forget to say UNO.</small><b>Play together　→</b><i>Coming next</i></button>
 <button class="mode-card customize-mode" id="openCustomize"><span class="mode-art">🎨✨</span><span class="mode-tag">MAKE YOUR AVATAR YOURS</span><strong>Customize Characters</strong><small>Change hairstyles, hair colours, outfits and accessories for Buccha or Bubba.</small><b>Style our characters　→</b></button>
 </section><footer>MADE WITH ♡ FOR BUCCHA & BUBBA <span>ROOM ${esc(room)}</span></footer></main>`);
 $('#enterWorld').onclick=()=>world();
 $('#hubShare').onclick=()=>{const url=location.href;navigator.clipboard?.writeText(url).then(()=>showToast('Invitation link copied ♡')).catch(()=>prompt('Copy your invitation link:',url));};
 $('#openDate').onclick=()=>datePlanner();
 $('#openCustomize').onclick=()=>customizeScreen();
 $('#openAdventure').onclick=()=>showToast('Adventure mode is coming in the next update ♡');
 $('#openUno').onclick=()=>showToast('Two-player UNO is coming in the next update ♡');
 renderPlayers();
}

function customizeScreen(){
 const current=cleanAppearance(appearance,name);
 shell(`<main class="date-planner customize-screen"><header><div><div class="brand">🎨 CHARACTER STUDIO</div><small>MAKE BUCCHA OR BUBBA LOOK JUST RIGHT</small></div><div class="online" id="online">♡ Your room</div><button class="share" id="customInvite">Invite ♡</button></header>
 <section class="date-intro"><div class="hub-kicker">YOUR CHARACTER, YOUR STYLE</div><h1>Let's get <em>styled.</em></h1><p>Changes are saved for this room and shown to the other player.</p></section>
 <div class="custom-layout"><section class="date-form card"><h2>✨ Choose your look</h2>
 <label for="customHairStyle">Hairstyle</label><select id="customHairStyle"><option value="short">Short</option><option value="spiky">Spiky</option><option value="bob">Bob cut</option><option value="long">Long</option><option value="twin">Twin tails</option><option value="wavy">Wavy</option></select>
 <label for="customHairColor">Hair colour</label><select id="customHairColor"><option value="dark">Midnight black</option><option value="brown">Chocolate brown</option><option value="blonde">Honey blonde</option><option value="plum">Deep plum</option><option value="pink">Rose pink</option><option value="silver">Silver</option><option value="blue">Ocean blue</option></select>
 <label for="customOutfitColor">Outfit colour</label><select id="customOutfitColor"><option value="blue">Winter blue</option><option value="rose">Rose pink</option><option value="purple">Lavender</option><option value="mint">Mint green</option><option value="red">Cherry red</option><option value="black">Midnight</option><option value="yellow">Sunshine</option></select>
 <label for="customAccessory">Accessory</label><select id="customAccessory"><option value="none">None</option><option value="bow">Cute bow</option><option value="star">Star clip</option><option value="crown">Little crown</option><option value="cap">Winter cap</option></select>
 <button id="saveLook" class="save-date">Save my look ♡</button><button id="defaultLook" class="back-hub">Reset to default look</button><button id="customBack" class="back-hub">← Back to our world</button></section>
 <aside class="date-preview custom-preview card"><div class="preview-sparkle">✦　♡　✦</div><div class="preview-label">YOUR CHARACTER PREVIEW</div><div id="customCharacterPreview" class="custom-character-preview"></div><h2 id="customName">${esc(name)}</h2><p id="customSyncText">Your current style</p><div class="preview-footer">BUCCHA <span>♡</span> BUBBA</div></aside></div></main>`);
 $('#customHairStyle').value=current.hairStyle;$('#customHairColor').value=current.hairColor;$('#customOutfitColor').value=current.outfitColor;$('#customAccessory').value=current.accessory;
 ['customHairStyle','customHairColor','customOutfitColor','customAccessory'].forEach(id=>$('#'+id).onchange=refreshCustomizePreview);
 $('#saveLook').onclick=saveCharacterLook;$('#defaultLook').onclick=()=>{const d=defaultAppearance(name);setCustomizationForm(d);refreshCustomizePreview();};$('#customBack').onclick=()=>hub();
 $('#customInvite').onclick=()=>{const url=location.href;navigator.clipboard?.writeText(url).then(()=>showToast('Invitation link copied ♡')).catch(()=>prompt('Copy your invitation link:',url));};
 refreshCustomizePreview();renderPlayers();
}
function setCustomizationForm(a){$('#customHairStyle').value=a.hairStyle;$('#customHairColor').value=a.hairColor;$('#customOutfitColor').value=a.outfitColor;$('#customAccessory').value=a.accessory;}
function readCustomizationForm(){return cleanAppearance({hairStyle:$('#customHairStyle').value,hairColor:$('#customHairColor').value,outfitColor:$('#customOutfitColor').value,accessory:$('#customAccessory').value},name);}
function refreshCustomizePreview(){const target=$('#customCharacterPreview');if(!target)return;target.innerHTML=characterMarkup(name,readCustomizationForm());$('#customSyncText').textContent='Previewing your new style';}
async function saveCharacterLook(){appearance=readCustomizationForm();localStorage.setItem('bvStyle-'+room+'-'+name,JSON.stringify(appearance));players[playerId]={id:playerId,name,x,y,appearance};if(channel){await channel.send({type:'broadcast',event:'appearance',payload:{id:playerId,name,appearance}});await channel.track({id:playerId,name,x,y,place:currentPlace,avatar:name==='Bubba'?'girl':'boy',facing,walking:false,appearance,datePlan});}renderPlayers();$('#customSyncText').textContent='Saved for '+name+' and shared with your partner ♡';showToast('Your new look is saved ♡');}
function datePlanner(){
 shell(`<main class="date-planner"><header><div><div class="brand">♡ OUR CUSTOM DATE</div><small>PLAN A LITTLE MOMENT TOGETHER · ROOM ${esc(room)}</small></div><div class="online" id="online">♡ Waiting for your person…</div><button class="share" id="dateShare">Invite ♡</button></header>
 <section class="date-intro"><div class="hub-kicker">THE BEST DAY IS THE ONE WE CHOOSE</div><h1>Let's make a <em>date</em> of it.</h1><p>Pick a time, choose our kind of date and leave a little note.</p></section>
 <div class="date-layout"><section class="date-form card"><h2>💌 Plan our date</h2><label for="dateTime">Date & time</label><input id="dateTime" type="datetime-local" value="${esc(datePlan.dateTime)}">
 <label for="dateKind">What should we do?</label><select id="dateKind"><option>Surprise date</option><option>Ferris wheel date</option><option>Coffee date</option><option>Photo booth date</option><option>Movie night</option><option>Stargazing</option><option>Picnic together</option><option>Virtual dinner</option><option>Adventure day</option><option>Just us time</option><option value="Custom event">Custom event</option></select>
 <label for="customEvent">Name your event (optional)</label><input id="customEvent" maxlength="60" placeholder="e.g. Our midnight rooftop date">
 <label for="dateNote">A little note for each other</label><textarea id="dateNote" rows="4" maxlength="300" placeholder="What are you looking forward to?">${esc(datePlan.note)}</textarea><button id="saveDate" class="save-date">Save our date ♡</button><button id="backHub" class="back-hub">← Back to our world</button></section>
 <aside class="date-preview card"><div class="preview-sparkle">✦　♡　✦</div><div class="preview-label">OUR NEXT LITTLE MEMORY</div><h2 id="dateSummary">Choose a date and time…</h2><div class="preview-kind" id="dateKindSummary">${esc(datePlan.kind)}</div><p id="dateNoteSummary">${esc(datePlan.note)}</p><div class="sync-status" id="dateStatus">Your plans will sync when you save.</div><div class="preview-footer">BUCCHA <span>♡</span> BUBBA</div></aside></div></main>`);
 $('#dateShare').onclick=()=>{const url=location.href;navigator.clipboard?.writeText(url).then(()=>showToast('Invitation link copied ♡')).catch(()=>prompt('Copy your invitation link:',url));};
 $('#backHub').onclick=()=>hub();$('#dateKind').value=datePlan.kind;$('#customEvent').value=datePlan.customEvent||'';$('#saveDate').onclick=saveDatePlan;window.onkeydown=null;refreshDatePlanUI();renderPlayers();
}
function refreshDatePlanUI(){
 const di=$('#dateTime'),ki=$('#dateKind'),ni=$('#dateNote');if(di&&document.activeElement!==di)di.value=datePlan.dateTime||'';if(ki)ki.value=datePlan.kind||'Surprise date';if(ni&&document.activeElement!==ni)ni.value=datePlan.note||'';
 const summary=$('#dateSummary');if(summary)summary.textContent=datePlan.dateTime?new Date(datePlan.dateTime).toLocaleString([], {dateStyle:'full',timeStyle:'short'}):'Choose a date and time…';
 const k=$('#dateKindSummary');if(k)k.textContent=datePlan.kind==='Custom event'?(datePlan.customEvent||'Custom event'):datePlan.kind||'Surprise date';const n=$('#dateNoteSummary');if(n)n.textContent=datePlan.note||'A little note is waiting to be written.';const st=$('#dateStatus');if(st)st.textContent=datePlan.updatedBy?'Last saved by '+datePlan.updatedBy+' · shared live ♡':'Your plans will sync when you save.';$('#online').textContent=partner?'♡ '+partner.name+' is here with you':'♡ Waiting for your person…';
}
async function saveDatePlan(){
 const dateTime=$('#dateTime').value;if(!dateTime){showToast('Choose a date and time first ♡');$('#dateTime').focus();return;}
 datePlan={dateTime,kind:$('#dateKind').value,customEvent:$('#customEvent').value.trim(),note:$('#dateNote').value.trim(),updatedBy:name,updatedAt:Date.now()};refreshDatePlanUI();
 if(channel){await channel.send({type:'broadcast',event:'date-plan',payload:datePlan});await channel.track({id:playerId,name,x,y,place:currentPlace,avatar:name==='Bubba'?'girl':'boy',facing,walking:false,datePlan});}
 showToast('Your date plan is saved and shared ♡');
}
function world(){
 shell(`<main class="game"><header><div><div class="brand">❄ BUCCHA VERSE</div><small>OUR FOREVER DATE · ROOM ${esc(room)}</small></div><div class="online" id="online">♡ Waiting for your person…</div><button class="share" id="share">Invite ♡</button></header>
 <section class="scene" id="scene"><div class="stars"></div><div class="aurora"></div><div class="mountains"></div><div class="moon2">☾</div><div class="sign">BUCCHA VERSE <span>OUR LITTLE WORLD</span></div><div class="tree t1">🎄</div><div class="tree t2">🎄</div><div class="cabin">🏠<small>LOVE LETTER LODGE</small></div><div class="cafe">☕<small>THE WARM CUP</small></div><div class="wheel">🎡<small>SKY OF US</small></div><div class="pier">✨<small>WISHING PIER</small></div><div id="actors"></div><div class="snow"></div></section>
 <div class="under"><div class="place" id="place">📍 Snowglow Square</div><div class="controls"><button id="left">←</button><button id="up">↑</button><button id="down">↓</button><button id="right">→</button></div><span class="hint">Use arrow keys or buttons to walk</span></div>
 <nav class="activities"><button data-place="Sky of Us">🎡<span>Ferris wheel</span></button><button data-place="The Warm Cup">☕<span>Hot chocolate</span></button><button data-place="Photo Corner">📸<span>Photo booth</span></button><button data-place="Love Letter Lodge">💌<span>Love letters</span></button><button data-place="Wishing Pier">✨<span>Make a wish</span></button></nav>
 <section class="bottom"><div class="card"><h3>💗 Little date moments</h3><p id="prompt">Take my hand and let's wander beneath the winter lights.</p><button id="moment">Give us a moment ♡</button></div><div class="card chat"><h3>💬 Notes between us</h3><div id="messages"></div><div class="send"><input id="chatText" maxlength="180" placeholder="Send a sweet little note…"><button id="send">Send</button></div></div></section></main>`);
 $('#share').onclick=()=>{const url=location.href; navigator.clipboard?.writeText(url).then(()=>showToast('Invitation link copied ♡')).catch(()=>prompt('Copy your invitation link:',url));};
 $('#left').onclick=()=>move(-3,0);$('#right').onclick=()=>move(3,0);$('#up').onclick=()=>move(0,-3);$('#down').onclick=()=>move(0,3);
 document.querySelectorAll('[data-place]').forEach(b=>b.onclick=()=>visit(b.dataset.place));
 $('#moment').onclick=moment;$('#send').onclick=sendChat;$('#chatText').onkeydown=e=>{if(e.key==='Enter')sendChat();};
 window.onkeydown=e=>{if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)){e.preventDefault();move(e.key==='ArrowLeft'?-2:e.key==='ArrowRight'?2:0,e.key==='ArrowUp'?-2:e.key==='ArrowDown'?2:0);}};
 renderPlayers();
}
function move(dx,dy){if(dx)facing=dx<0?-1:1;x=Math.max(5,Math.min(95,x+dx));y=Math.max(43,Math.min(91,y+dy));const me={id:playerId,name,x,y,place:currentPlace,facing,walking:true,avatar:name==='Bubba'?'girl':'boy',appearance};players[playerId]=me;channel?.send({type:'broadcast',event:'move',payload:me});renderPlayers();clearTimeout(walkTimer);walkTimer=setTimeout(()=>{me.walking=false;players[playerId]=me;channel?.send({type:'broadcast',event:'move',payload:me});renderPlayers();},280);}
function renderPlayers(){
 const a=$('#actors');if(!a)return;
 const all=Object.values(players);if(!all.some(p=>p.id===playerId))all.push({id:playerId,name,x,y});
 a.innerHTML=all.map(p=>`<div class="avatar ${p.id===playerId?'mine':''} ${p.walking?'walking':''} ${p.facing===-1?'face-left':''}" style="left:${p.x}%;top:${p.y}%">${characterMarkup(p.name,p.appearance)}<b>${esc(p.name)}</b><i class="heart">♡</i></div>`).join('');
 $('#online').textContent=partner?`♡ ${esc(partner.name)} is here with you`:'♡ Waiting for your person…';
}
function visit(place){currentPlace=place;$('#place').textContent='📍 '+place;channel?.send({type:'broadcast',event:'activity',payload:{text:name+' came to '+place+' ♡'}});const prompts={'Sky of Us':'At the top of the wheel, what would you whisper to me?','The Warm Cup':'Choose our drinks and enjoy a little café date.','Photo Corner':'Pick a pose and make a tiny keepsake together.','Love Letter Lodge':'Write one thing you wish you could tell me face to face.','Wishing Pier':'Close your eyes. Make one wish for us.'};$('#prompt').textContent=prompts[place]||'Stay close, even when the world is far away.';openActivity(place);}
function openActivity(place){
 const configs={
 'Sky of Us':{icon:'🎡',title:'A ride above the stars',intro:'The city lights are glowing below. What kind of view should we share?',choices:['Snowfall sparkle','Golden sunset','Midnight city lights'],label:'A little whisper for the ride…',action:'Share our ride ♡'},
 'The Warm Cup':{icon:'☕',title:'The Warm Cup café',intro:'Two warm drinks, one cosy table. What are we ordering?',choices:['Hot chocolate','Vanilla latte','Strawberry milk','Caramel coffee'],label:'Add a sweet café note…',action:'Place our order ♡'},
 'Photo Corner':{icon:'📸',title:'Our little photo booth',intro:'Choose a frame and pose. This creates a shared keepsake card in the game.',choices:['♡ Pink hearts','❄ Snowy sparkle','✨ Golden memories'],label:'Our pose / caption…',action:'Make our keepsake ♡'},
 'Love Letter Lodge':{icon:'💌',title:'A letter just for you',intro:'Write a little message to your favourite person.',choices:[],label:'Dear you…',action:'Send our letter ♡'},
 'Wishing Pier':{icon:'✨',title:'Make a wish together',intro:'A quiet moment by the water. What do you wish for us?',choices:['More adventures','A long hug soon','A lifetime of little dates'],label:'Your wish…',action:'Share our wish ♡'}
 };
 const d=configs[place]||configs['Wishing Pier'];
 const choices=d.choices.map((v,i)=>'<button type="button" class="activity-choice '+(i===0?'selected':'')+'" data-choice="'+esc(v)+'">'+esc(v)+'</button>').join('');
 const html='<div class="activity-backdrop" id="activityBackdrop"><section class="activity-modal card" role="dialog" aria-modal="true"><button class="activity-close" id="closeActivity" aria-label="Close">×</button><div class="activity-icon">'+d.icon+'</div><div class="hub-kicker">A LITTLE DATE MOMENT</div><h2>'+d.title+'</h2><p>'+d.intro+'</p><div class="activity-choices">'+choices+'</div><label for="activityNote">'+d.label+'</label><textarea id="activityNote" maxlength="180" rows="3" placeholder="Write something sweet…"></textarea><button id="completeActivity" class="save-date">'+d.action+'</button><div id="activityResult" class="activity-result" aria-live="polite"></div></section></div>';
 app.insertAdjacentHTML('beforeend',html);
 let selected=d.choices[0]||'';
 document.querySelectorAll('.activity-choice').forEach(b=>b.onclick=()=>{selected=b.dataset.choice;document.querySelectorAll('.activity-choice').forEach(x=>x.classList.toggle('selected',x===b));});
 $('#closeActivity').onclick=closeActivity;
 $('#activityBackdrop').onclick=e=>{if(e.target.id==='activityBackdrop')closeActivity();};
 $('#completeActivity').onclick=()=>{const note=$('#activityNote').value.trim();const message=name+' at '+place+': '+selected+(note?' — '+note:'')+' ♡';channel?.send({type:'broadcast',event:'activity',payload:{text:message}});if(place==='Love Letter Lodge'&&note){const msg={name,text:note,id:playerId};addChat(msg,true);channel?.send({type:'broadcast',event:'chat',payload:msg});}$('#activityResult').textContent=place==='Photo Corner'?'♡ Keepsake made! Your frame and caption are ready to share.':'♡ Shared with your person!';showToast('A little moment shared ♡');};
}
function closeActivity(){const modal=$('#activityBackdrop');if(modal)modal.remove();}
function moment(){const moments=['If I could pause time, I would pause it right here with you. ♡','Tell me one tiny thing that made you smile today.','Imagine I just reached for your hand. Hold it for ten seconds.','Pick our next real-life date: sunrise, rainy café or stargazing?','Send me a voice note saying what you would whisper at midnight.','Three words for us, right now?'];const p=moments[Math.floor(Math.random()*moments.length)];$('#prompt').textContent=p;channel.send({type:'broadcast',event:'activity',payload:{text:`${name} opened a little date moment ♡`}});}
function sendChat(){const input=$('#chatText'),text=input.value.trim();if(!text)return;const msg={name,text,id:playerId};addChat(msg,true);channel.send({type:'broadcast',event:'chat',payload:msg});input.value='';}
function addChat(m,own){const box=$('#messages');if(!box)return;box.insertAdjacentHTML('beforeend',`<div class="bubble ${own?'own':''}"><b>${esc(m.name)}</b><span>${esc(m.text)}</span></div>`);box.scrollTop=box.scrollHeight;}
function showToast(t){const old=$('.toast');old?.remove();const el=document.createElement('div');el.className='toast';el.textContent=t;document.body.append(el);setTimeout(()=>el.remove(),2600);}
landing();
