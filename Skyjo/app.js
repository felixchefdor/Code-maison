const $ = (id) => document.getElementById(id);
const ui = {
  lobby: $("lobby"), game: $("game"), hostTab: $("host-tab"), joinTab: $("join-tab"),
  hostForm: $("host-form"), joinForm: $("join-form"), error: $("error-message"),
  create: $("create-room"), join: $("join-room"), connection: $("connection-label"), dot: $("connection-dot"),
  room: $("room-code"), title: $("game-title"), scoreOne: $("score-one"), scoreTwo: $("score-two"),
  round: $("round-number"), myGrid: $("my-grid"), opponentGrid: $("opponent-grid"),
  myName: $("my-name"), opponentName: $("opponent-name"), scoreNameOne: $("score-name-one"), scoreNameTwo: $("score-name-two"),
  myTurn: $("my-turn"), opponentTurn: $("opponent-turn"), opponentStatus: $("opponent-status"),
  myTotal: $("my-live-total"), opponentTotal: $("opponent-live-total"), myTotalLabel: $("my-total-label"), opponentTotalLabel: $("opponent-total-label"),
  drawPile: $("draw-pile"), drawCount: $("draw-count"), discardTop: $("discard-top"),
  status: $("status-message"), help: $("turn-help"), drawnArea: $("drawn-area"), drawnCard: $("drawn-card"), drawnActions: $("drawn-actions"),
  activity: $("activity-text"), activityTime: $("activity-time"), toast: $("toast"),
};

const TOTAL_CARDS = 150;
let peer = null, connection = null, role = null, roomCode = "", playerName = "", otherName = "";
let gameState = null, displayState = null, selectedAction = "", toastTimer;
let celebrationSequence=0,lastCelebrationId=0;

function switchTab(tab) {
  const host = tab === "host";
  ui.hostTab.classList.toggle("active", host); ui.joinTab.classList.toggle("active", !host);
  ui.hostForm.classList.toggle("hidden", !host); ui.joinForm.classList.toggle("hidden", host); ui.error.textContent = "";
}
ui.hostTab.onclick = () => switchTab("host"); ui.joinTab.onclick = () => switchTab("join");

