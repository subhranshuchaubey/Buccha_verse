import { createClient } from '@supabase/supabase-js';
import './style.css';

const $ = s => document.querySelector(s);
const params = new URLSearchParams(location.search);
const roomFromUrl = params.get('room');
let supabase, channel, room = roomFromUrl || '', playerId = crypto.randomUUID(), name = '', partner = null, isHost = false;
let x = 48, y = 68, facing = 1, currentPlace = 'Snowglow Square', lastMove = 0, walkTimer;
let players = {}, messages = [];
let datePlan = {dateTime:'',kind:'Surprise date',note:'A little adventure, just for us.',updatedBy:'',updatedAt:0};
let appearance = null;
let activeDate = null;
let selectedPhotoPose = 'Heart hands';
let capturedPhoto = '';
function defaultAppearance(forName=name){return forName==='Bubba'?{hairStyle:'long',hairColor:'plum',outfitColor:'rose',accessory:'bow'}:{hairStyle:'short',hairColor:'dark',outfitColor:'blue',accessory:'none'};}
function cleanAppearance(a,forName=name){const d=defaultAppearance(forName),ok=(v,arr,f)=>arr.includes(v)?v:f;return {hairStyle:ok(a?.hairStyle,['short','spiky','bob','long','twin','wavy'],d.hairStyle),hairColor:ok(a?.hairColor,['dark','brown','blonde','plum','pink','silver','blue'],d.hairColor),outfitColor:ok(a?.outfitColor,['blue','rose','purple','mint','red','black','yellow'],d.outfitColor),accessory:ok(a?.accessory,['none','bow','star','crown','cap'],d.accessory)};}
function characterMarkup(characterName,style){const girl=characterName==='Bubba',a=cleanAppearance(style,characterName);return `<div class="character ${girl?'girl':'boy'} hair-${a.hairStyle} haircolor-${a.hairColor} outfit-${a.outfitColor} accessory-${a.accessory}"><span class="hair"></span><span class="head-accessory"></span><span class="head"><i class="eye eye-left"></i><i class="eye eye-right"></i><i class="smile"></i></span><span class="scarf"></span><span class="coat"><i class="arm arm-left"></i><i class="arm arm-right"></i></span><span class="skirt"></span><span class="bow"></span><span class="legs"><i></i><i></i></span></div>`;}
const app = $('#app');

