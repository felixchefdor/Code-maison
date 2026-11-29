const form=document.getElementById("join-room"),input=document.getElementById("room-code"),error=document.getElementById("join-error");
const gamePaths={SK:"Skyjo",P4:"Puissance4",MM:"Mastermind",PP:"PingPong"};
input.addEventListener("input",()=>{input.value=input.value.toUpperCase().replace(/[^A-Z0-9-]/g,"").replace(/--+/g,"-").slice(0,8);error.textContent="";});
form.addEventListener("submit",event=>{event.preventDefault();const code=input.value.trim().toUpperCase();const match=code.match(/^(SK|P4|MM|PP)-([A-Z0-9]{5})$/);if(!match){error.textContent="Code invalide. Il doit commencer par SK-, P4-, MM- ou PP-.";input.focus();return;}location.href=`../${gamePaths[match[1]]}/?code=${encodeURIComponent(code)}`;});
