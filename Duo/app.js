const palette = [
  { name: "Corail", color: "#ec795f" }, { name: "Bleu ciel", color: "#8ebbd2" },
  { name: "Jaune", color: "#efc95c" }, { name: "Vert", color: "#8eb083" },
  { name: "Violet", color: "#a798cb" }, { name: "Rose", color: "#e69db1" },
  { name: "Mandarine", color: "#e99a55" }, { name: "Menthe", color: "#8dc8b0" },
];
const $ = (id) => document.getElementById(id);
const ui = {
  intro: $("intro"), game: $("game"), hostTab: $("host-tab"), joinTab: $("join-tab"),
  hostForm: $("host-form"), joinForm: $("join-form"), error: $("error-message"),
  create: $("create-room"), join: $("join-room"), conn: $("connection-label"), dot: $("connection-dot"),
  room: $("room-label"), title: $("table-title"), token1: $("token-one"), token2: $("token-two"),
  stack: $("center-stack"), hint: $("empty-hint"), activity: $("activity-text"), time: $("activity-time"),
  draw: $("draw-card"), hand: $("my-hand"), toast: $("toast"), share: $("share-room"),
};
const colors = { one: "#ec795f", two: "#8ebbd2" };
let peer = null, connection = null, role = null, myName = "", otherName = "", roomCode = "", played = [], hand = [], toastTimer;