function makeDeck() {
  const values = [];
  for (let i=0;i<5;i++) values.push(-2);
  for (let i=0;i<10;i++) values.push(-1);
  for (let i=0;i<15;i++) values.push(0);
  for (let value=1;value<=12;value++) for (let i=0;i<10;i++) values.push(value);
  for (let i=values.length-1;i>0;i--) { const j=Math.floor(Math.random()*(i+1)); [values[i],values[j]]=[values[j],values[i]]; }
  return values.map((value,id)=>({id:`${Date.now().toString(36)}-${id}`,value}));
}
function makeRound(round, scores, names, starter=null) {
  const deck=makeDeck(), players=[];
  for (let p=0;p<2;p++) players.push({name:names[p],score:scores[p],grid:deck.splice(0,12).map(card=>({...card,up:false}))});
  const discard=[deck.pop()];
  return {round,players,deck,discard,phase:"setup",turn:null,ender:null,starter,setup:[[],[]],pending:null,message:"Retourne deux cartes de ta grille pour commencer."};
}
function newGameState(names) { return makeRound(1,[0,0],names); }
function roomId(code) { return `skyjo-${code.split("-").at(-1).toLowerCase()}`; }
function setConnection(text,live=false) { ui.connection.textContent=text; ui.dot.classList.toggle("connected",live); }
function tick() { ui.activityTime.textContent=new Intl.DateTimeFormat("fr-FR",{hour:"2-digit",minute:"2-digit"}).format(new Date()); }
function toast(message) { ui.toast.textContent=message; ui.toast.classList.add("visible"); clearTimeout(toastTimer); toastTimer=setTimeout(()=>ui.toast.classList.remove("visible"),2200); }
function setActivity(message) { if (!gameState) return; gameState.message=message; ui.activity.textContent=message; tick(); }
function launchFireworks(columns=1) {
  const canvas=document.createElement("canvas"),ctx=canvas.getContext("2d");if(!ctx)return;
  canvas.id="fireworks-overlay";document.body.append(canvas);
  const width=window.innerWidth,height=window.innerHeight,dpr=Math.min(window.devicePixelRatio||1,2);
  canvas.width=width*dpr;canvas.height=height*dpr;canvas.style.width=`${width}px`;canvas.style.height=`${height}px`;ctx.scale(dpr,dpr);ctx.globalCompositeOperation="lighter";
  const colors=["#f7d65d","#ee8065","#80c9a0","#8fc7e2","#b5a0dc","#f19bc0"],particles=[];
  const reduced=window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const burstCount=Math.max(1,Math.min(columns,reduced?1:4));
  for(let burst=0;burst<burstCount;burst++){
    const cx=width*(burstCount===1?0.5:.18+(burst+.5)*.64/burstCount)+(Math.random()-.5)*40;
    const cy=height*(.24+Math.random()*.25),color=colors[Math.floor(Math.random()*colors.length)];
    const count=reduced?22:58;
    for(let i=0;i<count;i++){
      const angle=(Math.PI*2*i/count)+(Math.random()-.5)*.08,speed=1.2+Math.random()*(reduced?2.2:4.1);
      particles.push({x:cx,y:cy,px:cx,py:cy,vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed,life:reduced?38:58+Math.random()*28,maxLife:reduced?38:86,r:1.2+Math.random()*1.7,color});
    }
  }
  let frame=0;
  function animate(){
    ctx.clearRect(0,0,width,height);let alive=false;frame++;
    for(const p of particles){
      if(p.life<=0)continue;alive=true;p.px=p.x;p.py=p.y;p.x+=p.vx;p.y+=p.vy;p.vx*=.985;p.vy=p.vy*.985+.045;p.life--;
      ctx.globalAlpha=Math.max(0,p.life/p.maxLife);ctx.strokeStyle=p.color;ctx.lineWidth=p.r;ctx.beginPath();ctx.moveTo(p.px,p.py);ctx.lineTo(p.x,p.y);ctx.stroke();
      ctx.fillStyle=p.color;ctx.beginPath();ctx.arc(p.x,p.y,p.r*.65,0,Math.PI*2);ctx.fill();
    }
    if(alive&&frame<130)requestAnimationFrame(animate);else canvas.remove();
  }
  requestAnimationFrame(animate);
}
function activeRole() { return role === "host" ? 0 : 1; }
function currentTurn() { return displayState?.turn === activeRole(); }
function isPlaying() { return displayState && (displayState.phase === "play" || displayState.phase === "lastTurn"); }
function canAct() { return isPlaying() && currentTurn() && !displayState.pending; }
function getMyPlayer() { return displayState?.players?.[activeRole()]; }
function getOtherPlayer() { return displayState?.players?.[1-activeRole()]; }

function makeView(index) {
  if (!gameState) return null;
  const players=gameState.players.map((player,p)=>({
    name:player.name,score:player.score,
    grid:player.grid.map(card=>card ? (p===index || card.up ? {...card} : {id:null,value:null,up:false}) : null),
  }));
  const pending=gameState.pending && (gameState.pending.player===index || gameState.pending.source==="discard") ? {...gameState.pending} : null;
  return {round:gameState.round,players,deckCount:gameState.deck.length,discardTop:gameState.discard.at(-1)||null,phase:gameState.phase,turn:gameState.turn,ender:gameState.ender,starter:gameState.starter,setup:gameState.setup.map((list)=>[...list]),pending,message:gameState.message,winner:gameState.winner||null,roundTotals:gameState.roundTotals||null,celebration:gameState.celebration||null};
}
function publish() {
  if (!gameState) return;
  displayState=makeView(activeRole()); render();
  if (connection?.open) connection.send({type:"state",state:makeView(1)});
}
function showGame() {
  ui.lobby.classList.add("hidden"); ui.game.classList.remove("hidden");
  ui.room.textContent=roomCode; ui.myName.textContent=playerName; ui.title.textContent=`${playerName} & ${otherName||"un ami"}`;
}
function receiveState(state) {
  displayState=state; otherName=state.players[1-activeRole()].name||"Joueur 2";
  ui.lobby.classList.add("hidden"); ui.game.classList.remove("hidden");
  ui.room.textContent=roomCode;
  ui.title.textContent=`${state.players[0].name} & ${state.players[1].name||"un ami"}`;
  ui.myName.textContent=state.players[activeRole()].name; render();
}
function attachConnection(conn) {
  connection=conn;
  conn.on("open",()=>{
    setConnection("Synchronisation en cours…",false);
    if (role==="guest") conn.send({type:"hello",name:playerName});
    else { otherName="Joueur 2"; publish(); }
  });
  conn.on("data",(data)=>{
    if (role==="host") {
      if (data.type==="hello") { gameState.players[1].name=(data.name||"Joueur 2").slice(0,14); otherName=gameState.players[1].name; setConnection("Deux joueurs connectés",true); setActivity(`${otherName} a rejoint la table.`); publish(); }
      else if (data.type==="action") processAction(1,data.action);
    } else if (data.type==="state") { setConnection("Deux joueurs connectés",true); receiveState(data.state); }
  });
  conn.on("close",()=>{setConnection("Adversaire déconnecté",false);toast("La connexion avec l’autre joueur a été coupée.");});
  conn.on("error",(err)=>showPeerError(err));
}
function showPeerError(err) {
  const messages={"peer-unavailable":"Salle introuvable. Vérifie le code et réessaie.","unavailable-id":"Ce code est déjà utilisé. Crée une nouvelle table.",network:"Connexion réseau interrompue. Vérifie ton accès internet.","browser-incompatible":"Ce navigateur ne prend pas en charge la connexion. Essaie Safari ou Chrome."};
  ui.error.textContent=messages[err.type]||"Connexion impossible. Réessaie dans un instant."; setConnection("Connexion interrompue",false);
}

