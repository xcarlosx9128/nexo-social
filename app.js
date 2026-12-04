(() => {
  "use strict";

  const domains = {
    EDM: ["Evaluar, dirigir y supervisar", ["Marco de gobierno", "Obtención de beneficios", "Optimización del riesgo", "Uso de recursos", "Relación con las partes interesadas"]],
    APO: ["Alinear, planificar y organizar", ["Marco de gestión de información y tecnología", "Estrategia tecnológica", "Arquitectura empresarial", "Innovación", "Cartera de inversiones", "Presupuesto y costes", "Personas y competencias", "Relaciones entre áreas", "Acuerdos de servicio", "Proveedores", "Calidad", "Gestión del riesgo", "Gestión de la seguridad", "Gestión de datos"]],
    BAI: ["Construir, adquirir e implementar", ["Programas", "Definición de requisitos", "Adquisición y construcción de soluciones", "Disponibilidad y capacidad", "Cambio organizacional", "Cambios de TI", "Aceptación y transición de cambios", "Conocimiento", "Activos", "Configuración", "Proyectos"]],
    DSS: ["Entregar, dar servicio y soporte", ["Operaciones", "Solicitudes e incidentes de servicio", "Gestión de problemas", "Continuidad", "Servicios de seguridad", "Controles de procesos de negocio"]],
    MEA: ["Supervisar, evaluar y valorar", ["Desempeño y conformidad", "Sistema de control interno", "Cumplimiento de requisitos externos", "Aseguramiento"]]
  };
  const catalog = Object.entries(domains).flatMap(([domain, [, names]]) =>
    names.map((name, i) => ({id: domain + String(i + 1).padStart(2, "0"), domain, name})));
  const objectives = new Map(catalog.map(o => [o.id, o]));
  const results = ["Sin excepciones", "Con excepciones", "No efectivo"];
  const levels = {bajo: "Bajo", medio: "Moderado", alto: "Alto", critico: "Crítico"};
  const baseKey = "nexo-social.cobit2019.v1";
  let storageKey = baseKey;
  let limit = 9, companies = [], activeCompany = "";
  const titles = {panel: "Panel", elementos: "Elementos", riesgos: "Registro de riesgos", controles: "Controles y pruebas", acciones: "Acciones", objetivos: "Objetivos COBIT"};
  const elementTypes = ["Información","Físico","Aplicación","Infraestructura","Servicio","Proceso","Equipo humano","Estructura organizativa","Política o procedimiento","Otro"];
  const demoElements = [
    {id:"E-001",name:"Portal de becas",type:"Aplicación"},
    {id:"E-002",name:"Expedientes de beneficiarios",type:"Información"},
    {id:"E-003",name:"Equipo de voluntariado",type:"Equipo humano"}
  ];
  let elements = [];
  const filters = {risk: "", level: "", domain: "", square: null, objective: "", catalog: "", catalogDomain: "", control: "", action: "", actionState: ""};
  let view = "panel";
  let storageWarning = "";
  let statusTimer;
  let risks = [];
  let demo = true;

  const $ = id => document.getElementById(id);
  const children = (node, list) => { for (const x of list.flat(Infinity)) if (x != null) node.append(x); return node; };
  function el(tag, cls, ...content) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    return children(node, content);
  }
  function button(label, fn, cls = "btn btn-secondary") {
    const b = el("button", cls, label);
    b.type = "button"; b.addEventListener("click", fn); return b;
  }
  function fragment(...content) {return children(document.createDocumentFragment(), content);}
  function put(id, ...content) {const node = $(id); if (node) node.replaceChildren(fragment(...content));}
  function set(id, value) {const node=$(id); if(node) node.textContent=value;}
  function score(r) {return r.rp * r.ri;}
  function level(n) {return n <= 4 ? "bajo" : n <= 9 ? "medio" : n <= 16 ? "alto" : "critico";}
  function normal(t) {return String(t).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();}
  function match(q, ...values) {return normal(values.join(" ")).includes(normal(q.trim()));}
  function dateToday() {
    const d = new Date();
    return [d.getFullYear(), String(d.getMonth()+1).padStart(2,"0"), String(d.getDate()).padStart(2,"0")].join("-");
  }
  function dateLabel(value) {if(!value)return "—"; const [y,m,d]=value.split("-"); return [d,m,y].join("/");}
  function nextId(prefix, keys) {
    const n = keys.reduce((max, id) => Math.max(max, Number(String(id).split("-").at(-1)) || 0), 0) + 1;
    return prefix + "-" + String(n).padStart(3,"0");
  }
  function fresh() {
    return [
      {id:"R-001",objective:"DSS04",title:"Interrupción del portal de becas",scenario:"Una caída del portal durante el cierre de la convocatoria impide completar las postulaciones.",consequence:"Estudiantes con conectividad limitada podrían quedar fuera del programa de becas.",owner:"Coordinación de Becas",ip:4,ii:5,rp:3,ri:4,controls:[
        {id:"C-001",name:"Canal alternativo de postulación",owner:"Equipo de Servicios Digitales",description:"Habilitar un formulario alternativo, confirmar la recepción y conciliar las solicitudes con el registro principal.",tests:[
          {id:"P-001",date:"2026-11-24",reviewer:"Auditoría interna",result:"Con excepciones",evidence:"Acta SIM-01. Se recibieron 8 de 10 solicitudes de prueba dentro del plazo."}
        ]}],actions:[{id:"A-001",name:"Probar el canal alternativo de postulación",owner:"Coordinación de Servicios Digitales",due:"2026-12-15",closedOn:"",evidence:""}]},
      {id:"R-002",objective:"APO13",title:"Acceso indebido a expedientes de beneficiarios",scenario:"Permisos antiguos permiten consultar expedientes de personas atendidas por el programa.",consequence:"La exposición de datos personales podría dañar la privacidad y la confianza de las familias.",owner:"Responsable de Protección de Datos",ip:3,ii:5,rp:2,ri:4,controls:[
        {id:"C-002",name:"Revisión de permisos de expedientes",owner:"Responsable de Protección de Datos",description:"Revisar los permisos por rol y retirar accesos que ya no correspondan.",tests:[]}
      ],actions:[{id:"A-002",name:"Completar la revisión trimestral de permisos",owner:"Responsable de Protección de Datos",due:"2026-12-18",closedOn:"",evidence:""}]},
      {id:"R-003",objective:"APO07",title:"Pérdida de conocimiento del voluntariado",scenario:"La rotación de coordinadores interrumpe el relevo de actividades comunitarias.",consequence:"Los participantes podrían perder fechas de acompañamiento o recibir instrucciones inconsistentes.",owner:"Coordinación de Voluntariado",ip:3,ii:3,rp:2,ri:2,controls:[],actions:[]}
    ];
  }
  function expandDemo() {
    const elementInventory=[
      ["Servidor de recepción","Físico"],["Enlace de internet del campus","Infraestructura"],
      ["Mesa de ayuda al postulante","Servicio"],["Evaluación de postulaciones","Proceso"],
      ["Comité de selección","Estructura organizativa"],["Protocolo de publicación de resultados","Política o procedimiento"]
    ];
    const elementIds=elementInventory.map(([name,type])=>{
      const existing=elements.find(e=>normal(e.name)===normal(name)&&e.type===type);
      if(existing)return existing.id;
      const id=nextId("E",elements.map(e=>e.id));
      elements.push({id,name,type});return id;
    });
    const scenarios=[
      {elementId:"E-001",objective:"APO14",title:"Postulación guardada sin anexos",owner:"Equipo del Portal",
        scenario:"Se confirma el envío aunque uno de los anexos todavía se está cargando.",consequence:"El comité podría descartar un expediente que el postulante cree completo.",ip:4,ii:4,rp:2,ri:3,
        control:"Validación de anexos antes de confirmar",activity:"Comparar los anexos recibidos con la lista exigida antes de emitir la constancia.",
        result:"Sin excepciones",evidence:"SIM-03. En 15 envíos de prueba se bloqueó la confirmación de los tres que tenían anexos pendientes."},
      {elementId:elementIds[0],objective:"DSS04",title:"Apagado del servidor durante la recepción",owner:"Infraestructura de TI",
        scenario:"Un corte eléctrico agota la batería de respaldo durante el registro de solicitudes.",consequence:"Se detiene la atención y deben recuperarse las solicitudes en curso.",ip:4,ii:5,rp:3,ri:4,
        control:"Ensayo de autonomía del respaldo eléctrico",activity:"Medir con carga la autonomía de la batería y ensayar el apagado ordenado.",
        result:"Con excepciones",evidence:"SIM-04. La batería sostuvo 12 minutos frente a los 20 previstos.",
        action:"Sustituir la batería y repetir la prueba con carga",due:"2026-12-10"},
      {elementId:elementIds[1],objective:"BAI04",title:"Saturación de la conexión en hora punta",owner:"Redes y Comunicaciones",
        scenario:"Las cargas simultáneas de documentos superan la capacidad del enlace del campus.",consequence:"Los módulos de apoyo presencial dejan de confirmar envíos antes del cierre.",ip:5,ii:4,rp:3,ri:3,
        control:"Prueba de carga del enlace",activity:"Simular envíos concurrentes y medir el tiempo de confirmación desde los módulos.",
        result:"Con excepciones",evidence:"SIM-05. Seis de 40 confirmaciones superaron un minuto.",
        action:"Reservar ancho de banda para los módulos de postulación",due:"2026-12-12"},
      {elementId:elementIds[2],objective:"DSS02",title:"Consultas urgentes sin respuesta",owner:"Mesa de Ayuda",
        scenario:"Las consultas de acceso quedan en la cola general durante el último día.",consequence:"Estudiantes que requieren asistencia podrían perder el plazo.",ip:4,ii:4,rp:2,ri:3,
        control:"Turno de atención de casos urgentes",activity:"Clasificar consultas de acceso y comprobar los tiempos de primera respuesta.",
        result:"Sin excepciones",evidence:"SIM-06. Las diez consultas urgentes de la muestra recibieron respuesta dentro del plazo.",
        action:"Asignar un turno de refuerzo para el cierre",due:"2026-11-30",closedOn:"2026-11-28",closure:"Acta SIM-MA. El rol de guardia fue aprobado y comunicado a la mesa de ayuda."},
      {elementId:elementIds[3],objective:"DSS06",title:"Puntaje calculado con ponderaciones anteriores",owner:"Secretaría de Becas",
        scenario:"La hoja de evaluación aplica los pesos de la convocatoria anterior.",consequence:"El orden de mérito podría asignar becas a postulantes distintos de los que corresponden.",ip:4,ii:5,rp:3,ri:5,
        control:"Recálculo independiente de puntajes",activity:"Comparar una muestra de calificaciones con la rúbrica aprobada.",
        result:"No efectivo",evidence:"SIM-07. Se detectaron diferencias en cuatro de doce expedientes recalculados.",
        action:"Corregir la plantilla y recalcular los expedientes afectados",due:"2026-12-01"},
      {elementId:elementIds[4],objective:"EDM01",title:"Decisión de adjudicación sin acta aprobada",owner:"Secretaría del Comité",
        scenario:"Se comunica una adjudicación antes de documentar la votación del comité.",consequence:"Una apelación podría quedar sin respaldo sobre los criterios utilizados.",ip:3,ii:4,rp:1,ri:3,
        control:"Verificación del acta antes de publicar",activity:"Exigir el acta firmada y cotejarla con la lista final.",
        result:"Sin excepciones",evidence:"SIM-08. Las cinco adjudicaciones revisadas coincidieron con sus actas firmadas."},
      {elementId:elementIds[5],objective:"APO13",title:"Publicación de identificadores personales",owner:"Comunicaciones",
        scenario:"La lista pública se exporta con números completos de documento.",consequence:"Se exponen datos personales de postulantes y beneficiarios.",ip:4,ii:5,rp:2,ri:4,
        control:"Revisión de la versión pública",activity:"Verificar el enmascaramiento de los identificadores antes de autorizar la publicación.",
        result:"Sin excepciones",evidence:"SIM-09. Los 30 registros de la lista de ensayo mostraron únicamente los códigos públicos.",
        action:"Aprobar la plantilla de resultados con códigos públicos",due:"2026-12-02",closedOn:"2026-12-01",closure:"Acta SIM-PU. Se aprobó la plantilla revisada por Protección de Datos."}
    ];
    const controls=risks.flatMap(r=>r.controls);
    const testIds=controls.flatMap(c=>c.tests.map(t=>t.id));
    const controlIds=controls.map(c=>c.id),actionIds=risks.flatMap(r=>r.actions.map(a=>a.id));
    for(const {control,activity,result,evidence,action,due,closedOn,closure,...risk} of scenarios){
      const cid=nextId("C",controlIds),pid=nextId("P",testIds);
      controlIds.push(cid);testIds.push(pid);
      const actions=[];
      if(action){
        const id=nextId("A",actionIds);actionIds.push(id);
        actions.push({id,name:action,owner:risk.owner,due,closedOn:closedOn||"",evidence:closure||""});
      }
      risks.push({...risk,id:nextId("R",risks.map(r=>r.id)),actions,
        controls:[{id:cid,name:control,description:activity,owner:risk.owner,
          tests:[{id:pid,date:"2026-11-27",reviewer:"Auditoría interna",result,evidence}]}]});
    }
  }
  function load() {
    elements=activeCompany?[]:demoElements.map(e=>({...e}));
    const examples=activeCompany?[]:fresh().map((r,i)=>({...r,elementId:demoElements[i].id}));
    risks=examples;demo=!activeCompany;storageWarning="";
    try {
      const value=localStorage.getItem(storageKey);
      if(!value){if(!activeCompany)expandDemo();return;}
      const saved=JSON.parse(value);
      if(![1,2].includes(saved.version) || !Array.isArray(saved.risks) || !saved.risks.every(r =>
        r && typeof r.title==="string" && objectives.has(r.objective) &&
        [r.ip,r.ii,r.rp,r.ri].every(n=>Number.isInteger(n)&& n>=1 && n<=5) &&
        Array.isArray(r.controls) && r.controls.every(c=>Array.isArray(c.tests)) && Array.isArray(r.actions))) {
        throw new Error("Formato no reconocido");
      }
      if(saved.version===2){
        if(!Array.isArray(saved.elements)||!saved.elements.every(e=>e && typeof e.id==="string" && typeof e.name==="string" && typeof e.type==="string"))throw new Error("Inventario no reconocido");
        elements=saved.elements;
      }else{
        for(const r of saved.risks){
          const example=examples.find(x=>x.id===r.id && x.title===r.title);
          r.elementId=example?.elementId||"";
        }
      }
      risks=saved.risks;demo=saved.demo!==false;
      if(!activeCompany && demo && !saved.expandedDemo)expandDemo();
    } catch {
      storageWarning="No fue posible recuperar los datos del navegador. La vista muestra los datos ilustrativos.";
    }
  }
  function announce(message) {
    const box=$("app-status"); if(!box)return;
    clearTimeout(statusTimer);box.textContent=message;box.classList.add("is-visible");
    statusTimer=setTimeout(()=>{box.textContent="";box.classList.remove("is-visible");},6500);
  }
  function save() {
    try {
      localStorage.setItem(storageKey,JSON.stringify({version:2,demo,risks,elements,expandedDemo:!activeCompany}));
      storageWarning="";
    } catch {
      storageWarning="Los cambios se conservan en esta sesión. El navegador no permite guardarlos en este dispositivo.";
    }
    render();
  }
  function badge(n, bandOnly=false) {
    const l=level(n);const b=el("span","status-pill",bandOnly ? levels[l] : n+" · "+levels[l]);b.dataset.level=l;return b;
  }
  function openCount(r) {return r.actions.filter(a=>!a.closedOn).length;}
  function dueState(a) {return a.closedOn ? "Cerrada" : a.due < dateToday() ? "Vencida" : "Abierta";}
  function empty(text) {return el("p","empty-state",text);}
  function options(select, values, current) {
    for(const entry of values) {
      const [value,label] = Array.isArray(entry) ? entry : [entry,entry];
      const op=el("option","",label);op.value=value;select.append(op);
    }
    select.value=current ?? "";return select;
  }
  function searchBox(label, value, onInput) {
    const q=el("input","search-input");q.type="search";q.placeholder=label;q.setAttribute("aria-label",label);q.value=value;
    q.addEventListener("input",()=>onInput(q.value));return q;
  }
  function filterBox(label, values, value, onChange) {
    const node=options(el("select","filter-select"),values,value);node.setAttribute("aria-label",label);
    node.addEventListener("change",()=>onChange(node.value));return node;
  }
  function go(next, focus=true) {
    if(!Object.hasOwn(titles,next))return;
    if(focus && location.hash!=="#"+next)history.pushState(null,"","#"+next);
    view=next;
    for(const page of document.querySelectorAll("[data-page]"))page.hidden=page.dataset.page!==view;
    for(const nav of document.querySelectorAll("[data-view]")){
      const primary=nav.closest("aside, .sidebar, .sidenav, [data-primary-nav]");
      const active=nav.dataset.view===view || (primary && nav.dataset.view==="riesgos" && ["controles","acciones"].includes(view));
      if(active)nav.setAttribute("aria-current","page");else nav.removeAttribute("aria-current");
      nav.classList.toggle("active",Boolean(active));nav.classList.toggle("is-active",Boolean(active));
    }
    set("crumb-current",titles[view]);render();
    if(focus) {const heading=document.querySelector('[data-page="'+view+'"] h1');if(heading){heading.tabIndex=-1;heading.focus({preventScroll:true});}window.scrollTo({top:0,behavior:"instant"});}
  }
  function render() {
    if(view==="elementos") elementRegister();
    if(view==="panel") panel();
    if(view==="riesgos") riskRegister(true);
    if(view==="objetivos") objectiveRegister(true);
    if(view==="controles") controlRegister(true);
    if(view==="acciones") actionRegister(true);
  }
  function panel() {
    set("metric-total",risks.length);set("metric-high",risks.filter(r=>score(r)>limit).length);
    set("metric-actions",risks.reduce((n,r)=>n+openCount(r),0));
    const grid=fragment();
    for(let p=5;p>=1;p--)for(let i=1;i<=5;i++){
      const count=risks.filter(r=>r.rp===p&&r.ri===i).length;
      const b=button(String(count),()=>{Object.assign(filters,{risk:"",domain:"",objective:"",level:"",square:[p,i]});go("riesgos");},"heat-cell");
      b.dataset.level=level(p*i);b.dataset.count=String(count);
      const label="Probabilidad "+p+", impacto "+i+" · "+levels[level(p*i)]+" · "+count+" riesgos";
      b.setAttribute("aria-label",label);b.title=label;grid.append(b);
    }
    put("heatmap",grid);
    const priority=risks.slice().sort((a,b)=>score(b)-score(a)||a.id.localeCompare(b.id)).slice(0,3);
    const rows=priority.map(r=>{
      const b=button("",()=>riskDetail(r),"risk-item");b.setAttribute("aria-label","Abrir "+r.title);
      const body=el("span","risk-item-text",el("span","risk-code",r.id+"  ·  "+r.objective),el("span","risk-name",r.title));
      children(b,[body,badge(score(r))]);return b;
    });
    put("priority-list",rows.length?rows:empty("Todavía no hay riesgos registrados."));
  }
  function table(headers, rows) {
    const t=el("table","data-table");
    const tr=el("tr","");
    for(const name of headers){const h=el("th","",name);h.scope="col";tr.append(h);}
    const body=el("tbody","");
    for(const row of rows)body.append(el("tr","",row.map(value=>el("td","",value))));
    t.append(el("thead","",tr),body);return el("div","table-scroll",t);
  }
  function domainFilters(first) {return [["",first],...Object.keys(domains).map(k=>[k,k+" · "+domains[k][0]])];}
  function elementLabel(id) {
    const e=elements.find(x=>x.id===id);
    return e ? e.name+" · "+e.type : "Pendiente de vincular";
  }
  function elementRegister() {
    const rows=elements.map(e=>[button(e.name,()=>elementDetail(e),"btn btn-quiet risk-title-button"),e.type,
      String(risks.filter(r=>r.elementId===e.id).length),button("Registrar riesgo",()=>riskForm(null,e.id))]);
    put("element-list",rows.length?table(["Elemento","Tipo","Riesgos vinculados","Acción"],rows):empty("Registra el primer elemento de esta empresa para asociarle riesgos."));
  }
  function elementDetail(e) {
    const linked=risks.filter(r=>r.elementId===e.id);
    dialog(e.name,e.id+" · "+e.type,fragment(
      button("Registrar riesgo",()=>riskForm(null,e.id),"btn btn-primary"),
      section("Riesgos vinculados",linked.length?table(["Riesgo","Objetivo COBIT","Residual"],linked.map(r=>[
        button(r.title,()=>riskDetail(r),"btn btn-quiet"),r.objective,badge(score(r))])):empty("Este elemento aún no tiene riesgos registrados."))));
  }
  function elementForm(afterSave=elementDetail) {
    formDialog({title:"Nuevo elemento",kind:"Inventario de la empresa",saveLabel:"Guardar elemento",
      fields:[["name","Nombre del elemento","text","",null,true],["type","Tipo de elemento","select","",[["","Seleccionar tipo"],...elementTypes]]],
      onSave(data){
        if(elements.some(e=>normal(e.name)===normal(data.name)&&e.type===data.type))return "Ya existe un elemento con ese nombre y tipo.";
        const e={...data,id:nextId("E",elements.map(x=>x.id))};
        elements.push(e);save();afterSave(e);announce(storageWarning||"Elemento registrado.");
      }});
  }
  function riskRegister(tools) {
    if(tools){
      const search=searchBox("Buscar riesgo, código o responsable",filters.risk,q=>{filters.risk=q;riskRegister(false);});
      const band=filterBox("Nivel de riesgo residual",[["","Todos los niveles"],...Object.entries(levels)],filters.level,q=>{filters.level=q;riskRegister(false);});
      const dom=filterBox("Dominio COBIT",domainFilters("Todos los dominios"),filters.domain,q=>{filters.domain=q;riskRegister(false);});
      const extras=[];
      if(filters.square||filters.objective) {
        const label=filters.square?"P"+filters.square[0]+" × I"+filters.square[1]:filters.objective;
        extras.push(button("Quitar filtro "+label,()=>{filters.square=null;filters.objective="";riskRegister(true);},"btn btn-quiet"));
      }
      put("risk-tools",search,band,dom,extras);
    }
    const rows=risks.filter(r=>match(filters.risk,r.title,r.id,r.owner,r.objective,r.scenario,r.consequence) &&
      (!filters.level||level(score(r))===filters.level) && (!filters.domain||r.objective.startsWith(filters.domain)) &&
      (!filters.objective||r.objective===filters.objective) && (!filters.square || (r.rp===filters.square[0]&&r.ri===filters.square[1])))
      .sort((a,b)=>score(b)-score(a)||a.id.localeCompare(b.id));
    put("risk-list",rows.length ? table(["Riesgo","Objetivo","Responsable","Inherente","Residual","Acciones abiertas"],
      rows.map(r=>[el("div","",el("small","risk-code",r.id),button(r.title,()=>riskDetail(r),"btn btn-quiet risk-title-button"),el("div","",elementLabel(r.elementId))),r.objective,r.owner,badge(r.ip*r.ii),badge(score(r)),String(openCount(r))])) :
      empty("Ningún riesgo coincide con los filtros seleccionados."));
  }
  function objectiveRegister(tools) {
    if(tools)put("objective-tools",
      searchBox("Buscar objetivo o código",filters.catalog,q=>{filters.catalog=q;objectiveRegister(false);}),
      filterBox("Dominio COBIT",domainFilters("Los cinco dominios"),filters.catalogDomain,q=>{filters.catalogDomain=q;objectiveRegister(false);}));
    const selected=catalog.filter(o=>(!filters.catalogDomain||o.domain===filters.catalogDomain)&&match(filters.catalog,o.id,o.name,domains[o.domain][0]));
    const cards=selected.map(o=>{
      const count=risks.filter(r=>r.objective===o.id).length;
      const title=el("h3","",o.name);
      const card=el("article","objective-card",el("span","objective-code",o.id),title,el("span","objective-domain",domains[o.domain][0]));
      card.append(button(count+" "+(count===1?"riesgo vinculado":"riesgos vinculados"),()=>{
        Object.assign(filters,{risk:"",level:"",square:null,domain:"",objective:o.id});go("riesgos");
      },"btn btn-quiet"));
      return card;
    });
    put("objective-list",cards.length?cards:empty("Ningún objetivo coincide con la búsqueda."));
  }
  function controlRegister(tools) {
    if(tools)put("control-tools",searchBox("Buscar control, riesgo o responsable",filters.control,q=>{filters.control=q;controlRegister(false);}));
    const all=risks.flatMap(r=>r.controls.map(c=>({r,c}))).filter(({r,c})=>match(filters.control,r.title,r.id,c.id,c.name,c.owner));
    put("control-list",all.length?table(["Control","Riesgo","Responsable","Última prueba",""],
      all.map(({r,c})=>[el("div","",el("small","risk-code",c.id),c.name),button(r.id+" · "+r.title,()=>riskDetail(r),"btn btn-quiet"),c.owner,
        c.tests.length?c.tests.at(-1).result:"Sin pruebas",button("Registrar prueba",()=>testForm(r,c.id),"btn btn-secondary")])):empty("No se encontraron controles."));
  }
  function actionRegister(tools) {
    if(tools)put("action-tools",searchBox("Buscar acción, riesgo o responsable",filters.action,q=>{filters.action=q;actionRegister(false);}),
      filterBox("Estado de la acción",[["","Todos los estados"],"Abierta","Vencida","Cerrada"],filters.actionState,q=>{filters.actionState=q;actionRegister(false);}));
    const all=risks.flatMap(r=>r.actions.map(a=>({r,a}))).filter(({r,a})=>match(filters.action,r.title,r.id,a.id,a.name,a.owner)&&(!filters.actionState||dueState(a)===filters.actionState));
    put("action-list",all.length?table(["Acción","Riesgo","Responsable","Vencimiento","Estado",""],
      all.map(({r,a})=>[el("div","",el("small","risk-code",a.id),a.name),button(r.id,()=>riskDetail(r),"btn btn-quiet"),a.owner,dateLabel(a.due),dueState(a),
        a.closedOn?button("Ver evidencia",()=>riskDetail(r),"btn btn-quiet"):button("Cerrar acción",()=>closeForm(r,a),"btn btn-secondary")])):empty("No hay acciones que coincidan con los filtros."));
  }
  function dialog(title, kind, content, returnFn) {
    const d=$("app-dialog");
    const heading=el("h2","",title);heading.id="dialog-title";heading.tabIndex=-1;
    const back=button(returnFn ? "Volver a la ficha" : "Cerrar",returnFn||(()=>d.close()),"btn btn-quiet");
    const header=el("header","dialog-head",el("div","",el("small","risk-code",kind),heading),back);
    const wrap=el("div","dialog-body",content);
    put("dialog-content",header,wrap);d.setAttribute("aria-labelledby","dialog-title");
    if(!d.open)d.showModal();d.scrollTop=0;wrap.scrollTop=0;heading.focus({preventScroll:true});
  }
  function item(label,value) {
    return el("div","detail-item",el("small","risk-code",label),el("div","",value));
  }
  function section(title,items) {return el("section","detail-section",el("h3","",title),items);}
  function riskDetail(r, message="") {
    const objective=objectives.get(r.objective);
    const intro=el("div","detail-grid",
      item("Elemento y tipo",elementLabel(r.elementId)),
      item("Riesgo inherente",el("span","",r.ip+" × "+r.ii+" = ",badge(r.ip*r.ii))),
      item("Riesgo residual",el("span","",r.rp+" × "+r.ri+" = ",badge(score(r)))),
      item("Límite de apetito · "+limit,score(r)>limit?"Supera el límite":"Dentro del límite"),
      item("Objetivo COBIT",r.objective+" · "+objective.name),item("Responsable",r.owner));
    const actions=el("div","detail-actions",
      button("Editar riesgo",()=>riskForm(r),"btn btn-secondary"),
      r.controls.length ? button("Registrar prueba",()=>testForm(r),"btn btn-primary") : null);
    const tests=r.controls.flatMap(c=>c.tests.map(t=>({c,t}))).sort((a,b)=>b.t.date.localeCompare(a.t.date)||b.t.id.localeCompare(a.t.id));
    const proofList=tests.map(({c,t})=>el("article","detail-record",
      el("small","risk-code",t.id+" · "+c.id+" · "+dateLabel(t.date)),
      el("h4","",t.result),el("p","",t.evidence),el("small","",t.reviewer)));
    const controlList=r.controls.map(c=>el("article","detail-record",el("small","risk-code",c.id+" · "+c.owner),
      el("h4","",c.name),el("p","",c.description)));
    const actionList=r.actions.map(a=>el("article","detail-record",el("small","risk-code",a.id+" · "+dueState(a)),
      el("h4","",a.name),el("p","",a.owner+" · Vence el "+dateLabel(a.due)),a.closedOn?
      el("p","",el("strong","","Evidencia de cierre · "+dateLabel(a.closedOn)+". "),a.evidence):
      button("Cerrar acción",()=>closeForm(r,a),"btn btn-secondary")));
    const noticeText=[message,storageWarning].filter(Boolean).join(" ");
    const notice=noticeText?el("p","form-note",noticeText):null;if(notice)notice.setAttribute("role","status");
    dialog(r.title,r.id+" · Ficha de riesgo",fragment(notice,intro,actions,
      section("Escenario",el("p","",r.scenario)),section(activeCompany?"Consecuencia para la empresa o sus grupos de interés":"Consecuencia social",el("p","",r.consequence)),
      section("Acciones",fragment(actionList.length?actionList:empty("Aún no se han asignado acciones."),button("Añadir acción",()=>actionForm(r),"btn btn-quiet"))),
      section("Controles",fragment(controlList.length?controlList:empty("Todavía no hay controles."),button("Añadir control",()=>controlForm(r),"btn btn-quiet"))),
      section("Pruebas y evidencia",proofList.length?proofList:empty("Todavía no se han documentado pruebas."))));
  }
  function inputFor(field, label, type="text", initial="", choices=null, wide=false) {
    const id="field-"+field;
    const labelEl=el("label","",label);labelEl.htmlFor=id;
    const input=type==="select"?options(el("select",""),choices,initial):
      type==="textarea"?el("textarea",""):el("input","");
    input.name=field;input.id=id;input.required=true;
    if(type!=="select") {
      if(type!=="textarea")input.type=type;
      if(type==="textarea")input.rows=3;
      if(type==="text"||type==="textarea")input.maxLength=type==="textarea"?2400:200;
      input.value=initial||"";
    }
    const wrap=el("div","field"+(wide?" field-wide":""),labelEl,input);
    return {input,wrap};
  }
  function formDialog({title,kind,saveLabel,fields,back,onSave,custom}) {
    const f=el("form","editor-form");const grid=el("div","form-grid");
    const inputs=Object.fromEntries(fields.map(field=>{
      const node=inputFor(...field);grid.append(node.wrap);return [field[0],node.input];
    }));
    const warning=el("div","form-error");warning.setAttribute("role","alert");warning.hidden=true;
    const saveButton=el("button","btn btn-primary",saveLabel);saveButton.type="submit";
    const footer=el("footer","dialog-footer",button("Cancelar",back||(()=>$("app-dialog").close()),"btn btn-secondary"),saveButton);
    const extra=custom?custom(inputs):null;children(f,[grid,extra,warning,footer]);
    f.addEventListener("submit",event=>{
      event.preventDefault();const data={};
      for(const [key,node] of Object.entries(inputs)){
        const v=node.value.trim();
        if(!v){node.setCustomValidity("Complete este campo.");node.addEventListener("input",()=>node.setCustomValidity(""),{once:true});node.reportValidity();return;}
        data[key]=v;
      }
      const error=onSave(data);
      if(error){warning.textContent=error;warning.hidden=false;warning.scrollIntoView({block:"nearest"});}
    });
    dialog(title,kind,f,back);
  }
  function saveAndOpen(r,message) {
    save();riskDetail(r,message);announce(storageWarning||message);
  }
  function riskForm(r=null,elementId="") {
    if(!elements.length){elementForm(e=>riskForm(r,e.id));return;}
    const optionsObjective=[["","Seleccionar objetivo"],...catalog.map(o=>[o.id,o.id+" · "+o.name])];
    const scale=[["","Seleccionar"],...Array.from({length:5},(_,i)=>String(i+1))];
    const prop=k=>r?.[k]??"";
    const fields=[
      ["elementId","Elemento afectado","select",elementId||prop("elementId"),[["","Seleccionar elemento"],...elements.map(e=>[e.id,elementLabel(e.id)])],true],
      ["title","Nombre del riesgo","text",prop("title"),null,true],
      ["objective","Objetivo COBIT 2019","select",prop("objective"),optionsObjective],
      ["owner","Responsable del riesgo","text",prop("owner")],
      ["scenario","Escenario de riesgo","textarea",prop("scenario"),null,true],
      ["consequence",activeCompany?"Consecuencia para la empresa o sus grupos de interés":"Consecuencia social","textarea",prop("consequence"),null,true],
      ["ip","Probabilidad inherente","select",String(prop("ip")),scale],
      ["ii","Impacto inherente","select",String(prop("ii")),scale],
      ["rp","Probabilidad residual","select",String(prop("rp")),scale],
      ["ri","Impacto residual","select",String(prop("ri")),scale]
    ];
    formDialog({title:r?"Editar riesgo":"Nuevo riesgo",kind:r?r.id:"Registro de riesgos",saveLabel:r?"Guardar cambios":"Guardar riesgo",
      fields,back:r?()=>riskDetail(r):null,custom(inputs){
        const hint=el("p","form-note");hint.setAttribute("aria-live","polite");
        function calc(){const [ip,ii,rp,ri]=["ip","ii","rp","ri"].map(k=>Number(inputs[k].value));
          hint.textContent="Inherente: "+(ip&&ii?ip*ii+" · "+levels[level(ip*ii)]:"pendiente")+"  /  Residual: "+
            (rp&&ri?rp*ri+" · "+levels[level(rp*ri)]:"pendiente")+". Límite de apetito: "+limit+".";
        }for(const k of ["ip","ii","rp","ri"])inputs[k].addEventListener("change",calc);
        calc();return hint;
      },onSave(data){
        const dest=r||{id:nextId("R",risks.map(x=>x.id)),controls:[],actions:[]};
        Object.assign(dest,data);for(const k of ["ip","ii","rp","ri"])dest[k]=Number(data[k]);
        if(!r)risks.push(dest);saveAndOpen(dest,r?"Cambios guardados.":"Riesgo registrado.");
      }});
  }
  function controlForm(r) {
    formDialog({title:"Añadir control",kind:r.id+" · "+r.title,saveLabel:"Guardar control",back:()=>riskDetail(r),
      fields:[["name","Nombre del control","text","",null,true],["owner","Responsable del control","text","",null,true],
        ["description","Actividad de control","textarea","",null,true]],onSave(data){
        r.controls.push({...data,id:nextId("C",risks.flatMap(x=>x.controls.map(c=>c.id))),tests:[]});
        saveAndOpen(r,"Control registrado.");
      }});
  }
  function testForm(r,controlId) {
    if(!r.controls.length)return controlForm(r);
    formDialog({title:"Registrar prueba",kind:r.id+" · "+r.title,saveLabel:"Guardar prueba",back:()=>riskDetail(r),
      fields:[["control","Control evaluado","select",controlId||r.controls[0].id,r.controls.map(c=>[c.id,c.id+" · "+c.name]),true],
        ["date","Fecha de prueba","date",dateToday()],["reviewer","Responsable de la prueba","text"],
        ["result","Resultado de la prueba","select","",[["","Seleccionar resultado"],...results],true],
        ["evidence","Evidencia de la prueba","textarea","",null,true]],
      custom(inputs){inputs.date.max=dateToday();inputs.evidence.placeholder="Indique qué comprobó y dónde se conserva el respaldo.";return null;},
      onSave({control,...data}){
        const c=r.controls.find(c=>c.id===control);
        if(!c)return "Seleccione un control del riesgo.";
        c.tests.push({...data,id:nextId("P",risks.flatMap(x=>x.controls.flatMap(c=>c.tests.map(t=>t.id))))});
        saveAndOpen(r,"Prueba registrada. Revise la valoración residual con esta evidencia.");
      }});
  }
  function actionForm(r) {
    formDialog({title:"Añadir acción",kind:r.id+" · "+r.title,saveLabel:"Guardar acción",back:()=>riskDetail(r),
      fields:[["name","Acción acordada","text","",null,true],["owner","Responsable de la acción","text"],["due","Fecha de vencimiento","date"]],
      onSave(data){
        r.actions.push({...data,id:nextId("A",risks.flatMap(x=>x.actions.map(a=>a.id))),closedOn:"",evidence:""});
        saveAndOpen(r,"Acción registrada.");
      }});
  }
  function closeForm(r,a) {
    formDialog({title:"Cerrar acción",kind:a.id+" · "+a.name,saveLabel:"Confirmar cierre",back:()=>riskDetail(r),
      fields:[["closedOn","Fecha de cierre","date",dateToday(),null,true],["evidence","Evidencia de cierre","textarea","",null,true]],
      custom(inputs){inputs.closedOn.max=dateToday();inputs.evidence.placeholder="Describa el resultado e identifique el acta, prueba o documento que lo acredita.";return null;},
      onSave(data){
        Object.assign(a,data);saveAndOpen(r,"Acción cerrada con evidencia.");
      }});
  }
  function companySetup() {
    try {
      companies=JSON.parse(localStorage.getItem(baseKey+".companies")||"[]");
      if(!Array.isArray(companies))companies=[];
      activeCompany=localStorage.getItem(baseKey+".active")||"";
    } catch { companies=[];activeCompany=""; }
    const bar=document.querySelector(".topbar"), indicator=bar.querySelector(".local-indicator");
    const group=el("div","company-picker"), select=el("select","filter-select");
    select.setAttribute("aria-label","Cambiar de empresa");
    group.append(select,button("Nueva empresa",()=>formDialog({
      title:"Crear espacio de empresa",kind:"Datos guardados en este navegador",saveLabel:"Crear empresa",
      fields:[["name","Nombre de la empresa","text"],["scope","Proceso o alcance inicial","text"],["appetite","Límite de riesgo aceptable","select","9",Array.from({length:25},(_,i)=>String(i+1))]],
      onSave(data){
        if(companies.some(c=>normal(c.name)===normal(data.name)))return "Ya existe una empresa con ese nombre.";
        const item={id:crypto.randomUUID(),name:data.name,scope:data.scope,limit:Number(data.appetite)};
        try{localStorage.setItem(baseKey+".companies",JSON.stringify([...companies,item]));}catch{return "No se pudo guardar. Compruebe el almacenamiento del navegador.";}
        companies.push(item);$("app-dialog").close();switchTo(item.id);go("elementos");announce("Empresa creada. Registre su primer elemento.");
      }}),"btn btn-secondary"));
    bar.insertBefore(group,indicator);
    function switchTo(id){
      const c=companies.find(item=>item.id===id);activeCompany=c?.id||"";limit=c?.limit||9;
      storageKey=activeCompany?baseKey+"."+activeCompany:baseKey;
      try{localStorage.setItem(baseKey+".active",activeCompany);}catch{}
      select.replaceChildren();options(select,[["","Demo de becas"],...companies.map(x=>[x.id,x.name])],activeCompany);
      bar.querySelector(".breadcrumb span").textContent=c?.name||"Responsabilidad social";
      indicator.textContent=c?"Datos locales":"Demo · Datos locales";
      document.querySelector("#panel-title + p").textContent=c?"Alcance: "+c.scope:"Riesgos y acciones de tus programas de responsabilidad social.";
      document.querySelector("#metric-high").previousElementSibling.textContent=c?"Superan el límite de "+limit:"Exposición alta o crítica";
      for(const k of Object.keys(filters))filters[k]=k==="square"?null:"";
      load();go("panel",false);
    }
    select.addEventListener("change",()=>{switchTo(select.value);go("panel");});switchTo(activeCompany);
  }
  function init() {
    companySetup();
    document.addEventListener("click",event=>{
      if(!(event.target instanceof Element))return;
      const action=event.target.closest("[data-action]");
      if(action?.dataset.action==="new-element"){elementForm();return;}
      if(action?.dataset.action==="new-risk"){riskForm();return;}
      const nav=event.target.closest("[data-view]");
      if(nav){
        if(nav.dataset.view==="riesgos"&&nav.closest(".priority-footer,.main-nav")){
          Object.assign(filters,{risk:"",level:"",domain:"",square:null,objective:""});
        }
        go(nav.dataset.view);
      }
    });
    const d=$("app-dialog");
    d.addEventListener("click",e=>{
      if(e.target!==d)return;
      const bounds=d.getBoundingClientRect();
      if(e.clientX<bounds.left || e.clientX>bounds.right || e.clientY<bounds.top || e.clientY>bounds.bottom)d.close();
    });
    function openLocation(){
      const requested=location.hash.slice(1);
      go(Object.hasOwn(titles,requested)?requested:"panel",false);
    }
    window.addEventListener("hashchange",openLocation);
    openLocation();
    if(storageWarning)announce(storageWarning);
  }
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init,{once:true});else init();
})();
