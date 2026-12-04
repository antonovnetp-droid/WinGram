/* Modified 2026-12-03: WinGram interaction layer adapted for the Telegram Android 11.4.2 UI port. See SOURCE_ORIGIN.md. Licensed under GPL-2.0-or-later. */
(() => {
  const $ = id => document.getElementById(id);
  // Remove the one-time cache-busting marker after the refreshed document has loaded.
  try {
    const loadedUrl = new URL(window.location.href);
    if (loadedUrl.searchParams.has("wg_refresh")) {
      loadedUrl.searchParams.delete("wg_refresh");
      window.history.replaceState(window.history.state, "", loadedUrl.toString());
    }
  } catch {}
  const seed = [
    {id:"team",name:"Команда WinGram",group:true,avatar:"W",color:"#347fae",unread:2,messages:[{text:"Добро пожаловать в рабочее пространство WinGram.",from:"in",time:"12:40"},{text:"Здесь можно проверить интерфейс чатов.",from:"in",time:"12:42"}]},
    {id:"alex",name:"Алексей",avatar:"А",color:"#9873b9",messages:[{text:"Привет! Как продвигается проект?",from:"in",time:"11:16"},{text:"Собираю первую версию интерфейса.",from:"out",time:"11:18"}]},
    {id:"design",name:"Дизайн и идеи",group:true,avatar:"✦",color:"#b47a54",messages:[{text:"Предлагаю обсудить внешний вид приложения.",from:"in",time:"18:05"}]},
    {id:"notes",name:"Избранное",avatar:"☆",color:"#4e9a83",messages:[{text:"Личные заметки и сохранённые сообщения.",from:"in",time:"09:00"}]}
  ];
  const giftCatalog = [
    {code:"star",emoji:"⭐",name:"Золотая звезда",rarity:"Обычный",description:"Маленький знак внимания",tone:"gold"},
    {code:"heart",emoji:"💝",name:"Сердце",rarity:"Обычный",description:"Тёплый подарок близкому человеку",tone:"rose"},
    {code:"cake",emoji:"🎂",name:"Праздничный торт",rarity:"Обычный",description:"Для особенного дня",tone:"pink"},
    {code:"flower",emoji:"🌷",name:"Тюльпан",rarity:"Обычный",description:"Цветочное настроение",tone:"mint"},
    {code:"coffee",emoji:"☕",name:"Уютный кофе",rarity:"Обычный",description:"Небольшая пауза для себя",tone:"amber"},
    {code:"cookie",emoji:"🍪",name:"Печенье",rarity:"Обычный",description:"Сладкий привет",tone:"gold"},
    {code:"tulips",emoji:"💐",name:"Букет цветов",rarity:"Обычный",description:"Целый букет хорошего настроения",tone:"rose"},
    {code:"music",emoji:"🎵",name:"Музыкальная нота",rarity:"Обычный",description:"Пусть день звучит ярче",tone:"violet"},
    {code:"rocket",emoji:"🚀",name:"Ракета",rarity:"Редкий",description:"Подарок с космическим настроением",tone:"blue"},
    {code:"trophy",emoji:"🏆",name:"Кубок победителя",rarity:"Редкий",description:"Для больших достижений",tone:"amber"},
    {code:"crown",emoji:"👑",name:"Королевская корона",rarity:"Редкий",description:"Для особенного человека",tone:"gold"},
    {code:"gamepad",emoji:"🎮",name:"Геймпад",rarity:"Редкий",description:"Для любителей игр",tone:"violet"},
    {code:"sakura",emoji:"🌸",name:"Цветущая сакура",rarity:"Редкий",description:"Весна в одном подарке",tone:"rose"},
    {code:"sunglasses",emoji:"🕶️",name:"Стильные очки",rarity:"Редкий",description:"Добавь немного стиля",tone:"cyan"},
    {code:"planet",emoji:"🪐",name:"Неизведанная планета",rarity:"Эпический",description:"Редкий предмет коллекции",tone:"violet"},
    {code:"diamond",emoji:"💎",name:"Сияющий алмаз",rarity:"Эпический",description:"Самый яркий подарок коллекции",tone:"cyan"},
    {code:"phoenix",emoji:"🪽",name:"Крылья феникса",rarity:"Эпический",description:"Символ новых начинаний",tone:"rose"},
    {code:"unicorn",emoji:"🦄",name:"Радужный единорог",rarity:"Эпический",description:"Немного волшебства",tone:"pink"},
    {code:"comet",emoji:"☄️",name:"Звёздная комета",rarity:"Легендарный",description:"Редкая комета из далёкой галактики",tone:"blue"},
    {code:"dragon",emoji:"🐉",name:"Дракон",rarity:"Легендарный",description:"Легендарный хранитель коллекции",tone:"mint"},
    {code:"crystal",emoji:"🔮",name:"Кристальный шар",rarity:"Легендарный",description:"Таинственный артефакт",tone:"violet"},
    {code:"fireworks",emoji:"🎆",name:"Фейерверк",rarity:"Легендарный",description:"Праздник, который запомнится",tone:"gold"}
  ];
  const backend = window.WinGramBackend;
  const remote = Boolean(backend?.isConfigured());
  let chats = loadDemo(), activeId = null, filter = "all", user = null, profile = null, channel = null, reactionChannel = null, friendChannel = null, membershipChannel = null, friendsData = { friends: [], incoming: [], outgoing: [] }, friendSearchSequence = 0, authMode = "login", creatorAccess = false, adminAccess = false, adminRole = null, giftRecipient = null, selectedGiftCode = "";
  let dialogSelectionMode=false;
  let supportThreadId=null,supportChannel=null,creatorSupportSelectedId=null,creatorSupportSelectedUserId=null;
  const selectedDialogIds=new Set();
  function loadDemo(){try{return JSON.parse(localStorage.getItem("wingram-demo-chats")) || seed}catch{return seed}}
  function persistDemo(){try{localStorage.setItem("wingram-demo-chats",JSON.stringify(chats))}catch{}}
  function toast(message){const el=$("toast");el.textContent=message;el.classList.add("show");clearTimeout(toast.timer);toast.timer=setTimeout(()=>el.classList.remove("show"),2600)}
  function setAvatarElement(target, url, fallback){
    if(!target)return;
    target.replaceChildren();
    if(url){
      const image=document.createElement("img");image.src=url;image.alt="";image.loading="lazy";image.referrerPolicy="no-referrer";
      image.onerror=()=>{image.remove();target.textContent=fallback||"W"};
      target.append(image);
    }else target.textContent=fallback||"W";
  }
  function renderHandle(target, username, verified){
    target.replaceChildren();
    if(!username)return;
    target.append(document.createTextNode("@"+username));
    if(verified){const badge=document.createElement("span");badge.className="verified-badge";badge.title="Подтверждённый аккаунт WinGram — отметка выдана администрацией";badge.setAttribute("role","img");badge.setAttribute("aria-label","Подтверждённый аккаунт WinGram");const icon=document.createElementNS("http://www.w3.org/2000/svg","svg");icon.setAttribute("viewBox","0 0 16 16");icon.setAttribute("aria-hidden","true");const path=document.createElementNS("http://www.w3.org/2000/svg","path");path.setAttribute("d","m3.4 8.2 2.8 2.7 6.4-6.1");icon.append(path);badge.append(icon);target.append(badge)}
  }
  async function clearAccountChannels(){
    if(channel){await backend.unsubscribe(channel);channel=null}
    if(reactionChannel){await backend.unsubscribe(reactionChannel);reactionChannel=null}
    if(friendChannel){await backend.unsubscribe(friendChannel);friendChannel=null}
    if(membershipChannel){await backend.unsubscribe(membershipChannel);membershipChannel=null}
    if(supportChannel){await backend.unsubscribe(supportChannel);supportChannel=null}
  }
  function renderAccountSwitcher(){
    if(!remote)return;
    const accounts=backend.listAccounts();
    const menuCount=$("menuAccountCount");if(menuCount)menuCount.textContent=String(accounts.length);
    [$("accountSwitcherList"),$("authAccountList")].filter(Boolean).forEach(root=>{
      root.replaceChildren();
      root.classList.toggle("hidden",root.id==="authAccountList"&&!accounts.length);
      accounts.forEach(account=>{
        const button=document.createElement("button");button.type="button";
        button.className="account-switcher-item"+(account.id===user?.id?" active":"");
        const avatar=document.createElement("span");avatar.className="account-switcher-avatar";setAvatarElement(avatar,account.avatarUrl,(account.name||"W").slice(0,1).toUpperCase());
        const copy=document.createElement("span");copy.className="account-switcher-copy";
        const name=document.createElement("strong");name.textContent=account.name||"WinGram";
        const sub=document.createElement("small");sub.textContent=account.username?"@"+account.username:(account.virtualNumber||"Аккаунт WinGram");
        copy.append(name,sub);button.append(avatar,copy);
        if(account.id===user?.id){const check=document.createElement("span");check.className="account-switcher-check";check.textContent="✓";button.append(check)}
        button.addEventListener("click",async()=>{
          if(account.id===user?.id){closeMainMenu();return}
          button.disabled=true;
          try{await clearAccountChannels();const session=await backend.switchAccount(account.storageKey);closeMainMenu();await applySession(session);toast("Аккаунт переключён")}
          catch(error){button.disabled=false;toast("Не удалось переключить аккаунт: "+error.message)}
        });
        root.append(button);
      });
    });
  }
  function initials(chat){return chat.avatar || chat.name?.slice(0,1).toUpperCase() || "W"}
  function timeOf(value){return value ? new Date(value).toLocaleTimeString("ru-RU",{hour:"2-digit",minute:"2-digit"}) : ""}
  function authNotice(message,error=false){$("authNotice").textContent=message;$("authNotice").classList.toggle("error",error)}
  let authMethod="phone", otpPending=false, pendingPhone="";
  const countries=[
    ["Нидерланды","Netherlands","🇳🇱","+31"],["Россия","Russia","🇷🇺","+7"],["Украина","Ukraine","🇺🇦","+380"],["Беларусь","Belarus","🇧🇾","+375"],["Казахстан","Kazakhstan","🇰🇿","+7"],["Узбекистан","Uzbekistan","🇺🇿","+998"],["Германия","Germany","🇩🇪","+49"],["Франция","France","🇫🇷","+33"],["Великобритания","United Kingdom","🇬🇧","+44"],["США","United States","🇺🇸","+1"],["Канада","Canada","🇨🇦","+1"],["Польша","Poland","🇵🇱","+48"],["Испания","Spain","🇪🇸","+34"],["Италия","Italy","🇮🇹","+39"],["Турция","Türkiye","🇹🇷","+90"],["Грузия","Georgia","🇬🇪","+995"],["Армения","Armenia","🇦🇲","+374"],["Азербайджан","Azerbaijan","🇦🇿","+994"],["Молдова","Moldova","🇲🇩","+373"],["Латвия","Latvia","🇱🇻","+371"],["Литва","Lithuania","🇱🇹","+370"],["Эстония","Estonia","🇪🇪","+372"],["Швеция","Sweden","🇸🇪","+46"],["Норвегия","Norway","🇳🇴","+47"],["Финляндия","Finland","🇫🇮","+358"],["Чехия","Czechia","🇨🇿","+420"],["Румыния","Romania","🇷🇴","+40"],["Израиль","Israel","🇮🇱","+972"],["ОАЭ","United Arab Emirates","🇦🇪","+971"],["Индия","India","🇮🇳","+91"],["Китай","China","🇨🇳","+86"],["Япония","Japan","🇯🇵","+81"],["Южная Корея","South Korea","🇰🇷","+82"],["Северная Корея","North Korea","🇰🇵","+850"],["Бразилия","Brazil","🇧🇷","+55"],["Австралия","Australia","🇦🇺","+61"],["ЮАР","South Africa","🇿🇦","+27"]
  ];
  let selectedCountry=countries.find(country=>country[3]==="+31"&&country[4]!=="anonymous")||countries[1];
  function renderCountries(query=""){
    const q=query.trim().toLocaleLowerCase("ru");
    const list=$("countryList");list.innerHTML="";
    const matches=countries.filter(c=>c.join(" ").toLocaleLowerCase("ru").includes(q));
    if(!matches.length){list.innerHTML='<div class="country-empty">Страна не найдена</div>';return}
    matches.forEach(country=>{
      const button=document.createElement("button");button.type="button";button.className="country-option";button.setAttribute("role","option");
      const flag=document.createElement("span");flag.textContent=country[2];
      const name=document.createElement("span");name.className="country-name";name.textContent=country[0];
      const dial=document.createElement("span");dial.className="country-dial";dial.textContent=country[3];
      button.append(flag,name,dial);button.addEventListener("click",()=>{
        selectedCountry=country;$("countryFlag").textContent=country[2];$("countryDialCode").textContent=country[3];closeCountryPicker();
        $("phoneInput").focus();
      });list.append(button);
    });
  }
  function closeCountryPicker(){$("countryPickerPanel").classList.add("hidden");$("countryPickerButton").setAttribute("aria-expanded","false")}
  function getInternationalPhone(){
    // Accept national formats, E.164, and the 00 international prefix.
    let raw=$("phoneInput").value.trim();
    if(!raw)throw new Error("Введи номер телефона.");
    raw=raw.replace(/\(\s*0\s*\)/g,"").replace(/[\s().-]/g,"");
    if(raw.startsWith("00"))raw="+"+raw.slice(2);
    if(raw.startsWith("+")){
      const international="+"+raw.slice(1).replace(/\D/g,"");
      if(!/^\+[1-9]\d{7,14}$/.test(international))
        throw new Error("Проверь номер: нужен международный формат с кодом страны, например +31612345678.");
      return international;
    }
    let digits=raw.replace(/\D/g,"");
    const dialDigits=selectedCountry[3].slice(1);
    if(digits.startsWith(dialDigits)&&digits.length>dialDigits.length+6){
      const international="+"+digits;
      if(/^\+[1-9]\d{7,14}$/.test(international))return international;
    }
    if(digits.startsWith("0"))digits=digits.slice(1);
    const international=selectedCountry[3]+digits;
    if(!/^\+[1-9]\d{7,14}$/.test(international))
      throw new Error("Проверь номер и выбранную страну. Номер должен содержать 8–15 цифр с кодом страны.");
    return international;
  }
  $("countryPickerButton").addEventListener("click",()=>{const opening=$("countryPickerPanel").classList.contains("hidden");$("countryPickerPanel").classList.toggle("hidden",!opening);$("countryPickerButton").setAttribute("aria-expanded",String(opening));if(opening){$("countrySearch").value="";renderCountries();$("countrySearch").focus()}});
  $("countrySearch").addEventListener("input",()=>renderCountries($("countrySearch").value));
  document.addEventListener("click",event=>{if(!$("countryPicker").contains(event.target))closeCountryPicker()});
  renderCountries();
  function setAuthMode(mode){
    authMode=mode;
    const anonymous=authMethod==="anonymous";
    const passwordMode=authMethod==="password";
    const signup=anonymous||(authMethod!=="password"&&authMode==="signup");
    $("displayNameLabel").classList.toggle("hidden",!signup);
    $("usernameLabel").classList.toggle("hidden",!signup);
    $("displayNameInput").required=signup;
    $("usernameInput").required=signup&&!anonymous;
    $("passwordIdentifierLabel").classList.toggle("hidden",!passwordMode);
    $("passwordIdentifierInput").required=passwordMode;
    $("passwordLabel").classList.toggle("hidden",!passwordMode);
    $("passwordConfirmLabel").classList.toggle("hidden",!(passwordMode&&signup));
    $("passwordInput").required=passwordMode;
    $("passwordConfirmInput").required=passwordMode&&signup;
    $("passwordResetButton").classList.toggle("hidden",!(passwordMode&&!signup));
    $("authSubmit").textContent=anonymous?"Создать анонимный аккаунт":(passwordMode?(signup?"Создать аккаунт":"Войти"):(otpPending?"Подтвердить код":"Получить код"));
    $("authSwitch").classList.toggle("hidden",anonymous||passwordMode);
    $("authSwitch").textContent=signup?"Уже есть аккаунт? Войти":"Создать аккаунт";
    $("authSubtitle").textContent=anonymous?"Создай аккаунт без телефона и SMS":(passwordMode?"Вход по номеру телефона и паролю":(otpPending?"Введи код подтверждения из SMS":(signup?"Регистрация в WinGram":"Войди в свой аккаунт WinGram")));
    if(anonymous)authNotice("WinGram выдаст внутренний номер +888. Это не телефон и на него нельзя получать SMS.");
    else authNotice("");
  }
  function setAuthMethod(method){
    authMethod=method;otpPending=false;pendingPhone="";
    $("phoneInput").readOnly=false;$("phoneInput").value="";
    $("otpInput").required=false;$("otpInput").value="";
    $("passwordIdentifierInput").value="";$("passwordInput").value="";$("passwordConfirmInput").value="";
    $("otpLabel").classList.add("hidden");$("changePhoneButton").classList.add("hidden");
    $("phoneLabel").classList.toggle("hidden",method!=="phone");
    $("countryPicker").classList.toggle("hidden",method!=="phone");
    $("phoneInput").classList.toggle("hidden",method!=="phone");
    $("phoneInput").required=method==="phone";
    $("passwordMethodButton").classList.toggle("active",method==="password");
    $("phoneMethodButton").classList.toggle("active",method==="phone");
    $("anonymousMethodButton").classList.toggle("active",method==="anonymous");
    $("passwordMethodButton").setAttribute("aria-pressed",String(method==="password"));
    $("phoneMethodButton").setAttribute("aria-pressed",String(method==="phone"));
    $("anonymousMethodButton").setAttribute("aria-pressed",String(method==="anonymous"));
    authMode=method==="anonymous"?"signup":"login";
    setAuthMode(authMode);
  }
  function showAuth(){ $("authScreen").classList.remove("hidden"); $("app").classList.add("auth-locked"); }
  function hideAuth(){ $("authScreen").classList.add("hidden"); $("app").classList.remove("auth-locked"); }
  function dialogMetaKey(){return "wingram-dialog-meta-v1:"+String(user?.id||"guest")}
  function readDialogMeta(){
    try{const value=JSON.parse(localStorage.getItem(dialogMetaKey())||"{}");return value&&typeof value==="object"?value:{}}
    catch{return {}}
  }
  function saveDialogMeta(value){
    try{localStorage.setItem(dialogMetaKey(),JSON.stringify(value));return true}
    catch{toast("Не удалось сохранить настройки списка чатов на этом устройстве");return false}
  }
  function getDialogMeta(chat){
    const all=readDialogMeta(),entry=all[String(chat.id)]||{};
    return {pinned:Boolean(entry.pinned),muted:Boolean(entry.muted),archived:Boolean(entry.archived),draft:typeof entry.draft==="string"?entry.draft:"",unread:entry.unread};
  }
  function updateDialogMeta(chat,changes){
    const all=readDialogMeta(),key=String(chat.id);
    all[key]={...(all[key]||{}),...changes,updatedAt:new Date().toISOString()};
    saveDialogMeta(all);renderList();
  }
  function chatLastMessage(chat){return chat.messages?.[chat.messages.length-1]||chat.lastMessage||null}
  function chatLastActivity(chat){
    const last=chatLastMessage(chat),value=last?.created_at||chat.updated_at||chat.created_at;
    const time=value?new Date(value).getTime():0;
    return Number.isFinite(time)?time:0;
  }
  let dialogDismissListener=null;
  function closeDialogMenu(){
    if(dialogDismissListener){document.removeEventListener("pointerdown",dialogDismissListener,true);dialogDismissListener=null}
    document.querySelectorAll(".dialog-context-menu").forEach(menu=>menu.remove());
  }
  function showDialogMenu(chat,anchor){
    closeDialogMenu();
    const meta=getDialogMeta(chat),menu=document.createElement("div");menu.className="dialog-context-menu";menu.setAttribute("role","menu");
    const action=(label,handler)=>{
      const button=document.createElement("button");button.type="button";button.className="dialog-context-action";button.setAttribute("role","menuitem");button.textContent=label;
      button.addEventListener("click",event=>{event.stopPropagation();closeDialogMenu();handler()});menu.append(button);
    };
    action(meta.pinned?"Открепить":"Закрепить",()=>updateDialogMeta(chat,{pinned:!meta.pinned}));
    action(meta.muted?"Включить уведомления":"Отключить уведомления",()=>updateDialogMeta(chat,{muted:!meta.muted}));
    action(meta.unread===true||(meta.unread!==false&&Number(chat.unread)>0)?"Отметить прочитанным":"Отметить непрочитанным",()=>updateDialogMeta(chat,{unread:!(meta.unread===true||(meta.unread!==false&&Number(chat.unread)>0))}));
    action(meta.archived?"Вернуть из архива":"В архив",()=>updateDialogMeta(chat,{archived:!meta.archived}));
    action("Выбрать",()=>{dialogSelectionMode=true;selectedDialogIds.add(String(chat.id));renderList()});
    anchor.append(menu);
    dialogDismissListener=event=>{if(!menu.contains(event.target)&&!anchor.contains(event.target))closeDialogMenu()};
    setTimeout(()=>{if(menu.isConnected&&dialogDismissListener)document.addEventListener("pointerdown",dialogDismissListener,true)},0);
  }
  function exitDialogSelection(){dialogSelectionMode=false;selectedDialogIds.clear();renderList()}
  function updateDialogSelectionToolbar(visible){
    const toolbar=$("dialogSelectionToolbar");
    toolbar.classList.toggle("hidden",!dialogSelectionMode);
    $("selectedDialogCount").textContent="Выбрано: "+selectedDialogIds.size;
    const selectAll=toolbar.querySelector("[data-dialog-select-all]");
    if(selectAll)selectAll.textContent=visible.length&&visible.every(chat=>selectedDialogIds.has(String(chat.id)))?"Снять видимые":"Выбрать видимые";
    const selected=chats.filter(chat=>selectedDialogIds.has(String(chat.id)));
    const all=(key)=>selected.length>0&&selected.every(chat=>Boolean(getDialogMeta(chat)[key]));
    const labels={pin:all("pinned")?"Открепить":"Закрепить",mute:all("muted")?"Включить звук":"Без звука",archive:all("archived")?"Из архива":"В архив",read:selected.length&&selected.every(chat=>{const meta=getDialogMeta(chat);return meta.unread===false||(!(meta.unread===true)&&!(Number(chat.unread)>0))})?"Непрочитано":"Прочитано"};
    toolbar.querySelectorAll("[data-dialog-bulk]").forEach(button=>{const key=button.dataset.dialogBulk;if(labels[key])button.textContent=labels[key]});
    document.body.classList.toggle("dialog-selection-active",dialogSelectionMode);
  }
  function applyDialogBulkAction(kind){
    const selected=chats.filter(chat=>selectedDialogIds.has(String(chat.id)));
    if(!selected.length){exitDialogSelection();return}
    const all=readDialogMeta();
    const every=(key)=>selected.every(chat=>Boolean(all[String(chat.id)]?.[key]));
    let changes={};
    if(kind==="pin")changes={pinned:!every("pinned")};
    else if(kind==="mute")changes={muted:!every("muted")};
    else if(kind==="archive")changes={archived:!every("archived")};
    else if(kind==="read"){
      const allRead=selected.every(chat=>{const meta=all[String(chat.id)]||{};return meta.unread===false||(meta.unread!==true&&!(Number(chat.unread)>0))});
      changes={unread:!allRead};
    }else return;
    selected.forEach(chat=>{const key=String(chat.id);all[key]={...(all[key]||{}),...changes,updatedAt:new Date().toISOString()};if(kind==="read"&&!changes.unread)chat.unread=0});
    if(!saveDialogMeta(all))return;
    const count=selected.length;dialogSelectionMode=false;selectedDialogIds.clear();renderList();
    toast("Обновлено чатов: "+count);
  }
  function updateDialogFilterCounts(metaMap=readDialogMeta()){
    const unreadCount=chats.filter(chat=>{
      const meta=metaMap[String(chat.id)]||{};
      return meta.unread===true||(meta.unread!==false&&Number(chat.unread)>0);
    }).length;
    const archivedCount=chats.filter(chat=>Boolean(metaMap[String(chat.id)]?.archived)).length;
    document.querySelectorAll(".filter-tab[data-filter]").forEach(button=>{
      const label=button.dataset.filterLabel||(button.dataset.filterLabel=button.textContent.trim());
      const count=button.dataset.filter==="unread"?unreadCount:button.dataset.filter==="archived"?archivedCount:0;
      button.replaceChildren(document.createTextNode(label));
      if(count){
        const badge=document.createElement("span");badge.className="filter-count";
        badge.textContent=count>99?"99+":String(count);badge.setAttribute("aria-hidden","true");button.append(badge);
      }
      button.setAttribute("aria-label",count?label+", "+count:label);
    });
  }
  function renderList(){
    const query=$("searchInput").value.trim().toLocaleLowerCase("ru");
    const metaMap=readDialogMeta();
    updateDialogFilterCounts(metaMap);
    const visible=chats.filter(chat=>{
      const meta=metaMap[String(chat.id)]||{},last=chatLastMessage(chat);
      const isArchived=Boolean(meta.archived),isUnread=meta.unread===false?false:(meta.unread===true||Number(chat.unread)>0);
      const matchesFilter=filter==="archived"?isArchived:(!isArchived&&(
        filter==="all"||
        (filter==="unread"&&isUnread)||
        (filter==="groups"&&Boolean(chat.group))||
        (filter==="personal"&&!chat.group&&!chat.channel)
      ));
      const searchable=[chat.name,chat.username,last?.body,last?.text,meta.draft].filter(Boolean).join(" ").toLocaleLowerCase("ru");
      return matchesFilter&&searchable.includes(query);
    }).sort((a,b)=>{
      const am=metaMap[String(a.id)]||{},bm=metaMap[String(b.id)]||{};
      if(Boolean(am.pinned)!==Boolean(bm.pinned))return am.pinned?-1:1;
      return chatLastActivity(b)-chatLastActivity(a);
    });
    updateDialogSelectionToolbar(visible);
    const root=$("chatList");root.replaceChildren();closeDialogMenu();
    if(!visible.length){
      const empty=document.createElement("div");empty.className="empty-list";
      empty.textContent=query?"Ничего не найдено":filter==="archived"?"Архив пуст":remote?"Пока нет чатов. Открой «Друзья», чтобы найти пользователя и отправить заявку.":"Нет подходящих демо-чатов";
      root.append(empty);return;
    }
    visible.forEach(chat=>{
      const meta=getDialogMeta(chat),last=chatLastMessage(chat),unread=meta.unread===false?0:(meta.unread===true?Math.max(1,Number(chat.unread)||0):(Number(chat.unread)||0));
      const item=document.createElement("article");
      item.className="chat-item"+(chat.id===activeId?" active":"")+(meta.muted?" is-muted":"")+(meta.pinned?" is-pinned":"")+(meta.archived?" is-archived":"")+(selectedDialogIds.has(String(chat.id))?" is-selected":"");
      item.tabIndex=0;item.setAttribute("role","group");item.setAttribute("aria-label",chat.name);
      const avatar=document.createElement("div");avatar.className="avatar";avatar.style.background=chat.color||"#527f9f";setAvatarElement(avatar,chat.avatarUrl,initials(chat));
      const copy=document.createElement("div");copy.className="chat-copy";
      const top=document.createElement("div");top.className="chat-top";
      const name=document.createElement("strong");name.className="chat-name";name.textContent=chat.name;
      const badges=document.createElement("span");badges.className="chat-row-badges";
      if(chat.group||chat.channel){const type=document.createElement("span");type.className="chat-type-badge";type.textContent=chat.channel?"Канал":"Группа";badges.append(type)}
      if(meta.muted){const muted=document.createElement("span");muted.className="chat-state-icon";muted.textContent="♩";muted.title="Уведомления отключены";badges.append(muted)}
      if(meta.pinned){const pin=document.createElement("span");pin.className="chat-state-icon";pin.textContent="⌖";pin.title="Закреплённый чат";badges.append(pin)}
      const time=document.createElement("span");time.className="chat-time";time.textContent=last?(last.created_at?timeOf(last.created_at):last.time||""):"";
      top.append(name,badges,time);
      const preview=document.createElement("div");preview.className="chat-preview";
      if(meta.draft){const draft=document.createElement("span");draft.className="chat-draft-label";draft.textContent="Черновик: ";preview.append(draft,document.createTextNode(meta.draft))}
      else if(last){
        if(last.sender_id===user?.id||last.from==="out"){const prefix=document.createElement("span");prefix.className="chat-out-prefix";prefix.textContent="Вы: ";preview.append(prefix)}
        preview.append(document.createTextNode(last.body||last.text||"Вложение"));
      }else preview.textContent=remote?"Нет сообщений":"Нет сообщений";
      if(chat.username){
        const handle=document.createElement("small");handle.className="chat-username";renderHandle(handle,chat.username,chat.verified);copy.append(top,handle,preview);
      }else copy.append(top,preview);
      if(dialogSelectionMode){const mark=document.createElement("span");mark.className="dialog-selection-check";mark.textContent=selectedDialogIds.has(String(chat.id))?"✓":"";mark.setAttribute("aria-hidden","true");item.append(mark)}
      item.append(avatar,copy);
      if(unread){const count=document.createElement("span");count.className="unread";count.textContent=unread>99?"99+":String(unread);count.setAttribute("aria-label",unread+" непрочитанных");item.append(count)}
      const more=document.createElement("button");more.type="button";more.className="dialog-more-button";more.textContent="⋮";more.title="Действия с чатом";more.setAttribute("aria-label","Действия с чатом");
      more.addEventListener("click",event=>{event.stopPropagation();const current=item.querySelector(".dialog-context-menu");if(current){closeDialogMenu();return}showDialogMenu(chat,item)});
      item.append(more);
      item.addEventListener("contextmenu",event=>{
        event.preventDefault();event.stopPropagation();showDialogMenu(chat,item);
      });
      item.addEventListener("click",()=>{if(dialogSelectionMode){const key=String(chat.id);if(selectedDialogIds.has(key))selectedDialogIds.delete(key);else selectedDialogIds.add(key);renderList();return}void openChat(chat.id)});
      item.addEventListener("keydown",event=>{if(event.target===item&&(event.key==="Enter"||event.key===" ")){event.preventDefault();if(dialogSelectionMode){const key=String(chat.id);if(selectedDialogIds.has(key))selectedDialogIds.delete(key);else selectedDialogIds.add(key);renderList()}else void openChat(chat.id)}});
      root.append(item);
    });
  }
  function mapMessage(message){return {...message,from:message.sender_id===user?.id?"out":"in",text:message.body||message.text,time:timeOf(message.created_at)}}
  async function openChat(id){
    if(dialogSelectionMode){dialogSelectionMode=false;selectedDialogIds.clear();document.body.classList.remove("dialog-selection-active")}
    activeId=id;const chat=chats.find(c=>c.id===id);if(!chat)return;renderList();
    const allMeta=readDialogMeta();allMeta[String(id)]={...(allMeta[String(id)]||{}),unread:false};saveDialogMeta(allMeta);
    chat.unread=0;$("messageInput").value=getDialogMeta(chat).draft;
    $("emptyState").classList.add("hidden");$("chatView").classList.remove("hidden");$("app").classList.add("chat-open");
    $("headerName").textContent=chat.name;$("headerStatus").textContent=remote?(chat.group?"Группа":"Чат WinGram"):(chat.group?"Группа · демо":"Демо-режим");
    $("headerAvatar").style.background=chat.color||"#527f9f";setAvatarElement($("headerAvatar"),chat.avatarUrl,initials(chat));
    if(remote){
      try{
        const rows=await backend.listMessages(id);if(activeId!==id)return;
        chat.messages=await backend.enrichMessagesWithMedia(rows.map(mapMessage));renderMessages();
        if(channel)await backend.unsubscribe(channel);
        if(reactionChannel)await backend.unsubscribe(reactionChannel);
        channel=backend.subscribeToMessages(id,(message,eventType)=>{
          const target=chats.find(c=>c.id===id);if(!target)return;
          if(eventType==="DELETE")target.messages=target.messages.filter(item=>item.id!==message.id);
          else if(eventType==="UPDATE")target.messages=target.messages.map(item=>item.id===message.id?mapMessage(message):item);
          else if(!target.messages.some(item=>item.id===message.id))target.messages.push(mapMessage(message));
          if(activeId===id){
            if(eventType==="DELETE")renderMessages();
            else void reloadActiveMessages().catch(error=>toast("Не удалось обновить сообщения: "+error.message));
          }
          renderList();
        });
        reactionChannel=backend.subscribeToReactions(id,()=>{if(activeId===id)void reloadActiveMessages().catch(error=>toast("Не удалось обновить реакции: "+error.message))});
      }catch(error){toast("Не удалось загрузить чат: "+error.message)}
    }else{renderMessages()}
    renderList();
  }
  let openMessageActions = null, dismissMessageActions = null;
  function closeMessageActions(){
    if(dismissMessageActions){document.removeEventListener("pointerdown",dismissMessageActions,true);dismissMessageActions=null}
    if(openMessageActions){openMessageActions.remove();openMessageActions=null}
  }
  async function copyMessageText(message){
    const value=message.body||message.text||"";
    if(!value){toast("В сообщении нет текста для копирования");return}
    try{await navigator.clipboard.writeText(value);toast("Текст скопирован")}
    catch{toast("Браузер запретил доступ к буферу обмена")}
  }
  function showMessageActions(message,anchor){
    closeMessageActions();
    const menu=document.createElement("div");menu.className="message-context-menu";menu.setAttribute("role","group");menu.setAttribute("aria-label","Действия с сообщением");
    const addAction=(label,handler,icon)=>{const button=document.createElement("button");button.type="button";button.className="message-context-action";button.textContent=(icon?icon+" ":"")+label;button.addEventListener("click",()=>{closeMessageActions();handler()});menu.append(button)};
    addAction("Копировать",()=>void copyMessageText(message),"▢");
    if(message.id&&remote){
      ["👍","❤️","😂","🔥"].forEach(emoji=>addAction("Реакция "+emoji,async()=>{try{await backend.toggleMessageReaction(message.id,activeId,emoji);await reloadActiveMessages()}catch(error){toast("Не удалось поставить реакцию: "+error.message)}},emoji));
      if(message.from==="out"){addAction("Изменить",()=>void editChatMessage(message),"✎");addAction("Удалить",()=>void deleteChatMessage(message),"⌫")}
    }
    anchor.append(menu);openMessageActions=menu;
    dismissMessageActions=event=>{if(!menu.contains(event.target)&&!anchor.contains(event.target))closeMessageActions()};
    setTimeout(()=>{if(openMessageActions===menu&&dismissMessageActions)document.addEventListener("pointerdown",dismissMessageActions,true)},0);
  }
  function openMessageImage(url,alt){
    const viewer=$("messageMediaViewer");if(!viewer)return;
    const image=$("messageMediaViewerImage");image.src=url;image.alt=alt||"Изображение";
    viewer.classList.remove("hidden");viewer.setAttribute("aria-hidden","false");
  }
  function renderMessageAttachment(bubble,media){
    if(!media?.signed_url)return;
    const type=String(media.content_type||"").toLowerCase();
    if(type.startsWith("image/")){
      const image=document.createElement("img");image.className="message-attachment-image";image.src=media.signed_url;image.alt=media.file_name||"Изображение";image.loading="lazy";image.tabIndex=0;
      image.addEventListener("click",()=>openMessageImage(media.signed_url,image.alt));
      image.addEventListener("keydown",event=>{if(event.key==="Enter"||event.key===" "){event.preventDefault();openMessageImage(media.signed_url,image.alt)}});
      bubble.append(image);
    }else if(type.startsWith("video/")){
      const video=document.createElement("video");video.className="message-attachment-video";video.src=media.signed_url;video.controls=true;video.preload="metadata";video.playsInline=true;video.setAttribute("aria-label",media.file_name||"Видео");bubble.append(video);
    }else if(type.startsWith("audio/")){
      const audio=document.createElement("audio");audio.className="message-attachment-audio";audio.src=media.signed_url;audio.controls=true;audio.preload="metadata";audio.setAttribute("aria-label",media.file_name||"Аудио");bubble.append(audio);
    }else{
      const link=document.createElement("a");link.className="message-file-card";link.href=media.signed_url;link.target="_blank";link.rel="noopener noreferrer";
      const icon=document.createElement("span");icon.className="message-file-icon";icon.textContent="↧";
      const copy=document.createElement("span");copy.className="message-file-copy";
      const name=document.createElement("strong");name.textContent=media.file_name||"Файл";
      const detail=document.createElement("small");detail.textContent=(media.content_type||"Документ")+" · "+formatFileSize(media.file_size);
      copy.append(name,detail);link.append(icon,copy);bubble.append(link);
    }
  }
  function formatMessageDate(value){
    const date=new Date(value);if(Number.isNaN(date.getTime()))return "";
    const today=new Date(),yesterday=new Date(today);yesterday.setDate(today.getDate()-1);
    const key=d=>d.getFullYear()+"-"+d.getMonth()+"-"+d.getDate();
    if(key(date)===key(today))return "Сегодня";
    if(key(date)===key(yesterday))return "Вчера";
    return new Intl.DateTimeFormat("ru-RU",{day:"numeric",month:"long",year:date.getFullYear()===today.getFullYear()?undefined:"numeric"}).format(date);
  }
  function renderMessages(){
    const chat=chats.find(c=>c.id===activeId),root=$("messages");root.innerHTML="";closeMessageActions();
    const messages=chat?.messages||[];
    if(!messages.length){const empty=document.createElement("div");empty.className="messages-empty-state";empty.textContent="Пока нет сообщений. Напиши первым.";root.append(empty);return}
    let previousDay="",previousSender="",previousTime=0;
    messages.forEach(message=>{
      const stamp=message.created_at?new Date(message.created_at):null;
      const dayKey=stamp&&!Number.isNaN(stamp.getTime())?stamp.getFullYear()+"-"+stamp.getMonth()+"-"+stamp.getDate():"unknown";
      if(dayKey!==previousDay){
        const separator=document.createElement("div");separator.className="day-label";separator.textContent=stamp?formatMessageDate(stamp):"Сообщения";root.append(separator);previousDay=dayKey;previousSender="";previousTime=0;
      }
      const senderKey=message.sender_id||message.from||"unknown",time=stamp&&!Number.isNaN(stamp.getTime())?stamp.getTime():0;
      const grouped=senderKey===previousSender&&time&&previousTime&&time-previousTime<5*60*1000;
      const bubble=document.createElement("article");bubble.className="message "+(message.from==="out"?"outgoing":"incoming")+(grouped?" message-grouped":"");
      bubble.dataset.messageId=message.id||"";
      if(message.from!=="out"&&chat?.group&&!grouped&&message.sender_name){
        const sender=document.createElement("strong");sender.className="message-sender-name";sender.textContent=message.sender_name;bubble.append(sender);
      }
      if(message.attachment)renderMessageAttachment(bubble,message.attachment);
      const body=message.body||message.text||"";
      if(body){const text=document.createElement("span");text.className="message-body";text.textContent=body;bubble.append(text)}
      const meta=document.createElement("div");meta.className="message-meta";
      const timeLabel=document.createElement("small");timeLabel.className="message-time";
      timeLabel.textContent=(message.created_at?timeOf(message.created_at):message.time||"")+(message.from==="out"?"  ✓":"")+(message.edited_at?" · изменено":"");meta.append(timeLabel);
      bubble.append(meta);
      if(message.id&&remote){
        const reactions=document.createElement("div");reactions.className="message-reactions";
        const counts=new Map();(message.reactions||[]).forEach(item=>counts.set(item.emoji,(counts.get(item.emoji)||0)+1));
        ["👍","❤️","😂","🔥","👏","😮","😢"].forEach(emoji=>{
          const button=document.createElement("button");button.type="button";button.className="reaction-button"+((message.reactions||[]).some(item=>item.user_id===user?.id&&item.emoji===emoji)?" selected":"");
          button.textContent=emoji+(counts.has(emoji)?" "+counts.get(emoji):"");button.title="Поставить или убрать реакцию";button.setAttribute("aria-label","Реакция "+emoji);
          button.addEventListener("click",async()=>{button.disabled=true;try{await backend.toggleMessageReaction(message.id,activeId,emoji);await reloadActiveMessages()}catch(error){button.disabled=false;toast("Не удалось поставить реакцию: "+error.message)}});
          reactions.append(button);
        });
        bubble.append(reactions);
      }
      const more=document.createElement("button");more.type="button";more.className="message-more-button";more.textContent="⋯";more.title="Действия с сообщением";more.setAttribute("aria-label","Действия с сообщением");
      more.addEventListener("click",event=>{event.stopPropagation();if(openMessageActions?.parentElement===bubble){closeMessageActions();return}showMessageActions(message,bubble)});bubble.append(more);
      bubble.addEventListener("contextmenu",event=>{event.preventDefault();showMessageActions(message,bubble)});
      root.append(bubble);previousSender=senderKey;previousTime=time;
    });
    root.scrollTop=root.scrollHeight;
  }
  function formatFileSize(size){const n=Number(size)||0;return n<1024?n+" Б":n<1048576?(n/1024).toFixed(1)+" КБ":(n/1048576).toFixed(1)+" МБ"}
  async function reloadActiveMessages(){
    if(!remote||!activeId)return;
    const chat=chats.find(c=>c.id===activeId);if(!chat)return;
    const rows=await backend.listMessages(activeId);chat.messages=await backend.enrichMessagesWithMedia(rows.map(mapMessage));renderMessages();renderList();
  }
  async function editChatMessage(message){
    const value=window.prompt("Измени сообщение:",message.body||message.text||"");
    if(value===null)return;
    try{const saved=await backend.editMessage(message.id,value);const chat=chats.find(c=>c.id===activeId);if(chat){chat.messages=chat.messages.map(item=>item.id===saved.id?mapMessage({...item,...saved}):item);await reloadActiveMessages()}toast("Сообщение изменено")}
    catch(error){toast("Не удалось изменить сообщение: "+error.message)}
  }
  async function deleteChatMessage(message){
    if(!window.confirm("Удалить это сообщение?"))return;
    try{await backend.deleteMessage(message.id);const chat=chats.find(c=>c.id===activeId);if(chat)chat.messages=chat.messages.filter(item=>item.id!==message.id);renderMessages();renderList()}
    catch(error){toast("Не удалось удалить сообщение: "+error.message)}
  }

  const friendsModal = $("friendsModal");
  function appendFriendEmpty(container, message) {
    const p = document.createElement("p"); p.className = "friends-hint"; p.textContent = message; container.replaceChildren(p);
  }
  function friendPersonRow(person, subtitle) {
    const row = document.createElement("div"); row.className = "friend-row";
    const avatar = document.createElement("div"); avatar.className = "friend-avatar";
    setAvatarElement(avatar,person.avatar_url,(person.display_name || person.username || "?").slice(0,1).toUpperCase());
    const copy = document.createElement("div"); copy.className = "friend-copy";
    const name = document.createElement("strong"); name.textContent = person.display_name || person.username || "Пользователь";
    const detail = document.createElement("small");
    if(person.username && (!subtitle || subtitle.startsWith("@"))) renderHandle(detail, person.username, person.verified);
    else detail.textContent = subtitle || person.virtual_number || "Пользователь WinGram";
    copy.append(name, detail); row.append(avatar, copy); return { row, copy };
  }
  async function refreshFriendPanel() {
    if (!remote || !user) return;
    try {
      friendsData = await backend.listFriendData();
      $("incomingCount").textContent = String(friendsData.incoming.length);
      $("friendsCount").textContent = String(friendsData.friends.length);
      const incomingRoot = $("incomingFriendRequests");
      incomingRoot.replaceChildren();
      if (!friendsData.incoming.length) appendFriendEmpty(incomingRoot, "Нет новых заявок");
      friendsData.incoming.forEach(request => {
        const person = request.profile || { display_name: "Пользователь" };
        const item = friendPersonRow(person, person.username ? "@" + person.username : (person.virtual_number || "Заявка в друзья"));
        const actions = document.createElement("div"); actions.className = "friend-actions";
        const accept = document.createElement("button"); accept.className = "friend-action primary"; accept.textContent = "Принять";
        accept.addEventListener("click", async () => {
          accept.disabled = true;
          try { await backend.respondFriendRequest(request.id, "accepted"); await refreshFriendPanel(); toast("Теперь вы друзья"); }
          catch (error) { accept.disabled = false; toast("Не удалось принять заявку: " + error.message); }
        });
        const decline = document.createElement("button"); decline.className = "friend-action"; decline.textContent = "Отклонить";
        decline.addEventListener("click", async () => {
          decline.disabled = true;
          try { await backend.respondFriendRequest(request.id, "declined"); await refreshFriendPanel(); }
          catch (error) { decline.disabled = false; toast("Не удалось обработать заявку: " + error.message); }
        });
        actions.append(accept, decline); item.row.append(actions); incomingRoot.append(item.row);
      });
      const friendRoot = $("friendList"); friendRoot.replaceChildren();
      if (!friendsData.friends.length) appendFriendEmpty(friendRoot, "Пока никого нет в друзьях");
      friendsData.friends.forEach(friend => {
        const person = friend.profile || { display_name: "Пользователь" };
        const item = friendPersonRow(person, person.username ? "@" + person.username : (person.virtual_number || "Друг WinGram"));
        const open = document.createElement("button"); open.className = "friend-action primary"; open.textContent = "Написать";
        open.addEventListener("click", () => openFriendChat(person));
        const gift = document.createElement("button"); gift.className = "friend-action gift-friend-action"; gift.textContent = "🎁";
        gift.title = "Отправить подарок";
        gift.setAttribute("aria-label", "Подарить " + (person.display_name || person.username || "другу"));
        gift.addEventListener("click", () => openSendGift(person));
        item.row.append(open, gift); friendRoot.append(item.row);
      });
    } catch (error) { toast("Не удалось загрузить друзей: " + error.message); }
  }
  async function searchFriends(query) {
    const sequence = ++friendSearchSequence;
    const root = $("friendSearchResults");
    const term = query.trim().replace(/^@/, "");
    if (term.length < 3) { appendFriendEmpty(root, "Введи минимум 3 символа username"); return; }
    appendFriendEmpty(root, "Ищем пользователей...");
    try {
      const found = await backend.findUsers(term);
      if (sequence !== friendSearchSequence) return;
      const results = found.filter(person => person.id !== user?.id);
      root.replaceChildren();
      if (!results.length) { appendFriendEmpty(root, "Никого не нашли. Проверь username."); return; }
      results.forEach(person => {
        const item = friendPersonRow(person, person.username ? "@" + person.username : "Пользователь WinGram");
        const isFriend = friendsData.friends.some(row => row.profile?.id === person.id);
        const outgoing = friendsData.outgoing.some(row => row.receiver_id === person.id);
        const incoming = friendsData.incoming.some(row => row.sender_id === person.id);
        const action = document.createElement("button"); action.className = "friend-action" + (isFriend ? "" : " primary");
        action.textContent = isFriend ? "В друзьях" : outgoing ? "Заявка отправлена" : incoming ? "Есть заявка" : "Добавить";
        action.disabled = isFriend || outgoing || incoming;
        if (!action.disabled) action.addEventListener("click", async () => {
          action.disabled = true; action.textContent = "Отправляем...";
          try { await backend.sendFriendRequest(person.id); await refreshFriendPanel(); await searchFriends(term); toast("Заявка отправлена"); }
          catch (error) { action.disabled = false; action.textContent = "Добавить"; toast("Не удалось отправить заявку: " + error.message); }
        });
        item.row.append(action); root.append(item.row);
      });
    } catch (error) { if (sequence === friendSearchSequence) appendFriendEmpty(root, "Ошибка поиска: " + error.message); }
  }
  async function openFriendChat(person) {
    try {
      const conversationId = await backend.createDirectConversation(person.id);
      await refreshRemote();
      const chat = chats.find(item => item.id === conversationId);
      if (chat) await openChat(conversationId);
      else toast("Чат создан, обнови список чатов");
      friendsModal.classList.add("hidden");
    } catch (error) { toast("Не удалось открыть чат: " + error.message); }
  }
  async function openFriendsModal() {
    if (!remote || !user) { toast("Войди в аккаунт, чтобы добавлять друзей"); if (remote) showAuth(); return; }
    friendsModal.classList.remove("hidden");
    $("friendSearchInput").value = "";
    appendFriendEmpty($("friendSearchResults"), "Введи минимум 3 символа username");
    await refreshFriendPanel();
    $("friendSearchInput").focus();
  }
  let groupModalMode = "create", groupModalConversationId = null;
  async function openGroupModal(mode = "create", chat = null) {
    if (!remote || !user) { toast("Войди в аккаунт, чтобы управлять группой"); if (remote) showAuth(); return; }
    groupModalMode = mode; groupModalConversationId = chat?.id || null;
    const isCreate = mode === "create", isEdit = mode === "edit", showDetails = isCreate || isEdit;
    $("groupModalTitle").textContent = isCreate ? "Новая группа" : isEdit ? "Настройки группы" : "Добавить участников";
    $("groupModalSubtitle").textContent = isCreate ? "Название, описание и участники" : isEdit ? "Измени информацию о группе" : "Выбери друзей для приглашения в группу";
    $("groupNameField").classList.toggle("hidden", !showDetails);
    $("groupDescriptionField").classList.toggle("hidden", !showDetails);
    $("groupAvatarField").classList.toggle("hidden", !showDetails);
    $("groupAvatarRemoveField").classList.toggle("hidden", !isEdit);
    $("groupPickerHeading").classList.toggle("hidden", showDetails);
    $("groupFriendPicker").classList.toggle("hidden", showDetails);
    $("groupNameInput").required = showDetails;
    $("groupNameInput").value = isEdit ? (chat?.name || "") : "";
    $("groupDescriptionInput").value = isEdit ? (chat?.description || "") : "";
    $("groupAvatarInput").value = ""; $("groupAvatarRemove").checked = false;
    $("groupSaveButton").textContent = isCreate ? "Создать группу" : isEdit ? "Сохранить" : "Добавить";
    const root = $("groupFriendPicker"); root.replaceChildren();
    $("groupModal").classList.remove("hidden");
    if (showDetails) return;
    const loading = document.createElement("p"); loading.className = "friends-hint"; loading.textContent = "Загружаем список друзей…"; root.append(loading);
    try {
      friendsData = await backend.listFriendData();
      const existing = new Set((chat?.members || []).map(member => member.user_id));
      root.replaceChildren();
      const available = friendsData.friends.map(row => row.profile).filter(person => person?.id && !existing.has(person.id));
      if (!available.length) {
        const empty = document.createElement("p"); empty.className = "friends-hint"; empty.textContent = "Все твои друзья уже в этой группе."; root.append(empty);
      } else available.forEach(person => {
        const label = document.createElement("label"); label.className = "group-friend-option";
        const checkbox = document.createElement("input"); checkbox.type = "checkbox"; checkbox.value = person.id; checkbox.dataset.memberId = person.id;
        const avatar = document.createElement("span"); avatar.className = "group-friend-avatar"; avatar.textContent = (person.display_name || person.username || "?").slice(0,1).toUpperCase();
        const copy = document.createElement("span"); copy.className = "group-friend-copy";
        const name = document.createElement("strong"); name.textContent = person.display_name || "Пользователь";
        const username = document.createElement("small"); username.textContent = person.username ? "@" + person.username : (person.virtual_number || "Друг WinGram");
        copy.append(name, username); label.append(checkbox, avatar, copy); root.append(label);
      });
    } catch (error) {
      root.replaceChildren(); const message = document.createElement("p"); message.className = "friends-hint"; message.textContent = "Не удалось загрузить друзей: " + error.message; root.append(message);
    }
  }
  $("groupModalClose").addEventListener("click", () => $("groupModal").classList.add("hidden"));
  $("groupCancelButton").addEventListener("click", () => $("groupModal").classList.add("hidden"));
  $("groupModal").addEventListener("click", event => { if (event.target === $("groupModal")) $("groupModal").classList.add("hidden"); });
  $("groupModalForm").addEventListener("submit", async event => {
    event.preventDefault();
    const button = $("groupSaveButton"); button.disabled = true;
    try {
      if (groupModalMode === "create" || groupModalMode === "edit") {
        const title = $("groupNameInput").value.trim(), description = $("groupDescriptionInput").value.trim();
        if (!title || title.length > 80 || description.length > 500) throw new Error("Проверь название и описание группы.");
        if (groupModalMode === "create") {
          const selected = [...$("groupFriendPicker").querySelectorAll('input[type="checkbox"]:checked')].map(input => input.dataset.memberId).filter(Boolean);
          if (!selected.length) throw new Error("Выбери хотя бы одного друга.");
          const conversationId = await backend.createGroupConversation(title, selected);
          let avatarPath = null;
          try {
            const avatarFile = $("groupAvatarInput").files?.[0];
            if (avatarFile) avatarPath = await backend.uploadGroupAvatar(conversationId, avatarFile);
            await backend.updateGroupDetails(conversationId, title, description, avatarPath);
          } catch (error) {
            if (avatarPath) await backend.removeGroupAvatar(avatarPath).catch(() => {});
            await backend.deleteGroupConversation(conversationId).catch(() => {});
            throw error;
          }
          $("groupModal").classList.add("hidden"); await refreshRemote(); await openChat(conversationId); toast("Группа создана");
        } else {
          const chat = chats.find(item => item.id === groupModalConversationId);
          if (!chat?.group || !["owner","admin"].includes(chat.myRole)) throw new Error("Недостаточно прав.");
          const oldPath = chat.avatarPath || null; let avatarPath = oldPath;
          const avatarFile = $("groupAvatarInput").files?.[0];
          if (avatarFile) avatarPath = await backend.uploadGroupAvatar(chat.id, avatarFile);
          if ($("groupAvatarRemove").checked) avatarPath = null;
          try { await backend.updateGroupDetails(chat.id, title, description, avatarPath); }
          catch (error) {
            if (avatarPath && avatarPath !== oldPath) await backend.removeGroupAvatar(avatarPath).catch(() => {});
            throw error;
          }
          if (oldPath && oldPath !== avatarPath) await backend.removeGroupAvatar(oldPath).catch(() => {});
          $("groupModal").classList.add("hidden"); await refreshRemote(); openStormChatInfo(); toast("Настройки группы сохранены");
        }
      } else {
        const selected = [...$("groupFriendPicker").querySelectorAll('input[type="checkbox"]:checked')].map(input => input.dataset.memberId).filter(Boolean);
        if (!selected.length) throw new Error("Выбери хотя бы одного друга.");
        const added = await backend.addGroupMembers(groupModalConversationId, selected);
        $("groupModal").classList.add("hidden"); await refreshRemote();
        if (activeId === groupModalConversationId) openStormChatInfo();
        toast(added ? "Участники добавлены" : "Эти пользователи уже в группе");
      }
    } catch (error) { toast("Не удалось сохранить группу: " + error.message); }
    finally { button.disabled = false; }
  });
  $("friendsClose").addEventListener("click", () => friendsModal.classList.add("hidden"));
  friendsModal.addEventListener("click", event => { if (event.target === friendsModal) friendsModal.classList.add("hidden"); });
  $("friendSearchInput").addEventListener("input", event => { void searchFriends(event.target.value); });
  document.addEventListener("keydown", event => { if (event.key === "Escape") friendsModal.classList.add("hidden"); });
  async function refreshRemote(){
    try{
      profile=await backend.getProfile(user.id);
      backend.rememberAccount(user,profile);
      if(preferencesLoadedForUser!==user.id){
        try{const savedPreferences=await backend.getPreferences();if(savedPreferences&&typeof savedPreferences==="object"){stormSettings={...stormSettings,...savedPreferences};applyStormSettings()}preferencesLoadedForUser=user.id}catch{}
      }
      renderAccountSwitcher();
      try{creatorAccess=await backend.isCreator()}catch{creatorAccess=false}
      try{adminAccess=await backend.isAdmin();adminRole=adminAccess?await backend.getAdminRole():null}catch{adminAccess=false;adminRole=null}
      if(!profile)throw new Error("Профиль ещё создаётся. Обнови страницу через несколько секунд.");
      $("connectionLabel").textContent=(profile.display_name||user.phone||"WinGram")+" · "+(profile.virtual_number||"");
      $("accountButton").textContent="Выйти";
      const rows=await backend.listConversations();
      chats=rows.map(row=>{
        const other=row.members.filter(m=>m.user_id!==user.id);
        const first=other[0]?.profile;
        const name=row.kind==="group"?(row.title||"Группа"):((first?.display_name||first?.username||"Новый чат"));
        return {id:row.id,name,description:row.description||"",avatarPath:row.avatar_path||null,username:row.kind==="group"?"":(first?.username||""),verified:Boolean(first?.verified),avatarUrl:row.kind==="group"?(row.avatar_path?backend.getGroupAvatarUrl(row.avatar_path):""):(first?.avatar_url||""),group:row.kind==="group",myRole:row.myRole,avatar:name.slice(0,1).toUpperCase(),color:"#527f9f",messages:row.lastMessage?[mapMessage(row.lastMessage)]:[],lastMessage:row.lastMessage?mapMessage(row.lastMessage):null,members:row.members,channel:row.kind==="channel"};
      });
      renderList();
      if(activeId&&!chats.some(c=>c.id===activeId)){activeId=null;$("chatView").classList.add("hidden");$("emptyState").classList.remove("hidden")}
    }catch(error){$("connectionLabel").textContent="Ошибка подключения";toast("Ошибка загрузки: "+error.message)}
  }
  async function applySession(session){
    if(!remote)return;
    const nextUser=session?.user||null;
    if(user?.id&&nextUser?.id&&user.id!==nextUser.id){
      window.clearTimeout(preferencesSaveTimer);preferencesLoadedForUser=null;adminAccess=false;adminRole=null;creatorAccess=false;
      activeId=null;chats=[];$("chatView").classList.add("hidden");$("emptyState").classList.remove("hidden");$("app").classList.remove("chat-open");
    }
    user=nextUser;
    if(!user){
      profile=null;creatorAccess=false;adminAccess=false;adminRole=null;preferencesLoadedForUser=null;chats=[];activeId=null;friendsData={friends:[],incoming:[],outgoing:[]};
      if(channel){void backend.unsubscribe(channel);channel=null}
      if(reactionChannel){void backend.unsubscribe(reactionChannel);reactionChannel=null}
      if(friendChannel){void backend.unsubscribe(friendChannel);friendChannel=null}
      if(membershipChannel){void backend.unsubscribe(membershipChannel);membershipChannel=null}
      renderAccountSwitcher();showAuth();$("connectionLabel").textContent="Не выполнен вход";$("accountButton").textContent="Войти";renderList();return
    }
    hideAuth();await refreshRemote();
    const inviteUrl = new URL(window.location.href);
    const inviteToken = inviteUrl.searchParams.get("join");
    if(inviteToken){
      inviteUrl.searchParams.delete("join");
      window.history.replaceState(null,"",inviteUrl.pathname+inviteUrl.search+inviteUrl.hash);
      try{
        const conversationId=await backend.joinGroupByInvite(inviteToken);
        await refreshRemote(); await openChat(conversationId); toast("Ты вступил в группу");
      }catch(error){toast("Не удалось вступить по ссылке: "+error.message)}
    }
    if(friendChannel)await backend.unsubscribe(friendChannel);
    friendChannel=backend.subscribeToFriendRequests(()=>{if(!friendsModal.classList.contains("hidden"))void refreshFriendPanel();});
    if(membershipChannel)await backend.unsubscribe(membershipChannel);
    membershipChannel=backend.subscribeToGroupMembership(()=>{void refreshRemote();});
  }
  $("authForm").addEventListener("submit",async event=>{
    event.preventDefault();$("authSubmit").disabled=true;authNotice(otpPending?"Проверяем код...":"Отправляем запрос...");
    try{
      if(authMethod==="password"){
        const phone=$("passwordIdentifierInput").value.trim();
        const password=$("passwordInput").value;
        const data=await backend.signInPassword(phone,password);
        await applySession(data.session);toast("Вход выполнен");
      }else if(authMethod==="anonymous"){
        const displayName=$("displayNameInput").value.trim();
        const username=$("usernameInput").value.trim();
        if(!displayName)throw new Error("Укажи имя для профиля.");
        if(username&&!/^[A-Za-z0-9_]{3,24}$/.test(username))throw new Error("Username: 3–24 символа, только латинские буквы, цифры и _.");
        const data=await backend.createAnonymousAccount(displayName);
        await applySession(data.session);
        let usernameWarning="";
        if(username){
          try{await backend.updateProfile({username});profile=await backend.getProfile(data.user.id)}
          catch(error){usernameWarning="Аккаунт создан, но username не сохранён: "+error.message}
        }else{
          profile=await backend.getProfile(data.user.id);
        }
        if(!profile?.virtual_number)throw new Error("Аккаунт создан, но номер +888 не удалось получить. Обнови страницу и проверь профиль.");
        if(usernameWarning)authNotice(usernameWarning,true);
        else toast("Аккаунт создан. Твой номер: "+profile.virtual_number);
      }else if(authMethod==="phone"){
        if(otpPending){
          const data=await backend.verifyPhoneOtp(pendingPhone,$("otpInput").value);
          otpPending=false;$("otpLabel").classList.add("hidden");$("changePhoneButton").classList.add("hidden");
          await applySession(data.session);toast("Номер подтверждён, вход выполнен");
        }else{
          const phone=getInternationalPhone();
          const result=await backend.sendPhoneOtp(phone,authMode==="signup",$("displayNameInput").value,$("usernameInput").value);
          pendingPhone=result.phone;otpPending=true;$("otpLabel").classList.remove("hidden");$("changePhoneButton").classList.remove("hidden");$("phoneInput").readOnly=true;$("otpInput").required=true;$("authSubmit").textContent="Подтвердить код";$("authSubtitle").textContent="Код отправлен на "+pendingPhone;authNotice("Введи код из SMS. Не сообщай его другим.");
        }
      }
    }catch(error){authNotice(error.message||"Не удалось выполнить запрос",true)}
    finally{$("authSubmit").disabled=false}
  });
  $("authSwitch").addEventListener("click",()=>{otpPending=false;$("phoneInput").readOnly=false;$("otpInput").required=false;$("otpLabel").classList.add("hidden");$("changePhoneButton").classList.add("hidden");setAuthMode(authMode==="login"?"signup":"login")});
  $("passwordMethodButton").addEventListener("click",()=>setAuthMethod("password"));
  $("passwordResetButton").addEventListener("click",()=>{
    setAuthMethod("phone");
    authNotice("Войди по SMS на свой номер, затем открой Настройки → Пароль и задай новый пароль.");
  });
  $("phoneMethodButton").addEventListener("click",()=>setAuthMethod("phone"));
  $("anonymousMethodButton").addEventListener("click",()=>setAuthMethod("anonymous"));
  $("changePhoneButton").addEventListener("click",()=>{otpPending=false;pendingPhone="";$("phoneInput").readOnly=false;$("otpInput").required=false;$("otpInput").value="";$("otpLabel").classList.add("hidden");$("changePhoneButton").classList.add("hidden");setAuthMode(authMode)});
  $("accountButton").addEventListener("click",async()=>{
    if(!remote){toast("Сейчас работает локальный демонстрационный режим");return}
    if(!user){showAuth();return}
    const warning=user.is_anonymous
      ?"Это анонимный аккаунт. После выхода восстановить его будет нельзя, даже по номеру +888. Выйти?"
      :"Выйти из аккаунта WinGram?";
    if(window.confirm(warning)){try{if(channel)await backend.unsubscribe(channel);channel=null;await backend.signOut()}catch(error){toast(error.message)}}
  });
  $("messageForm").addEventListener("submit",async event=>{
    event.preventDefault();const input=$("messageInput"),value=input.value.trim();if(!value||!activeId)return;
    const chat=chats.find(c=>c.id===activeId);if(!chat)return;
    if(remote){
      try{const saved=await backend.sendMessage(activeId,value);if(!chat.messages.some(m=>m.id===saved.id))chat.messages.push(mapMessage(saved));input.value="";updateDialogMeta(chat,{draft:""});renderMessages();renderList()}
      catch(error){toast("Сообщение не отправлено: "+error.message)}
    }else{
      const now=new Date(),time=now.toLocaleTimeString("ru-RU",{hour:"2-digit",minute:"2-digit"});
      chat.messages.push({text:value,from:"out",time});input.value="";updateDialogMeta(chat,{draft:""});persistDemo();renderMessages();renderList();
    }
  });
  $("searchInput").addEventListener("input",renderList);
  $("cancelDialogSelection").addEventListener("click",exitDialogSelection);
  $("dialogSelectionToolbar").addEventListener("click",event=>{
    const bulk=event.target.closest("[data-dialog-bulk]");
    if(bulk){applyDialogBulkAction(bulk.dataset.dialogBulk);return}
    if(event.target.closest("[data-dialog-select-all]")){
      const query=$("searchInput").value.trim().toLocaleLowerCase("ru");
      const visible=chats.filter(chat=>{const meta=getDialogMeta(chat),last=chatLastMessage(chat),archived=meta.archived,unread=meta.unread===false?false:(meta.unread===true||Number(chat.unread)>0);const matches=filter==="archived"?archived:(!archived&&(filter==="all"||(filter==="unread"&&unread)||(filter==="groups"&&Boolean(chat.group))||(filter==="personal"&&!chat.group&&!chat.channel)));const text=[chat.name,chat.username,last?.body,last?.text,meta.draft].filter(Boolean).join(" ").toLocaleLowerCase("ru");return matches&&text.includes(query)});
      const allSelected=visible.length>0&&visible.every(chat=>selectedDialogIds.has(String(chat.id)));
      visible.forEach(chat=>allSelected?selectedDialogIds.delete(String(chat.id)):selectedDialogIds.add(String(chat.id)));
      renderList();
    }
  });
  document.addEventListener("keydown",event=>{if(event.key==="Escape"&&dialogSelectionMode)exitDialogSelection()});
  $("messageInput").addEventListener("input",()=>{
    if(!activeId)return;
    const chat=chats.find(item=>item.id===activeId);if(!chat)return;
    const all=readDialogMeta(),key=String(activeId);all[key]={...(all[key]||{}),draft:$("messageInput").value};saveDialogMeta(all);renderList();
  });
  document.querySelectorAll(".filter-tab:not(#friendsButton)").forEach(button=>button.addEventListener("click",()=>{
    filter=button.dataset.filter;
    document.querySelectorAll(".filter-tab:not(#friendsButton)").forEach(item=>{item.classList.toggle("active",item===button);item.setAttribute("aria-pressed",String(item===button))});
    renderList();
  }));
  $("newChatButton").addEventListener("click",openFriendsModal);
  $("friendsButton").addEventListener("click",openFriendsModal);
  /* FRIENDS_MODAL_HANDLER */
  $("backButton").addEventListener("click",()=>$("app").classList.remove("chat-open"));
  const mainMenu=$("mainMenu"),giftModal=$("giftModal");
  function closeMainMenu(){mainMenu.classList.add("hidden");mainMenu.classList.remove("more-open");$("menuPrimary").classList.remove("hidden");$("menuMore").classList.add("hidden");$("menuButton").setAttribute("aria-expanded","false")}
  $("menuButton").setAttribute("aria-expanded","false");
  $("accountSwitcherToggle").addEventListener("click",()=>{
    const expanded=$("accountSwitcherToggle").getAttribute("aria-expanded")==="true";
    $("accountSwitcherToggle").setAttribute("aria-expanded",String(!expanded));
    $("accountSwitcherList").classList.toggle("expanded",!expanded);
    $("menuAddAccountButton").classList.toggle("visible",!expanded);
  });

  $("menuButton").addEventListener("click",()=>{
    const opening=mainMenu.classList.contains("hidden");
    mainMenu.classList.toggle("hidden",!opening);
    $("menuButton").setAttribute("aria-expanded",String(opening));
    mainMenu.classList.remove("more-open");$("menuPrimary").classList.remove("hidden");$("menuMore").classList.add("hidden");
    const menuName=profile?.display_name||"WinGram";
    $("menuProfileName").textContent=menuName;
    setAvatarElement($("menuAvatar"),profile?.avatar_url,menuName.trim().slice(0,1).toUpperCase()||"W");
    $("menuProfileNumber").textContent=profile?.virtual_number||user?.phone||"Мессенджер";
    renderHandle($("menuProfileUsername"),profile?.username,profile?.verified);
    renderAccountSwitcher();
  });
  document.addEventListener("click",event=>{if(!mainMenu.contains(event.target)&&!$("menuButton").contains(event.target))closeMainMenu()});
  document.addEventListener("keydown",event=>{if(event.key==="Escape"){closeMainMenu();giftModal.classList.add("hidden");$("sendGiftModal").classList.add("hidden");$("walletModal").classList.add("hidden");$("nftModal").classList.add("hidden");$("aboutModal").classList.add("hidden")}});
  $("menuMoreBack").addEventListener("click",()=>{
    $("menuMore").classList.add("hidden");$("menuPrimary").classList.remove("hidden");mainMenu.classList.remove("more-open");
  });
  mainMenu.addEventListener("click",async event=>{
    const button=event.target.closest("[data-menu-action]");
    if(!button||!mainMenu.contains(button))return;
    event.preventDefault();
    event.stopPropagation();
    const action=button.dataset.menuAction;
    if(action==="more"){
      $("menuPrimary").classList.add("hidden");$("menuMore").classList.remove("hidden");mainMenu.classList.add("more-open");return;
    }
    closeMainMenu();
    if(action==="profile"){
      if(!remote||!user){toast("Профиль доступен после входа");return}
      openProfileTab("gifts");
    }else if(action==="contacts"){$("newChatButton").click()}
    else if(action==="newchat"){$("newChatButton").click()}
    else if(action==="add-account"){
      if(!remote){toast("Дополнительные аккаунты доступны после подключения Supabase");return}
      const displayName=window.prompt("Имя нового аккаунта WinGram:");
      if(displayName===null)return;
      if(!displayName.trim()){toast("Имя аккаунта не может быть пустым");return}
      try{await clearAccountChannels();const data=await backend.addAdditionalAnonymousAccount(displayName);await applySession(data.session);closeMainMenu();toast("Дополнительный аккаунт создан")}
      catch(error){toast("Не удалось создать аккаунт: "+error.message)}
    }
    else if(action==="refresh"){
      const refreshUrl=new URL(window.location.href);
      refreshUrl.searchParams.set("wg_refresh",String(Date.now()));
      window.location.replace(refreshUrl.toString());
      return;
    }
    else if(action==="support"){void openSupportChat();}
    else if(action==="newgroup"){closeMainMenu();void openGroupModal("create");}
    else if(action==="invite")toast("Приглашения друзей пока в разработке");
    else if(action==="calls")toast("Звонки появятся после подключения аудио- и видеосвязи");
    else if(action==="saved")toast("Избранное пока не синхронизируется между устройствами");
    else if(action==="archive")toast("Архив чатов пока не реализован");
    else if(action==="stories")toast("Истории пока не реализованы");
    else if(action==="gifts"){openProfileTab("gifts");}
    else if(action==="wallet"){openWallet("overview");}
    else if(action==="nft"){void openNftCollection();}
    else if(action==="creator"){if(!remote||!user){toast("Войди в аккаунт, чтобы открыть Admin Console");return;}try{adminAccess=await backend.isAdmin();if(!adminAccess){toast("У этого аккаунта нет прав администратора");return;}creatorAccess=await backend.isCreator();adminRole=await backend.getAdminRole();$("creatorTitle").textContent="WinGram Admin Console";$("creatorAccessTitle").textContent=creatorAccess?"Creator — полный доступ":(adminRole==="admin"?"Admin — управление":"Moderator — модерация");$("creatorRoleTools").classList.toggle("hidden",!creatorAccess);$("creatorBalanceTools").classList.toggle("hidden",!creatorAccess);$("creatorSupportTools").classList.toggle("hidden",!creatorAccess);$("creatorModal").classList.remove("hidden");void refreshCreatorConsole();if(creatorAccess)void refreshCreatorSupportInbox();if(!$("adminConsoleOutput").children.length)void runAdminConsoleCommand("/help");}catch(error){toast("Не удалось проверить права: "+error.message);}}
    else if(action==="settings")openStormSettings("appearance");
    else if(action==="about")$("aboutModal").classList.remove("hidden");
  },true);
  let giftCategoryFilter="all";
  function renderGiftCatalog(){
    const root=$("sendGiftGrid");root.replaceChildren();
    document.querySelectorAll("[data-gift-category]").forEach(button=>button.classList.toggle("active",button.dataset.giftCategory===giftCategoryFilter));
    const visible=giftCatalog.filter(gift=>giftCategoryFilter==="all"||gift.rarity===giftCategoryFilter);
    visible.forEach(gift=>{
      const button=document.createElement("button");button.type="button";
      button.className="send-gift-option gift-tone-"+gift.tone+(selectedGiftCode===gift.code?" selected":"");
      button.dataset.sendGift=gift.code;button.setAttribute("aria-pressed",String(selectedGiftCode===gift.code));
      const art=document.createElement("span");art.className="send-gift-art";art.textContent=gift.emoji;
      const name=document.createElement("strong");name.textContent=gift.name;
      const rarity=document.createElement("small");rarity.className="gift-rarity-"+gift.rarity.toLowerCase();rarity.textContent=gift.rarity;
      const price=document.createElement("span");price.className="send-gift-free";price.textContent="Бесплатно";
      button.append(art,name,rarity,price);root.append(button);
    });
    const selected=giftCatalog.find(gift=>gift.code===selectedGiftCode);
    const preview=$("sendGiftSelected");preview.classList.toggle("has-selection",Boolean(selected));preview.replaceChildren();
    const art=document.createElement("span");art.className="send-gift-preview-art";art.textContent=selected?.emoji||"🎁";
    const copy=document.createElement("div");copy.className="send-gift-preview-copy";
    const title=document.createElement("strong");title.textContent=selected?.name||"Подарок не выбран";
    const detail=document.createElement("small");detail.textContent=selected?selected.description:"Нажми на карточку, чтобы посмотреть подарок";
    copy.append(title,detail);
    const price=document.createElement("b");price.textContent="Бесплатно";
    preview.append(art,copy,price);
    $("sendGiftSubmit").disabled=!selectedGiftCode;
  }
  document.querySelectorAll("[data-gift-category]").forEach(button=>button.addEventListener("click",()=>{
    giftCategoryFilter=button.dataset.giftCategory;renderGiftCatalog();
  }));
  function openSendGift(person){
    if(!remote||!user){toast("Войди в аккаунт, чтобы отправлять подарки");return}
    giftRecipient=person;selectedGiftCode="";giftCategoryFilter="all";$("sendGiftNote").value="";
    $("sendGiftRecipient").textContent="Для: "+(person.display_name||person.username||"друга")+(person.username?" · @"+person.username:"");
    renderGiftCatalog();$("sendGiftModal").classList.remove("hidden");
  }
  function giftMetaStorageKey(){return "wingram-gift-meta-v1:"+String(user?.id||"guest")}
  function readGiftMeta(){
    try{const value=JSON.parse(localStorage.getItem(giftMetaStorageKey())||"{}");return value&&typeof value==="object"?value:{}}catch{return {}}
  }
  function writeGiftMeta(value){try{localStorage.setItem(giftMetaStorageKey(),JSON.stringify(value));return true}catch{return false}}
  function getGiftMeta(giftId){return readGiftMeta()[String(giftId)]||{}}
  const collectibleModels=["Crystal Bloom","Golden Orbit","Royal Spark","Moonlight","Aurora"];
  const collectibleBackdrops=["Midnight Blue","Rose Quartz","Emerald","Starlight","Sunset"];
  const collectiblePatterns=["Starfall","Waves","Crown","Comet","Petals"];
  function randomFrom(values){return values[Math.floor(Math.random()*values.length)]}
  async function refreshGiftCollection(){
    const root=$("myGiftCollection");root.replaceChildren();
    if(!remote||!user){const p=document.createElement("p");p.className="profile-footnote";p.textContent="Войди в аккаунт, чтобы увидеть коллекцию.";root.append(p);return}
    try{
      const gifts=await backend.listMyGifts(),meta=readGiftMeta();
      $("myGiftCount").textContent=String(gifts.length);
      if(!gifts.length){const p=document.createElement("p");p.className="profile-footnote";p.textContent="Пока подарков нет. Попроси друга отправить тебе подарок.";root.append(p);return}
      const pinned=gifts.filter(gift=>meta[String(gift.id)]?.pinned).length;
      const pinInfo=document.createElement("p");pinInfo.className="gift-pin-counter";pinInfo.textContent="Закреплено в профиле: "+pinned+"/6";root.append(pinInfo);
      gifts.forEach(gift=>{
        const data=giftCatalog.find(entry=>entry.code===gift.gift_code)||giftCatalog[0];
        const state=meta[String(gift.id)]||{},item=document.createElement("article");
        item.className="my-gift-item"+(state.collectible?" is-collectible":"")+(state.hidden?" is-hidden-gift":"");
        const art=document.createElement("span");art.className="my-gift-emoji";art.textContent=data.emoji;
        const copy=document.createElement("div");copy.className="my-gift-copy";
        const name=document.createElement("strong");name.textContent=data.name+(state.collectible?" · Collectible":"");
        const sender=document.createElement("small");sender.textContent="От: "+(gift.sender?.display_name||gift.sender?.username||"пользователя WinGram");
        copy.append(name,sender);
        if(state.collectible){const traits=document.createElement("small");traits.className="gift-collectible-traits";traits.textContent=state.model+" · "+state.backdrop+" · "+state.pattern+" · #"+state.number;copy.append(traits)}
        if(gift.note){const note=document.createElement("p");note.textContent=gift.note;copy.append(note)}
        const date=document.createElement("time");date.textContent=new Date(gift.created_at).toLocaleDateString("ru-RU");
        const actions=document.createElement("div");actions.className="gift-item-actions";
        const pin=document.createElement("button");pin.type="button";pin.textContent=state.pinned?"Открепить":"Закрепить";pin.disabled=!state.pinned&&pinned>=6;pin.dataset.giftMetaAction="pin";pin.dataset.giftId=String(gift.id);pin.title=pin.disabled?"Можно закрепить не более шести подарков":"";
        const upgrade=document.createElement("button");upgrade.type="button";upgrade.textContent=state.collectible?"Коллекционный":"Улучшить";upgrade.disabled=Boolean(state.collectible);upgrade.dataset.giftMetaAction="upgrade";upgrade.dataset.giftId=String(gift.id);
        const visibility=document.createElement("button");visibility.type="button";visibility.textContent=state.hidden?"Показать":"Скрыть";visibility.dataset.giftMetaAction="visibility";visibility.dataset.giftId=String(gift.id);
        actions.append(pin,upgrade,visibility);item.append(art,copy,date,actions);root.append(item);
      });
    }catch(error){const p=document.createElement("p");p.className="profile-footnote";p.textContent="Не удалось загрузить подарки: "+error.message;root.append(p)}
  }
  $("myGiftCollection").addEventListener("click",event=>{
    const button=event.target.closest("[data-gift-meta-action]");if(!button)return;
    const id=button.dataset.giftId,action=button.dataset.giftMetaAction,meta=readGiftMeta(),state=meta[id]||{};
    if(action==="pin"&&!state.pinned){
      const count=Object.values(meta).filter(value=>value?.pinned).length;
      if(count>=6){toast("В профиле можно закрепить максимум 6 подарков");return}
      state.pinned=true;
    }else if(action==="pin")state.pinned=false;
    else if(action==="visibility")state.hidden=!state.hidden;
    else if(action==="upgrade"){
      if(state.collectible){toast("Подарок уже коллекционный");return}
      state.collectible=true;state.model=randomFrom(collectibleModels);state.backdrop=randomFrom(collectibleBackdrops);state.pattern=randomFrom(collectiblePatterns);state.number=Math.floor(10000+Math.random()*90000);
    }
    meta[id]=state;
    if(!writeGiftMeta(meta)){toast("Не удалось сохранить изменения на этом устройстве");return}
    if(action==="upgrade")toast("Подарок получил коллекционный облик!");
    else if(action==="pin")toast(state.pinned?"Подарок закреплён в профиле":"Подарок откреплён");
    else toast(state.hidden?"Подарок скрыт в профиле":"Подарок снова отображается");
    void refreshGiftCollection();
  });
  $("sendGiftGrid").addEventListener("click",event=>{
    const button=event.target.closest("[data-send-gift]");if(!button)return;
    selectedGiftCode=button.dataset.sendGift;renderGiftCatalog();
  });
  $("sendGiftSubmit").addEventListener("click",async()=>{
    if(!giftRecipient||!selectedGiftCode)return;
    const button=$("sendGiftSubmit");button.disabled=true;button.textContent="Отправляем...";
    try{
      await backend.sendGift(giftRecipient.id,selectedGiftCode,$("sendGiftNote").value.trim());
      $("sendGiftModal").classList.add("hidden");toast("Подарок отправлен!");
      button.textContent="Отправить подарок";selectedGiftCode="";giftRecipient=null;
    }catch(error){toast("Не удалось отправить подарок: "+error.message);button.textContent="Отправить подарок";button.disabled=false}
  });
  $("sendGiftClose").addEventListener("click",()=>$("sendGiftModal").classList.add("hidden"));
  $("sendGiftModal").addEventListener("click",event=>{if(event.target===$("sendGiftModal"))$("sendGiftModal").classList.add("hidden")});
  function formatDemoTon(value){return String(Number(Number(value||0).toFixed(9)))}
  function renderDemoHistory(root,history){
    root.replaceChildren();
    if(!history?.length){const empty=document.createElement("p");empty.className="profile-footnote";empty.textContent="История пока пустая.";root.append(empty);return}
    history.slice(0,12).forEach(item=>{
      const row=document.createElement("div");row.className="demo-history-row";
      const label=document.createElement("span");label.textContent=(item.operation==="grant"?"Начисление":"Списание")+" · "+(item.currency==="stars"?"Stars":"TON DEMO");
      const amount=document.createElement("strong");amount.textContent=(item.operation==="grant"?"+":"−")+String(item.amount)+(item.currency==="stars"?" ⭐":" TON");
      const date=document.createElement("small");date.textContent=new Date(item.created_at).toLocaleString("ru-RU");
      row.append(label,amount,date);root.append(row);
    });
  }
  async function refreshMyDemoBalance(){
    if(!remote||!user){toast("Войди в аккаунт, чтобы увидеть баланс.");return}
    try{
      const data=await backend.getMyDemoBalance();
      $("profileStarsBalance").textContent=String(data.stars||0)+" Stars";
      $("profileStarsInline").textContent=String(data.stars||0);
      $("profileTonBalance").textContent=formatDemoTon(data.ton)+" TON DEMO";
      $("profileTonInline").textContent=formatDemoTon(data.ton);
      renderDemoHistory($("profileStarsHistory"),(data.history||[]).filter(item=>item.currency==="stars"));
      renderDemoHistory($("profileTonHistory"),(data.history||[]).filter(item=>item.currency==="ton"));
    }catch(error){toast("Не удалось загрузить демо-баланс: "+error.message)}
  }
  let creatorSearchSequence = 0;
  async function openCreatorBalancePanel(person,row){
    const existing=row.querySelector(".creator-balance-panel");
    if(existing){existing.remove();return}
    const panel=document.createElement("section");panel.className="creator-balance-panel";
    const status=document.createElement("p");status.className="creator-note";status.textContent="Загружаем баланс…";panel.append(status);row.append(panel);
    try{
      let data=await backend.creatorGetDemoBalance(person.id);
      const render=()=>{
        panel.replaceChildren();
        const current=document.createElement("div");current.className="creator-balance-current";
        const stars=document.createElement("strong");stars.textContent=String(data.stars||0)+" ⭐ Stars";
        const ton=document.createElement("strong");ton.textContent=formatDemoTon(data.ton)+" TON DEMO";
        current.append(stars,ton);panel.append(current);
        const form=document.createElement("form");form.className="creator-balance-form";
        const currency=document.createElement("select");currency.setAttribute("aria-label","Тип баланса");
        [["stars","Stars"],["ton","TON DEMO"]].forEach(([v,l])=>{const o=document.createElement("option");o.value=v;o.textContent=l;currency.append(o)});
        const operation=document.createElement("select");operation.setAttribute("aria-label","Операция");
        [["grant","Выдать"],["deduct","Списать"]].forEach(([v,l])=>{const o=document.createElement("option");o.value=v;o.textContent=l;operation.append(o)});
        const amount=document.createElement("input");amount.type="number";amount.min="0.001";amount.max="1000000";amount.step="any";amount.required=true;amount.placeholder="Количество";
        const note=document.createElement("input");note.type="text";note.maxLength=160;note.placeholder="Причина (необязательно)";
        const submit=document.createElement("button");submit.type="submit";submit.textContent="Применить";
        form.append(currency,operation,amount,note,submit);
        const help=document.createElement("small");help.className="creator-note";help.textContent="Stars — целое число. TON DEMO — до 9 знаков после запятой. Максимум за операцию: 1 000 000.";
        panel.append(form,help);
        const historyTitle=document.createElement("strong");historyTitle.className="creator-balance-history-title";historyTitle.textContent="Последние операции";panel.append(historyTitle);
        const history=document.createElement("div");history.className="creator-balance-history";panel.append(history);
        renderDemoHistory(history,data.history||[]);
        form.addEventListener("submit",async event=>{
          event.preventDefault();submit.disabled=true;
          try{
            const value=Number(amount.value);
            if(!Number.isFinite(value)||value<=0||value>1000000)throw new Error("Укажи сумму от 0 до 1 000 000.");
            if(currency.value==="stars"&&!Number.isInteger(value))throw new Error("Stars должны быть целым числом.");
            await backend.creatorAdjustDemoBalance(person.id,currency.value,value,operation.value,note.value);
            data=await backend.creatorGetDemoBalance(person.id);
            toast(operation.value==="grant"?"Демо-баланс начислен":"Демо-баланс списан");
            render();
          }catch(error){toast("Не удалось изменить баланс: "+error.message);submit.disabled=false}
        });
      };
      render();
    }catch(error){status.textContent="Ошибка: "+error.message}
  }
  async function loadCreatorUsers(term = ""){
    const sequence=++creatorSearchSequence,root=$("creatorUserResults");
    root.replaceChildren();
    const loading=document.createElement("p");loading.className="creator-note";loading.textContent="Ищем аккаунты…";root.append(loading);
    try{
      const users=await backend.adminSearchUsers(term);
      if(sequence!==creatorSearchSequence)return;
      root.replaceChildren();
      if(!users.length){const empty=document.createElement("p");empty.className="creator-note";empty.textContent="Аккаунты не найдены.";root.append(empty);return}
      users.forEach(person=>{
        const row=document.createElement("article");row.className="creator-user-row";
        const info=document.createElement("div");info.className="creator-user-info";
        const name=document.createElement("strong");name.textContent=person.display_name||"Пользователь WinGram";
        const handle=document.createElement("small");
        if(person.username)renderHandle(handle,person.username,person.verified);
        else handle.textContent=person.virtual_number||"Без username";
        info.append(name,handle);
        const toggle=document.createElement("button");toggle.type="button";
        toggle.className="creator-verify-toggle"+(person.verified?" active":"");
        toggle.textContent=person.verified?"✓ Галочка есть":"Выдать галочку";
        toggle.addEventListener("click",async()=>{
          toggle.disabled=true;
          try{
            const identifier=person.username?"@"+person.username:(person.virtual_number||person.id);
            await backend.adminCommand((person.verified?"/unverify ":"/verify ")+identifier);
            if(user?.id===person.id){profile=await backend.getProfile(user.id);backend.rememberAccount(user,profile);renderHandle($("menuProfileUsername"),profile?.username,profile?.verified)}
            toast(person.verified?"Галочка снята":"Галочка выдана");
            await refreshCreatorConsole();
          }catch(error){toggle.disabled=false;toast("Не удалось изменить статус: "+error.message)}
        });
        const balanceButton=document.createElement("button");balanceButton.type="button";balanceButton.className="creator-balance-open";balanceButton.textContent="Баланс Stars / TON";
        balanceButton.addEventListener("click",()=>void openCreatorBalancePanel(person,row));
        row.append(info,toggle,balanceButton);root.append(row);
      });
    }catch(error){root.replaceChildren();const message=document.createElement("p");message.className="creator-note";message.textContent="Ошибка загрузки: "+error.message;root.append(message)}
  }
  async function refreshCreatorConsole(){
    try{
      const result=await backend.adminCommand("/stats"),stats=result.data||{};
      $("creatorStatUsers").textContent=String(stats.users??"—");
      $("creatorStatVerified").textContent=String(stats.verified??"—");
      $("creatorStatAnonymous").textContent=String(stats.anonymous??"—");
      await loadCreatorUsers($("creatorUserSearch").value.trim());
    }catch(error){toast("Не удалось загрузить Creator Console: "+error.message)}
  }
  function appendAdminConsoleLine(value,kind="output"){
    const root=$("adminConsoleOutput");if(!root)return;
    const line=document.createElement("div");line.className="admin-console-line admin-console-"+kind;line.textContent=String(value);
    root.append(line);root.scrollTop=root.scrollHeight;
  }
  async function runAdminConsoleCommand(rawCommand){
    const command=String(rawCommand||"").trim();if(!command)return;
    appendAdminConsoleLine("> "+command,"command");
    try{
      const result=await backend.adminCommand(command);
      appendAdminConsoleLine(result.message||"Команда выполнена",result.ok===false?"error":"success");
      if(result.data!==undefined)appendAdminConsoleLine(JSON.stringify(result.data,null,2),"data");
      if(/^\/(role|verify|unverify)/i.test(command)){await refreshCreatorConsole()}
    }catch(error){appendAdminConsoleLine("Ошибка: "+(error.message||"Не удалось выполнить команду"),"error")}
  }
  $("adminCommandForm").addEventListener("submit",event=>{
    event.preventDefault();const input=$("adminCommandInput"),command=input.value.trim();if(!command)return;
    input.value="";void runAdminConsoleCommand(command);
  });
  document.querySelectorAll("[data-admin-command]").forEach(button=>button.addEventListener("click",()=>void runAdminConsoleCommand(button.dataset.adminCommand)));
  $("adminRoleGrantForm").addEventListener("submit",event=>{
    event.preventDefault();const target=$("adminRoleTarget").value.trim(),role=$("adminRoleSelect").value;
    if(!target){toast("Укажи @username или номер +888");return}
    void runAdminConsoleCommand("/role grant "+target+" "+role);
  });
  $("adminRoleRevokeButton").addEventListener("click",()=>{
    const target=$("adminRoleTarget").value.trim();if(!target){toast("Укажи @username или номер +888");return}
    void runAdminConsoleCommand("/role revoke "+target);
  });
  function renderSupportMessages(root,rows,creatorView=false){
    root.replaceChildren();
    if(!rows.length){const empty=document.createElement("p");empty.className="creator-note";empty.textContent="Пока нет сообщений. Напиши первый вопрос.";root.append(empty);return}
    rows.forEach(row=>{
      const bubble=document.createElement("article");
      bubble.className="support-bubble "+(row.sender_role==="user"?"support-bubble-user":row.sender_role==="developer"?"support-bubble-developer":"");
      const label=document.createElement("strong");label.className="support-bubble-label";
      label.textContent=row.sender_role==="user"?"Пользователь":row.sender_role==="developer"?"Команда WinGram":"ИИ WinGram";
      const body=document.createElement("div");body.className="support-bubble-body";body.textContent=row.body||"";
      const time=document.createElement("small");time.className="support-bubble-time";time.textContent=row.created_at?timeOf(row.created_at):"";
      bubble.append(label,body,time);
      if(row.is_spam){const spam=document.createElement("small");spam.className="support-spam-label";spam.textContent="SpamBlock · отмечено";bubble.append(spam)}
      root.append(bubble);
    });
    root.scrollTop=root.scrollHeight;
  }
  async function refreshSupportChat(){
    if(!supportThreadId)return;
    const rows=await backend.listSupportMessages(supportThreadId);
    renderSupportMessages($("supportMessages"),rows);
  }
  async function openSupportChat(){
    if(!remote||!user){toast("Войди в аккаунт, чтобы написать команде разработчиков");if(remote)showAuth();return}
    $("supportModal").classList.remove("hidden");
    $("supportMessages").replaceChildren();
    const loading=document.createElement("p");loading.className="creator-note";loading.textContent="Открываем личное обращение…";$("supportMessages").append(loading);
    $("supportMessageInput").disabled=true;$("supportSendButton").disabled=true;
    try{
      const thread=await backend.getOrCreateSupportThread();supportThreadId=thread.id;
      if(supportChannel)await backend.unsubscribe(supportChannel);
      supportChannel=backend.subscribeToSupportMessages(supportThreadId,()=>{if(!$("supportModal").classList.contains("hidden"))void refreshSupportChat().catch(error=>toast("Не удалось обновить чат: "+error.message))});
      await refreshSupportChat();
      $("supportMessageInput").disabled=false;$("supportSendButton").disabled=false;$("supportMessageInput").focus();
    }catch(error){$("supportMessages").textContent="Не удалось открыть поддержку: "+error.message;toast("Ошибка поддержки: "+error.message)}
  }
  $("supportMessageForm").addEventListener("submit",async event=>{
    event.preventDefault();
    const input=$("supportMessageInput"),button=$("supportSendButton"),value=input.value.trim();
    if(!value||!supportThreadId||button.disabled)return;
    button.disabled=true;input.disabled=true;button.textContent="Отправка…";
    try{
      const result=await backend.sendSupportMessage(supportThreadId,value);
      input.value="";
      await refreshSupportChat();
      if(result.aiError)toast("Сообщение сохранено. ИИ пока не ответил: "+result.aiError);
      else if(result.spamBlocked)toast("SpamBlock остановил повторное или слишком частое сообщение.");
    }catch(error){toast("Не удалось отправить сообщение: "+error.message);try{await refreshSupportChat()}catch{}}
    finally{button.disabled=false;input.disabled=false;button.textContent="Отправить";input.focus()}
  });
  async function refreshCreatorSupportInbox(){
    const root=$("creatorSupportThreads");if(!root)return;
    root.replaceChildren();const loading=document.createElement("p");loading.className="creator-note";loading.textContent="Загружаем обращения…";root.append(loading);
    try{
      const threads=await backend.creatorListSupportThreads();root.replaceChildren();
      if(!threads.length){const empty=document.createElement("p");empty.className="creator-note";empty.textContent="Пока обращений нет.";root.append(empty);return}
      threads.forEach(thread=>{
        const button=document.createElement("button");button.type="button";button.className="creator-support-thread"+(thread.id===creatorSupportSelectedId?" active":"");
        const name=document.createElement("strong");name.textContent=thread.profile?.display_name||thread.profile?.username||thread.profile?.virtual_number||"Пользователь";
        const detail=document.createElement("small");detail.textContent=(thread.profile?.username?"@"+thread.profile.username+" · ":"")+(thread.status==="closed"?"Закрыто":"Открыто")+" · "+timeOf(thread.updated_at);
        button.append(name,detail);button.addEventListener("click",()=>void openCreatorSupportThread(thread));
        root.append(button);
      });
    }catch(error){root.replaceChildren();const message=document.createElement("p");message.className="creator-note";message.textContent="Ошибка загрузки: "+error.message;root.append(message)}
  }
  async function openCreatorSupportThread(thread){
    creatorSupportSelectedId=thread.id;creatorSupportSelectedUserId=thread.user_id;
    $("creatorSupportReplyInput").disabled=false;$("creatorSupportReplyButton").disabled=false;
    await refreshCreatorSupportInbox();
    await refreshCreatorSupportMessages();
  }
  async function refreshCreatorSupportMessages(){
    if(!creatorSupportSelectedId)return;
    const rows=await backend.creatorListSupportMessages(creatorSupportSelectedId);
    renderSupportMessages($("creatorSupportMessages"),rows,true);
  }
  $("creatorSupportRefresh").addEventListener("click",()=>void refreshCreatorSupportInbox());
  $("creatorSupportReplyForm").addEventListener("submit",async event=>{
    event.preventDefault();
    const input=$("creatorSupportReplyInput"),button=$("creatorSupportReplyButton"),value=input.value.trim();
    if(!value||!creatorSupportSelectedId||!creatorSupportSelectedUserId)return;
    button.disabled=true;input.disabled=true;
    try{
      await backend.creatorReplySupport(creatorSupportSelectedId,creatorSupportSelectedUserId,value);
      input.value="";await refreshCreatorSupportMessages();await refreshCreatorSupportInbox();toast("Ответ отправлен пользователю.");
    }catch(error){toast("Не удалось отправить ответ: "+error.message)}
    finally{button.disabled=false;input.disabled=false;input.focus()}
  });
  $("creatorUserSearch").addEventListener("input",()=>void loadCreatorUsers($("creatorUserSearch").value));
  function premiumStorageKey(){return "wingram-premium-demo-v1:"+String(user?.id||"guest")}
  function isPremiumDemoActive(){try{return localStorage.getItem(premiumStorageKey())==="active"}catch{return false}}
  function renderPremiumStatus(){
    const active=isPremiumDemoActive(),hero=$("premiumHero"),status=$("premiumStatus"),button=$("premiumInfoButton"),note=$("premiumFootnote");
    hero.classList.toggle("is-active",active);
    status.textContent=active?"АКТИВЕН · DEMO":"НЕ АКТИВЕН";
    button.textContent=active?"Отключить Premium Demo":"Активировать Premium Demo";
    note.textContent=active?"Демо-статус сохранён на этом устройстве. Оплата и реальные подписки не подключены.":"Тестовый режим бесплатный: он меняет только визуальный статус и ничего не списывает.";
  }
  function openProfileTab(tab){
    giftModal.classList.remove("hidden");
    if(tab==="gifts")void refreshGiftCollection();
    if(tab==="premium")renderPremiumStatus();
    if(tab==="stars"||tab==="ton")void refreshMyDemoBalance();
    $("profileIdentity").replaceChildren(document.createTextNode((profile?.display_name||"Гость")+" · "+(profile?.virtual_number||"аккаунт WinGram")));
    setAvatarElement($("profileBigAvatar"),profile?.avatar_url,(profile?.display_name||"W").trim().slice(0,1).toUpperCase());
    $("profileNameInput").value=profile?.display_name||"";
    $("profileUsernameInput").value=profile?.username||"";
    $("profileEditor").classList.add("hidden");$("profileEditStatus").textContent="";$("profileAvatarInput").value="";
    if(profile?.username){const handle=document.createElement("span");handle.className="profile-handle";renderHandle(handle,profile.username,profile.verified);$("profileIdentity").append(handle)}
    document.querySelectorAll("[data-profile-tab]").forEach(button=>button.classList.toggle("active",button.dataset.profileTab===tab));
    ["gifts","premium","stars","ton"].forEach(name=>$("profile"+name[0].toUpperCase()+name.slice(1)).classList.toggle("hidden",name!==tab));
    $("giftTitle").textContent=tab==="premium"?"WinGram Premium":tab==="stars"?"Мои Stars":tab==="ton"?"TON Wallet":"Мой профиль";
  }
  async function loadOwnedGifts(){
    if(!remote||!user)return [];
    try{return await backend.listMyGifts()}catch(error){toast("Не удалось загрузить коллекцию: "+error.message);return []}
  }
  async function syncWalletCounts(){
    const gifts=await loadOwnedGifts();
    $("walletGiftCount").textContent=String(gifts.length);
    $("walletNftCount").textContent=String(gifts.length);
    $("walletAssetNftCount").textContent=String(gifts.length);
    const label=profile?.display_name||"WinGram account";
    $("walletAccountName").textContent=label;
    $("walletAccountAvatar").textContent=label.trim().slice(0,1).toUpperCase()||"W";
    $("walletAccountAddress").textContent=profile?.username?"@"+profile.username:(profile?.virtual_number||"Локальный демо-профиль");
    return gifts;
  }
  function openWallet(tab="overview"){
    $("walletModal").classList.remove("hidden");
    document.querySelectorAll("[data-wallet-tab]").forEach(button=>button.classList.toggle("active",button.dataset.walletTab===tab));
    ["overview","assets","activity"].forEach(name=>$("wallet"+name[0].toUpperCase()+name.slice(1)).classList.toggle("hidden",name!==tab));
    void syncWalletCounts();
  }
  document.querySelectorAll("[data-wallet-info]").forEach(button=>button.addEventListener("click",()=>toast(button.dataset.walletInfo)));
  const nftPrices={star:60,heart:80,cake:100,rocket:140,trophy:180,flower:90,planet:220,diamond:300,coffee:70,cookie:65,tulips:95,music:85,crown:190,gamepad:150,sakura:130,sunglasses:120,phoenix:260,unicorn:240,comet:320,dragon:380,crystal:350,fireworks:300};
  function nftStorageKey(){return "wingram-demo-nft-v1:"+String(user?.id||"guest")}
  function readDemoNfts(){try{const value=JSON.parse(localStorage.getItem(nftStorageKey())||'{"balance":500,"owned":[]}');return {balance:Number.isFinite(value.balance)?Math.max(0,value.balance):500,owned:Array.isArray(value.owned)?value.owned:[]}}catch{return {balance:500,owned:[]}}}
  function writeDemoNfts(value){try{localStorage.setItem(nftStorageKey(),JSON.stringify(value));return true}catch{return false}}
  function renderNftMarket(){
    const state=readDemoNfts(),root=$("nftMarketGrid");$("nftDemoBalance").textContent=state.balance+" ⭐";root.replaceChildren();
    giftCatalog.forEach(item=>{
      const card=document.createElement("article");card.className="nft-item-card nft-market-card";
      const art=document.createElement("div");art.className="nft-item-art";art.textContent=item.emoji;
      const name=document.createElement("strong");name.textContent=item.name;
      const rarity=document.createElement("span");rarity.className="nft-rarity";rarity.textContent=item.rarity;
      const price=document.createElement("small");price.className="nft-market-price";price.textContent=nftPrices[item.code]+" ⭐";
      const owned=state.owned.some(entry=>entry.code===item.code);
      const buy=document.createElement("button");buy.type="button";buy.className="nft-buy-button";buy.textContent=owned?"Уже куплено":"Купить";
      buy.disabled=owned||state.balance<nftPrices[item.code];buy.dataset.nftBuy=item.code;
      card.append(art,name,rarity,price,buy);root.append(card);
    });
  }
  function renderOwnedNfts(){
    const state=readDemoNfts(),root=$("nftCollection");root.replaceChildren();$("nftOwnedCount").textContent=String(state.owned.length);
    if(!state.owned.length){const empty=document.createElement("p");empty.className="nft-empty";empty.textContent="Коллекция пока пуста. Загляни в магазин!";root.append(empty);return}
    state.owned.forEach(entry=>{
      const data=giftCatalog.find(item=>item.code===entry.code);if(!data)return;
      const card=document.createElement("article");card.className="nft-item-card";
      const art=document.createElement("div");art.className="nft-item-art";art.textContent=data.emoji;
      const name=document.createElement("strong");name.textContent=data.name;
      const rarity=document.createElement("span");rarity.className="nft-rarity";rarity.textContent=data.rarity;
      const date=document.createElement("small");date.textContent="Получено: "+new Date(entry.purchasedAt).toLocaleDateString("ru-RU");
      card.append(art,name,rarity,date);root.append(card);
    });
  }
  async function openNftCollection(){
    $("nftModal").classList.remove("hidden");
    document.querySelectorAll("[data-nft-tab]").forEach(button=>button.classList.toggle("active",button.dataset.nftTab==="market"));
    $("nftMarketPanel").classList.remove("hidden");$("nftOwnedPanel").classList.add("hidden");
    renderNftMarket();renderOwnedNfts();
  }
  document.querySelectorAll("[data-nft-tab]").forEach(button=>button.addEventListener("click",()=>{
    const tab=button.dataset.nftTab;
    document.querySelectorAll("[data-nft-tab]").forEach(item=>item.classList.toggle("active",item===button));
    $("nftMarketPanel").classList.toggle("hidden",tab!=="market");
    $("nftOwnedPanel").classList.toggle("hidden",tab!=="owned");
    if(tab==="market")renderNftMarket();else renderOwnedNfts();
  }));
  $("nftMarketGrid").addEventListener("click",event=>{
    const button=event.target.closest("[data-nft-buy]");if(!button)return;
    const code=button.dataset.nftBuy,price=nftPrices[code],item=giftCatalog.find(entry=>entry.code===code);
    if(!item||!Number.isInteger(price))return;
    const state=readDemoNfts();
    if(state.owned.some(entry=>entry.code===code)){toast("Этот предмет уже есть в коллекции");return}
    if(state.balance<price){toast("Не хватает демо-звёзд");return}
    state.balance-=price;state.owned.push({code,purchasedAt:new Date().toISOString()});
    if(!writeDemoNfts(state)){toast("Не удалось сохранить покупку в этом браузере");return}
    renderNftMarket();renderOwnedNfts();toast("Предмет добавлен в коллекцию!");
  });
  document.querySelectorAll("[data-wallet-tab]").forEach(button=>button.addEventListener("click",()=>openWallet(button.dataset.walletTab)));

  function closeMessageMediaViewer(){
    const viewer=$("messageMediaViewer");if(!viewer)return;
    viewer.classList.add("hidden");viewer.setAttribute("aria-hidden","true");$("messageMediaViewerImage").removeAttribute("src");
  }
  $("messageMediaViewerClose").addEventListener("click",closeMessageMediaViewer);
  $("messageMediaViewer").addEventListener("click",event=>{if(event.target===$("messageMediaViewer"))closeMessageMediaViewer()});
  document.addEventListener("keydown",event=>{if(event.key==="Escape"){closeMessageMediaViewer();closeMessageActions()}});
  $("aboutClose").addEventListener("click",()=>$("aboutModal").classList.add("hidden"));
  $("aboutModal").addEventListener("click",event=>{if(event.target===$("aboutModal"))$("aboutModal").classList.add("hidden")});
  $("walletClose").addEventListener("click",()=>$("walletModal").classList.add("hidden"));
  $("walletModal").addEventListener("click",event=>{if(event.target===$("walletModal"))$("walletModal").classList.add("hidden")});
  $("walletOpenNft").addEventListener("click",()=>{ $("walletModal").classList.add("hidden");void openNftCollection();});
  $("nftClose").addEventListener("click",()=>$("nftModal").classList.add("hidden"));
  $("nftModal").addEventListener("click",event=>{if(event.target===$("nftModal"))$("nftModal").classList.add("hidden")});
  $("giftClose").addEventListener("click",()=>giftModal.classList.add("hidden"));
  $("supportClose").addEventListener("click",async()=>{$("supportModal").classList.add("hidden");if(supportChannel){await backend.unsubscribe(supportChannel);supportChannel=null}});
  $("supportModal").addEventListener("click",event=>{if(event.target===$("supportModal"))$("supportModal").classList.add("hidden")});
  $("creatorClose").addEventListener("click",()=> $("creatorModal").classList.add("hidden"));
  $("creatorModal").addEventListener("click",event=>{if(event.target===$("creatorModal"))$("creatorModal").classList.add("hidden")});
  giftModal.addEventListener("click",event=>{if(event.target===giftModal)giftModal.classList.add("hidden")});
  document.querySelectorAll("[data-profile-tab]").forEach(button=>button.addEventListener("click",()=>openProfileTab(button.dataset.profileTab)));
  $("profileEditToggle").addEventListener("click",()=>{
    $("profileEditor").classList.toggle("hidden");
    if(!$("profileEditor").classList.contains("hidden"))$("profileNameInput").focus();
  });
  $("profileCancelButton").addEventListener("click",()=>{
    $("profileEditor").classList.add("hidden");$("profileEditStatus").textContent="";$("profileAvatarInput").value="";
    $("profileNameInput").value=profile?.display_name||"";$("profileUsernameInput").value=profile?.username||"";
    setAvatarElement($("profileBigAvatar"),profile?.avatar_url,(profile?.display_name||"W").slice(0,1).toUpperCase());
  });
  $("profileAvatarInput").addEventListener("change",()=>{
    const file=$("profileAvatarInput").files?.[0];if(!file)return;
    if(file.size>5*1024*1024){$("profileEditStatus").textContent="Файл больше 5 МБ.";return}
    const reader=new FileReader();reader.onload=()=>setAvatarElement($("profileBigAvatar"),String(reader.result),(profile?.display_name||"W").slice(0,1).toUpperCase());reader.readAsDataURL(file);
  });
  $("profileSaveButton").addEventListener("click",async()=>{
    if(!remote||!user||!profile)return;
    const button=$("profileSaveButton"),status=$("profileEditStatus");
    const display_name=$("profileNameInput").value.trim();
    const username=$("profileUsernameInput").value.trim().replace(/^@/,"").toLowerCase();
    if(!display_name||display_name.length>60){status.textContent="Имя должно содержать от 1 до 60 символов.";return}
    if(!/^[a-z0-9_]{3,24}$/.test(username)){status.textContent="Username: 3–24 символа, латинские буквы, цифры и _.";return}
    button.disabled=true;status.textContent="Сохраняем профиль…";
    try{
      const avatarFile=$("profileAvatarInput").files?.[0];
      if(avatarFile){const avatar_url=await backend.uploadProfileAvatar(avatarFile);profile=await backend.updateProfile({avatar_url});}
      profile=await backend.updateProfile({display_name,username});
      backend.rememberAccount(user,profile);renderAccountSwitcher();
      $("menuProfileName").textContent=profile.display_name;setAvatarElement($("menuAvatar"),profile.avatar_url,profile.display_name.slice(0,1).toUpperCase());
      $("menuProfileNumber").textContent=profile.virtual_number||user.phone||"Мессенджер";renderHandle($("menuProfileUsername"),profile.username,profile.verified);
      $("connectionLabel").textContent=(profile.display_name||user.phone||"WinGram")+" · "+(profile.virtual_number||"");
      $("profileIdentity").replaceChildren(document.createTextNode((profile.display_name||"Гость")+" · "+(profile.virtual_number||"аккаунт WinGram")));
      const handle=document.createElement("span");handle.className="profile-handle";renderHandle(handle,profile.username,profile.verified);$("profileIdentity").append(handle);
      setAvatarElement($("profileBigAvatar"),profile.avatar_url,profile.display_name.slice(0,1).toUpperCase());
      $("profileEditor").classList.add("hidden");status.textContent="";toast("Профиль обновлён");await refreshRemote();
    }catch(error){status.textContent=error.message||"Не удалось сохранить профиль."}
    finally{button.disabled=false}
  });


  const stormSettingsModal=$("stormSettingsModal"),stormChatInfoModal=$("stormChatInfoModal");
  const stormSettingsKey="wingram-storm-settings-v1";
  const stormThemes=["night","darkblue","day","arctic","bluebubbles"];
  function readStormSettings(){try{return {...{theme:"night",fontSize:15,compact:false,enterSend:true,accentColor:"",chatBackground:""},...JSON.parse(localStorage.getItem(stormSettingsKey)||"{}")}}catch{return {theme:"night",fontSize:15,compact:false,enterSend:true,accentColor:"",chatBackground:""}}}
  let stormSettings=readStormSettings(),preferencesLoadedForUser=null,preferencesSaveTimer=null;
  function saveStormSettings(){
    try{localStorage.setItem(stormSettingsKey,JSON.stringify(stormSettings))}catch{}
    if(remote&&user){
      window.clearTimeout(preferencesSaveTimer);
      preferencesSaveTimer=window.setTimeout(()=>{void backend.savePreferences(stormSettings).catch(()=>toast("Не удалось синхронизировать настройки с аккаунтом"))},650);
    }
  }
  function applyStormSettings(){
    const theme=stormThemes.includes(stormSettings.theme)?stormSettings.theme:"night";
    document.documentElement.dataset.stormTheme=theme;
    document.documentElement.style.setProperty("--chat-font-size",Math.min(19,Math.max(13,Number(stormSettings.fontSize)||15))+"px");
    if(/^#[0-9a-f]{6}$/i.test(stormSettings.accentColor||"")){
      document.documentElement.style.setProperty("--accent",stormSettings.accentColor);
      document.documentElement.style.setProperty("--out",stormSettings.accentColor);
    }else{
      document.documentElement.style.removeProperty("--accent");document.documentElement.style.removeProperty("--out");
    }
    const conversation=document.querySelector(".conversation"),messages=document.querySelector(".messages"),empty=$("emptyState");
    const chatBackground=/^#[0-9a-f]{6}$/i.test(stormSettings.chatBackground||"")?stormSettings.chatBackground:"";
    if(conversation)conversation.style.backgroundColor=chatBackground;
    if(messages)messages.style.backgroundColor=chatBackground;
    if(empty)empty.style.backgroundColor=chatBackground;
    document.body.classList.toggle("compact-chats",Boolean(stormSettings.compact));
    $("settingsFontSize").value=String(stormSettings.fontSize);$("settingsFontSizeValue").textContent=stormSettings.fontSize+" px";
    $("settingsCompactMode").checked=Boolean(stormSettings.compact);$("settingsEnterSend").checked=stormSettings.enterSend!==false;
    $("settingsAccentColor").value=/^#[0-9a-f]{6}$/i.test(stormSettings.accentColor||"")?stormSettings.accentColor:"#64b5ef";
    $("settingsChatBackground").value=/^#[0-9a-f]{6}$/i.test(stormSettings.chatBackground||"")?stormSettings.chatBackground:"#181819";
    document.querySelectorAll("[data-storm-theme]").forEach(button=>button.classList.toggle("active",button.dataset.stormTheme===theme));
  }
  function openStormSettings(tab="appearance"){
    if(tab==="security"&&user?.email)$("accountSecurityEmail").value=user.email;
    stormSettingsModal.classList.remove("hidden");
    document.querySelectorAll("[data-settings-tab]").forEach(button=>button.classList.toggle("active",button.dataset.settingsTab===tab));
    $("settingsAppearance").classList.toggle("hidden",tab!=="appearance");
    $("settingsChat").classList.toggle("hidden",tab!=="chat");
    $("settingsSecurity").classList.toggle("hidden",tab!=="security");
    applyStormSettings();
  }
  $("stormSettingsClose").addEventListener("click",()=>stormSettingsModal.classList.add("hidden"));
  stormSettingsModal.addEventListener("click",event=>{if(event.target===stormSettingsModal)stormSettingsModal.classList.add("hidden")});
  document.querySelectorAll("[data-settings-tab]").forEach(button=>button.addEventListener("click",()=>openStormSettings(button.dataset.settingsTab)));
  document.querySelectorAll("[data-storm-theme]").forEach(button=>button.addEventListener("click",()=>{stormSettings.theme=button.dataset.stormTheme;saveStormSettings();applyStormSettings()}));
  $("settingsFontSize").addEventListener("input",event=>{stormSettings.fontSize=Number(event.target.value);saveStormSettings();applyStormSettings()});
  $("settingsCompactMode").addEventListener("change",event=>{stormSettings.compact=event.target.checked;saveStormSettings();applyStormSettings()});
  $("settingsEnterSend").addEventListener("change",event=>{stormSettings.enterSend=event.target.checked;saveStormSettings()});
  $("settingsAccentColor").addEventListener("input",event=>{stormSettings.accentColor=event.target.value;saveStormSettings();applyStormSettings()});
  $("settingsChatBackground").addEventListener("input",event=>{stormSettings.chatBackground=event.target.value;saveStormSettings();applyStormSettings()});
  $("settingsResetColors").addEventListener("click",()=>{stormSettings.accentColor="";stormSettings.chatBackground="";saveStormSettings();applyStormSettings()});
  $("accountPasswordForm").addEventListener("submit",async event=>{
    event.preventDefault();const password=$("accountNewPassword").value;
    const status=$("accountPasswordStatus");status.textContent="";
    if(user?.is_anonymous){status.textContent="Анонимный аккаунт нельзя восстановить через телефон. Не выходи из него, если не привязал номер.";return}
    const button=$("accountPasswordSave");button.disabled=true;
    try{
      await backend.updatePassword(password);$("accountNewPassword").value="";
      status.textContent="Пароль сохранён. Теперь можно входить по номеру телефона и паролю.";
    }catch(error){status.textContent=error.message||"Не удалось сохранить пароль."}
    finally{button.disabled=false}
  });
  $("messageInput").addEventListener("keydown",event=>{if(event.key==="Enter"&&!event.shiftKey&&stormSettings.enterSend!==false){event.preventDefault();$("messageForm").requestSubmit()}});
  function openStormChatInfo(){
    const chat=chats.find(item=>item.id===activeId);if(!chat)return;
    $("stormChatInfoTitle").textContent=chat.name;
    const summary=$("stormChatInfoSummary");summary.replaceChildren();
    const avatar=document.createElement("span");avatar.className="storm-info-avatar";avatar.style.background=chat.color||"#366caf";setAvatarElement(avatar,chat.avatarUrl,initials(chat));
    const copy=document.createElement("div"),name=document.createElement("strong"),subtitle=document.createElement("small");
    name.textContent=chat.name;subtitle.textContent=chat.group?(chat.description||"Групповой чат"):"Личная переписка";copy.append(name,subtitle);summary.append(avatar,copy);
    const members=$("stormChatMembers");members.replaceChildren();
    const canManage = chat.group && ["owner","admin"].includes(chat.myRole);
    $("stormChatGroupActions").classList.toggle("hidden", !chat.group);
    $("groupEditDetailsButton").classList.toggle("hidden", !canManage);
    $("groupInviteButton").classList.toggle("hidden", !canManage);
    $("groupAddMembersButton").classList.toggle("hidden", !canManage);
    $("groupLeaveButton").classList.toggle("hidden", !chat.group || chat.myRole === "owner");
    $("groupDeleteButton").classList.toggle("hidden", !chat.group || chat.myRole !== "owner");
    $("stormChatInfoNote").textContent = chat.group ? (chat.myRole === "owner" ? "Ты владелец группы. Можешь назначать администраторов или передать владение участнику." : "Управлять участниками могут владелец и администраторы группы.") : "Личная переписка";
    (chat.members||[]).forEach(member=>{
      const row=document.createElement("div");row.className="storm-chat-member";
      const label=document.createElement("span");label.className="storm-member-avatar";label.textContent=(member.profile?.display_name||"?").slice(0,1).toUpperCase();
      const info=document.createElement("div"),memberName=document.createElement("strong"),role=document.createElement("small");
      memberName.textContent=member.profile?.display_name||"Участник";role.textContent=member.user_id===user?.id?"Это вы":member.role==="owner"?"Владелец":member.role==="admin"?"Администратор":"Участник";
      info.append(memberName,role);row.append(label,info);
      const canRemove = canManage && member.user_id !== user?.id && member.role !== "owner" && (chat.myRole === "owner" || member.role === "member");
      if(canRemove){
        const remove=document.createElement("button");remove.type="button";remove.className="friend-action";remove.textContent="Убрать";
        remove.addEventListener("click",async()=>{
          remove.disabled=true;
          try{await backend.removeGroupMember(chat.id,member.user_id);await refreshRemote();openStormChatInfo();toast("Участник удалён")}
          catch(error){remove.disabled=false;toast("Не удалось удалить участника: "+error.message)}
        });
        row.append(remove);
      }
      if(chat.myRole==="owner" && member.user_id!==user?.id && member.role!=="owner"){
        const roleButton=document.createElement("button");roleButton.type="button";roleButton.className="friend-action";
        roleButton.textContent=member.role==="admin"?"Снять админа":"Сделать админом";
        roleButton.addEventListener("click",async()=>{
          roleButton.disabled=true;
          try{await backend.setGroupMemberRole(chat.id,member.user_id,member.role==="admin"?"member":"admin");await refreshRemote();openStormChatInfo();toast(member.role==="admin"?"Права администратора сняты":"Администратор назначен")}
          catch(error){roleButton.disabled=false;toast("Не удалось изменить роль: "+error.message)}
        });
        const transfer=document.createElement("button");transfer.type="button";transfer.className="friend-action";transfer.textContent="Передать владельца";
        transfer.addEventListener("click",async()=>{
          if(!window.confirm("Передать владение группой пользователю «"+(member.profile?.display_name||"Участник")+"»? Ты станешь администратором."))return;
          transfer.disabled=true;
          try{await backend.setGroupMemberRole(chat.id,member.user_id,"owner");await refreshRemote();openStormChatInfo();toast("Владение группой передано")}
          catch(error){transfer.disabled=false;toast("Не удалось передать владение: "+error.message)}
        });
        row.append(roleButton,transfer);
      }
      members.append(row);
    });

    if(!members.children.length){const empty=document.createElement("p");empty.className="settings-description";empty.textContent="Данные об участниках недоступны в демо-режиме.";members.append(empty)}
    stormChatInfoModal.classList.remove("hidden");
  }
  $("groupEditDetailsButton").addEventListener("click",()=>{
    const chat=chats.find(item=>item.id===activeId);
    if(chat?.group && ["owner","admin"].includes(chat.myRole)) void openGroupModal("edit",chat);
  });
  $("groupInviteButton").addEventListener("click",async()=>{
    const chat=chats.find(item=>item.id===activeId);
    if(!chat?.group || !["owner","admin"].includes(chat.myRole))return;
    const button=$("groupInviteButton");button.disabled=true;
    try{
      const token=await backend.createGroupInvite(chat.id,168,null);
      const url=new URL(window.location.href);url.searchParams.set("join",token);url.hash="";
      const inviteUrl=url.toString();
      try{await navigator.clipboard.writeText(inviteUrl);toast("Ссылка-приглашение скопирована (действует 7 дней)")}
      catch{window.prompt("Скопируй ссылку-приглашение (действует 7 дней)",inviteUrl)}
    }catch(error){toast("Не удалось создать ссылку: "+error.message)}
    finally{button.disabled=false}
  });
  $("groupAddMembersButton").addEventListener("click",()=>{
    const chat=chats.find(item=>item.id===activeId);if(chat?.group)void openGroupModal("add",chat);
  });
  $("groupLeaveButton").addEventListener("click",async()=>{
    const chat=chats.find(item=>item.id===activeId);if(!chat?.group||chat.myRole==="owner")return;
    if(!window.confirm("Покинуть группу «"+chat.name+"»?"))return;
    try{await backend.leaveGroup(chat.id);stormChatInfoModal.classList.add("hidden");activeId=null;$("chatView").classList.add("hidden");$("emptyState").classList.remove("hidden");$("app").classList.remove("chat-open");await refreshRemote();toast("Ты покинул группу")}
    catch(error){toast("Не удалось покинуть группу: "+error.message)}
  });
  $("groupDeleteButton").addEventListener("click",async()=>{
    const chat=chats.find(item=>item.id===activeId);if(!chat?.group||chat.myRole!=="owner")return;
    if(!window.confirm("Удалить группу «"+chat.name+"» навсегда? Все участники потеряют доступ к переписке."))return;
    const button=$("groupDeleteButton");button.disabled=true;
    try{
      if(chat.avatarPath) await backend.removeGroupAvatar(chat.avatarPath).catch(()=>{});
      await backend.deleteGroupConversation(chat.id);
      stormChatInfoModal.classList.add("hidden");activeId=null;
      $("chatView").classList.add("hidden");$("emptyState").classList.remove("hidden");$("app").classList.remove("chat-open");
      await refreshRemote();toast("Группа удалена");
    }catch(error){toast("Не удалось удалить группу: "+error.message)}
    finally{button.disabled=false}
  });
  $("stormChatInfoClose").addEventListener("click",()=>stormChatInfoModal.classList.add("hidden"));
  stormChatInfoModal.addEventListener("click",event=>{if(event.target===stormChatInfoModal)stormChatInfoModal.classList.add("hidden")});
  applyStormSettings();

  $("premiumInfoButton").addEventListener("click",()=>{
    const active=isPremiumDemoActive();
    try{
      if(active)localStorage.removeItem(premiumStorageKey());
      else localStorage.setItem(premiumStorageKey(),"active");
      renderPremiumStatus();
      toast(active?"Premium Demo отключён":"Premium Demo активирован");
    }catch{toast("Не удалось сохранить статус Premium на этом устройстве")}
  });
  $("callButton").addEventListener("click",()=>toast("Звонки пока не реализованы"));
  $("chatMenuButton").addEventListener("click",openStormChatInfo);
  $("attachButton").addEventListener("click",()=>{if(!remote||!user){toast("Вложения доступны после входа в аккаунт");return}$("attachmentInput").click()});
  $("attachmentInput").addEventListener("change",async()=>{
    const file=$("attachmentInput").files?.[0];if(!file||!activeId)return;
    const button=$("attachButton");button.disabled=true;
    try{
      const saved=await backend.uploadMessageAttachment(activeId,file);
      const chat=chats.find(item=>item.id===activeId);if(chat)chat.messages.push(mapMessage(saved));
      $("attachmentInput").value="";await reloadActiveMessages();toast("Файл отправлен");
    }catch(error){toast("Не удалось отправить файл: "+error.message)}
    finally{button.disabled=false;$("attachmentInput").value=""}
  });
  renderList();
  if(remote){
    $("connectionLabel").textContent="Подключаемся…";
    setAuthMethod("phone");setAuthMode("login");
    let initialSessionHandled=false;
    let initialSessionTimer=0;
    const handleInitialSession=session=>{
      if(initialSessionHandled)return;
      initialSessionHandled=true;
      window.clearTimeout(initialSessionTimer);
      window.setTimeout(()=>{
        void applySession(session).catch(error=>{
          $("connectionLabel").textContent="Ошибка подключения";
          showAuth();
          authNotice(error.message||"Не удалось подключиться к серверу.",true);
        });
      },0);
    };
    // Normally INITIAL_SESSION supplies the saved session. If it does not arrive,
    // ask Auth for the current session once instead of leaving the UI waiting forever.
    backend.onAuthStateChange((event,session)=>{
      if(event==="INITIAL_SESSION")handleInitialSession(session);
      else if(event==="PASSWORD_RECOVERY"){openStormSettings("security");toast("Задай новый пароль для аккаунта")}
      else if(initialSessionHandled){
        window.setTimeout(()=>{
          void applySession(session).catch(error=>{
            $("connectionLabel").textContent="Ошибка подключения";
            toast(error.message||"Потеряно подключение к серверу.");
          });
        },0);
      }
    });
    initialSessionTimer=window.setTimeout(()=>{
      if(initialSessionHandled)return;
      const fallbackTimeout=new Promise((_,reject)=>window.setTimeout(
        ()=>reject(new Error("Supabase не ответил при проверке сессии за 8 секунд.")),8000
      ));
      Promise.race([backend.getSession(),fallbackTimeout]).then(handleInitialSession).catch(error=>{
        if(initialSessionHandled)return;
        $("connectionLabel").textContent="Нет подключения";
        authNotice((error.message||"Не удалось проверить подключение.")+" Проверь интернет и попробуй обновить страницу.",true);
        showAuth();
      });
    },8000);
  }else{
    $("connectionLabel").textContent="ДЕМО";
    $("accountButton").textContent="Демо";
  }
})();