ui.create.onclick=()=>{
  if (!window.Peer) return ui.error.textContent="La connexion n’a pas chargé. Recharge la page.";
  playerName=$("host-name").value.trim().slice(0,14)||"Joueur 1"; otherName=""; role="host"; roomCode=`SK-${Math.random().toString(36).slice(2,7).toUpperCase()}`;
  gameState=newGameState([playerName,"Joueur 2"]); displayState=makeView(0); ui.create.disabled=true; setConnection("Création de la table…");
  peer=new Peer(roomId(roomCode));
  peer.on("open",()=>{ui.error.textContent="";showGame();render();setConnection("En attente du deuxième joueur",false);ui.create.disabled=false;});
  peer.on("connection",attachConnection); peer.on("error",showPeerError);
};
ui.join.onclick=()=>{
  if (!window.Peer) return ui.error.textContent="La connexion n’a pas chargé. Recharge la page.";
  const rawCode=$("join-code").value.trim().toUpperCase();playerName=$("join-name").value.trim().slice(0,14)||"Joueur 2";role="guest";
  if(/^[A-Z0-9]{5}$/.test(rawCode))roomCode=`SK-${rawCode}`;else if(/^SK-[A-Z0-9]{5}$/.test(rawCode))roomCode=rawCode;else return ui.error.textContent="Entre un code SKYJO au format SK-ABCDE.";
  ui.join.disabled=true;setConnection("Connexion à la table…");peer=new Peer();
  peer.on("open",()=>attachConnection(peer.connect(roomId(roomCode),{reliable:true})));peer.on("error",(err)=>{ui.join.disabled=false;showPeerError(err);});
};

