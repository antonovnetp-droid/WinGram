(() => {
  const $ = (id) => document.getElementById(id);
  const seed = [
    {id:"team",name:"Команда WinGram",group:true,avatar:"W",color:"#347fae",time:"12:42",unread:2,messages:[{text:"Добро пожаловать в рабочее пространство WinGram.",from:"in",time:"12:40"},{text:"Здесь можно проверить интерфейс чатов.",from:"in",time:"12:42"}]},
    {id:"alex",name:"Алексей",avatar:"А",color:"#9873b9",time:"11:18",unread:0,messages:[{text:"Привет! Как продвигается проект?",from:"in",time:"11:16"},{text:"Собираю первую версию интерфейса.",from:"out",time:"11:18"}]},
    {id:"design",name:"Дизайн и идеи",group:true,avatar:"✦",color:"#b47a54",time:"Вчера",unread:0,messages:[{text:"Предлагаю обсудить внешний вид приложения.",from:"in",time:"18:05"}]},
    {id:"notes",name:"Избранное",avatar:"☆",color:"#4e9a83",time:"Пн",unread:0,messages:[{text:"Личные заметки и сохранённые сообщения.",from:"in",time:"09:00"}]}
  ];
  let chats = load();
  let activeId = null;
  let filter = "all";
  function load(){try{const saved=localStorage.getItem("wingram-demo-chats");return saved?JSON.parse(saved):seed}catch{return seed}}
  function persist(){try{localStorage.setItem("wingram-demo-chats",JSON.stringify(chats))}catch{toast("Браузер не разрешил сохранить локальные сообщения")}}
  function toast(message){const el=$("toast");el.textContent=message;el.classList.add("show");clearTimeout(toast.timer);toast.timer=setTimeout(()=>el.classList.remove("show"),2200)}
  function initials(chat){return chat.avatar||chat.name.slice(0,1).toUpperCase()}
  function renderList(){
    const query=$("searchInput").value.trim().toLocaleLowerCase("ru");
    const visible=chats.filter(c=>(filter==="all"||(filter==="unread"&&c.unread>0)||(filter==="groups"&&c.group))&&c.name.toLocaleLowerCase("ru").includes(query));
    $("chatList").innerHTML="";
    if(!visible.length){$("chatList").innerHTML='<div class="empty-list">Ничего не найдено</div>';return}
    visible.forEach(chat=>{
      const last=chat.messages[chat.messages.length-1];
      const item=document.createElement("article");item.className="chat-item"+(chat.id===activeId?" active":"");item.tabIndex=0;item.setAttribute("role","button");item.setAttribute("aria-label","Открыть чат "+chat.name);
      const avatar=document.createElement("div");avatar.className="avatar";avatar.style.background=chat.color;avatar.textContent=initials(chat);
      const copy=document.createElement("div");copy.className="chat-copy";
      const top=document.createElement("div");top.className="chat-top";
      const name=document.createElement("strong");name.textContent=chat.name;
      const time=document.createElement("span");time.className="chat-time";time.textContent=last?.time||chat.time||"";
      top.append(name,time);
      const preview=document.createElement("div");preview.className="chat-preview";preview.textContent=last?(last.from==="out"?"Вы: ":"")+last.text:"Нет сообщений";
      copy.append(top,preview);item.append(avatar,copy);
      if(chat.unread){const count=document.createElement("span");count.className="unread";count.textContent=chat.unread;item.append(count)}
      item.addEventListener("click",()=>openChat(chat.id));item.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();openChat(chat.id)}});
      $("chatList").append(item);
    });
  }
  function openChat(id){
    activeId=id;const chat=chats.find(c=>c.id===id);if(!chat)return;
    chat.unread=0;$("emptyState").classList.add("hidden");$("chatView").classList.remove("hidden");$("app").classList.add("chat-open");
    $("headerName").textContent=chat.name;$("headerStatus").textContent=chat.group?"Группа":"был(а) недавно";
    $("headerAvatar").textContent=initials(chat);$("headerAvatar").style.background=chat.color;
    renderMessages();renderList();persist();
  }
  function renderMessages(){
    const chat=chats.find(c=>c.id===activeId);const root=$("messages");root.innerHTML="";
    const day=document.createElement("div");day.className="day-label";day.textContent="Сегодня";root.append(day);
    (chat?.messages||[]).forEach(message=>{
      const bubble=document.createElement("div");bubble.className="message "+(message.from==="out"?"outgoing":"incoming");
      const text=document.createElement("span");text.textContent=message.text;
      const time=document.createElement("small");time.className="message-time";time.textContent=message.time+(message.from==="out"?"  ✓✓":"");
      bubble.append(text,time);root.append(bubble);
    });
    root.scrollTop=root.scrollHeight;
  }
  $("messageForm").addEventListener("submit",e=>{
    e.preventDefault();const input=$("messageInput");const value=input.value.trim();if(!value||!activeId)return;
    const chat=chats.find(c=>c.id===activeId);const now=new Date();const time=now.toLocaleTimeString("ru-RU",{hour:"2-digit",minute:"2-digit"});
    chat.messages.push({text:value,from:"out",time});chat.time=time;input.value="";persist();renderMessages();renderList();
  });
  $("searchInput").addEventListener("input",renderList);
  document.querySelectorAll(".filter-tab").forEach(button=>button.addEventListener("click",()=>{filter=button.dataset.filter;document.querySelectorAll(".filter-tab").forEach(b=>b.classList.toggle("active",b===button));renderList()}));
  $("newChatButton").addEventListener("click",()=>{
    const name=window.prompt("Название нового чата:");
    if(!name||!name.trim())return;
    const clean=name.trim().slice(0,60);const id="chat-"+Date.now();
    chats.unshift({id,name:clean,avatar:clean.slice(0,1).toUpperCase(),color:"#527f9f",time:"сейчас",unread:0,messages:[]});
    persist();renderList();openChat(id);
  });
  $("backButton").addEventListener("click",()=>$("app").classList.remove("chat-open"));
  $("menuButton").addEventListener("click",()=>toast("Настройки и профиль появятся в следующих версиях"));
  $("callButton").addEventListener("click",()=>toast("Звонки пока не подключены: для них нужен сервер"));
  $("chatMenuButton").addEventListener("click",()=>{const chat=chats.find(c=>c.id===activeId);if(chat)toast(chat.group?"Групповой чат · демо":"Личный чат · демо")});
  $("attachButton").addEventListener("click",()=>toast("Отправка файлов пока не подключена"));
  renderList();
})();