function configReady(){ return !!(import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_ANON_KEY); }
function esc(s=''){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function shell(content){app.innerHTML=content;}
function landing(){
 shell(`<main class="landing"><div class="moon"></div><div class="intro"><div class="eyebrow">A LITTLE WORLD, JUST FOR TWO</div><h1>Buccha <span>Verse</span></h1><p class="sub">Our forever date <i>♡</i></p><p class="lead">Two cities. One snowy little universe.<br>Meet me where the lights never go out.</p>
 <section class="panel"><div class="roles"><div class="role"><span>🧑🏻‍🎤</span><b>Buccha</b><small>Creates the date</small></div><div class="heart">♡</div><div class="role"><span>👩🏻‍🎤</span><b>Bubba</b><small>Joins the date</small></div></div><label>Your character</label><select id="playerRole"><option value="Buccha">Buccha</option><option value="Bubba">Bubba</option></select><label>Room code <small>(leave blank when creating)</small></label><input id="room" maxlength="12" placeholder="Enter the room code to join" value="${esc(room)}"><div class="actions"><button id="create">Create room ♡</button><button class="ghost" id="join">Join room</button></div><small>The room creator becomes Host and can start Custom Date, Adventure and UNO. Choose either character.</small></section>
 <div class="tiny">✦ snowfall • little adventures • heartfelt moments ✦</div></div></main>`);
 $('#create').onclick=()=>start(true,$('#playerRole').value); $('#join').onclick=()=>start(false,$('#playerRole').value);
}
async function start(create,selectedName='Buccha'){
 name=selectedName; isHost=!!create; room=$('#room').value.trim().toUpperCase();
 try{appearance=cleanAppearance(JSON.parse(localStorage.getItem('bvStyle-'+room+'-'+name)||'null'),name);}catch{appearance=defaultAppearance(name);}
 if(!configReady()){alert('The game needs a Supabase project first. Follow SETUP.md in the project folder to connect realtime multiplayer.');return;}
 if(create && !room) room=Math.random().toString(36).slice(2,8).toUpperCase();
 if(!room){alert('Enter the room code from your invitation.');return;}
 localStorage.sgRoom=room;
 history.replaceState({},'',`?room=${encodeURIComponent(room)}`);
 supabase=createClient(import.meta.env.VITE_SUPABASE_URL,import.meta.env.VITE_SUPABASE_ANON_KEY);
 channel=supabase.channel('snowglow-'+room,{config:{presence:{key:playerId},broadcast:{self:false}}});
 channel.on('presence',{event:'sync'},()=>{const state=channel.presenceState();partner=null;players={};Object.values(state).flat().forEach(p=>{players[p.id]=p;if(p.id===playerId)isHost=!!p.isHost;if(p.id!==playerId){partner=p;if(p.datePlan && p.datePlan.updatedAt>datePlan.updatedAt)datePlan=p.datePlan;}});renderPlayers();refreshDatePlanUI();});
 channel.on('broadcast',{event:'move'},({payload})=>{if(payload.id!==playerId){players[payload.id]=payload;renderPlayers();}});
 channel.on('broadcast',{event:'chat'},({payload})=>{addChat(payload,false);});
 channel.on('broadcast',{event:'activity'},({payload})=>{showToast(payload.text);});
 channel.on('broadcast',{event:'date-plan'},({payload})=>{if(payload && payload.updatedAt>=datePlan.updatedAt){datePlan=payload;refreshDatePlanUI();showToast('Your shared date plan was updated ♡');}});
 channel.on('broadcast',{event:'date-start'},({payload})=>{if(payload){activeDate=payload;startDateExperience(payload,false);}});
 channel.on('broadcast',{event:'photo-saved'},()=>{if($('#albumGrid'))loadAlbum();});
 channel.on('broadcast',{event:'adventure-state'},({payload})=>{if(payload){adventureState=payload;if($('#adventureRoot'))renderAdventureState();}});
 channel.on('broadcast',{event:'adventure-request'},()=>{if(adventureState)channel?.send({type:'broadcast',event:'adventure-state',payload:adventureState});});
 channel.on('broadcast',{event:'uno-state'},({payload})=>{if(payload){const changed=unoState?.turn!==payload.turn||unoState?.discard?.length!==payload.discard?.length;unoState=payload;if(changed)playSfx('turn');if($('#unoRoot'))renderUnoState();}});
 channel.on('broadcast',{event:'uno-request'},()=>{if(isHost&&unoState)sendUnoState();});
 channel.on('broadcast',{event:'appearance'},({payload})=>{if(payload?.id && payload.id!==playerId){players[payload.id]={...(players[payload.id]||{}),id:payload.id,name:payload.name,appearance:cleanAppearance(payload.appearance,payload.name)};renderPlayers();showToast(payload.name+' changed their look ♡');}});
 await channel.subscribe(async status=>{if(status==='SUBSCRIBED'){await channel.track({id:playerId,name,x,y,place:currentPlace,avatar:name==='Bubba'?'girl':'boy',facing,walking:false,appearance,isHost});hub();}});
}

function hub(){
 shell(`<main class="hub"><header><div><div class="brand">✦ BUCCHA VERSE</div><small>ONE LITTLE UNIVERSE · JUST FOR TWO</small></div><div class="online" id="online">♡ Waiting for your person…</div><div class="hub-actions"><button class="share" id="enterWorld">Enter winter world ❄</button><button class="share" id="openAlbum">Our Album ♡</button><button class="share" id="hubShare">Invite ♡</button></div></header>
 <section class="hub-hero"><div class="hub-kicker">WELCOME TO OUR WORLD</div><h1>Every moment is <em>ours.</em></h1><p>Choose where our story goes next, Buccha & Bubba.</p><div class="hub-hearts">♡　✦　♡</div></section>
 <section class="mode-grid">
 <button class="mode-card date-mode" id="openDate"><span class="mode-art">🌙❄️</span><span class="mode-tag">OUR LITTLE ESCAPE</span><strong>Custom Date</strong><small>Plan a date, wander together and make memories in our winter world.</small><b>Enter our date　→</b></button>
 <button class="mode-card adventure-mode" id="openAdventure"><span class="mode-art">🏔️🧭</span><span class="mode-tag">A JOURNEY FOR TWO</span><strong>Adventure</strong><small>Explore snowy mountains, golden savannas and mysterious islands.</small><b>Explore together　→</b></button>
 <button class="mode-card uno-mode" id="openUno"><span class="mode-art">🃏💗</span><span class="mode-tag">A LITTLE FRIENDLY RIVALRY</span><strong>UNO</strong><small>Play cards, change the colours and try not to forget to say UNO.</small><b>Play together　→</b></button>
 <button class="mode-card customize-mode" id="openCustomize"><span class="mode-art">🎨✨</span><span class="mode-tag">MAKE YOUR AVATAR YOURS</span><strong>Customize Characters</strong><small>Change hairstyles, hair colours, outfits and accessories for Buccha or Bubba.</small><b>Style our characters　→</b></button>
 </section><footer>MADE WITH ♡ FOR BUCCHA & BUBBA <span>ROOM ${esc(room)}</span></footer></main>`);
 $('#enterWorld').onclick=()=>world();$('#openAlbum').onclick=albumScreen;
 $('#hubShare').onclick=()=>{const url=location.href;navigator.clipboard?.writeText(url).then(()=>showToast('Invitation link copied ♡')).catch(()=>prompt('Copy your invitation link:',url));};
 $('#openDate').onclick=()=>datePlanner();
 $('#openCustomize').onclick=()=>customizeScreen();
 $('#openAdventure').onclick=()=>adventureScreen();
 $('#openUno').onclick=()=>unoScreen();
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
 shell(`<main class="date-planner"><header><div><div class="brand">♡ OUR CUSTOM DATE</div><small>PLAN A LITTLE MOMENT TOGETHER · ROOM ${esc(room)}</small></div><div class="online" id="online">♡ Waiting for your person…</div><button class="share" id="dateAlbum">Our Album ♡</button><button class="share" id="dateShare">Invite ♡</button></header>
 <section class="date-intro"><div class="hub-kicker">THE BEST DAY IS THE ONE WE CHOOSE</div><h1>Let's make a <em>date</em> of it.</h1><p>Pick a time, choose our kind of date and leave a little note.</p></section>
 <div class="date-layout"><section class="date-form card"><h2>💌 Plan our date</h2><label for="dateTime">Date & time</label><input id="dateTime" type="datetime-local" value="${esc(datePlan.dateTime)}">
 <label for="dateKind">What should we do?</label><select id="dateKind"><option>Surprise date</option><option>Ferris wheel date</option><option>Coffee date</option><option>Photo booth date</option><option>Movie night</option><option>Stargazing</option><option>Picnic together</option><option>Virtual dinner</option><option>Adventure day</option><option>Just us time</option><option value="Custom event">Custom event</option></select>
 <label for="customEvent">Name your event (optional)</label><input id="customEvent" maxlength="60" placeholder="e.g. Our midnight rooftop date">
 <label for="dateNote">A little note for each other</label><textarea id="dateNote" rows="4" maxlength="300" placeholder="What are you looking forward to?">${esc(datePlan.note)}</textarea><button id="saveDate" class="save-date">Save our date ♡</button><button id="startDate" class="save-date start-date">Start our date together ♡</button><p class="start-hint" id="startHint">Both of you must join the room before starting together.</p><button id="backHub" class="back-hub">← Back to our world</button></section>
 <aside class="date-preview card"><div class="preview-sparkle">✦　♡　✦</div><div class="preview-label">OUR NEXT LITTLE MEMORY</div><h2 id="dateSummary">Choose a date and time…</h2><div class="preview-kind" id="dateKindSummary">${esc(datePlan.kind)}</div><p id="dateNoteSummary">${esc(datePlan.note)}</p><div class="sync-status" id="dateStatus">Your plans will sync when you save.</div><div class="preview-footer">BUCCHA <span>♡</span> BUBBA</div></aside></div></main>`);
 $('#dateAlbum').onclick=albumScreen;
 $('#dateShare').onclick=()=>{const url=location.href;navigator.clipboard?.writeText(url).then(()=>showToast('Invitation link copied ♡')).catch(()=>prompt('Copy your invitation link:',url));};
 $('#backHub').onclick=()=>hub();$('#startDate').onclick=startOurDate;$('#dateKind').value=datePlan.kind;$('#customEvent').value=datePlan.customEvent||'';$('#saveDate').onclick=saveDatePlan;window.onkeydown=null;refreshDatePlanUI();renderPlayers();
}
function refreshDatePlanUI(){
 const di=$('#dateTime'),ki=$('#dateKind'),ni=$('#dateNote');if(di&&document.activeElement!==di)di.value=datePlan.dateTime||'';if(ki)ki.value=datePlan.kind||'Surprise date';if(ni&&document.activeElement!==ni)ni.value=datePlan.note||'';
 const summary=$('#dateSummary');if(summary)summary.textContent=datePlan.dateTime?new Date(datePlan.dateTime).toLocaleString([], {dateStyle:'full',timeStyle:'short'}):'Choose a date and time…';
 const start=$('#startDate');if(start)start.disabled=!partner;const hint=$('#startHint');if(hint)hint.textContent=partner?'Both of you are here. Ready to begin?':'Your person needs to join the room before you can start together.';const k=$('#dateKindSummary');if(k)k.textContent=datePlan.kind==='Custom event'?(datePlan.customEvent||'Custom event'):datePlan.kind||'Surprise date';const n=$('#dateNoteSummary');if(n)n.textContent=datePlan.note||'A little note is waiting to be written.';const st=$('#dateStatus');if(st)st.textContent=datePlan.updatedBy?'Last saved by '+datePlan.updatedBy+' · shared live ♡':'Your plans will sync when you save.';$('#online').textContent=partner?'♡ '+partner.name+' is here with you':'♡ Waiting for your person…';
}
async function saveDatePlan(){
 const dateTime=$('#dateTime').value;if(!dateTime){showToast('Choose a date and time first ♡');$('#dateTime').focus();return;}
 datePlan={dateTime,kind:$('#dateKind').value,customEvent:$('#customEvent').value.trim(),note:$('#dateNote').value.trim(),updatedBy:name,updatedAt:Date.now()};refreshDatePlanUI();
 if(channel){await channel.send({type:'broadcast',event:'date-plan',payload:datePlan});await channel.track({id:playerId,name,x,y,place:currentPlace,avatar:name==='Bubba'?'girl':'boy',facing,walking:false,datePlan});}
 showToast('Your date plan is saved and shared ♡');
}
function world(){
 shell(`<main class="game"><header><div><div class="brand">❄ BUCCHA VERSE</div><small>OUR FOREVER DATE · ROOM ${esc(room)}</small></div><div class="online" id="online">♡ Waiting for your person…</div><div class="hub-actions"><button class="share" id="worldAlbum">Our Album ♡</button><button class="share" id="share">Invite ♡</button></div></header>
 <section class="scene" id="scene"><div class="stars"></div><div class="aurora"></div><div class="mountains"></div><div class="moon2">☾</div><div class="sign">BUCCHA VERSE <span>OUR LITTLE WORLD</span></div><div class="tree t1">🎄</div><div class="tree t2">🎄</div><div class="cabin">🏠<small>LOVE LETTER LODGE</small></div><div class="cafe">☕<small>THE WARM CUP</small></div><div class="photobooth">📸<small>OUR PHOTO BOOTH</small></div><div class="wheel">🎡<small>SKY OF US</small></div><div class="pier">✨<small>WISHING PIER</small></div><div id="actors"></div><div class="snow"></div></section>
 <div class="under"><div class="place" id="place">📍 Snowglow Square</div><div class="controls"><button id="left">←</button><button id="up">↑</button><button id="down">↓</button><button id="right">→</button></div><span class="hint">Use arrow keys or buttons to walk</span></div>
 <nav class="activities"><button data-place="Sky of Us">🎡<span>Ferris wheel</span></button><button data-place="The Warm Cup">☕<span>Hot chocolate</span></button><button data-place="Photo Corner">📸<span>Photo booth</span></button><button data-place="Love Letter Lodge">💌<span>Love letters</span></button><button data-place="Wishing Pier">✨<span>Make a wish</span></button></nav>
 <section class="bottom"><div class="card"><h3>💗 Little date moments</h3><p id="prompt">Take my hand and let's wander beneath the winter lights.</p><button id="moment">Give us a moment ♡</button></div><div class="card chat"><h3>💬 Notes between us</h3><div id="messages"></div><div class="send"><input id="chatText" maxlength="180" placeholder="Send a sweet little note…"><button id="send">Send</button></div></div></section></main>`);
 $('#worldAlbum').onclick=albumScreen;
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
function visit(place){currentPlace=place;const spots={'Sky of Us':[48,46],'The Warm Cup':[72,75],'Photo Corner':[62,76],'Love Letter Lodge':[25,76],'Wishing Pier':[88,60]};const spot=spots[place];if(spot){x=spot[0];y=spot[1];const me={id:playerId,name,x,y,place,facing,walking:false,appearance};players[playerId]=me;channel?.send({type:'broadcast',event:'move',payload:me});renderPlayers();}$('#place').textContent='📍 '+place;channel?.send({type:'broadcast',event:'activity',payload:{text:name+' came to '+place+' ♡'}});const prompts={'Sky of Us':'At the top of the wheel, what would you whisper to me?','The Warm Cup':'Choose our drinks and enjoy a little café date.','Photo Corner':'Pick a pose and make a tiny keepsake together.','Love Letter Lodge':'Write one thing you wish you could tell me face to face.','Wishing Pier':'Close your eyes. Make one wish for us.'};$('#prompt').textContent=prompts[place]||'Stay close, even when the world is far away.';openActivity(place);}
function openActivity(place){
 if(place==='Photo Corner'){photoBooth();return;}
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

function startOurDate(){if(!isHost){showToast('Only the room creator (Host) can start this date ♡');return;}if(!partner){showToast('Wait for both Buccha and Bubba to join the room ♡');return;}if(!datePlan.dateTime){showToast('Save your date and time first ♡');return;}activeDate={...datePlan,startedAt:Date.now(),startedBy:name};channel?.send({type:'broadcast',event:'date-start',payload:activeDate});startDateExperience(activeDate,true);}
function startDateExperience(plan,announce){const kind=(plan.kind==='Custom event'?plan.customEvent:plan.kind)||'Surprise date';let place='Sky of Us';if(/coffee|café|cafe/i.test(kind))place='The Warm Cup';else if(/photo/i.test(kind))place='Photo Corner';else if(/letter/i.test(kind))place='Love Letter Lodge';else if(/wish|star|stargaz/i.test(kind))place='Wishing Pier';else if(/picnic|movie|virtual|surprise|adventure|just us/i.test(kind))place='Photo Corner';world();setTimeout(()=>{visit(place);if(announce)showToast('Your date has started together ♡');},100);}
function drawPhotoPerson(ctx,cx,base,n,a,pose,isLeft){
 const hair={dark:'#30213c',brown:'#74452f',blonde:'#e5bd65',plum:'#542c65',pink:'#e887b8',silver:'#c4c8d9',blue:'#477bb7'}[a.hairColor]||'#30213c';
 const coat={blue:'#547db9',rose:'#d86ca9',purple:'#8e75c7',mint:'#5eaa9a',red:'#b94c60',black:'#414052',yellow:'#d6a642'}[a.outfitColor]||'#547db9';
 const skin='#f5c9ae';
 ctx.save();ctx.translate(cx,base);
 // Feet and legs
 ctx.fillStyle='#34344f';ctx.beginPath();ctx.roundRect(-22,-75,17,70,8);ctx.roundRect(5,-75,17,70,8);ctx.fill();
 ctx.fillStyle='#fff0f7';ctx.beginPath();ctx.ellipse(-14,-5,15,7,0,0,Math.PI*2);ctx.ellipse(14,-5,15,7,0,0,Math.PI*2);ctx.fill();
 // Outfit
 ctx.fillStyle=coat;ctx.beginPath();ctx.roundRect(-35,-166,70,100,22);ctx.fill();
 if(n==='Bubba'){ctx.beginPath();ctx.moveTo(-36,-105);ctx.lineTo(36,-105);ctx.lineTo(49,-57);ctx.lineTo(-49,-57);ctx.closePath();ctx.fill();}
 // Arms are deliberately different for each pose. Inner arms meet between the two characters.
 ctx.strokeStyle=skin;ctx.lineWidth=17;ctx.lineCap='round';ctx.lineJoin='round';
 const inner=isLeft?1:-1;
 function arm(points){ctx.beginPath();ctx.moveTo(points[0][0],points[0][1]);for(let i=1;i<points.length;i+=2){if(points[i+1])ctx.quadraticCurveTo(points[i][0],points[i][1],points[i+1][0],points[i+1][1]);else ctx.lineTo(points[i][0],points[i][1]);}ctx.stroke();}
 // Outer arm
 if(pose==='Peace signs'){arm([[-29,-148],[-55,-176],[-58,-210]]);}
 else if(pose==='Hug together'){arm([[-29,-147],[-48,-125],[-54,-98]]);}
 else {arm([[-29,-147],[-49,-130],[-52,-111]]);}
 // Inner arm for each named pose
 if(pose==='Heart hands'){
   arm([[29,-148],[inner*48,-190],[inner*55,-226]]);
   ctx.fillStyle=skin;ctx.beginPath();ctx.arc(inner*55,-226,11,0,Math.PI*2);ctx.fill();
 }else if(pose==='Hug together'){
   arm([[29,-147],[inner*64,-132],[inner*88,-105]]);
   ctx.fillStyle=skin;ctx.beginPath();ctx.arc(inner*88,-105,10,0,Math.PI*2);ctx.fill();
 }else if(pose==='Cheek to cheek'){
   arm([[29,-148],[inner*48,-164],[inner*61,-178]]);
   ctx.fillStyle=skin;ctx.beginPath();ctx.arc(inner*61,-178,9,0,Math.PI*2);ctx.fill();
 }else if(pose==='Forehead touch'){
   arm([[29,-148],[inner*49,-174],[inner*58,-196]]);
   ctx.fillStyle=skin;ctx.beginPath();ctx.arc(inner*58,-196,9,0,Math.PI*2);ctx.fill();
 }else if(pose==='Peace signs'){
   arm([[29,-148],[inner*43,-185],[inner*46,-211]]);
   ctx.fillStyle=skin;ctx.beginPath();ctx.arc(inner*46,-211,10,0,Math.PI*2);ctx.fill();
 }
 // Face, hair and expression
 ctx.fillStyle=skin;ctx.beginPath();ctx.ellipse(0,-207,37,43,0,0,Math.PI*2);ctx.fill();
 ctx.fillStyle=hair;ctx.beginPath();ctx.ellipse(0,-232,n==='Bubba'?43:38,30,0,Math.PI,Math.PI*2);ctx.fill();
 if(n==='Bubba'){ctx.beginPath();ctx.moveTo(-38,-235);ctx.quadraticCurveTo(-55,-183,-37,-150);ctx.lineTo(-20,-187);ctx.lineTo(-7,-154);ctx.lineTo(9,-187);ctx.lineTo(28,-151);ctx.quadraticCurveTo(55,-201,38,-238);ctx.fill();}
 else{ctx.beginPath();ctx.moveTo(-36,-235);ctx.lineTo(-28,-257);ctx.lineTo(-12,-239);ctx.lineTo(0,-261);ctx.lineTo(14,-239);ctx.lineTo(34,-254);ctx.lineTo(38,-224);ctx.fill();}
 ctx.fillStyle='#39263b';ctx.beginPath();ctx.ellipse(-13,-207,4,6,0,0,Math.PI*2);ctx.ellipse(13,-207,4,6,0,0,Math.PI*2);ctx.fill();
 ctx.strokeStyle='#a75f69';ctx.lineWidth=2;ctx.beginPath();ctx.arc(0,-194,7,.15,Math.PI-.15);ctx.stroke();
 if(a.accessory==='bow'||n==='Bubba'){ctx.fillStyle='#ffb5dc';ctx.beginPath();ctx.moveTo(25,-247);ctx.lineTo(8,-259);ctx.lineTo(10,-239);ctx.lineTo(30,-259);ctx.closePath();ctx.fill();}
 ctx.fillStyle=n==='Bubba'?'#ffb5dc':'#f5a8cf';ctx.beginPath();ctx.roundRect(-32,-164,64,12,6);ctx.fill();
 ctx.restore();
}
function createCouplePhoto(pose,caption){const cv=document.createElement('canvas');cv.width=1000;cv.height=650;const g=cv.getContext('2d'),bg=g.createLinearGradient(0,0,1000,650);bg.addColorStop(0,'#382d63');bg.addColorStop(.55,'#a66f9a');bg.addColorStop(1,'#f3b6cf');g.fillStyle=bg;g.fillRect(0,0,1000,650);g.fillStyle='#fff1fa';for(let i=0;i<85;i++){g.globalAlpha=.35+(i%4)*.12;g.beginPath();g.arc((i*137)%1000,(i*83)%470,(i%3)+1,0,7);g.fill();}g.globalAlpha=1;g.textAlign='center';g.fillStyle='#ffe4f2';g.font='42px serif';g.fillText('♡     ✦     ♡     ✦     ♡',500,78);g.fillStyle='#fff7fb';g.font='bold 35px Georgia';g.fillText('BUCCHA  ♡  BUBBA',500,132);const partnerStyle=players[partner?.id]?.appearance;const bucchaStyle=name==='Buccha'?appearance:(partnerStyle||defaultAppearance('Buccha'));const bubbaStyle=name==='Bubba'?appearance:(partnerStyle||defaultAppearance('Bubba'));drawPhotoPerson(g,435,555,'Buccha',bucchaStyle||defaultAppearance('Buccha'),pose,true);drawPhotoPerson(g,565,555,'Bubba',bubbaStyle||defaultAppearance('Bubba'),pose,false);g.fillStyle='#fff4fa';g.font='bold 24px Georgia';g.fillText(pose.toUpperCase(),500,590);if(caption){g.font='italic 22px Georgia';g.fillText(caption.slice(0,70),500,625);}return cv.toDataURL('image/jpeg',.84);}
function photoBooth(){selectedPhotoPose='Heart hands';capturedPhoto='';const poses=['Heart hands','Cheek to cheek','Hug together','Forehead touch','Peace signs'];const choices=poses.map((p,i)=>'<button type="button" class="activity-choice '+(i===0?'selected':'')+'" data-pose="'+esc(p)+'">'+esc(p)+'</button>').join('');const html='<div class="activity-backdrop" id="activityBackdrop"><section class="activity-modal photo-modal card" role="dialog" aria-modal="true"><button class="activity-close" id="closeActivity" aria-label="Close">×</button><div class="activity-icon">📸</div><div class="hub-kicker">OUR LITTLE PHOTO BOOTH</div><h2>One, two… love! ♡</h2><p>Choose a pose. Both customised characters appear in your keepsake picture.</p><div class="activity-choices">'+choices+'</div><label for="photoCaption">A caption for this memory</label><input id="photoCaption" maxlength="70" placeholder="Our favourite kind of forever…"><div class="photo-preview" id="photoPreview">Your couple photo will appear here ♡</div><button id="capturePhoto" class="save-date">Click our photo 📸</button><button id="savePhoto" class="save-date" disabled>Save to our album ♡</button><div id="photoStatus" class="activity-result"></div></section></div>';app.insertAdjacentHTML('beforeend',html);document.querySelectorAll('[data-pose]').forEach(b=>b.onclick=()=>{selectedPhotoPose=b.dataset.pose;document.querySelectorAll('[data-pose]').forEach(x=>x.classList.toggle('selected',x===b));capturedPhoto='';$('#savePhoto').disabled=true;$('#photoPreview').textContent='Pose selected! Click our photo ♡';});$('#closeActivity').onclick=closeActivity;$('#activityBackdrop').onclick=e=>{if(e.target.id==='activityBackdrop')closeActivity();};$('#capturePhoto').onclick=()=>{capturedPhoto=createCouplePhoto(selectedPhotoPose,$('#photoCaption').value.trim());$('#photoPreview').innerHTML='<img alt="Buccha and Bubba couple photo" src="'+capturedPhoto+'">';$('#savePhoto').disabled=false;$('#photoStatus').textContent='A little memory captured! Save it to keep it ♡';};$('#savePhoto').onclick=saveCouplePhoto;}
async function saveCouplePhoto(){if(!capturedPhoto)return;const btn=$('#savePhoto');btn.disabled=true;btn.textContent='Saving…';try{const {error}=await supabase.from('couple_photos').insert({room_code:room,created_by:name,pose:selectedPhotoPose,caption:$('#photoCaption').value.trim(),image_data:capturedPhoto});if(error)throw error;await channel?.send({type:'broadcast',event:'photo-saved',payload:{room}});$('#photoStatus').textContent='Saved to Our Album! You can open it any time ♡';btn.textContent='Saved in our album ♡';showToast('Memory safely saved ♡');}catch(e){btn.disabled=false;btn.textContent='Save to our album ♡';$('#photoStatus').textContent='Album setup is not ready. Run supabase-setup.sql in Supabase SQL Editor, then retry.';console.error(e);}}
async function albumScreen(){shell('<main class="date-planner album-screen"><header><div><div class="brand">♡ OUR PHOTO ALBUM</div><small>THE LITTLE MEMORIES WE KEEP · ROOM '+esc(room)+'</small></div><button class="share" id="albumBack">← Back</button></header><section class="date-intro"><div class="hub-kicker">EVERY PICTURE, A LITTLE FOREVER</div><h1>Our <em>memories.</em></h1><p>Photos captured together in your Buccha Verse room.</p></section><div id="albumGrid" class="album-grid"><p class="album-empty">Opening your album… ♡</p></div></main>');$('#albumBack').onclick=()=>hub();await loadAlbum();}
async function loadAlbum(){const grid=$('#albumGrid');if(!grid||!supabase)return;grid.innerHTML='<p class="album-empty">Loading our memories…</p>';const {data,error}=await supabase.from('couple_photos').select('id,created_by,pose,caption,image_data,created_at').eq('room_code',room).order('created_at',{ascending:false}).limit(80);if(error){grid.innerHTML='<p class="album-empty">Album database not ready. Run supabase-setup.sql in Supabase SQL Editor, then refresh. ♡</p>';return;}if(!data?.length){grid.innerHTML='<p class="album-empty">No photos yet. Visit the Photo Booth and click your first couple picture! ♡</p>';return;}grid.innerHTML=data.map(p=>'<article class="album-photo"><img src="'+p.image_data+'" alt="Buccha and Bubba: '+esc(p.pose)+'"><div><b>'+esc(p.pose)+'</b><p>'+esc(p.caption||'A little memory together ♡')+'</p><small>'+new Date(p.created_at).toLocaleString()+'</small></div></article>').join('');}
function closeActivity(){const modal=$('#activityBackdrop');if(modal)modal.remove();}
function moment(){const moments=['If I could pause time, I would pause it right here with you. ♡','Tell me one tiny thing that made you smile today.','Imagine I just reached for your hand. Hold it for ten seconds.','Pick our next real-life date: sunrise, rainy café or stargazing?','Send me a voice note saying what you would whisper at midnight.','Three words for us, right now?'];const p=moments[Math.floor(Math.random()*moments.length)];$('#prompt').textContent=p;channel.send({type:'broadcast',event:'activity',payload:{text:`${name} opened a little date moment ♡`}});}
function sendChat(){const input=$('#chatText'),text=input.value.trim();if(!text)return;const msg={name,text,id:playerId};addChat(msg,true);channel.send({type:'broadcast',event:'chat',payload:msg});input.value='';}
function addChat(m,own){const box=$('#messages');if(!box)return;box.insertAdjacentHTML('beforeend',`<div class="bubble ${own?'own':''}"><b>${esc(m.name)}</b><span>${esc(m.text)}</span></div>`);box.scrollTop=box.scrollHeight;}
function showToast(t){const old=$('.toast');old?.remove();const el=document.createElement('div');el.className='toast';el.textContent=t;document.body.append(el);setTimeout(()=>el.remove(),2600);}
landing();


/* Two-player adventure mode */
let adventureState=null;
let unoState=null;
const adventureMaps={
 "Snowy Mountain":{emoji:"🏔️",desc:"Climb icy paths, find the lost star and face the Frost Guardian.",steps:["Follow the glowing footprints","Search the frozen cave","Find the crystal key","Defeat the Frost Guardian"]},
 "Golden Savanna":{emoji:"🦁",desc:"Cross the golden grasslands, discover the sun relic and meet the Sand King.",steps:["Track the golden feathers","Explore the baobab grove","Unlock the sun temple","Defeat the Sand King"]},
 "Mystery Island":{emoji:"🏝️",desc:"Explore a hidden island, uncover the pirate map and challenge the Tide Beast.",steps:["Search the palm beach","Find the bottle message","Unlock the ancient ruins","Defeat the Tide Beast"]}
};
function adventureScreen(){
 if(!adventureState&&isHost)adventureState={map:"Snowy Mountain",step:0,log:"Your adventure is waiting to begin.",camp:false,hp:3,bossHp:3,finished:false};
 shell(`<main class="date-planner adventure-screen" id="adventureRoot"><header><div><div class="brand">🧭 OUR ADVENTURE</div><small>EXPLORE THE UNKNOWN · ROOM ${esc(room)}</small></div><div class="online" id="online"></div><button class="share" id="adventureSound">${soundEnabled?'🔊 Sound on':'🔇 Sound off'}</button><button class="share" id="adventureBack">← Hub</button></header><section class="date-intro"><div class="hub-kicker">TWO HEARTS · ONE QUEST</div><h1>Let's go on an <em>adventure.</em></h1><p>Choose a world, collect clues, camp together and defeat its guardian.</p></section><section class="adventure-panel card"><div class="map-options"><button data-map="Snowy Mountain">🏔️<b>Snowy Mountain</b></button><button data-map="Golden Savanna">🦁<b>Golden Savanna</b></button><button data-map="Mystery Island">🏝️<b>Mystery Island</b></button></div><div id="adventureContent"></div></section></main>`);
 $('#adventureBack').onclick=hub;
 document.querySelectorAll('[data-map]').forEach(b=>{b.disabled=!isHost;b.title=isHost?'Host: choose this adventure map':'Only the room Host can choose the map';b.onclick=()=>{if(!isHost)return;adventureState={map:b.dataset.map,step:0,log:'A new journey begins!',camp:false,hp:3,bossHp:3,finished:false};publishAdventure();};});
 channel?.send({type:'broadcast',event:'adventure-request',payload:{from:name}});renderAdventureState();renderPlayers();
}
function publishAdventure(){channel?.send({type:'broadcast',event:'adventure-state',payload:adventureState});renderAdventureState();}
function renderAdventureState(){
 const root=$('#adventureContent');if(!root)return;if(!adventureState){root.innerHTML='<p class="quest-log">Waiting for the room Host to start an adventure ♡</p>';return;}
 const m=adventureMaps[adventureState.map]||adventureMaps["Snowy Mountain"],step=adventureState.step;
 root.innerHTML=`<div class="adventure-landscape"><div class="landscape-emoji">${m.emoji}</div><h2>${esc(adventureState.map)}</h2><p>${m.desc}</p></div><div class="quest-progress"><b>Quest progress</b><span>${Math.min(step,4)}/4</span><div><i style="width:${Math.min(step,4)*25}%"></i></div></div><div class="quest-log">${esc(adventureState.log)}</div><div class="quest-actions">${step<3?'<button id="questExplore">🔎 Explore next clue</button>':''}${step===3?'<button id="questBoss">⚔️ Challenge the boss</button>':''}${step===4&&!adventureState.finished?'<button id="questBoss">⚔️ Continue boss fight</button>':''}<button class="camp-button" id="campBtn">🔥 ${adventureState.camp?'Leave the camp':'Set up camp'}</button>${adventureState.finished?'<button id="newQuest">✨ Start another quest</button>':''}</div><div class="quest-stats">Buccha & Bubba team hearts: ${'♥'.repeat(adventureState.hp)}　 Boss energy: ${'♥'.repeat(adventureState.bossHp)}</div>`;
 $('#questExplore')?.addEventListener('click',()=>{playSfx('card');adventureState.step++;adventureState.log=m.steps[adventureState.step-1]+ ' — you found the clue together!';publishAdventure();});
 $('#questBoss')?.addEventListener('click',()=>{playSfx(adventureState.bossHp<=1?'win':'penalty');adventureState.bossHp=Math.max(0,adventureState.bossHp-1);if(adventureState.bossHp===0){adventureState.finished=true;adventureState.log='Victory! You defeated the guardian and found the treasure. 🏆';}else{adventureState.hp=Math.max(1,adventureState.hp-0);adventureState.log='A team strike lands! The guardian is weakening.';}publishAdventure();});
 $('#campBtn')?.addEventListener('click',()=>{playSfx('turn');adventureState.camp=!adventureState.camp;adventureState.log=adventureState.camp?'You set up a cosy camp. Share a story beneath the stars. 🔥':'Camp packed! Ready to continue the quest.';publishAdventure();});
 $('#newQuest')?.addEventListener('click',()=>{if(!isHost)return;adventureState={map:adventureState.map,step:0,log:'A fresh quest begins!',camp:false,hp:3,bossHp:3,finished:false};publishAdventure();});
}
function sendUnoState(){
 if(!unoState)return;
 renderUnoState();
 channel?.send({type:'broadcast',event:'uno-state',payload:unoState});
}
function makeUnoDeck(mode='classic'){
 const colors=['red','yellow','green','blue'],deck=[];
 if(mode==='liars'){
  for(const color of colors){for(let n=0;n<=9;n++){deck.push({color,value:String(n),liar:false},{color,value:String(n),liar:true});}for(const value of ['skip','reverse','draw2'])for(let k=0;k<2;k++)deck.push({color,value,liar:true});}
  for(let k=0;k<4;k++)deck.push({color:'wild',value:'wild4',liar:true},{color:'wild',value:'liarChallenge',liar:false});
 }else{
  for(const color of colors){deck.push({color,value:'0'});for(let n=1;n<=9;n++)for(let k=0;k<2;k++)deck.push({color,value:String(n)});for(const value of ['skip','reverse','draw2'])for(let k=0;k<2;k++)deck.push({color,value});}
  for(let k=0;k<4;k++)deck.push({color:'wild',value:'wild'},{color:'wild',value:'wild4'});
  if(mode==='mercy'){
   for(let k=0;k<4;k++)deck.push({color:'wild',value:'wildDraw6'},{color:'wild',value:'wildDraw10'},{color:'wild',value:'wildReverseDraw4'},{color:'wild',value:'colorRoulette'});
   for(const color of colors)for(let k=0;k<2;k++)deck.push({color,value:'draw4'},{color,value:'skipEveryone'},{color,value:'discardAll'});
   while(deck.length<168)deck.push({color:colors[deck.length%4],value:String(deck.length%10)});
  }
 }
 for(let i=deck.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[deck[i],deck[j]]=[deck[j],deck[i]];}return deck;
}
let unoRules={stacking:false,sevenZero:false,drawUntil:false,sameNumber:false};
let unoSelectedMode='classic';
let soundEnabled=localStorage.getItem('bvSound')!=='off';
let audioContext;
function playSfx(kind='card'){
 if(!soundEnabled)return;try{const Ctx=window.AudioContext||window.webkitAudioContext;if(!Ctx)return;audioContext=audioContext||new Ctx();if(audioContext.state==='suspended')audioContext.resume();const now=audioContext.currentTime,notes=kind==='win'?[660,880,1100]:kind==='draw'?[240,190]:kind==='penalty'?[130,100]:kind==='uno'?[520,780]:[kind==='turn'?440:kind==='error'?170:330];notes.forEach((hz,i)=>{const o=audioContext.createOscillator(),g=audioContext.createGain();o.type='sine';o.frequency.value=hz;g.gain.setValueAtTime(.0001,now+i*.09);g.gain.exponentialRampToValueAtTime(.11,now+i*.09+.02);g.gain.exponentialRampToValueAtTime(.0001,now+i*.09+.16);o.connect(g);g.connect(audioContext.destination);o.start(now+i*.09);o.stop(now+i*.09+.18);});}catch(e){console.warn('Sound unavailable',e);}
}
function newUnoGame(){
 if(!isHost){showToast('Only the room Host can start or restart UNO ♡');return;}
 const mode=$('#unoMode')?.value||unoSelectedMode||unoState?.mode||'classic';unoSelectedMode=mode;const deck=makeUnoDeck(mode),hands={Buccha:deck.splice(0,7),Bubba:deck.splice(0,7)};let first=deck.shift();while((mode==='liars'?!/^\d+$/.test(first.value):first.color==='wild')&&deck.length){deck.push(first);first=deck.shift();}
 const rules={stacking:mode==='mercy'||!!$('#ruleStack')?.checked,sevenZero:mode==='mercy'||!!$('#ruleSevenZero')?.checked,drawUntil:mode==='mercy'||!!$('#ruleDrawUntil')?.checked,sameNumber:!!$('#ruleSameNumber')?.checked};
 unoRules=rules;const scores=unoState?.winner?{Buccha:0,Bubba:0}:(unoState?.scores||{Buccha:0,Bubba:0});
 const target=Math.max(50,Number($('#unoTarget')?.value)||unoState?.targetScore||500);unoState={mode,hands,deck,discard:[first],turn:'Buccha',chosenColor:first.color,direction:1,message:'Buccha goes first. Match the colour or number!',winner:'',roundWinner:'',unoCalled:{Buccha:false,Bubba:false},rules,pendingDraw:0,drawnCardIndex:null,scores,targetScore:target,pendingBluff:null,pendingRoulette:null,pendingForcedLiar:null};
 sendUnoState();playSfx('turn');
}
function unoScreen(){
 shell('<main class="date-planner uno-screen" id="unoRoot"><header><div><div class="brand">🃏 OUR UNO TABLE</div><small>JUST TWO PLAYERS · ROOM '+esc(room)+'</small></div><div class="online" id="online"></div><button class="share" id="soundToggle">'+(soundEnabled?'🔊 Sound on':'🔇 Sound off')+'</button><button class="share" id="unoBack">← Hub</button></header><section class="date-intro"><div class="hub-kicker">A LITTLE FRIENDLY RIVALRY</div><h1>One more <em>round?</em></h1><p>Classic UNO, with a little Buccha Verse magic.</p></section><section class="uno-rules card"><h3>⚙️ Choose your UNO mode</h3><label class="uno-target-label" for="unoMode">Game type</label><select id="unoMode" class="uno-mode-select"><option value="classic">Classic UNO</option><option value="mercy">UNO Show ’Em No Mercy</option><option value="liars">Liar’s UNO</option></select><p class="uno-note" id="unoModeDescription">Classic rules with optional house rules.</p><div class="rule-grid"><label><input type="checkbox" id="ruleStack"> Stack +2 / +4 cards</label><label><input type="checkbox" id="ruleSevenZero"> 7–0 hand swap</label><label><input type="checkbox" id="ruleDrawUntil"> Draw until you can play</label><label><input type="checkbox" id="ruleSameNumber"> Throw multiple cards of the same number together</label></div><label class="uno-target-label" for="unoTarget">Winning target (points)</label><input id="unoTarget" type="number" min="50" max="10000" step="50" value="500"><p class="uno-note">Classic rules are the default. Optional house rules apply to the next round.</p><button id="unoStart">Start a new round ♡</button></section><section class="uno-board card" id="unoBoard"></section></main>');
 $('#unoMode').value=unoState?.mode||unoSelectedMode;$('#unoMode').onchange=()=>{unoSelectedMode=$('#unoMode').value;$('#unoModeDescription').textContent=unoSelectedMode==='mercy'?'Stack +2/+4/+6/+10, 7 swap, 0 pass, special wild cards and elimination at 25 cards.':unoSelectedMode==='liars'?'Play any card face down, announce a plausible colour and value, then challenge or accept your opponent’s claim.':'Classic UNO with optional house rules.';if($('#unoTarget').value==='500'&&unoSelectedMode==='mercy')$('#unoTarget').value=1000;else if($('#unoTarget').value==='1000'&&unoSelectedMode!=='mercy')$('#unoTarget').value=500;['ruleStack','ruleSevenZero','ruleDrawUntil'].forEach(id=>{const el=$('#'+id);if(el){el.checked=unoSelectedMode==='mercy';el.disabled=unoSelectedMode==='mercy';}});};$('#unoBack').onclick=hub;$('#soundToggle').onclick=()=>{soundEnabled=!soundEnabled;localStorage.setItem('bvSound',soundEnabled?'on':'off');$('#soundToggle').textContent=soundEnabled?'🔊 Sound on':'🔇 Sound off';if(soundEnabled)playSfx('turn');};$('#unoStart').onclick=newUnoGame;
 channel?.send({type:'broadcast',event:'uno-request',payload:{from:name}});
 if(unoState){unoRules=unoState.rules||unoRules;unoSelectedMode=unoState.mode||'classic';$('#unoMode').value=unoSelectedMode;renderUnoState();}else if(isHost)newUnoGame();else renderUnoState();renderPlayers();
}
function unoLabel(v){return ({skip:'SKIP',reverse:'↔',draw2:'+2',wild:'WILD',wild4:'+4',draw4:'+4',wildDraw6:'+6',wildDraw10:'+10',wildReverseDraw4:'↔ +4',skipEveryone:'SKIP ALL',discardAll:'DISCARD ALL',colorRoulette:'ROULETTE',liarChallenge:'LIAR CHALLENGE',liarFaceDown:'FACE DOWN'})[v]||v;}
function unoPoints(c){if(c.color==='wild'||c.value==='wild'||c.value==='wild4')return 50;if(['skip','reverse','draw2','draw4','skipEveryone','discardAll','wildDraw6','wildDraw10','wildReverseDraw4','colorRoulette','liarChallenge'].includes(c.value))return 20;return Number(c.value)||0;}
function isUnoPlayable(card,state){const top=state.discard[state.discard.length-1];return card.color==='wild'||card.color===state.chosenColor||card.value===top.value;}
function renderUnoState(){
 const board=$('#unoBoard');if(!board)return;if(!unoState){board.innerHTML='<p>Waiting for Buccha to start a game… ♡</p>';return;}
 unoRules=unoState.rules||unoRules;unoSelectedMode=unoState.mode||'classic';if($('#unoMode'))$('#unoMode').value=unoSelectedMode;if($('#ruleStack'))$('#ruleStack').checked=!!unoRules.stacking;if($('#ruleSevenZero'))$('#ruleSevenZero').checked=!!unoRules.sevenZero;if($('#ruleDrawUntil'))$('#ruleDrawUntil').checked=!!unoRules.drawUntil;if($('#ruleSameNumber'))$('#ruleSameNumber').checked=!!unoRules.sameNumber;if($('#unoTarget'))$('#unoTarget').value=unoState.targetScore||500;
 const hand=unoState.hands[name]||[],other=name==='Buccha'?'Bubba':'Buccha',top=unoState.discard[unoState.discard.length-1],myTurn=unoState.turn===name&&!unoState.winner&&!unoState.pendingForcedLiar,missed=unoState.hands[other]?.length===1&&!unoState.unoCalled[other]&&!unoState.winner,mode=unoState.mode||'classic';
 let cards='';hand.forEach((c,i)=>{const playable=myTurn&&(unoState.drawnCardIndex==null||unoState.drawnCardIndex===i)&&(!unoState.pendingDraw||unoRules.stacking&&['draw2','wild4','draw4','wildDraw6','wildDraw10','wildReverseDraw4'].includes(c.value))&&(unoState.pendingDraw||isUnoPlayable(c,unoState)||(mode==='liars'));cards+='<button class="uno-playing-card '+c.color+(playable?' is-playable':'')+'" data-card="'+i+'" '+(playable?'':'disabled')+'><strong>'+unoLabel(c.value)+'</strong><small>'+(c.liar?'LIAR CARD':(c.color==='wild'?'WILD':c.color.toUpperCase()))+'</small></button>';});
 board.innerHTML='<div class="uno-scoreline"><span>♡ Buccha <b>'+(unoState.scores?.Buccha||0)+'</b></span><span>First to '+(unoState.targetScore||500)+' points</span><span>Bubba <b>'+(unoState.scores?.Bubba||0)+'</b> ♡</span></div><div class="uno-status"><b>'+esc(unoState.turn)+'’s turn</b><span>'+esc(unoState.message)+'</span></div><div class="uno-mode-pill">'+(mode==='mercy'?'☠️ SHOW ’EM NO MERCY':mode==='liars'?'🤥 LIAR’S UNO':'♡ CLASSIC UNO')+'</div>'+(unoState.pendingBluff?'<div class="uno-bluff-alert"><b>'+esc(unoState.pendingBluff.player)+' played a face-down card</b><span>Claim: '+esc(unoState.pendingBluff.claimText)+'</span>'+(unoState.pendingBluff.player!==name?'<button id="unoBluffChallenge">Challenge the lie</button><button id="unoBluffAccept">Accept claim</button>':'<small>Waiting for '+other+' to challenge or accept…</small>')+'</div>':'')+(unoState.pendingForcedLiar&&unoState.pendingForcedLiar.target===name?'<div class="uno-bluff-alert"><b>Wild Liar’s Challenge!</b><span>Put a card face down and claim '+esc(unoState.pendingForcedLiar.color)+'.</span><button id="unoForcedLiar">Choose face-down card</button></div>':'')+(unoState.pendingRoulette&&unoState.pendingRoulette.target===name?'<div class="uno-bluff-alert"><b>Colour Roulette!</b><span>Choose a colour. Keep drawing until it appears.</span><div class="uno-colour-options"><button data-roulette="red" class="red">Red</button><button data-roulette="yellow" class="yellow">Yellow</button><button data-roulette="green" class="green">Green</button><button data-roulette="blue" class="blue">Blue</button></div></div>':'')+'<div class="uno-opponent"><b>'+other+'</b><span class="uno-hidden-cards">'+Array.from({length:Math.min(unoState.hands[other].length,14)},()=>'<i></i>').join('')+'</span><small>'+unoState.hands[other].length+' cards</small></div><div class="uno-table"><button class="uno-deck-pile" id="unoDraw" '+(myTurn?'':'disabled')+'><span class="deck-back">UNO</span><b>'+unoState.deck.length+'</b><small>'+(unoState.pendingDraw?'Take penalty':'Draw card')+'</small></button><div class="uno-playing-card '+(top.color==='wild'?unoState.chosenColor:top.color)+'"><strong>'+unoLabel(top.value)+'</strong><small>'+(top.color==='wild'?'ACTIVE · '+unoState.chosenColor.toUpperCase():top.color.toUpperCase())+'</small></div><div class="uno-active-colour"><small>ACTIVE COLOUR</small><b class="colour-dot '+unoState.chosenColor+'"></b>'+esc(unoState.chosenColor)+'</div></div><div class="uno-meta"><span>♡ Buccha: '+unoState.hands.Buccha.length+'</span><span>♡ Bubba: '+unoState.hands.Bubba.length+'</span>'+(unoState.pendingDraw?'<span class="uno-penalty">Penalty +'+unoState.pendingDraw+'</span>':'')+'</div><div class="uno-controls"><button id="unoCall" '+(hand.length===1?'':'disabled')+'>📣 Say UNO!</button>'+(unoState.drawnCardIndex!=null&&myTurn?'<button id="unoPass">Pass turn</button>':'')+'<button id="unoChallenge" '+(missed?'':'disabled')+'>Catch missed UNO (+2)</button>'+(unoState.roundWinner?'<button id="unoRestart">'+(unoState.winner?'Start a new match ♡':'Play next round ♡')+'</button>':'')+'</div><h3>Your cards · '+name+'</h3><div class="uno-hand">'+cards+'</div><p class="uno-note">After drawing, you may play that card if it matches. Call UNO when you have one card left—or your opponent can catch you!</p>';
 board.querySelectorAll('[data-roulette]').forEach(b=>b.onclick=()=>resolveColorRoulette(b.dataset.roulette));$('#unoForcedLiar')?.addEventListener('click',chooseForcedLiarCard);$('#unoBluffChallenge')?.addEventListener('click',challengeLiarCard);$('#unoBluffAccept')?.addEventListener('click',acceptLiarCard);$('#unoDraw')?.addEventListener('click',()=>{if(!myTurn||unoState.pendingBluff||unoState.pendingForcedLiar)return;if(unoState.pendingDraw){const n=unoState.pendingDraw;for(let i=0;i<n;i++){if(!unoState.deck.length)unoState.deck=makeUnoDeck(unoState?.mode||'classic');hand.push(unoState.deck.pop());}unoState.pendingDraw=0;unoState.drawnCardIndex=null;unoState.turn=other;unoState.message=name+' took '+n+' penalty cards.';playSfx('penalty');sendUnoState();return;}if(unoState.drawnCardIndex!=null){showToast('You already drew. Play it if possible, or pass.');return;}let card,guard=0;do{if(!unoState.deck.length)unoState.deck=makeUnoDeck(unoState?.mode||'classic');card=unoState.deck.pop();hand.push(card);guard++;if(checkNoMercyElimination())return;}while(unoRules.drawUntil&&!isUnoPlayable(card,unoState)&&guard<40);if(isUnoPlayable(card,unoState)){unoState.drawnCardIndex=hand.length-1;unoState.message=name+' drew a playable card. Play it or pass.';}else{unoState.turn=other;unoState.message=name+' drew a card and passed.';}playSfx('draw');sendUnoState();});
 $('#unoCall')?.addEventListener('click',()=>{if(hand.length===1){unoState.unoCalled[name]=true;unoState.message=name+' called UNO!';playSfx('uno');sendUnoState();}});
 $('#unoPass')?.addEventListener('click',()=>{if(unoState.drawnCardIndex!=null&&myTurn){unoState.drawnCardIndex=null;unoState.turn=other;unoState.message=name+' passed after drawing.';sendUnoState();}});
 $('#unoChallenge')?.addEventListener('click',()=>{if(!missed)return;for(let i=0;i<2;i++){if(!unoState.deck.length)unoState.deck=makeUnoDeck(unoState?.mode||'classic');unoState.hands[other].push(unoState.deck.pop());}unoState.unoCalled[other]=true;unoState.message=name+' caught '+other+' forgetting UNO. +2 cards!';playSfx('penalty');sendUnoState();});
 board.querySelectorAll('[data-card]').forEach(b=>b.onclick=()=>{const i=Number(b.dataset.card),c=hand[i];if(mode==='liars'){chooseLiarClaim(i);return;}if(unoRules.sameNumber&&/^\d$/.test(c?.value||'')){chooseUnoGroup(i);return;}if(c?.value==='colorRoulette')playUnoCard(i,'roulette');else if(c?.color==='wild')chooseUnoColour(i);else playUnoCard(i);});$('#unoRestart')?.addEventListener('click',newUnoGame);
}
function chooseUnoGroup(index){
 const hand=unoState?.hands?.[name]||[],chosen=hand[index];if(!chosen)return;
 const matching=hand.map((c,i)=>({c,i})).filter(x=>x.c.value===chosen.value);
 if(matching.length<2){if(chosen.color==='wild')chooseUnoColour(index);else playUnoCard(index);return;}
 const modal=document.createElement('div');modal.id='unoGroupPicker';modal.className='uno-colour-picker';
 modal.innerHTML='<div class="uno-colour-dialog"><h3>Play all matching '+esc(chosen.value)+' cards?</h3><p>Select the cards to throw together, then choose which colour stays on top.</p><div class="uno-group-options">'+matching.map(x=>'<label><input type="checkbox" data-group-card="'+x.i+'" '+(x.i===index?'checked':'')+'> <span class="uno-playing-card '+x.c.color+'"><strong>'+esc(x.c.value)+'</strong><small>'+x.c.color.toUpperCase()+'</small></span></label>').join('')+'</div><h3>Choose the top card colour</h3><div class="uno-colour-options">'+matching.map(x=>'<button data-top-card="'+x.i+'" class="'+x.c.color+'">'+x.c.color.toUpperCase()+'</button>').join('')+'</div><button id="cancelUnoGroup" class="back-hub">Cancel</button></div>';
 document.body.append(modal);modal.querySelectorAll('[data-top-card]').forEach(b=>b.onclick=()=>{const topIndex=Number(b.dataset.topCard),ids=[...modal.querySelectorAll('[data-group-card]:checked')].map(x=>Number(x.dataset.groupCard));if(ids.length<2){showToast('Select at least two cards.');return;}if(!ids.includes(topIndex)){showToast('Select the chosen top card too.');return;}modal.remove();playUnoGroup(ids,topIndex);});modal.querySelector('#cancelUnoGroup').onclick=()=>modal.remove();
}
function playUnoGroup(indices,topIndex){
 const hand=unoState?.hands?.[name]||[],cards=indices.map(i=>hand[i]);if(cards.length<2||cards.some(c=>!c||c.value!==cards[0].value)){showToast('Choose cards with the same number.');return;}
 if(unoState.pendingDraw){showToast('Finish the pending draw before playing a group.');return;}
 if(!cards.some(c=>isUnoPlayable(c,unoState))){showToast('At least one selected card must match the active colour or number.');return;}
 const top=hand[topIndex],other=name==='Buccha'?'Bubba':'Buccha';if(!indices.includes(topIndex))return;
 indices.slice().sort((a,b)=>b-a).forEach(i=>hand.splice(i,1));
 indices.forEach(i=>unoState.discard.push(cards[indices.indexOf(i)]));unoState.chosenColor=top.color;unoState.drawnCardIndex=null;
 if(hand.length===1)unoState.unoCalled[name]=false;
 if(hand.length===0){const points=unoState.hands[other].reduce((sum,c)=>sum+unoPoints(c),0);unoState.scores[name]=(unoState.scores[name]||0)+points;unoState.winner=unoState.scores[name]>=(unoState.targetScore||500)?name:'';unoState.roundWinner=name;unoState.message=name+' played '+indices.length+' matching cards and wins the round, scoring '+points+' points!'+(unoState.winner?' Match victory! 🏆':'');playSfx('win');sendUnoState();return;}
 unoState.turn=other;unoState.message=name+' threw '+indices.length+' cards of '+cards[0].value+' together. '+top.color.toUpperCase()+' is now on top.';playSfx('card');sendUnoState();
}
function chooseForcedLiarCard(){
 const pending=unoState?.pendingForcedLiar;if(!pending||pending.target!==name)return;
 const hand=unoState.hands[name]||[],matching=hand.map((c,i)=>({c,i})).filter(x=>x.c.color===pending.color),choices=matching.length?matching:hand.map((c,i)=>({c,i}));
 const modal=document.createElement('div');modal.className='uno-colour-picker';modal.id='forcedLiarPicker';modal.innerHTML='<div class="uno-colour-dialog"><h3>Put a card face down 🤥</h3><p>'+(matching.length?'Choose a card of '+pending.color+'.':'You have no '+pending.color+' card, so choose any card and bluff!')+'</p><div class="liar-claim-grid">'+choices.map(x=>'<button data-forced-card="'+x.i+'" class="'+x.c.color+'">'+x.c.color.toUpperCase()+' '+unoLabel(x.c.value)+'</button>').join('')+'</div><button id="cancelForcedLiar">Cancel</button></div>';document.body.append(modal);
 modal.querySelectorAll('[data-forced-card]').forEach(b=>b.onclick=()=>{const index=Number(b.dataset.forcedCard),card=unoState.hands[name][index];unoState.hands[name].splice(index,1);unoState.discard.push({color:'wild',value:'liarFaceDown'});unoState.pendingBluff={player:name,card,claimText:pending.color+' card',truth:card.color===pending.color,claimColor:pending.color,claimValue:'forcedColor',forcedChallenge:true};unoState.pendingForcedLiar=null;unoState.turn=pending.player;unoState.message=name+' placed a face-down card claiming '+pending.color+'. Challenge them!';modal.remove();sendUnoState();});
 modal.querySelector('#cancelForcedLiar').onclick=()=>modal.remove();
}
function resolveColorRoulette(color){
 const pending=unoState?.pendingRoulette;if(!pending||pending.target!==name)return;
 let count=0,found=false;while(unoState.deck.length&&count<168){const card=unoState.deck.pop();count++;unoState.hands[name].push(card);if(card.color===color){found=true;break;}}
 unoState.pendingRoulette=null;unoState.turn=pending.player;unoState.message=name+' chose '+color+' and drew '+count+' cards'+(found?' until the colour appeared.':' (the deck ran out).');
 if(checkNoMercyElimination())return;sendUnoState();
}
function chooseLiarClaim(index){
 const card=unoState.hands[name][index],top=unoState.discard[unoState.discard.length-1],colors=['red','yellow','green','blue'],claims=[];
 colors.forEach(color=>{if(color===unoState.chosenColor)for(let n=0;n<=9;n++)claims.push({color,value:String(n)});});
 for(let n=0;n<=9;n++)if(String(n)===String(top.value))colors.forEach(color=>claims.push({color,value:String(n)}));
 ['skip','reverse','draw2'].forEach(value=>{if(unoState.chosenColor)claims.push({color:unoState.chosenColor,value});if(top.value===value)colors.forEach(color=>claims.push({color,value}));});claims.push({color:'wild',value:'wild4'});
 const unique=[...new Map(claims.map(c=>[c.color+'-'+c.value,c])).values()];
 const modal=document.createElement('div');modal.className='uno-colour-picker';modal.id='liarClaimPicker';modal.innerHTML='<div class="uno-colour-dialog"><h3>What are you claiming? 🤥</h3><p>Play your Liar’s card face down and announce a plausible card.</p><div class="liar-claim-grid">'+unique.slice(0,28).map(c=>'<button data-claim="'+c.color+'|'+c.value+'" class="'+c.color+'">'+(c.color==='wild'?'WILD':c.color.toUpperCase())+' '+unoLabel(c.value)+'</button>').join('')+'</div><button id="cancelLiarClaim">Cancel</button></div>';document.body.append(modal);
 modal.querySelectorAll('[data-claim]').forEach(b=>b.onclick=()=>{const [color,value]=b.dataset.claim.split('|');modal.remove();const actual=unoState.hands[name][index],other=name==='Buccha'?'Bubba':'Buccha';unoState.hands[name].splice(index,1);unoState.discard.push({color:'wild',value:'liarFaceDown'});unoState.pendingBluff={player:name,card:actual,claimText:(color==='wild'?'Wild':color+' '+unoLabel(value)),truth:actual.color===color&&actual.value===value,claimColor:color,claimValue:value};unoState.chosenColor=color==='wild'?unoState.chosenColor:color;unoState.message=name+' played a face-down card and claimed '+unoState.pendingBluff.claimText+'.';unoState.turn=other;sendUnoState();});
 modal.querySelector('#cancelLiarClaim').onclick=()=>modal.remove();
}
function challengeLiarCard(){
 const p=unoState?.pendingBluff;if(!p||p.player===name)return;const liar=p.player,challenger=name;
 if(p.truth){unoState.discard[unoState.discard.length-1]=p.card;unoState.chosenColor=p.card.color;if(!unoState.deck.length)unoState.deck=makeUnoDeck('liars');unoState.hands[challenger].push(unoState.deck.pop());if(!unoState.hands[liar].length){const points=unoState.hands[challenger].reduce((sum,c)=>sum+unoPoints(c),0);unoState.scores[liar]=(unoState.scores[liar]||0)+points;unoState.winner=unoState.scores[liar]>=(unoState.targetScore||500)?liar:'';unoState.roundWinner=liar;unoState.message=liar+' wins: the final card was truthful!'+(unoState.winner?' Match victory!':'');}else unoState.message=challenger+' challenged, but the claim was TRUE. Challenger draws 1.';}
 else{unoState.hands[liar].push(p.card);if(!unoState.deck.length)unoState.deck=makeUnoDeck('liars');unoState.hands[liar].push(unoState.deck.pop());unoState.discard.pop();unoState.message=liar+' was caught bluffing! Card returned and +1 penalty.';}
 unoState.pendingBluff=null;unoState.turn=challenger;sendUnoState();
}
function acceptLiarCard(){
 if(!unoState?.pendingBluff||unoState.pendingBluff.player===name)return;
 const p=unoState.pendingBluff;unoState.pendingBluff=null;const action=['draw2','wild4','skip','reverse'].includes(p.claimValue);unoState.turn=action?p.player:name;if(action&&['draw2','wild4'].includes(p.claimValue)){const n=p.claimValue==='draw2'?2:4;for(let i=0;i<n;i++){if(!unoState.deck.length)unoState.deck=makeUnoDeck('liars');unoState.hands[name].push(unoState.deck.pop());}}if(!unoState.hands[p.player].length){const points=unoState.hands[name].reduce((sum,c)=>sum+unoPoints(c),0);unoState.scores[p.player]=(unoState.scores[p.player]||0)+points;unoState.winner=unoState.scores[p.player]>=(unoState.targetScore||500)?p.player:'';unoState.roundWinner=p.player;unoState.message=p.player+' wins with an unchallenged final Liar’s card!'+(unoState.winner?' Match victory!':'');playSfx('win');}else unoState.message=name+' let the face-down claim pass. '+(action?p.player+' plays again after the action.':name+' may now play.');sendUnoState();
}
function checkNoMercyElimination(){
 if(unoState?.mode!=='mercy')return false;
 const out=Object.keys(unoState.hands).find(p=>unoState.hands[p].length>=25);
 if(!out)return false;const survivor=out==='Buccha'?'Bubba':'Buccha';unoState.winner=survivor;unoState.roundWinner=survivor;unoState.scores[survivor]=(unoState.scores[survivor]||0)+250;unoState.message=out+' reached 25 cards and was eliminated by the Mercy Rule. '+survivor+' wins and earns 250 points!';playSfx('win');sendUnoState();return true;
}
function chooseUnoColour(index){
 $('#unoColourPicker')?.remove();const modal=document.createElement('div');modal.id='unoColourPicker';modal.className='uno-colour-picker';modal.innerHTML='<div class="uno-colour-dialog"><h3>Choose the next colour ♡</h3><div class="uno-colour-options"><button data-colour="red" class="red">Red</button><button data-colour="yellow" class="yellow">Yellow</button><button data-colour="green" class="green">Green</button><button data-colour="blue" class="blue">Blue</button></div></div>';document.body.append(modal);modal.querySelectorAll('[data-colour]').forEach(b=>b.onclick=()=>{modal.remove();playUnoCard(index,b.dataset.colour);});
}
function playUnoCard(index,chosenColour){
 if(!unoState||unoState.turn!==name||unoState.winner||unoState.pendingBluff)return;const hand=unoState.hands[name],card=hand[index],other=name==='Buccha'?'Bubba':'Buccha';if(!card)return;
 if(card.color==='wild'&&!chosenColour)return;if(unoState.drawnCardIndex!=null&&unoState.drawnCardIndex!==index){showToast('You can only play the card you just drew.');return;}
 if(unoState.pendingDraw&&(!unoRules.stacking||!['draw2','wild4','draw4','wildDraw6','wildDraw10','wildReverseDraw4'].includes(card.value))){showToast('Take the penalty cards or stack another + card.');playSfx('error');return;}if(unoState.mode==='mercy'&&unoState.pendingDraw){const value=card.value==='draw2'?2:(card.value==='wildDraw6'?6:card.value==='wildDraw10'?10:4);if(value<unoState.pendingDraw){showToast('No Mercy stacking: play a draw card of equal or higher value.');return;}}
 if(!unoState.pendingDraw&&!isUnoPlayable(card,unoState)){showToast('Match the colour or number ♡');playSfx('error');return;}
 hand.splice(index,1);unoState.drawnCardIndex=null;unoState.discard.push(card);unoState.chosenColor=card.value==='colorRoulette'?unoState.chosenColor:(card.color==='wild'?chosenColour:card.color);if(hand.length===1)unoState.unoCalled[name]=false;
 if((unoRules.sevenZero||unoState.mode==='mercy')&&card.value==='7'){[unoState.hands.Buccha,unoState.hands.Bubba]=[unoState.hands.Bubba,unoState.hands.Buccha];unoState.message=name+' played 7 — hands swapped!';}if(unoState.mode==='mercy'&&card.value==='0'){[unoState.hands.Buccha,unoState.hands.Bubba]=[unoState.hands.Bubba,unoState.hands.Buccha];unoState.message='0 played — both players pass hands!';}
 if(unoState.hands[name].length===0){const points=unoState.hands[other].reduce((sum,c)=>sum+unoPoints(c),0);unoState.scores[name]=(unoState.scores[name]||0)+points;unoState.winner=unoState.scores[name]>=(unoState.targetScore||500)?name:'';unoState.roundWinner=name;unoState.message=name+' wins the round and scores '+points+' points!'+(unoState.winner?' Match victory! 🏆':'');playSfx('win');sendUnoState();return;}
 if(card.value==='draw2'||card.value==='wild4'||card.value==='draw4'||card.value==='wildDraw6'||card.value==='wildDraw10'||card.value==='wildReverseDraw4'){const penalty=card.value==='draw2'?2:(card.value==='wildDraw6'?6:card.value==='wildDraw10'?10:4);if(unoRules.stacking||unoState.mode==='mercy'){unoState.pendingDraw=(unoState.pendingDraw||0)+penalty;unoState.turn=unoState.mode==='mercy'&&card.value==='wildReverseDraw4'?name:other;unoState.message=name+' played '+unoLabel(card.value)+'. Stack or take +'+unoState.pendingDraw+'.';}else{for(let i=0;i<penalty;i++){if(!unoState.deck.length)unoState.deck=makeUnoDeck(unoState?.mode||'classic');unoState.hands[other].push(unoState.deck.pop());}if(checkNoMercyElimination())return;unoState.turn=name;unoState.message=name+' played '+unoLabel(card.value)+'.';}playSfx('penalty');}
 else if(card.value==='liarChallenge'){unoState.pendingForcedLiar={player:name,target:other,color:chosenColour};unoState.turn=other;unoState.message=other+' must put a card face down and claim '+chosenColour+'.';sendUnoState();return;}else if(card.value==='discardAll'){const n=unoState.hands[name].filter(c=>c.color===card.color).length;unoState.hands[name]=unoState.hands[name].filter(c=>c.color!==card.color);if(!unoState.hands[name].length){const points=unoState.hands[other].reduce((sum,c)=>sum+unoPoints(c),0);unoState.scores[name]=(unoState.scores[name]||0)+points;unoState.winner=unoState.scores[name]>=(unoState.targetScore||500)?name:'';unoState.roundWinner=name;unoState.message=name+' discarded all matching '+card.color+' cards and wins the round!'+(unoState.winner?' Match victory!':'');playSfx('win');sendUnoState();return;}unoState.turn=other;unoState.message=name+' discarded all '+card.color+' cards ('+n+').';}else if(card.value==='skipEveryone'){unoState.turn=name;unoState.message=name+' skipped everyone and plays again!';}else if(card.value==='colorRoulette'){unoState.pendingRoulette={player:name,target:other};unoState.turn=other;unoState.message=other+' must choose a colour for the roulette!';}else if(card.value==='skip'||card.value==='reverse'||card.value==='wildReverseDraw4'){unoState.turn=name;unoState.message=name+' played '+unoLabel(card.value)+'. In a two-player game, play again!';playSfx('card');}
 else{unoState.turn=other;unoState.message=name+' played '+unoLabel(card.value)+'.';playSfx('card');}sendUnoState();
}