function sendAction(action) {
  if (!role) return;
  if (role==="host") processAction(0,action);
  else if (connection?.open) connection.send({type:"action",action});
  else toast("La connexion est coupée.");
}
function revealSetup(player,pos) {
  if (gameState.phase!=="setup" || gameState.setup[player].length>=2) return;
  const card=gameState.players[player].grid[pos];
  if (!card || card.up || gameState.setup[player].includes(pos)) return;
  card.up=true;gameState.setup[player].push(pos);
  if (gameState.setup[0].length===2 && gameState.setup[1].length===2) {
    const sums=gameState.players.map((p,index)=>gameState.setup[index].reduce((sum,cardIndex)=>sum+p.grid[cardIndex].value,0));
    if (gameState.starter===null) {
      gameState.turn=sums[0]===sums[1]?Math.floor(Math.random()*2):(sums[0]>sums[1]?0:1);
      gameState.phase="play";
      gameState.message=sums[0]===sums[1]?`Égalité à ${sums[0]} points retournés : ${gameState.players[gameState.turn].name} commence au tirage au sort.`:`${gameState.players[gameState.turn].name} commence avec ${sums[gameState.turn]} points retournés, contre ${sums[1-gameState.turn]}.`;
    } else {
      gameState.turn=gameState.starter;gameState.phase="play";
      gameState.message=`${gameState.players[gameState.turn].name} commence cette manche.`;
    }
  } else gameState.message=gameState.setup[player].length===2?`Tu as retourné tes deux cartes. En attente de ${gameState.players[1-player].name}…`:`Retourne encore une carte (${gameState.setup[player].length}/2).`;
  publish();
}
function drawFromDeck() {
  if (!gameState.deck.length) {
    if (gameState.discard.length<=1) return null;
    const top=gameState.discard.pop(),rest=gameState.discard;gameState.discard=[top];
    for(let i=rest.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[rest[i],rest[j]]=[rest[j],rest[i]];}
    gameState.deck=rest;
  }
  return gameState.deck.pop()||null;
}
function clearTriples(playerIndex) {
  const grid=gameState.players[playerIndex].grid;let removed=0;
  for(let col=0;col<4;col++){
    const indices=[col,col+4,col+8],cards=indices.map((index)=>grid[index]);
    if(cards.every((card)=>card&&card.up)&&cards.every((card)=>card.value===cards[0].value)){
      indices.forEach((index)=>{gameState.discard.push(grid[index]);grid[index]=null;});removed++;
    }
  }
  return removed;
}
function allRevealed(playerIndex) { return gameState.players[playerIndex].grid.every((card)=>card===null||card.up); }
function finishRound() {
  gameState.players.forEach((player)=>player.grid.forEach((card)=>{if(card)card.up=true;}));
  let removed=0;for(let p=0;p<2;p++)removed+=clearTriples(p);
  const totals=gameState.players.map((player)=>player.grid.reduce((sum,card)=>sum+(card?card.value:0),0));
  let endScore=totals[gameState.ender];
  if(endScore>0 && totals.some((score,index)=>index!==gameState.ender&&score<=endScore)) endScore*=2;
  totals[gameState.ender]=endScore;
  gameState.players.forEach((player,index)=>player.score+=totals[index]);
  gameState.roundTotals=totals;gameState.pending=null;
  const reached=gameState.players.some((player)=>player.score>=100);
  if(reached){gameState.phase="finished";gameState.winner=gameState.players[0].score===gameState.players[1].score?"Égalité !":gameState.players[0].score<gameState.players[1].score?gameState.players[0].name:gameState.players[1].name;gameState.message=`Partie terminée : ${gameState.winner} gagne !`;}
  else {gameState.phase="roundEnd";gameState.message=`Manche terminée : ${gameState.players[0].name} ${totals[0]} pts · ${gameState.players[1].name} ${totals[1]} pts.`;}
  return removed;
}
function endTurn(playerIndex) {
  gameState.pending=null;selectedAction="";
  let removed=clearTriples(playerIndex);
  if(gameState.phase==="play"&&allRevealed(playerIndex)){
    gameState.phase="lastTurn";gameState.ender=playerIndex;gameState.turn=1-playerIndex;
    gameState.message=`${gameState.players[playerIndex].name} a terminé sa grille. ${gameState.players[1-playerIndex].name} joue un dernier tour.`;
  }else if(gameState.phase==="lastTurn"&&playerIndex!==gameState.ender){removed+=finishRound();}
  else {gameState.turn=1-playerIndex;gameState.message=removed?`${removed} colonne${removed>1?"s":""} éliminée${removed>1?"s":""} ! ${gameState.players[gameState.turn].name}, à toi.`:`${gameState.players[gameState.turn].name}, à toi de jouer.`;}
  if(removed)gameState.celebration={id:++celebrationSequence,columns:removed};
}
function processAction(playerIndex,action) {
  if(!gameState||!action)return;
  if(action.type==="revealSetup") { if(playerIndex!==activeRole()&&role==="guest")return; revealSetup(playerIndex,action.pos);return; }
  if(action.type==="nextRound"){
    if(gameState.phase!=="roundEnd")return;
    gameState=makeRound(gameState.round+1,gameState.players.map(p=>p.score),gameState.players.map(p=>p.name),gameState.ender);
    displayState=makeView(activeRole());render();if(connection?.open)connection.send({type:"state",state:makeView(1)});return;
  }
  if(action.type==="restart"){
    if(gameState.phase!=="finished")return;
    gameState=newGameState(gameState.players.map(p=>p.name));publish();return;
  }
  if(!isPlaying()||gameState.turn!==playerIndex){toast("Attends ton tour.");return;}
  const resolvesDraw=action.type==="swap"||action.type==="discardAndFlip";
  if(gameState.pending&&!resolvesDraw){toast("Termine ton choix de carte.");return;}
  if(!gameState.pending&&resolvesDraw){toast("Pioche d’abord une carte.");return;}
  const player=gameState.players[playerIndex];
  if(action.type==="drawDeck"){
    const card=drawFromDeck();if(!card)return toast("La pioche est vide.");
    gameState.pending={player:playerIndex,source:"deck",...card};gameState.message=`${player.name} a pioché une carte.`;publish();return;
  }
  if(action.type==="drawDiscard"){
    if(!gameState.discard.length)return;
    const card=gameState.discard.pop();gameState.pending={player:playerIndex,source:"discard",...card};gameState.message=`${player.name} a pris la carte visible.`;publish();return;
  }
  if(action.type==="swap"){
    const pos=Number(action.pos),pending=gameState.pending;
    if(!pending||pending.player!==playerIndex||!Number.isInteger(pos)||pos<0||pos>=12||!player.grid[pos])return;
    const old=player.grid[pos];player.grid[pos]={id:pending.id,value:pending.value,up:true};gameState.discard.push(old);
    endTurn(playerIndex);publish();return;
  }
  if(action.type==="discardAndFlip"){
    const pos=Number(action.pos),pending=gameState.pending;
    if(!pending||pending.player!==playerIndex||pending.source!=="deck"||!Number.isInteger(pos)||pos<0||pos>=12||!player.grid[pos]||player.grid[pos].up)return;
    gameState.discard.push({id:pending.id,value:pending.value});gameState.pending=null;player.grid[pos].up=true;
    endTurn(playerIndex);publish();return;
  }
}

