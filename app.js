(() => {
  const $ = id => document.getElementById(id);
  const seed = [
    {id:"team",name:"Команда WinGram",group:true,avatar:"W",color:"#347fae",unread:2,messages:[{text:"Добро пожаловать в рабочее пространство WinGram.",from:"in",time:"12:40"},{text:"Здесь можно проверить интерфейс чатов.",from:"in",time:"12:42"}]},
    {id:"alex",name:"Алексей",avatar:"А",color:"#9873b9",messages:[{text:"Привет! Как продвигается проект?",from:"in",time:"11:16"},{text:"Собираю первую версию интерфейса.",from:"out",time:"11:18"}]},
    {id:"design",name:"Дизайн и идеи",group:true,avatar:"✦",color:"#b47a54",messages:[{text:"Предлагаю обсудить внешний вид приложения.",from:"in",time:"18:05"}]},
    {id:"notes",name:"Избранное",avatar:"☆",color:"#4e9a83",messages:[{text:"Личные заметки и сохранённые сообщения.",from:"in",time:"09:00"}]}
  ];
  const backend = window.WinGramBackend;
  const remote = Boolean(backend?.isConfigured());
  let chats = loadDemo(), activeId = null, filter = "all", user = null, profile = null, channel = null, authMode = "login";
  function loadDemo(){try{return JSON.parse(localStorage.getItem("wingram-demo-chats")) || seed}catch{return seed}}
  function persistDemo(){try{localStorage.setItem("wingram-demo-chats",JSON.stringify(chats))}catch{}}
  function toast(message){const el=$("toast");el.textContent=message;el.classList.add("show");clearTimeout(toast.timer);toast.timer=setTimeout(()=>el.classList.remove("show"),2600)}
  function initials(chat){return chat.avatar || chat.name?.slice(0,1).toUpperCase() || "W"}
  function timeOf(value){return value ? new Date(value).toLocaleTimeString("ru-RU",{hour:"2-digit",minute:"2-digit"}) : ""}
  function authNotice(message,error=false){$("authNotice").textContent=message;$("authNotice").classList.toggle("error",error)}
  let authMethod="phone", otpPending=false, pendingPhone="";
  function setAuthMode(mode){authMode=authMethod==="anonymous"?"signup":mode;const signup=authMode==="signup";$("displayNameLabel").classList.toggle("hidden",!signup);$("usernameLabel").classList.toggle("hidden",!signup);$("displayNameInput").required=signup;$("usernameInput").required=signup;$("authSubmit").textContent=otpPending?"Подтвердить код":(authMethod==="phone"?"Получить код":(authMethod==="anonymous"?"Создать анонимный аккаунт":(signup?"Создать аккаунт":"Войти")));$("authSwitch").classList.toggle("hidden",authMethod==="anonymous");$("authSwitch").textContent=signup?"Уже есть аккаунт? Войти":"Создать аккаунт";$("authSubtitle").textContent=otpPending?"Введи код подтверждения из SMS":(authMethod==="anonymous"?"Выбери свободный номер WinGram +888":(signup?"Регистрация в WinGram":"Войди в свой аккаунт WinGram"));$("passwordInput").autocomplete=signup?"new-password":"current-password";authNotice("")}
  function setAuthMethod(method){authMethod=method;otpPending=false;pendingPhone="";$("phoneInput").readOnly=false;$("otpInput").required=false;$("otpInput").value="";$("otpLabel").classList.add("hidden");$("changePhoneButton").classList.add("hidden");$("phoneLabel").classList.toggle("hidden",method!=="phone");$("emailLabel").classList.toggle("hidden",method!=="email");$("passwordLabel").classList.toggle("hidden",method!=="email");$("virtualNumberLabel").classList.toggle("hidden",method!=="anonymous");$("phoneInput").required=method==="phone";$("emailInput").required=method==="email";$("passwordInput").required=method==="email";$("virtualNumberInput").required=method==="anonymous";authMode=method==="anonymous"?"signup":"login";$("displayNameLabel").classList.toggle("hidden",authMode!=="signup");$("usernameLabel").classList.toggle("hidden",authMode!=="signup");$("displayNameInput").required=authMode==="signup";$("usernameInput").required=authMode==="signup";$("phoneMethodButton").classList.toggle("active",method==="phone");$("emailMethodButton").classList.toggle("active",method==="email");$("anonymousMethodButton").classList.toggle("active",method==="anonymous");setAuthMode(authMode);if(method==="anonymous")authNotice("Анонимный аккаунт привязан к этому браузеру. Без привязки телефона или email восстановить его на другом устройстве не получится.")}
  function showAuth(){ $("authScreen").classList.remove("hidden"); $("app").classList.add("auth-locked"); }
  function hideAuth(){ $("authScreen").classList.add("hidden"); $("app").classList.remove("auth-locked"); }
  function renderList(){
    const query=$("searchInput").value.trim().toLocaleLowerCase("ru");
    const visible=chats.filter(c=>(filter==="all"||(filter==="unread"&&c.unread>0)||(filter==="groups"&&c.group))&&c.name.toLocaleLowerCase("ru").includes(query));
    $("chatList").innerHTML="";
    if(!visible.length){$("chatList").innerHTML='<div class="empty-list">'+(remote?"Пока нет чатов. Нажми ＋, чтобы найти пользователя по username.":"Нет подходящих демо-чатов")+'</div>';return}
    visible.forEach(chat=>{
      const last=chat.messages?.[chat.messages.length-1];
      const item=document.createElement("article");item.className="chat-item"+(chat.id===activeId?" active":"");item.tabIndex=0;item.setAttribute("role","button");
      const avatar=document.createElement("div");avatar.className="avatar";avatar.style.background=chat.color||"#527f9f";avatar.textContent=initials(chat);
      const copy=document.createElement("div");copy.className="chat-copy";
      const top=document.createElement("div");top.className="chat-top";
      const name=document.createElement("strong");name.textContent=chat.name;
      const time=document.createElement("span");time.className="chat-time";time.textContent=last?(last.created_at?timeOf(last.created_at):last.time||""):"";
      top.append(name,time);
      const preview=document.createElement("div");preview.className="chat-preview";preview.textContent=last?(last.sender_id===user?.id||last.from==="out"?"Вы: ":"")+ (last.body||last.text):"Нет сообщений";
      copy.append(top,preview);item.append(avatar,copy);
      if(chat.unread){const count=document.createElement("span");count.className="unread";count.textContent=chat.unread;item.append(count)}
      item.addEventListener("click",()=>openChat(chat.id));item.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();openChat(chat.id)}});
      $("chatList").append(item);
    });
  }
  function mapMessage(message){return {...message,from:message.sender_id===user?.id?"out":"in",text:message.body||message.text,time:timeOf(message.created_at)}}
  async function openChat(id){
    activeId=id;const chat=chats.find(c=>c.id===id);if(!chat)return;
    $("emptyState").classList.add("hidden");$("chatView").classList.remove("hidden");$("app").classList.add("chat-open");
    $("headerName").textContent=chat.name;$("headerStatus").textContent=remote?(chat.group?"Группа":"Чат WinGram"):(chat.group?"Группа · демо":"Демо-режим");
    $("headerAvatar").textContent=initials(chat);$("headerAvatar").style.background=chat.color||"#527f9f";
    if(remote){
      try{
        const rows=await backend.listMessages(id);if(activeId!==id)return;
        chat.messages=rows.map(mapMessage);renderMessages();
        if(channel)await backend.unsubscribe(channel);
        channel=backend.subscribeToMessages(id,message=>{
          if(!chats.find(c=>c.id===id)?.messages.some(m=>m.id===message.id)){
            const target=chats.find(c=>c.id===id);if(target)target.messages.push(mapMessage(message));
            if(activeId===id)renderMessages();renderList();
          }
        });
      }catch(error){toast("Не удалось загрузить чат: "+error.message)}
    }else{renderMessages()}
    renderList();
  }
  function renderMessages(){
    const chat=chats.find(c=>c.id===activeId),root=$("messages");root.innerHTML="";
    const day=document.createElement("div");day.className="day-label";day.textContent="Сообщения";root.append(day);
    (chat?.messages||[]).forEach(message=>{
      const bubble=document.createElement("div");bubble.className="message "+(message.from==="out"?"outgoing":"incoming");
      const text=document.createElement("span");text.textContent=message.body||message.text;
      const time=document.createElement("small");time.className="message-time";time.textContent=(message.created_at?timeOf(message.created_at):message.time||"")+(message.from==="out"?"  ✓":"");
      bubble.append(text,time);root.append(bubble);
    });
    root.scrollTop=root.scrollHeight;
  }
  async function refreshRemote(){
    try{
      profile=await backend.getProfile(user.id);
      if(!profile)throw new Error("Профиль ещё создаётся. Обнови страницу через несколько секунд.");
      $("connectionLabel").textContent=(profile.display_name||user.email||"WinGram")+" · "+(profile.virtual_number||"");
      $("accountButton").textContent="Выйти";
      const rows=await backend.listConversations();
      chats=rows.map(row=>{
        const other=row.members.filter(m=>m.user_id!==user.id);
        const first=other[0]?.profile;
        const name=row.kind==="group"?(row.title||"Группа"):((first?.display_name||first?.username||"Новый чат"));
        return {id:row.id,name,group:row.kind==="group",avatar:name.slice(0,1).toUpperCase(),color:"#527f9f",messages:[],members:row.members};
      });
      renderList();
      if(activeId&&!chats.some(c=>c.id===activeId)){activeId=null;$("chatView").classList.add("hidden");$("emptyState").classList.remove("hidden")}
    }catch(error){toast("Ошибка загрузки: "+error.message)}
  }
  async function applySession(session){
    if(!remote)return;
    user=session?.user||null;
    if(!user){profile=null;chats=[];activeId=null;showAuth();$("connectionLabel").textContent="Не выполнен вход";$("accountButton").textContent="Войти";renderList();return}
    hideAuth();await refreshRemote();
  }
  $("authForm").addEventListener("submit",async event=>{
    event.preventDefault();$("authSubmit").disabled=true;authNotice(otpPending?"Проверяем код...":"Отправляем запрос...");
    try{
      if(authMethod==="anonymous"){
        const result=await backend.createAnonymousAccount($("displayNameInput").value,$("usernameInput").value,$("virtualNumberInput").value);
        await applySession(result.session);toast("Аккаунт создан: "+result.virtualNumber);
      }else if(authMethod==="phone"){
        if(otpPending){
          const data=await backend.verifyPhoneOtp(pendingPhone,$("otpInput").value);
          otpPending=false;$("otpLabel").classList.add("hidden");$("changePhoneButton").classList.add("hidden");
          await applySession(data.session);toast("Номер подтверждён, вход выполнен");
        }else{
          const phone=$("phoneInput").value.trim();
          const result=await backend.sendPhoneOtp(phone,authMode==="signup",$("displayNameInput").value,$("usernameInput").value);
          pendingPhone=result.phone;otpPending=true;$("otpLabel").classList.remove("hidden");$("changePhoneButton").classList.remove("hidden");$("phoneInput").readOnly=true;$("otpInput").required=true;$("authSubmit").textContent="Подтвердить код";$("authSubtitle").textContent="Код отправлен на "+pendingPhone;authNotice("Введи настоящий код из SMS. Не сообщай его другим.");
        }
      }else{
        const email=$("emailInput").value.trim(),password=$("passwordInput").value;
        if(authMode==="signup"){
          const data=await backend.signUp(email,password,$("displayNameInput").value,$("usernameInput").value);
          if(data.session){await applySession(data.session);toast("Аккаунт создан")}
          else authNotice("Аккаунт создан. Проверь почту и подтверди адрес, затем войди.");
        }else{
          const data=await backend.signIn(email,password);await applySession(data.session);toast("Вход выполнен");
        }
      }
    }catch(error){authNotice(error.message||"Не удалось выполнить запрос",true)}
    finally{$("authSubmit").disabled=false}
  });
  $("authSwitch").addEventListener("click",()=>{otpPending=false;$("phoneInput").readOnly=false;$("otpInput").required=false;$("otpLabel").classList.add("hidden");$("changePhoneButton").classList.add("hidden");setAuthMode(authMode==="login"?"signup":"login")});
  $("phoneMethodButton").addEventListener("click",()=>setAuthMethod("phone"));
  $("emailMethodButton").addEventListener("click",()=>setAuthMethod("email"));
  $("anonymousMethodButton").addEventListener("click",()=>setAuthMethod("anonymous"));
  $("changePhoneButton").addEventListener("click",()=>{otpPending=false;pendingPhone="";$("phoneInput").readOnly=false;$("otpInput").required=false;$("otpInput").value="";$("otpLabel").classList.add("hidden");$("changePhoneButton").classList.add("hidden");setAuthMode(authMode)});
  $("accountButton").addEventListener("click",async()=>{
    if(!remote){toast("Сейчас работает локальный демонстрационный режим");return}
    if(!user){showAuth();return}
    if(window.confirm("Выйти из аккаунта WinGram?")){try{if(channel)await backend.unsubscribe(channel);channel=null;await backend.signOut()}catch(error){toast(error.message)}}
  });
  $("messageForm").addEventListener("submit",async event=>{
    event.preventDefault();const input=$("messageInput"),value=input.value.trim();if(!value||!activeId)return;
    const chat=chats.find(c=>c.id===activeId);if(!chat)return;
    if(remote){
      try{const saved=await backend.sendMessage(activeId,value);if(!chat.messages.some(m=>m.id===saved.id))chat.messages.push(mapMessage(saved));input.value="";renderMessages();renderList()}
      catch(error){toast("Сообщение не отправлено: "+error.message)}
    }else{
      const now=new Date(),time=now.toLocaleTimeString("ru-RU",{hour:"2-digit",minute:"2-digit"});
      chat.messages.push({text:value,from:"out",time});input.value="";persistDemo();renderMessages();renderList();
    }
  });
  $("searchInput").addEventListener("input",renderList);
  document.querySelectorAll(".filter-tab").forEach(button=>button.addEventListener("click",()=>{filter=button.dataset.filter;document.querySelectorAll(".filter-tab").forEach(b=>b.classList.toggle("active",b===button));renderList()}));
  $("newChatButton").addEventListener("click",async()=>{
    if(!remote){const name=window.prompt("Название нового демо-чата:");if(!name?.trim())return;const clean=name.trim().slice(0,60);const id="demo-"+Date.now();chats.unshift({id,name:clean,avatar:clean.slice(0,1).toUpperCase(),color:"#527f9f",messages:[]});persistDemo();renderList();openChat(id);return}
    const username=window.prompt("Введи username пользователя WinGram (без пароля и кодов):");if(!username?.trim())return;
    try{
      const found=await backend.findUsers(username);
      const target=found.find(item=>item.username?.toLowerCase()===username.trim().replace(/^@/,"").toLowerCase());
      if(!target){toast("Пользователь не найден. Поиск идёт по username.");return}
      if(target.id===user.id){toast("Это твой собственный аккаунт");return}
      const conversation=await backend.createConversation({kind:"direct",memberIds:[target.id]});
      await refreshRemote();await openChat(conversation.id);
    }catch(error){toast("Не удалось создать чат: "+error.message)}
  });
  $("backButton").addEventListener("click",()=>$("app").classList.remove("chat-open"));
  $("menuButton").addEventListener("click",async()=>{if(!remote||!user){toast("Профиль WinGram");return}if(profile?.virtual_number){toast("Твой номер: "+profile.virtual_number+" · @"+(profile.username||""));return}if(profile?.username){toast("Твой username: @"+profile.username);return}const value=window.prompt("Придумай username (3–24 символа: латинские буквы, цифры или _):");if(!value)return;try{profile=await backend.updateProfile({username:value});toast("Username сохранён: @"+profile.username)}catch(error){toast("Не удалось сохранить username: "+error.message)}});
  $("callButton").addEventListener("click",()=>toast("Звонки пока не реализованы"));
  $("chatMenuButton").addEventListener("click",()=>{const chat=chats.find(c=>c.id===activeId);if(chat)toast(chat.group?"Групповой чат":"Личный чат")});
  $("attachButton").addEventListener("click",()=>toast("Отправка файлов пока не реализована"));
  renderList();
  if(remote){
    $("connectionLabel").textContent="Supabase";
    setAuthMethod("phone");setAuthMode("login");
    backend.onAuthStateChange((_event,session)=>{void applySession(session)});
    backend.getSession().then(applySession).catch(error=>{showAuth();authNotice(error.message,true)});
  }else{
    $("connectionLabel").textContent="ДЕМО";
    $("accountButton").textContent="Демо";
  }
})();