function setTab(which) {
  const host = which === "host";
  ui.hostTab.classList.toggle("active", host); ui.joinTab.classList.toggle("active", !host);
  ui.hostForm.classList.toggle("hidden", !host); ui.joinForm.classList.toggle("hidden", host); ui.error.textContent = "";
}
ui.hostTab.onclick = () => setTab("host"); ui.joinTab.onclick = () => setTab("join");
function error(message) { ui.error.textContent = message; }
function code() { return Math.random().toString(36).slice(2, 7).toUpperCase(); }
function setConnection(text, connected) { ui.conn.textContent = text; ui.dot.classList.toggle("connected", connected); }
function send(message) {
  if (role === "host") { receive(message, "two"); connection?.send(message); }
  else if (connection?.open) connection.send(message);
}
function peerError(err) {
  const messages = { "peer-unavailable": "Salle introuvable. Vérifiez le code et réessayez.", "unavailable-id": "Ce code est déjà utilisé. Créez une nouvelle table.", network: "Connexion réseau interrompue. Vérifiez votre accès internet.", "browser-incompatible": "Ce navigateur ne prend pas en charge la connexion. Essayez Safari ou Chrome." };
  const message = messages[err.type] || "Connexion impossible. Réessayez dans un instant.";
  error(message); setConnection("Connexion interrompue", false);
}
function prepareGame() {
  ui.intro.classList.add("hidden"); ui.game.classList.remove("hidden");
  ui.room.textContent = roomCode; ui.title.textContent = `${myName} & ${otherName || "un ami"}`;
  const myKey = role === "host" ? "one" : "two", otherKey = myKey === "one" ? "two" : "one";
  const own = myKey === "one" ? ui.token1 : ui.token2, opponent = otherKey === "one" ? ui.token1 : ui.token2;
  own.classList.add("mine"); own.querySelector("label").textContent = myName;
  opponent.querySelector("label").textContent = otherName || "Joueur 2";
  $("player-one-name").textContent = role === "host" ? myName : otherName;
  $("player-two-name").textContent = role === "host" ? (otherName || "En attente…") : myName;
  $("my-name-label").textContent = myName; $("my-avatar").textContent = myName.slice(0,1).toUpperCase();
  $("opponent-name-label").textContent = otherName || "En attente…";
}
function showGame() {
  prepareGame(); setConnection("Deux joueurs connectés", true);
  $("opponent-state").textContent = "CONNECTÉ"; $("opponent-state").classList.add("online");
  $("opponent-note").textContent = `${otherName} est à la table.`; $("opponent-note").previousElementSibling.classList.add("active");
  ui.activity.textContent = `${otherName} a rejoint la table.`; tick();
}
function tick() { ui.time.textContent = new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit" }).format(new Date()); }
function toast(message) { ui.toast.textContent = message; ui.toast.classList.add("visible"); clearTimeout(toastTimer); toastTimer = setTimeout(() => ui.toast.classList.remove("visible"), 2300); }
function drawBoard() {
  ui.stack.replaceChildren();
  played.slice(-3).forEach((item) => { const el = document.createElement("div"); el.className = "played-token"; el.style.backgroundColor = item.color; el.textContent = item.name; ui.stack.append(el); });
  ui.hint.classList.toggle("hidden", played.length > 0);
}
function drawHand() {
  ui.hand.replaceChildren();
  if (!hand.length) { const empty = document.createElement("span"); empty.className = "empty-hand"; empty.textContent = "Votre main est vide"; ui.hand.append(empty); return; }
  hand.forEach((item) => { const card = document.createElement("span"); card.className = "hand-card"; card.style.backgroundColor = item.color; card.title = item.name; ui.hand.append(card); });
}
function receive(message, actor) {
  if (message.type === "hello" && role === "host") {
    otherName = message.name || "Joueur 2"; showGame();
    connection.send({ type: "state", oneName: myName, twoName: otherName, played }); return;
  }
  if (message.type === "state") {
    otherName = role === "guest" ? message.oneName : message.twoName;
    if (role === "guest") { played = message.played || []; $("player-one-name").textContent = otherName; $("player-two-name").textContent = myName; ui.token1.querySelector("label").textContent = otherName; }
    else { $("player-two-name").textContent = otherName; ui.token2.querySelector("label").textContent = otherName; }
    $("opponent-name-label").textContent = otherName; ui.title.textContent = `${role === "host" ? myName : otherName} & ${role === "host" ? otherName : myName}`;
    drawBoard(); return;
  }
  if (message.type === "play") {
    played = [...played, { ...message.card, player: actor }]; drawBoard();
    ui.activity.textContent = `${message.playerName} a posé ${message.card.name.toLowerCase()} au centre.`; tick(); return;
  }
  if (message.type === "draw") {
    if (role === "host") connection?.send(message);
    const who = message.playerName;
    if (who !== myName) { $("opponent-note").textContent = `${who} a pioché une couleur.`; ui.activity.textContent = `${who} a pioché une couleur.`; tick(); }
  }
}
function attachConnection(conn) {
  connection = conn;
  conn.on("open", () => {
    if (role === "guest") { conn.send({ type: "hello", name: myName }); showGame(); }
    else { setConnection("Autre joueur en chemin…", false); }
    error("");
  });
  conn.on("data", (message) => {
    const actor = role === "host" ? "two" : "one";
    if (message.type === "hello") receive(message, actor);
    else if (role === "host") { receive(message, actor); connection?.send(message); }
    else receive(message, actor);
  });
  conn.on("close", () => { setConnection("Autre joueur déconnecté", false); $("opponent-state").textContent = "DÉCONNECTÉ"; $("opponent-state").classList.remove("online"); toast("La connexion avec l’autre joueur a été coupée."); });
  conn.on("error", peerError);
}
ui.create.onclick = () => {
  if (!window.Peer) return error("La bibliothèque de connexion n’a pas chargé. Rechargez la page.");
  myName = $("host-name").value.trim() || "Joueur 1"; role = "host"; roomCode = code(); otherName = "";
  ui.create.disabled = true; ui.create.textContent = "Création de la table…"; setConnection("Création de la table…", false);
  peer = new Peer(`duo-${roomCode.toLowerCase()}`);
  peer.on("open", () => { error(""); prepareGame(); setConnection("En attente du deuxième joueur", false); ui.create.disabled = false; ui.create.innerHTML = 'Créer ma table <span>↗</span>'; ui.activity.textContent = "Partagez le code pour commencer."; tick(); });
  peer.on("connection", attachConnection); peer.on("error", peerError);
};
ui.join.onclick = () => {
  if (!window.Peer) return error("La bibliothèque de connexion n’a pas chargé. Rechargez la page.");
  roomCode = $("join-code").value.trim().toUpperCase(); myName = $("join-name").value.trim() || "Joueur 2"; role = "guest";
  if (!/^[A-Z0-9]{5}$/.test(roomCode)) return error("Entrez le code de 5 caractères affiché chez l’autre joueur.");
  ui.join.disabled = true; setConnection("Connexion à la table…", false);
  peer = new Peer(); peer.on("open", () => attachConnection(peer.connect(`duo-${roomCode.toLowerCase()}`, { reliable: true })));
  peer.on("error", (err) => { ui.join.disabled = false; peerError(err); });
};
function playToken(key) {
  if ((role === "host" && key !== "one") || (role === "guest" && key !== "two")) return toast("C’est le pion de l’autre joueur.");
  const card = hand.length ? hand.shift() : palette[Math.floor(Math.random() * palette.length)];
  drawHand(); const message = { type: "play", card, playerName: myName };
  if (role === "host") { played = [...played, { ...card, player: key }]; drawBoard(); ui.activity.textContent = `Vous avez posé ${card.name.toLowerCase()} au centre.`; tick(); connection?.send(message); }
  else send(message);
}
ui.token1.onclick = () => playToken("one"); ui.token2.onclick = () => playToken("two");
[ui.token1,ui.token2].forEach((token,key) => token.onkeydown = (event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); playToken(key === 0 ? "one" : "two"); } });
ui.draw.onclick = () => {
  if (!role) return;
  const card = palette[Math.floor(Math.random() * palette.length)]; hand.push(card); drawHand();
  ui.activity.textContent = `Vous avez pioché ${card.name.toLowerCase()}.`; tick();
  send({ type: "draw", playerName: myName });
};
ui.share.onclick = async () => {
  const shareData = { title: "Ma table DUO", text: `Rejoins ma table DUO avec le code ${roomCode}` };
  try { if (navigator.share) await navigator.share(shareData); else { await navigator.clipboard.writeText(roomCode); toast("Code copié : " + roomCode); } }
  catch { /* Partage fermé par l’utilisateur. */ }
};
$("new-game").onclick = () => { if (peer) peer.destroy(); location.reload(); };
$("join-code").addEventListener("input", (event) => { event.target.value = event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0,5); });