function valueColor(value) {
  if(value<=-1)return "#79aa86";if(value===0)return "#76b8c2";if(value<=3)return "#9ebc76";if(value<=6)return "#e5c75c";if(value<=9)return "#e9a352";return "#e77e64";
}
function cardElement(card,pos,own) {
  const button=document.createElement("button");button.type="button";button.className="grid-card";
  if(!card){button.classList.add("empty");button.disabled=true;button.setAttribute("aria-label","Colonne éliminée");return button;}
  if(card.up){button.classList.add("face-up");button.textContent=card.value;button.style.backgroundColor=valueColor(card.value);button.setAttribute("aria-label",`Carte ${card.value}`);}
  else {button.classList.add("face-down");button.setAttribute("aria-label",own?`Carte cachée ${pos+1}`:"Carte face cachée");}
  if(own){button.dataset.pos=pos;button.onclick=()=>onGridClick(pos);}
  else button.disabled=true;
  return button;
}
function drawGrid(container,grid,own) {
  container.replaceChildren();grid.forEach((card,pos)=>container.append(cardElement(card,pos,own)));
}
function visibleTotal(player) { return player.grid.reduce((sum,card)=>sum+(card&&card.up?card.value:0),0); }
function render() {
  if(!displayState)return;
  if(displayState.celebration?.id>lastCelebrationId){lastCelebrationId=displayState.celebration.id;launchFireworks(displayState.celebration.columns);}
  const mine=getMyPlayer(),other=getOtherPlayer(),who=activeRole();
  ui.scoreNameOne.textContent=displayState.players[0].name;ui.scoreNameTwo.textContent=displayState.players[1].name;
  ui.scoreOne.textContent=displayState.players[0].score;ui.scoreTwo.textContent=displayState.players[1].score;
  ui.round.textContent=displayState.round;ui.opponentName.textContent=other.name||"En attente…";
  ui.opponentStatus.textContent=other.name?"ADVERSAIRE":"EN ATTENTE";
  const roundOver=displayState.phase==="roundEnd"||displayState.phase==="finished";
  const currentTotals=roundOver&&displayState.roundTotals?displayState.roundTotals:displayState.players.map(visibleTotal);
  ui.myTotal.innerHTML=`${currentTotals[who]} <i>pts</i>`;ui.opponentTotal.innerHTML=`${currentTotals[1-who]} <i>pts</i>`;
  ui.myTotalLabel.textContent=roundOver?"MANCHE":"RÉVÉLÉ";ui.opponentTotalLabel.textContent=roundOver?"MANCHE":"RÉVÉLÉ";
  drawGrid(ui.myGrid,mine.grid,true);drawGrid(ui.opponentGrid,other.grid,false);
  const isTurn=currentTurn(),setupCount=displayState.setup?.[who]?.length||0;
  document.body.classList.toggle("your-turn",isTurn);ui.game.classList.toggle("your-turn",isTurn);$("my-board").classList.toggle("is-my-turn",isTurn);
  ui.myTurn.className="turn-pill";ui.opponentTurn.className="turn-pill";
  if(displayState.phase==="setup"){
    ui.myTurn.textContent=setupCount<2?`RETOURNE ${2-setupCount}`:"PRÊT";
    ui.opponentTurn.textContent=(displayState.setup?.[1-who]?.length||0)<2?"PRÉPARE SA GRILLE":"PRÊT";
    ui.status.textContent=setupCount<2?`Retourne ${2-setupCount} carte${2-setupCount>1?"s":""} dans ta grille.`: `En attente de ${other.name||"l’autre joueur"}…`;
    ui.help.textContent="Choisis librement les cartes que tu veux regarder.";
  }else if(displayState.phase==="play"||displayState.phase==="lastTurn"){
    ui.myTurn.textContent=isTurn?"À TOI":"ATTENDS";ui.opponentTurn.textContent=isTurn?"ATTENDS":"À TOI";
    if(isTurn)ui.myTurn.classList.add("active");else ui.opponentTurn.classList.add("active");
    ui.status.textContent=displayState.phase==="lastTurn"?`Dernier tour de ${displayState.players[displayState.turn].name}.`:isTurn?"À TOI DE JOUER · choisis une pile":"Au tour de l’autre joueur…";
    ui.help.textContent=displayState.message||"Choisis une pile pour jouer.";
  }else if(displayState.phase==="roundEnd"){
    ui.myTurn.textContent="MANCHE FINIE";ui.opponentTurn.textContent="MANCHE FINIE";
    ui.status.textContent=`Résultat : ${displayState.roundTotals[0]} à ${displayState.roundTotals[1]} points.`;
    ui.help.textContent=`Cumul : ${displayState.players[0].score} – ${displayState.players[1].score}. Prêt pour la suite ?`;
  }else{
    ui.myTurn.textContent="PARTIE FINIE";ui.opponentTurn.textContent="PARTIE FINIE";
    ui.status.textContent=`${displayState.winner} remporte la partie !`;
    ui.help.textContent=`Score final : ${displayState.players[0].score} – ${displayState.players[1].score}.`;
  }
  const myPending=displayState.pending&&displayState.pending.player===who?displayState.pending:null;
  ui.drawPile.disabled=!isTurn||!!displayState.pending||!isPlaying();
  ui.drawCount.textContent=displayState.deckCount;
  const top=displayState.discardTop;ui.discardTop.textContent=top?top.value:"—";ui.discardTop.style.backgroundColor=top?valueColor(top.value):"#d6d7ce";
  ui.discardTop.classList.toggle("clickable",isTurn&&!displayState.pending&&isPlaying()&&!!top);
  ui.drawnArea.classList.toggle("hidden",!myPending);
  if(myPending){ui.drawnCard.textContent=myPending.value;ui.drawnCard.style.backgroundColor=valueColor(myPending.value);drawPendingActions(myPending);}
  ui.activity.textContent=displayState.message||"La partie est prête.";tick();
  ui.opponentTurn.classList.toggle("wait",displayState.phase==="setup"&&displayState.setup?.[1-who]?.length<2);
}
function drawPendingActions(pending) {
  ui.drawnActions.replaceChildren();
  const addButton=(label,action)=>{const button=document.createElement("button");button.textContent=label;button.onclick=()=>{selectedAction=action;ui.help.textContent=action==="swap"?"Choisis une carte de ta grille à remplacer.":"Choisis une carte cachée à retourner.";toast(action==="swap"?"Touche une carte de ta grille.":"Touche une carte cachée.");};ui.drawnActions.append(button);};
  if(pending.source==="discard") addButton("Choisir une carte","swap");
  else {addButton("Garder · échanger","swap");addButton("Défausser · révéler","reveal");}
}
function onGridClick(pos) {
  if(!displayState)return;
  const player=displayState.players[activeRole()],card=player.grid[pos];
  if(displayState.phase==="setup"){
    if((displayState.setup[activeRole()]||[]).length>=2)return toast("Tes deux cartes sont déjà retournées.");
    if(card&&!card.up)sendAction({type:"revealSetup",pos});return;
  }
  if(!currentTurn())return toast("Attends ton tour.");
  const pending=displayState.pending&&displayState.pending.player===activeRole()?displayState.pending:null;
  if(!pending)return toast("Pioche d’abord une carte.");
  if(pending.source==="discard"||selectedAction==="swap"){
    if(!card)return toast("Cette place est déjà vide.");sendAction({type:"swap",pos});selectedAction="";return;
  }
  if(selectedAction==="reveal"){
    if(!card||card.up)return toast("Choisis une carte encore cachée.");sendAction({type:"discardAndFlip",pos});selectedAction="";return;
  }
  toast("Choisis « Garder » ou « Défausser » au-dessus.");
}
ui.drawPile.onclick=()=>{if(canAct())sendAction({type:"drawDeck"});};
ui.discardTop.onclick=()=>{if(canAct())sendAction({type:"drawDiscard"});};

const shareModal=$("share-modal");
function openShare(){ $("share-code-display").textContent=roomCode;shareModal.classList.remove("hidden"); }
async function copyRoomCode(){
  try{await navigator.clipboard.writeText(roomCode);toast(`Code copié : ${roomCode}`);}
  catch{const field=document.createElement("textarea");field.value=roomCode;field.style.position="fixed";field.style.opacity="0";document.body.append(field);field.select();const copied=document.execCommand("copy");field.remove();toast(copied?`Code copié : ${roomCode}`:"Copie impossible : sélectionne le code.");}
}
$("share-room").onclick=openShare;
$("copy-code").onclick=copyRoomCode;
$("copy-code-modal").onclick=copyRoomCode;
$("whatsapp-share").onclick=()=>{if(!roomCode)return;window.open(`https://wa.me/?text=${encodeURIComponent(roomCode)}`,"_blank","noopener,noreferrer");shareModal.classList.add("hidden");};
$("close-share").onclick=()=>shareModal.classList.add("hidden");
shareModal.onclick=(event)=>{if(event.target===shareModal)shareModal.classList.add("hidden");};
function nextRoundOrRestart() {
  if(displayState?.phase==="roundEnd")sendAction({type:"nextRound"});
  else if(displayState?.phase==="finished")sendAction({type:"restart"});
}
const nextObserver=new MutationObserver(()=>{
  const phase=displayState?.phase;
  let button=document.getElementById("next-round-button");
  if(phase==="roundEnd"||phase==="finished"){
    if(!button){button=document.createElement("button");button.id="next-round-button";button.className="next-round-button";$("turn-help").after(button);}
    button.textContent=phase==="finished"?"Rejouer une partie ↻":"Manche suivante ↗";button.onclick=nextRoundOrRestart;button.classList.remove("hidden");
  }else if(button)button.classList.add("hidden");
});
nextObserver.observe($("turn-help"),{childList:true,subtree:true,characterData:true});

$("new-game").onclick=()=>{if(peer)peer.destroy();location.reload();};
$("join-code").addEventListener("input",event=>{event.target.value=event.target.value.toUpperCase().replace(/[^A-Z0-9-]/g,"").replace(/--+/g,"-").slice(0,8);});
const inviteCode=new URLSearchParams(location.search).get("code");if(inviteCode){setTab("join");$("join-code").value=inviteCode.toUpperCase();}
const rulesModal=$("rules-modal");$("rules-button").onclick=()=>rulesModal.classList.remove("hidden");$("close-rules").onclick=()=>rulesModal.classList.add("hidden");$("close-rules-bottom").onclick=()=>rulesModal.classList.add("hidden");rulesModal.onclick=(event)=>{if(event.target===rulesModal)rulesModal.classList.add("hidden");};
