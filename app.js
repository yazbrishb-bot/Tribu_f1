// ══════════════ TRIBU 💜 — Cliente v3 ══════════════
const $ = s => document.querySelector(s);

/* ═══════════ Ajuste automático a cualquier pantalla ═══════════
   Guarda el alto REAL visible en la variable --vh. Sirve para
   navegadores que no entienden dvh y para cuando aparece el
   teclado o la barra del navegador.                            */
function ajustarAlto(){
  const alto = (window.visualViewport ? window.visualViewport.height : window.innerHeight);
  document.documentElement.style.setProperty('--vh', (alto * 0.01) + 'px');
}
ajustarAlto();
window.addEventListener('resize', ajustarAlto);
window.addEventListener('orientationchange', () => setTimeout(ajustarAlto, 260));
if (window.visualViewport) {
  window.visualViewport.addEventListener('resize', ajustarAlto);
  window.visualViewport.addEventListener('scroll', ajustarAlto);
}

/* ═══════════ Temas, fuentes y modo oscuro ═══════════ */
const TEMAS = {
  morado:   { primario:'#7C3AED', osc:'#5B21B6', claro:'#C4B5FD', nombre:'Morado' },
  purpura:  { primario:'#9333EA', osc:'#6B21A8', claro:'#D8B4FE', nombre:'Púrpura' },
  lila:     { primario:'#A78BFA', osc:'#7C3AED', claro:'#DDD6FE', nombre:'Lila' },
  uva:      { primario:'#6D28D9', osc:'#4C1D95', claro:'#C4B5FD', nombre:'Uva' },
  azul:     { primario:'#4F46E5', osc:'#3730A3', claro:'#A5B4FC', nombre:'Azul' },
  indigo:   { primario:'#6366F1', osc:'#4338CA', claro:'#C7D2FE', nombre:'Índigo' },
  cielo:    { primario:'#0EA5E9', osc:'#0369A1', claro:'#BAE6FD', nombre:'Cielo' },
  turquesa: { primario:'#06B6D4', osc:'#0E7490', claro:'#A5F3FC', nombre:'Turquesa' },
  menta:    { primario:'#14B8A6', osc:'#0F766E', claro:'#99F6E4', nombre:'Menta' },
  verde:    { primario:'#10B981', osc:'#047857', claro:'#A7F3D0', nombre:'Verde' },
  bosque:   { primario:'#15803D', osc:'#14532D', claro:'#BBF7D0', nombre:'Bosque' },
  fucsia:   { primario:'#D946EF', osc:'#A21CAF', claro:'#F5D0FE', nombre:'Fucsia' },
  rosa:     { primario:'#EC4899', osc:'#BE185D', claro:'#FBCFE8', nombre:'Rosa' },
  coral:    { primario:'#F43F5E', osc:'#BE123C', claro:'#FECDD3', nombre:'Coral' },
  vino:     { primario:'#9F1239', osc:'#701A34', claro:'#FBC9D4', nombre:'Vino' },
  naranja:  { primario:'#F97316', osc:'#C2410C', claro:'#FED7AA', nombre:'Naranja' },
  oro:      { primario:'#D97706', osc:'#92400E', claro:'#FDE68A', nombre:'Oro' },
  noche:    { primario:'#475569', osc:'#1E293B', claro:'#CBD5E1', nombre:'Noche' }
};
const FUENTES = {
  normal:     "system-ui,-apple-system,'Segoe UI',Roboto,sans-serif",
  clasica:    "Georgia,'Times New Roman',serif",
  redondeada: "'Trebuchet MS','Comic Sans MS',system-ui,sans-serif",
  maquina:    "'Cascadia Code','Courier New',monospace",
  elegante:   "'Segoe Script','Brush Script MT',cursive"
};
const config = JSON.parse(localStorage.getItem('tribu-config') || '{}');
const guardarConfig = () => localStorage.setItem('tribu-config', JSON.stringify(config));

function aplicarTema(nombre){
  const t = TEMAS[nombre] || TEMAS.morado;
  const r = document.documentElement.style;
  r.setProperty('--primario', t.primario);
  r.setProperty('--primario-osc', t.osc);
  r.setProperty('--primario-claro', t.claro);
  document.querySelector('meta[name=theme-color]').content = t.primario;
  config.tema = nombre; guardarConfig();
  document.querySelectorAll('.muestra').forEach(m => m.classList.toggle('activa', m.dataset.tema === nombre));
  const etiqueta = document.getElementById('nombreTemaActual');
  if (etiqueta) etiqueta.textContent = t.nombre || nombre;
}
function aplicarFuente(clave){
  document.documentElement.style.setProperty('--fuente', FUENTES[clave] || FUENTES.normal);
  config.fuente = clave; guardarConfig();
  $('#selFuente').value = clave;
}
function aplicarOscuro(activo){
  activo ? document.body.setAttribute('data-oscuro','') : document.body.removeAttribute('data-oscuro');
  config.oscuro = activo; guardarConfig();
  $('#chkOscuro').checked = activo;
}
for (const nombre of Object.keys(TEMAS)) {
  const b = document.createElement('button');
  b.className = 'muestra'; b.type = 'button'; b.dataset.tema = nombre;
  b.title = TEMAS[nombre].nombre;
  b.setAttribute('aria-label', 'Tema ' + TEMAS[nombre].nombre);
  b.style.background = `linear-gradient(135deg, ${TEMAS[nombre].primario}, ${TEMAS[nombre].claro})`;
  b.onclick = () => { aplicarTema(nombre); cerrarPaleta(); };
  $('#muestrasColor').appendChild(b);
}
aplicarTema(config.tema || 'morado');
aplicarFuente(config.fuente || 'normal');
aplicarOscuro(!!config.oscuro);
$('#chkOscuro').addEventListener('change', e => aplicarOscuro(e.target.checked));
$('#selFuente').addEventListener('change', e => aplicarFuente(e.target.value));

/* ═══════════ Estado global ═══════════ */
let token = localStorage.getItem('tribu-token') || null;
let miPerfil = null;         // {id, usuario, nombre, foto}
let directorio = {};         // id -> {id, usuario, nombre, foto}
let historial = [];
let feed = [];
let amistades = { amigos: [], solicitudes: [], enviadas: [] };
let enLinea = [];
let socket = null;

const persona = id => directorio[id] || { id, nombre: '???', usuario: '???', foto: null };
const inicial = n => (n || '?').trim().charAt(0).toUpperCase();

function ponerAvatar(el, p, extraClase){
  el.className = 'avatar' + (extraClase ? ' ' + extraClase : '');
  el.innerHTML = '';
  if (p && p.foto) {
    const img = document.createElement('img');
    img.src = p.foto; img.alt = p.nombre;
    el.appendChild(img);
  } else {
    el.textContent = inicial(p && p.nombre);
  }
}

/* ═══════════ Acceso: login / registro / recuperar ═══════════ */
let modo = 'login';          // 'login' | 'registro' | 'recuperar'
let pasoRec = 1;             // recuperar: 1 = pedir usuario, 2 = responder y nueva contraseña
$('#pesLogin').onclick = () => cambiarModo('login');
$('#pesRegistro').onclick = () => cambiarModo('registro');
$('#lnkOlvido').onclick = () => cambiarModo(modo === 'recuperar' ? 'login' : 'recuperar');

function mostrar(sel, visible){ $(sel).style.display = visible ? 'block' : 'none'; }
function cambiarModo(m){
  modo = m; pasoRec = 1;
  const reg = m === 'registro', rec = m === 'recuperar';
  $('#pesLogin').classList.toggle('activa', m === 'login');
  $('#pesRegistro').classList.toggle('activa', reg);
  mostrar('#campoNombre', reg);
  mostrar('#campoPregunta', reg);
  mostrar('#campoRespuesta', reg);
  mostrar('#campoContrasena', !rec);
  mostrar('#zonaRecuperar', rec);
  mostrar('#campoPregRec', false); mostrar('#campoRespRec', false); mostrar('#campoNuevaRec', false);
  $('#btnAcceso').textContent = reg ? 'Crear cuenta 💜' : rec ? 'Buscar mi cuenta' : 'Entrar 💜';
  $('#lnkOlvido').textContent = rec ? '← Volver a iniciar sesión' : '¿Olvidaste tu contraseña?';
  $('#errorAcceso').textContent = '';
}
$('#btnAcceso').onclick = acceder;
document.querySelectorAll('#pantallaAcceso input').forEach(i =>
  i.addEventListener('keydown', e => { if (e.key === 'Enter') acceder(); }));

async function api(ruta, cuerpo){
  const r = await fetch(ruta, { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(cuerpo) });
  return { ok: r.ok, data: await r.json() };
}

async function acceder(){
  const usuario = $('#accUsuario').value.trim();
  $('#errorAcceso').textContent = '';
  $('#btnAcceso').disabled = true;
  try {
    if (modo === 'recuperar') { await recuperar(usuario); return; }
    const cuerpo = modo === 'registro'
      ? { usuario, nombre: $('#accNombre').value.trim(), contrasena: $('#accContrasena').value,
          pregunta: $('#accPregunta').value, respuesta: $('#accRespuesta').value.trim() }
      : { usuario, contrasena: $('#accContrasena').value };
    const { ok, data } = await api(modo === 'registro' ? '/api/registro' : '/api/login', cuerpo);
    if (!ok) { $('#errorAcceso').textContent = data.error || 'Error'; return; }
    token = data.token; miPerfil = data.perfil;
    localStorage.setItem('tribu-token', token);
    iniciarApp();
  } catch (e) {
    $('#errorAcceso').textContent = 'No se pudo conectar con el servidor';
  } finally {
    $('#btnAcceso').disabled = false;
  }
}

async function recuperar(usuario){
  if (pasoRec === 1) {
    const { ok, data } = await api('/api/pregunta', { usuario });
    if (!ok) { $('#errorAcceso').textContent = data.error || 'Error'; return; }
    $('#textoPregRec').textContent = data.pregunta;
    mostrar('#campoPregRec', true); mostrar('#campoRespRec', true); mostrar('#campoNuevaRec', true);
    $('#btnAcceso').textContent = 'Restablecer contraseña 💜';
    pasoRec = 2;
    $('#recRespuesta').focus();
    return;
  }
  const { ok, data } = await api('/api/recuperar', {
    usuario, respuesta: $('#recRespuesta').value.trim(), nueva: $('#recNueva').value
  });
  if (!ok) { $('#errorAcceso').textContent = data.error || 'Error'; return; }
  cambiarModo('login');
  $('#errorAcceso').style.color = '#22C55E';
  $('#errorAcceso').textContent = '✓ Contraseña cambiada, inicia sesión con la nueva';
  setTimeout(() => { $('#errorAcceso').style.color = ''; }, 4000);
}

async function cerrarSesion(){
  try { if (token) await api('/api/logout', { token }); } catch(e){}
  localStorage.removeItem('tribu-token');
  location.reload();
}
$('#btnSalir').onclick = () => { if (confirm('¿Cerrar tu sesión?')) cerrarSesion(); };

/* ═══════════ Arranque de la app ═══════════ */
function iniciarApp(){
  $('#pantallaAcceso').style.display = 'none';
  socket = io({ auth: { token } });

  socket.on('connect_error', err => {
    if (err.message === 'no-auth') cerrarSesion();
  });
  socket.on('miPerfil', p => { miPerfil = p; pintarPerfil(); });
  socket.on('directorio', d => {
    directorio = d;
    pintarPerfil(); repintarHistorial(); pintarFeed(); pintarAmigos();
    if (vistaPersonaActual) pintarPerfilPersona();
  });
  socket.on('historial', lista => { historial = lista; repintarHistorial(); });
  socket.on('mensaje', m => {
    historial.push(m); pintarMensaje(m);
    if (!$('#vistaChat').classList.contains('activa')) subirGlobo('#globoChat');
    else if (document.hidden) notifLocal(m);
  });
  socket.on('mensajeBorrado', id => {
    historial = historial.filter(m => m.id !== id);
    const el = $('#zonaMensajes').querySelector(`[data-id="${id}"]`);
    if (el) el.remove();
  });
  socket.on('chatVaciado', nombre => {
    historial = []; repintarHistorial();
    pintarAviso(`🗑️ ${nombre} vació el chat`);
  });
  socket.on('aviso', pintarAviso);
  socket.on('enLinea', ids => {
    enLinea = ids;
    const nombres = ids.map(id => persona(id).nombre);
    $('#estadoLinea').textContent = nombres.length
      ? `En línea (${nombres.length}): ` + nombres.join(', ')
      : 'Sin conexión…';
    pintarAmigos();
  });
  socket.on('disconnect', () => $('#estadoLinea').textContent = 'Reconectando…');

  let quienEscribe = new Set();
  socket.on('escribiendo', ({ nombre, activo }) => {
    activo ? quienEscribe.add(nombre) : quienEscribe.delete(nombre);
    $('#escribiendo').textContent = quienEscribe.size
      ? [...quienEscribe].join(', ') + (quienEscribe.size === 1 ? ' está escribiendo…' : ' están escribiendo…')
      : '';
  });

  socket.on('feed', lista => { feed = lista; pintarFeed(); });
  socket.on('nuevaPublicacion', p => { feed.unshift(p); pintarFeed(); });
  socket.on('publicacionActualizada', p => {
    const i = feed.findIndex(x => x.id === p.id);
    if (i !== -1) feed[i] = p;
    pintarFeed();
  });
  socket.on('publicacionBorrada', id => { feed = feed.filter(p => p.id !== id); pintarFeed(); });

  socket.on('amistades', a => {
    amistades = a; pintarAmigos();
    if (vistaPersonaActual) pintarPerfilPersona();
    const total = a.solicitudes.length + noLeidosPriv.size;
    total ? subirGlobo('#globoAmigos', total) : bajarGlobo('#globoAmigos');
  });
  socket.on('avisoAmistad', mostrarAvisoFlotante);

  registrarEventosLlamada();
  registrarEventosPrivados();
  prepararPush();
}
if (token) iniciarApp();

/* ═══════════ Navegación entre vistas ═══════════ */
/* ═══════════ Navegación entre vistas + botón ATRÁS del celular ═══════════ */
const PILA = ['vistaChat'];   // historial interno de secciones visitadas

function irAVista(id, registrar = true){
  document.querySelectorAll('nav button').forEach(x => x.classList.toggle('activa', x.dataset.vista === id));
  document.querySelectorAll('.vista').forEach(v => v.classList.toggle('activa', v.id === id));
  if (id === 'vistaChat') {
    bajarGlobo('#globoChat');
    const z = $('#zonaMensajes'); z.scrollTop = z.scrollHeight;
  }
  if (registrar && PILA[PILA.length - 1] !== id) {
    PILA.push(id);
    escudo();
  }
}
document.querySelectorAll('nav button').forEach(b => {
  b.onclick = () => irAVista(b.dataset.vista);
});

// "Escudo": una entrada extra en el historial del navegador que el botón
// atrás consume primero, para que nunca cierre la app de golpe.
function escudo(){ history.pushState({ tribu: true }, ''); }
history.replaceState({ tribu: 'base' }, '');
escudo();

// Cierra la capa que esté abierta encima (llamada, visor, menú, panel).
// Devuelve true si cerró algo.
function cerrarCapaAbierta(){
  if (pantallaLlamada().classList.contains('abierta')) {
    enLlamadaCon ? colgar() : limpiarLlamada();
    return true;
  }
  if ($('#visor').classList.contains('abierto')) { $('#visor').classList.remove('abierto'); return true; }
  if ($('#menuMsj').classList.contains('abierto')) { cerrarMenu(); return true; }
  if ($('#panelExtra').classList.contains('abierto')) { $('#panelExtra').classList.remove('abierto'); return true; }
  if ($('#previaImagen').classList.contains('abierto')) { quitarImagen(); return true; }
  if ($('#previaImagenPriv').classList.contains('abierto')) { $('#btnQuitarImagenPriv').click(); return true; }
  return false;
}

let avisoSalida = 0;
window.addEventListener('popstate', () => {
  // Si aún no inició sesión, no interceptamos nada
  if ($('#pantallaAcceso').style.display !== 'none') return;

  // 1) Primero se cierra lo que esté abierto encima
  if (cerrarCapaAbierta()) { escudo(); return; }

  // 2) Si hay secciones anteriores, regresa a la anterior (NO sale de la app)
  if (PILA.length > 1) {
    PILA.pop();
    irAVista(PILA[PILA.length - 1], false);
    escudo();
    return;
  }

  // 3) Ya está en la sección inicial: pide confirmar antes de salir
  if (Date.now() - avisoSalida < 2000) { history.back(); return; }
  avisoSalida = Date.now();
  mostrarAvisoFlotante('Presiona atrás otra vez para salir');
  escudo();
});
function subirGlobo(sel, n){
  const g = $(sel);
  g.textContent = n || (parseInt(g.textContent || '0') + 1);
  g.classList.add('visible');
}
function bajarGlobo(sel){ const g = $(sel); g.textContent = ''; g.classList.remove('visible'); }

function mostrarAvisoFlotante(texto){
  const a = $('#avisoAmistad');
  a.textContent = texto; a.style.display = 'block';
  clearTimeout(a._t);
  a._t = setTimeout(() => a.style.display = 'none', 2500);
}

/* ═══════════ Utilidades de imagen ═══════════ */
function leerImagen(archivo, maxLado, calidad){
  return new Promise((resolver, rechazar) => {
    const esGif = archivo.type === 'image/gif';
    const lector = new FileReader();
    lector.onerror = rechazar;
    lector.onload = () => {
      if (esGif) return resolver(lector.result); // GIF: sin comprimir para conservar animación
      const img = new Image();
      img.onload = () => {
        let { width: w, height: h } = img;
        if (w > maxLado || h > maxLado) {
          const esc = maxLado / Math.max(w, h);
          w = Math.round(w * esc); h = Math.round(h * esc);
        }
        const c = document.createElement('canvas');
        c.width = w; c.height = h;
        c.getContext('2d').drawImage(img, 0, 0, w, h);
        resolver(c.toDataURL('image/jpeg', calidad));
      };
      img.src = lector.result;
    };
    lector.readAsDataURL(archivo);
  });
}

/* ═══════════ CHAT ═══════════ */
const zona = $('#zonaMensajes');
const entrada = $('#entrada');

let imagenPendiente = null;

const REGEX_URL = /https?:\/\/[^\s<>"']+/g;
function plataformaDe(url){
  try {
    const h = new URL(url).hostname.replace('www.','');
    if (h.includes('tiktok.com')) return 'TikTok';
    if (h.includes('facebook.com') || h === 'fb.watch' || h.includes('fb.com')) return 'Facebook';
    if (h.includes('youtube.com') || h === 'youtu.be') return 'YouTube';
    if (h.includes('instagram.com')) return 'Instagram';
    if (h.includes('x.com') || h.includes('twitter.com')) return 'X';
  } catch(e){}
  return null;
}
function construirCuerpo(contenedor, texto){
  let ultimo = 0; const chips = [];
  for (const m of texto.matchAll(REGEX_URL)) {
    contenedor.appendChild(document.createTextNode(texto.slice(ultimo, m.index)));
    const url = m[0];
    const a = document.createElement('a');
    a.href = url; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.textContent = url;
    contenedor.appendChild(a);
    ultimo = m.index + url.length;
    const plat = plataformaDe(url);
    if (plat) chips.push({ url, plat });
  }
  contenedor.appendChild(document.createTextNode(texto.slice(ultimo)));
  for (const { url, plat } of chips) {
    const chip = document.createElement('a');
    chip.className = 'chipVideo';
    chip.href = url; chip.target = '_blank'; chip.rel = 'noopener noreferrer';
    chip.textContent = `▶ Ver en ${plat}`;
    contenedor.appendChild(document.createElement('br'));
    contenedor.appendChild(chip);
  }
}
function etiquetaFecha(iso){
  const f = new Date(iso), hoy = new Date();
  const ayer = new Date(); ayer.setDate(hoy.getDate() - 1);
  const igual = (a,b) => a.toDateString() === b.toDateString();
  if (igual(f, hoy)) return 'Hoy';
  if (igual(f, ayer)) return 'Ayer';
  return f.toLocaleDateString('es-MX', { day:'numeric', month:'long', year:'numeric' });
}
// cont = contenedor donde se pinta (chat global o chat privado)
function pintarMensaje(m, bajar = true, cont = zona){
  const fecha = etiquetaFecha(m.hora);
  if (fecha !== cont._ultimaFecha) {
    cont._ultimaFecha = fecha;
    const sep = document.createElement('div');
    sep.className = 'separadorFecha'; sep.textContent = fecha;
    cont.appendChild(sep);
  }
  const esMio = miPerfil && m.autorId === miPerfil.id;
  const fila = document.createElement('div');
  fila.className = 'filaMsj ' + (esMio ? 'mia' : 'otra');
  fila.dataset.id = m.id;
  if (esMio) fila.dataset.mio = '1';

  if (!esMio) {
    const av = document.createElement('div');
    ponerAvatar(av, persona(m.autorId), 'chico');
    av.classList.add('clicable');
    av.onclick = () => abrirPerfilDe(m.autorId);
    fila.appendChild(av);
  }
  const div = document.createElement('div');
  div.className = 'msj' + (m.sticker ? ' esSticker' : '');
  const nom = document.createElement('div');
  nom.className = 'nombre'; nom.textContent = persona(m.autorId).nombre || m.nombre;
  if (!esMio) { nom.classList.add('clicable'); nom.onclick = () => abrirPerfilDe(m.autorId); }
  div.appendChild(nom);
  if (m.sticker) {
    const st = document.createElement('div');
    st.className = 'cuerpoSticker'; st.textContent = m.sticker;
    div.appendChild(st);
  }
  if (m.imagen) {
    const img = document.createElement('img');
    img.src = m.imagen; img.alt = 'Imagen';
    img.onclick = () => abrirVisor(m.imagen);
    div.appendChild(img);
  }
  if (m.texto) {
    const cuerpo = document.createElement('div');
    construirCuerpo(cuerpo, m.texto);
    div.appendChild(cuerpo);
  }
  const hora = document.createElement('div');
  hora.className = 'hora';
  hora.textContent = new Date(m.hora).toLocaleTimeString('es-MX', { hour:'2-digit', minute:'2-digit' });
  div.appendChild(hora);
  fila.appendChild(div);
  cont.appendChild(fila);
  if (bajar) cont.scrollTop = cont.scrollHeight;
}
function repintarHistorial(){
  zona.innerHTML = ''; zona._ultimaFecha = '';
  historial.forEach(m => pintarMensaje(m, false));
  zona.scrollTop = zona.scrollHeight;
}
function pintarAviso(texto){
  const d = document.createElement('div');
  d.className = 'aviso'; d.textContent = texto;
  zona.appendChild(d); zona.scrollTop = zona.scrollHeight;
}
function abrirVisor(src){ $('#imgVisor').src = src; $('#visor').classList.add('abierto'); }
$('#visor').onclick = () => $('#visor').classList.remove('abierto');

function enviar(){
  const texto = entrada.value.trim();
  if (!texto && !imagenPendiente) return;
  socket.emit('mensaje', { texto, imagen: imagenPendiente });
  entrada.value = ''; entrada.style.height = 'auto';
  quitarImagen();
  socket.emit('escribiendo', false);
  entrada.focus();
}
$('#btnEnviar').onclick = enviar;
entrada.addEventListener('keydown', e => {
  if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); enviar(); }
});
entrada.addEventListener('input', () => {
  entrada.style.height = 'auto';
  entrada.style.height = Math.min(entrada.scrollHeight, 110) + 'px';
  avisarEscribiendo();
});
let temporizadorEscritura = null;
function avisarEscribiendo(){
  if (!socket) return;
  socket.emit('escribiendo', true);
  clearTimeout(temporizadorEscritura);
  temporizadorEscritura = setTimeout(() => socket.emit('escribiendo', false), 1500);
}

// Emojis y stickers
const EMOJIS = ['💜','💙','😍','🥰','😘','❤️','💕','💖','😂','🤣','😊','😁','😉','😎','🤗','😴','🥺','😢','😭','😅','🙈','🙊','😇','🤭','😋','🤤','😜','🤪','👍','👎','👏','🙌','🤝','💪','🙏','✌️','🤞','👀','🔥','⭐','✨','🌙','🌸','🌷','🌻','🍀','🎉','🎊','🎁','🎂','🍕','🌮','🍫','☕','🧋','🍦','🐶','🐱','🦋','💻','📱','🎧','🎮','📚','✏️','💤','⏰','📍','🚗','🏠','💡','❓','❗','✅','❌','💯','🫶','🤍','😐','😏'];
const STICKERS = ['💜','😻','🥹','🤩','🥳','😤','🥶','🤯','😱','🫠','🤡','👻','💀','🙃','🥴','🤠','😈','🤖','👽','🦄','🐼','🐣','🐧','🍓','🌈','⚡','🔥','🎯','🏆','💌','💐','🎀','🫰','🫶','🌟','🍿','🧸','🎈','🌺','💫'];
const rejE = $('#rejillaEmojis'), rejS = $('#rejillaStickers');
for (const e of EMOJIS) {
  const b = document.createElement('button');
  b.type = 'button'; b.textContent = e;
  b.onclick = () => { entrada.value += e; entrada.focus(); avisarEscribiendo(); };
  rejE.appendChild(b);
}
for (const s of STICKERS) {
  const b = document.createElement('button');
  b.type = 'button'; b.textContent = s;
  b.onclick = () => { socket.emit('mensaje', { sticker: s }); $('#panelExtra').classList.remove('abierto'); };
  rejS.appendChild(b);
}
$('#pesEmojis').onclick = () => cambiarPestana(true);
$('#pesStickers').onclick = () => cambiarPestana(false);
function cambiarPestana(emojis){
  $('#pesEmojis').classList.toggle('activa', emojis);
  $('#pesStickers').classList.toggle('activa', !emojis);
  rejE.style.display = emojis ? 'grid' : 'none';
  rejS.style.display = emojis ? 'none' : 'grid';
}
$('#btnEmoji').onclick = () => $('#panelExtra').classList.toggle('abierto');

// Imagen/GIF del chat
$('#btnImagen').onclick = () => $('#archivoImagen').click();
$('#archivoImagen').addEventListener('change', async e => {
  const archivo = e.target.files[0]; e.target.value = '';
  if (!archivo) return;
  if (archivo.type === 'image/gif' && archivo.size > 4.5e6)
    return alert('El GIF es muy pesado (máx. 4.5 MB) 💜');
  imagenPendiente = await leerImagen(archivo, 900, .75);
  $('#imgPrevia').src = imagenPendiente;
  $('#txtPrevia').textContent = archivo.type === 'image/gif'
    ? 'GIF animado listo · presiona enviar' : 'Imagen lista · presiona enviar';
  $('#previaImagen').classList.add('abierto');
});
function quitarImagen(){ imagenPendiente = null; $('#previaImagen').classList.remove('abierto'); }
$('#btnQuitarImagen').onclick = quitarImagen;

// Borrar mensaje propio (mantener presionado / clic derecho)
const menuMsj = $('#menuMsj');
let idSeleccionado = null, timerPress = null, seMovio = false;
function abrirMenu(x, y, id){
  idSeleccionado = id;
  menuMsj.classList.add('abierto');
  menuMsj.style.left = Math.min(x, innerWidth - 200) + 'px';
  menuMsj.style.top  = Math.min(y, innerHeight - 60) + 'px';
  if (navigator.vibrate) navigator.vibrate(30);
}
function cerrarMenu(){ menuMsj.classList.remove('abierto'); idSeleccionado = null; }
// Se activa igual en el chat global y en los privados
let menuOrigen = 'global';
function activarBorradoLargo(cont, origen){
  cont.addEventListener('touchstart', e => {
    const b = e.target.closest('.filaMsj[data-mio]');
    if (!b) return;
    seMovio = false;
    timerPress = setTimeout(() => {
      if (!seMovio) { menuOrigen = origen; abrirMenu(e.touches[0].clientX, e.touches[0].clientY, b.dataset.id); }
    }, 550);
  }, { passive:true });
  cont.addEventListener('touchmove', () => { seMovio = true; clearTimeout(timerPress); }, { passive:true });
  cont.addEventListener('touchend', () => clearTimeout(timerPress));
  cont.addEventListener('contextmenu', e => {
    const b = e.target.closest('.filaMsj[data-mio]');
    if (!b) return;
    e.preventDefault();
    menuOrigen = origen;
    abrirMenu(e.clientX, e.clientY, b.dataset.id);
  });
}
activarBorradoLargo(zona, 'global');
document.addEventListener('click', e => { if (!menuMsj.contains(e.target)) cerrarMenu(); });
$('#btnBorrarMsj').onclick = () => {
  if (idSeleccionado && confirm('¿Eliminar este mensaje para todos?')) {
    if (menuOrigen === 'privado' && privadoActual)
      socket.emit('borrarMensajePrivado', { otroId: privadoActual, id: idSeleccionado });
    else
      socket.emit('borrarMensaje', idSeleccionado);
  }
  cerrarMenu();
};
$('#btnVaciar').onclick = () => {
  if (confirm('Esto borrará TODOS los mensajes para todos. ¿Continuar?'))
    socket.emit('borrarTodo');
};

/* ═══════════ PUBLICACIONES ═══════════ */
let imagenPost = null;
$('#btnFotoPost').onclick = () => $('#archivoPost').click();
$('#archivoPost').addEventListener('change', async e => {
  const archivo = e.target.files[0]; e.target.value = '';
  if (!archivo) return;
  if (archivo.type === 'image/gif' && archivo.size > 4.5e6)
    return alert('El GIF es muy pesado (máx. 4.5 MB) 💜');
  imagenPost = await leerImagen(archivo, 1000, .78);
  $('#imgPost').src = imagenPost;
  $('#previaPost').classList.add('abierto');
});
$('#quitarPost').onclick = () => { imagenPost = null; $('#previaPost').classList.remove('abierto'); };
$('#btnPublicar').onclick = () => {
  const texto = $('#textoPost').value.trim();
  if (!texto && !imagenPost) return;
  socket.emit('publicar', { texto, imagen: imagenPost });
  $('#textoPost').value = '';
  imagenPost = null; $('#previaPost').classList.remove('abierto');
};

const comentariosAbiertos = new Set();
function pintarFeed(){
  const cont = $('#listaPosts');
  cont.innerHTML = '';
  ponerAvatar($('#avatarComp'), miPerfil);
  if (!feed.length) {
    cont.innerHTML = '<div class="vacio">Aún no hay publicaciones.<br>¡Comparte la primera! 💜</div>';
    return;
  }
  for (const p of feed) cont.appendChild(tarjetaPost(p));
  if (vistaPersonaActual) pintarPubsPersona();
}

// Construye la tarjeta de UNA publicación (se usa en el muro y en los perfiles)
function tarjetaPost(p){
  {
    const autor = persona(p.autorId);
    const card = document.createElement('div');
    card.className = 'post';

    const cab = document.createElement('div');
    cab.className = 'cabecera';
    const av = document.createElement('div');
    ponerAvatar(av, autor);
    av.classList.add('clicable');
    av.onclick = () => abrirPerfilDe(p.autorId);
    cab.appendChild(av);
    const quien = document.createElement('div');
    quien.className = 'quien clicable';
    quien.onclick = () => abrirPerfilDe(p.autorId);
    const b = document.createElement('b'); b.textContent = autor.nombre;
    const s = document.createElement('small');
    s.textContent = '@' + autor.usuario + ' · ' +
      new Date(p.hora).toLocaleString('es-MX', { day:'numeric', month:'short', hour:'2-digit', minute:'2-digit' });
    quien.append(b, s);
    cab.appendChild(quien);
    if (miPerfil && p.autorId === miPerfil.id) {
      const del = document.createElement('button');
      del.className = 'btnBorrarPost'; del.type = 'button'; del.textContent = '🗑️';
      del.onclick = () => { if (confirm('¿Borrar esta publicación?')) socket.emit('borrarPublicacion', p.id); };
      cab.appendChild(del);
    }
    card.appendChild(cab);

    if (p.texto) {
      const cuerpo = document.createElement('div');
      cuerpo.className = 'cuerpoPost';
      construirCuerpo(cuerpo, p.texto);
      card.appendChild(cuerpo);
    }
    if (p.imagen) {
      const img = document.createElement('img');
      img.className = 'fotoPost'; img.src = p.imagen; img.alt = 'Publicación';
      img.onclick = () => abrirVisor(p.imagen);
      card.appendChild(img);
    }

    const acciones = document.createElement('div');
    acciones.className = 'accionesPost';
    const yoDiLike = miPerfil && p.likes.includes(miPerfil.id);
    const btnLike = document.createElement('button');
    btnLike.type = 'button';
    btnLike.className = yoDiLike ? 'activo' : '';
    btnLike.textContent = `${yoDiLike ? '💜' : '🤍'} Me gusta (${p.likes.length})`;
    btnLike.onclick = () => socket.emit('meGusta', p.id);
    const btnCom = document.createElement('button');
    btnCom.type = 'button';
    btnCom.textContent = `💬 Comentar (${p.comentarios.length})`;
    btnCom.onclick = () => {
      comentariosAbiertos.has(p.id) ? comentariosAbiertos.delete(p.id) : comentariosAbiertos.add(p.id);
      pintarFeed();
    };
    acciones.append(btnLike, btnCom);
    card.appendChild(acciones);

    const zonaCom = document.createElement('div');
    zonaCom.className = 'comentarios' + (comentariosAbiertos.has(p.id) ? ' abierto' : '');
    for (const c of p.comentarios) {
      const quienC = persona(c.autorId);
      const fila = document.createElement('div');
      fila.className = 'comentario';
      const avC = document.createElement('div');
      ponerAvatar(avC, quienC, 'chico');
      const burb = document.createElement('div');
      burb.className = 'burbujaCom';
      const bn = document.createElement('b'); bn.textContent = quienC.nombre;
      burb.appendChild(bn);
      burb.appendChild(document.createTextNode(c.texto));
      fila.append(avC, burb);
      zonaCom.appendChild(fila);
    }
    const filaCom = document.createElement('div');
    filaCom.className = 'filaComentar';
    const inp = document.createElement('input');
    inp.type = 'text'; inp.placeholder = 'Escribe un comentario…'; inp.maxLength = 500;
    const btnEnv = document.createElement('button');
    btnEnv.type = 'button'; btnEnv.textContent = '➤';
    const mandar = () => {
      const t = inp.value.trim();
      if (!t) return;
      comentariosAbiertos.add(p.id);
      socket.emit('comentar', { postId: p.id, texto: t });
      inp.value = '';
    };
    btnEnv.onclick = mandar;
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') mandar(); });
    filaCom.append(inp, btnEnv);
    zonaCom.appendChild(filaCom);
    card.appendChild(zonaCom);

    return card;
  }
}

/* ═══════════ AMIGOS ═══════════ */
let timerBusqueda = null;
$('#buscarPersona').addEventListener('input', e => {
  clearTimeout(timerBusqueda);
  const texto = e.target.value.trim();
  if (!texto) { $('#resultadosBusqueda').innerHTML = ''; return; }
  timerBusqueda = setTimeout(() => {
    socket.emit('buscarUsuarios', texto, resultados => {
      const cont = $('#resultadosBusqueda');
      cont.innerHTML = '';
      if (!resultados.length) {
        cont.innerHTML = '<div class="vacio">No se encontró a nadie con ese nombre</div>';
        return;
      }
      for (const p of resultados) cont.appendChild(tarjetaPersona(p, 'busqueda'));
    });
  }, 350);
});

function tarjetaPersona(p, tipo){
  const card = document.createElement('div');
  card.className = 'tarjetaPersona';
  const av = document.createElement('div');
  ponerAvatar(av, p);
  const quien = document.createElement('div');
  quien.className = 'quien';
  const b = document.createElement('b'); b.textContent = p.nombre;
  const s = document.createElement('small'); s.textContent = '@' + p.usuario;
  quien.append(b, s);
  card.append(av, quien);
  // Tocar el avatar o el nombre abre el perfil de esa persona
  av.classList.add('clicable'); quien.classList.add('clicable');
  av.onclick = quien.onclick = () => abrirPerfilDe(p.id);

  if (tipo === 'amigo' && enLinea.includes(p.id)) {
    const punto = document.createElement('div');
    punto.className = 'puntoLinea'; punto.title = 'En línea';
    card.appendChild(punto);
    const btnMsj = document.createElement('button');
    btnMsj.className = 'btnLlamar'; btnMsj.type = 'button';
    btnMsj.textContent = '💬'; btnMsj.title = 'Mensaje privado';
    btnMsj.onclick = () => abrirPrivado(p.id);
    card.appendChild(btnMsj);
    // Llamada de voz y videollamada (solo si está en línea)
    const btnVoz = document.createElement('button');
    btnVoz.className = 'btnLlamar'; btnVoz.type = 'button';
    btnVoz.textContent = '📞'; btnVoz.title = 'Llamar';
    btnVoz.onclick = () => iniciarLlamada(p.id, false);
    const btnVideo = document.createElement('button');
    btnVideo.className = 'btnLlamar'; btnVideo.type = 'button';
    btnVideo.textContent = '📹'; btnVideo.title = 'Videollamada';
    btnVideo.onclick = () => iniciarLlamada(p.id, true);
    card.append(btnVoz, btnVideo);
  }
  if (tipo === 'amigo' && !enLinea.includes(p.id)) {
    const btnMsj = document.createElement('button');
    btnMsj.className = 'btnLlamar'; btnMsj.type = 'button';
    btnMsj.textContent = '💬'; btnMsj.title = 'Mensaje privado';
    btnMsj.onclick = () => abrirPrivado(p.id);
    card.appendChild(btnMsj);
  }
  if (tipo === 'busqueda') {
    if (amistades.amigos.includes(p.id)) {
      const et = document.createElement('button');
      et.className = 'btnMini suave'; et.type = 'button'; et.textContent = '✓ Amigos';
      card.appendChild(et);
    } else if ((amistades.enviadas || []).includes(p.id)) {
      const et = document.createElement('button');
      et.className = 'btnMini suave'; et.type = 'button'; et.textContent = '⏳ Pendiente'; et.disabled = true;
      card.appendChild(et);
    } else {
      const btn = document.createElement('button');
      btn.className = 'btnMini primario'; btn.type = 'button'; btn.textContent = '➕ Agregar';
      btn.onclick = () => { socket.emit('solicitudAmistad', p.id); btn.textContent = 'Enviada ✓'; btn.disabled = true; };
      card.appendChild(btn);
    }
  }
  if (tipo === 'solicitud') {
    const si = document.createElement('button');
    si.className = 'btnMini primario'; si.type = 'button'; si.textContent = '✓ Aceptar';
    si.onclick = () => socket.emit('responderSolicitud', { deId: p.id, aceptar: true });
    const no = document.createElement('button');
    no.className = 'btnMini peligro'; no.type = 'button'; no.textContent = '✕';
    no.onclick = () => socket.emit('responderSolicitud', { deId: p.id, aceptar: false });
    card.append(si, no);
  }
  return card;
}

function pintarPersonasTribu(){
  const cont = $('#listaPersonas');
  if (!miPerfil) return;
  const todos = Object.values(directorio).filter(p => p.id !== miPerfil.id);
  $('#totalPersonas').textContent = todos.length;
  cont.innerHTML = '';
  if (!todos.length) {
    cont.innerHTML = '<div class="vacio">Todavía nadie más se ha registrado.<br>¡Invita a tu gente a crear su cuenta! 💜</div>';
    return;
  }
  // Primero los que aún no son amigos, luego los amigos
  todos.sort((a, b) => amistades.amigos.includes(a.id) - amistades.amigos.includes(b.id));
  for (const p of todos) cont.appendChild(tarjetaPersona(p, 'busqueda'));
}

function pintarAmigos(){
  pintarPersonasTribu();
  const sec = $('#secSolicitudes');
  const listaSol = $('#listaSolicitudes');
  listaSol.innerHTML = '';
  if (amistades.solicitudes.length) {
    sec.style.display = 'block';
    for (const id of amistades.solicitudes) listaSol.appendChild(tarjetaPersona(persona(id), 'solicitud'));
  } else sec.style.display = 'none';

  const listaAm = $('#listaAmigos');
  listaAm.innerHTML = '';
  if (!amistades.amigos.length) {
    listaAm.innerHTML = '<div class="vacio">Aún no tienes amigos agregados.<br>¡Busca a alguien arriba! 💜</div>';
    return;
  }
  for (const id of amistades.amigos) listaAm.appendChild(tarjetaPersona(persona(id), 'amigo'));
}

/* ═══════════ PERFIL ═══════════ */
function pintarPerfil(){
  if (!miPerfil) return;
  const p = directorio[miPerfil.id] || miPerfil;
  ponerAvatar($('#avatarPerfil'), p, 'grande');
  ponerAvatar($('#avatarComp'), p);
  $('#perfilNombre').textContent = p.nombre;
  $('#perfilUsuario').textContent = '@' + p.usuario;
}
$('#btnCambiarFoto').onclick = () => $('#archivoFoto').click();
$('#archivoFoto').addEventListener('change', async e => {
  const archivo = e.target.files[0]; e.target.value = '';
  if (!archivo) return;
  const foto = await leerImagen(archivo, 300, .8); // avatar chico y ligero
  socket.emit('actualizarFoto', foto);
});
$('#btnAjustes').onclick = () => $('#navPerfil').click();

/* ═══════════ NOTIFICACIONES ═══════════ */
// Notificación local cuando la pestaña está en segundo plano
function notifLocal(m){
  if (Notification.permission !== 'granted') return;
  try {
    new Notification('💬 ' + (persona(m.autorId).nombre || m.nombre), {
      body: m.sticker || m.texto || '📷 Foto', icon: 'icon-192.png'
    });
  } catch(e){}
}
// Push real (funciona con la app cerrada; requiere HTTPS, p. ej. Render)
async function prepararPush(){
  const estado = $('#estadoPush');
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
    estado.textContent = 'No disponible en este navegador';
    $('#btnPush').style.display = 'none';
    return;
  }
  if (!window.isSecureContext) {
    estado.textContent = 'Solo con HTTPS (usa la URL de Render)';
    $('#btnPush').style.display = 'none';
    return;
  }
  try {
    const reg = await navigator.serviceWorker.register('sw.js');
    const sub = await reg.pushManager.getSubscription();
    if (sub && Notification.permission === 'granted') {
      socket.emit('suscribirPush', sub.toJSON());
      estado.textContent = 'Activadas ✓';
      $('#btnPush').style.display = 'none';
    } else {
      estado.textContent = 'Actívalas para enterarte de todo';
    }
  } catch(e){
    estado.textContent = 'No se pudieron preparar';
  }
}
$('#btnPush').onclick = async () => {
  try {
    const permiso = await Notification.requestPermission();
    if (permiso !== 'granted') return alert('Necesitas permitir las notificaciones en tu navegador 💜');
    const reg = await navigator.serviceWorker.ready;
    const { clave } = await (await fetch('/api/vapidPublicKey')).json();
    const sub = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64AUint8(clave)
    });
    socket.emit('suscribirPush', sub.toJSON());
    $('#estadoPush').textContent = 'Activadas ✓';
    $('#btnPush').style.display = 'none';
  } catch(e){
    alert('No se pudieron activar las notificaciones');
  }
};
function urlBase64AUint8(base64){
  const relleno = '='.repeat((4 - base64.length % 4) % 4);
  const b64 = (base64 + relleno).replace(/-/g, '+').replace(/_/g, '/');
  const crudo = atob(b64);
  return Uint8Array.from([...crudo].map(c => c.charCodeAt(0)));
}

/* ═══════════════════════════════════════════════════════════
   LLAMADAS WebRTC (P2P) — el audio y el video viajan DIRECTO
   entre los dos celulares; el servidor solo los presenta.
   ═══════════════════════════════════════════════════════════ */
let pc = null;              // RTCPeerConnection
let flujoLocal = null;      // cámara y micrófono propios
let enLlamadaCon = null;    // id de la otra persona
let llamadaConVideo = true;
let soyQuienLlama = false;
let iceEnCola = [];         // candidatos que llegan antes de tiempo
let iceServers = [{ urls: 'stun:stun.l.google.com:19302' }];

fetch('/api/ice').then(r => r.json())
  .then(d => { if (d.iceServers) iceServers = d.iceServers; })
  .catch(() => {});

const pantallaLlamada = () => $('#pantallaLlamada');
const hayWebRTC = () => !!(navigator.mediaDevices && window.RTCPeerConnection);

function mostrarLlamada(persona_, estado, entrante){
  ponerAvatar($('#avatarLlamada'), persona_, 'grande');
  $('#nombreLlamada').textContent = persona_.nombre;
  $('#estadoLlamada').textContent = estado;
  $('#controlesEntrante').classList.toggle('visible', !!entrante);
  document.querySelector('#pantallaLlamada .controlesLlamada:not(.entrante)').style.display = entrante ? 'none' : 'flex';
  pantallaLlamada().classList.add('abierta');
}
function cerrarPantallaLlamada(){
  pantallaLlamada().classList.remove('abierta');
  $('#videoRemoto').classList.remove('visible');
  $('#videoLocal').classList.remove('visible');
  $('.infoLlamada').classList.remove('oculta');
  $('#controlesEntrante').classList.remove('visible');
}

async function pedirMedios(video){
  try {
    return await navigator.mediaDevices.getUserMedia({
      audio: true,
      video: video ? { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } } : false
    });
  } catch (e) {
    alert('No se pudo usar tu cámara o micrófono. Revisa los permisos de la app 💜');
    return null;
  }
}

function crearConexion(otroId){
  const conexion = new RTCPeerConnection({ iceServers });

  conexion.onicecandidate = e => {
    if (e.candidate) socket.emit('senal', { aId: otroId, datos: { tipo: 'ice', ice: e.candidate } });
  };
  conexion.ontrack = e => {
    const remoto = $('#videoRemoto');
    if (remoto.srcObject !== e.streams[0]) remoto.srcObject = e.streams[0];
    if (llamadaConVideo) {
      remoto.classList.add('visible');
      $('.infoLlamada').classList.add('oculta');
    }
    $('#estadoLlamada').textContent = 'Conectado';
  };
  conexion.onconnectionstatechange = () => {
    const s = conexion.connectionState;
    if (s === 'connected') $('#estadoLlamada').textContent = 'Conectado';
    if (s === 'failed') {
      $('#estadoLlamada').textContent = 'No se pudo conectar';
      setTimeout(() => colgar(), 1500);
    }
  };
  if (flujoLocal) flujoLocal.getTracks().forEach(t => conexion.addTrack(t, flujoLocal));
  return conexion;
}

function mostrarMiVideo(){
  if (!flujoLocal || !llamadaConVideo) return;
  const local = $('#videoLocal');
  local.srcObject = flujoLocal;
  local.classList.add('visible');
}

// ---------- Iniciar una llamada ----------
async function iniciarLlamada(otroId, video){
  if (!hayWebRTC()) return alert('Este navegador no soporta llamadas 💜');
  if (!window.isSecureContext) return alert('Las llamadas necesitan HTTPS. Usa la URL de Render o la app instalada 💜');
  if (enLlamadaCon) return;
  llamadaConVideo = !!video;
  soyQuienLlama = true;
  enLlamadaCon = otroId;
  iceEnCola = [];
  flujoLocal = await pedirMedios(llamadaConVideo);
  if (!flujoLocal) { enLlamadaCon = null; return; }
  mostrarLlamada(persona(otroId), 'Llamando…', false);
  mostrarMiVideo();
  socket.emit('llamar', { aId: otroId, video: llamadaConVideo });
}

// ---------- Contestar ----------
async function contestar(){
  const otroId = enLlamadaCon;
  flujoLocal = await pedirMedios(llamadaConVideo);
  if (!flujoLocal) { rechazar(); return; }
  pc = crearConexion(otroId);
  mostrarLlamada(persona(otroId), 'Conectando…', false);
  mostrarMiVideo();
  socket.emit('respuestaLlamada', { aId: otroId, aceptar: true });
}
function rechazar(){
  if (enLlamadaCon) socket.emit('respuestaLlamada', { aId: enLlamadaCon, aceptar: false });
  limpiarLlamada();
}
function colgar(){
  if (enLlamadaCon) socket.emit('colgar', enLlamadaCon);
  limpiarLlamada();
}
function limpiarLlamada(){
  if (pc) { try { pc.close(); } catch(e){} pc = null; }
  if (flujoLocal) { flujoLocal.getTracks().forEach(t => t.stop()); flujoLocal = null; }
  $('#videoRemoto').srcObject = null;
  $('#videoLocal').srcObject = null;
  enLlamadaCon = null; soyQuienLlama = false; iceEnCola = [];
  $('#btnMic').classList.remove('apagado'); $('#btnMic').textContent = '🎤';
  $('#btnCam').classList.remove('apagado'); $('#btnCam').textContent = '📹';
  cerrarPantallaLlamada();
}

$('#btnColgar').onclick = colgar;
$('#btnRechazar').onclick = rechazar;
$('#btnContestar').onclick = contestar;
$('#btnMic').onclick = () => {
  if (!flujoLocal) return;
  const pista = flujoLocal.getAudioTracks()[0];
  if (!pista) return;
  pista.enabled = !pista.enabled;
  $('#btnMic').classList.toggle('apagado', !pista.enabled);
  $('#btnMic').textContent = pista.enabled ? '🎤' : '🔇';
};
$('#btnCam').onclick = () => {
  if (!flujoLocal) return;
  const pista = flujoLocal.getVideoTracks()[0];
  if (!pista) return;
  pista.enabled = !pista.enabled;
  $('#btnCam').classList.toggle('apagado', !pista.enabled);
  $('#btnCam').textContent = pista.enabled ? '📹' : '🚫';
  $('#videoLocal').classList.toggle('visible', pista.enabled);
};

// ---------- Eventos del servidor ----------
function registrarEventosLlamada(){
  socket.on('llamadaEntrante', ({ deId, nombre, video }) => {
    if (enLlamadaCon) { socket.emit('respuestaLlamada', { aId: deId, aceptar: false }); return; }
    enLlamadaCon = deId;
    llamadaConVideo = !!video;
    soyQuienLlama = false;
    iceEnCola = [];
    mostrarLlamada(persona(deId), video ? '📹 Videollamada entrante' : '📞 Llamada entrante', true);
    if (navigator.vibrate) navigator.vibrate([300, 200, 300, 200, 300]);
  });

  socket.on('respuestaLlamada', async ({ deId, aceptar }) => {
    if (!soyQuienLlama || deId !== enLlamadaCon) return;
    if (!aceptar) {
      $('#estadoLlamada').textContent = 'Llamada rechazada';
      setTimeout(limpiarLlamada, 1500);
      return;
    }
    // El otro aceptó: creo la oferta
    $('#estadoLlamada').textContent = 'Conectando…';
    pc = crearConexion(deId);
    const oferta = await pc.createOffer();
    await pc.setLocalDescription(oferta);
    socket.emit('senal', { aId: deId, datos: { tipo: 'oferta', sdp: pc.localDescription } });
  });

  socket.on('senal', async ({ deId, datos }) => {
    if (deId !== enLlamadaCon || !datos) return;
    try {
      if (datos.tipo === 'oferta') {
        if (!pc) pc = crearConexion(deId);
        await pc.setRemoteDescription(new RTCSessionDescription(datos.sdp));
        await vaciarColaIce();
        const respuesta = await pc.createAnswer();
        await pc.setLocalDescription(respuesta);
        socket.emit('senal', { aId: deId, datos: { tipo: 'respuesta', sdp: pc.localDescription } });
      } else if (datos.tipo === 'respuesta') {
        await pc.setRemoteDescription(new RTCSessionDescription(datos.sdp));
        await vaciarColaIce();
      } else if (datos.tipo === 'ice') {
        if (pc && pc.remoteDescription) await pc.addIceCandidate(new RTCIceCandidate(datos.ice));
        else iceEnCola.push(datos.ice);   // aún no hay descripción remota: se guarda
      }
    } catch (e) { console.log('Error de señal:', e); }
  });

  socket.on('colgar', () => {
    $('#estadoLlamada').textContent = 'Llamada finalizada';
    setTimeout(limpiarLlamada, 900);
  });

  socket.on('llamadaError', msg => {
    $('#estadoLlamada').textContent = msg;
    setTimeout(limpiarLlamada, 1800);
  });
}
async function vaciarColaIce(){
  for (const ice of iceEnCola) {
    try { await pc.addIceCandidate(new RTCIceCandidate(ice)); } catch(e){}
  }
  iceEnCola = [];
}

/* ═══════════════════════════════════════════════════════════
   v13 — PERFIL DE OTRA PERSONA
   ═══════════════════════════════════════════════════════════ */
let vistaPersonaActual = null;   // id de la persona que estoy viendo

function abrirPerfilDe(id){
  if (!id) return;
  if (miPerfil && id === miPerfil.id) return irAVista('vistaPerfil');  // el mío ya existe
  vistaPersonaActual = id;
  pintarPerfilPersona();
  irAVista('vistaPersona');
}
$('#atrasPersona').onclick = () => history.back();

function pintarPerfilPersona(){
  const id = vistaPersonaActual; if (!id) return;
  const p = persona(id);
  ponerAvatar($('#avatarPersona'), p, 'grande');
  $('#personaNombre').textContent = p.nombre;
  $('#personaUsuario').textContent = '@' + p.usuario;
  $('#tituloPersona').textContent = p.nombre;

  // Botones según la relación
  const acc = $('#accionesPersona');
  acc.innerHTML = '';
  const esAmigo = amistades.amigos.includes(id);
  const pendiente = (amistades.enviadas || []).includes(id);

  if (esAmigo) {
    const msj = document.createElement('button');
    msj.className = 'principal'; msj.type = 'button'; msj.textContent = '💬 Mensaje';
    msj.onclick = () => abrirPrivado(id);
    acc.appendChild(msj);
    if (enLinea.includes(id)) {
      const voz = document.createElement('button');
      voz.type = 'button'; voz.textContent = '📞 Llamar';
      voz.onclick = () => iniciarLlamada(id, false);
      const vid = document.createElement('button');
      vid.type = 'button'; vid.textContent = '📹 Video';
      vid.onclick = () => iniciarLlamada(id, true);
      acc.append(voz, vid);
    }
  } else if (pendiente) {
    const et = document.createElement('button');
    et.type = 'button'; et.textContent = '⏳ Solicitud enviada'; et.disabled = true;
    acc.appendChild(et);
  } else {
    const add = document.createElement('button');
    add.className = 'principal'; add.type = 'button'; add.textContent = '➕ Agregar amigo';
    add.onclick = () => { socket.emit('solicitudAmistad', id); add.textContent = 'Enviada ✓'; add.disabled = true; };
    acc.appendChild(add);
  }
  pintarPubsPersona();
}

function pintarPubsPersona(){
  const id = vistaPersonaActual; if (!id) return;
  const suyas = feed.filter(p => p.autorId === id);
  // Publicaciones
  const cont = $('#pubsPersona');
  cont.innerHTML = '';
  if (!suyas.length) cont.innerHTML = '<div class="vacio">Todavía no ha publicado nada 💜</div>';
  else for (const p of suyas) cont.appendChild(tarjetaPost(p));
  // Fotos
  const gal = $('#fotosPersona');
  gal.innerHTML = '';
  const fotos = suyas.filter(p => p.imagen);
  if (!fotos.length) {
    gal.innerHTML = '<div class="vacio" style="grid-column:1/-1">Aún no ha compartido fotos 💜</div>';
  } else {
    for (const p of fotos) {
      const img = document.createElement('img');
      img.src = p.imagen; img.alt = 'Foto';
      img.onclick = () => abrirVisor(p.imagen);
      gal.appendChild(img);
    }
  }
}
$('#pesPubs').onclick = () => cambiarPestanaPersona(true);
$('#pesFotos').onclick = () => cambiarPestanaPersona(false);
function cambiarPestanaPersona(pubs){
  $('#pesPubs').classList.toggle('activa', pubs);
  $('#pesFotos').classList.toggle('activa', !pubs);
  $('#pubsPersona').style.display = pubs ? 'flex' : 'none';
  $('#fotosPersona').style.display = pubs ? 'none' : 'grid';
}

/* ═══════════════════════════════════════════════════════════
   v13 — CHATS PRIVADOS (el chat global sigue igual)
   ═══════════════════════════════════════════════════════════ */
let privadoActual = null;        // con quién estoy chateando en privado
let imagenPrivada = null;
const noLeidosPriv = new Set();  // de quiénes tengo mensajes sin leer
const zonaPriv = () => $('#zonaPrivado');

function abrirPrivado(id){
  if (!id || !socket) return;
  privadoActual = id;
  noLeidosPriv.delete(id);
  actualizarGloboPrivados();
  const p = persona(id);
  ponerAvatar($('#avatarPrivado'), p, 'chico');
  $('#tituloPrivado').textContent = p.nombre;
  const z = zonaPriv();
  z.innerHTML = '<div class="vacio">Cargando…</div>';
  socket.emit('abrirPrivado', id, lista => {
    z.innerHTML = ''; z._ultimaFecha = '';
    if (!lista.length) {
      z.innerHTML = '<div class="vacio">Aquí empieza su conversación privada 💜</div>';
    } else {
      lista.forEach(m => pintarMensaje(m, false, z));
    }
    z.scrollTop = z.scrollHeight;
  });
  irAVista('vistaPrivado');
  setTimeout(() => $('#entradaPriv').focus(), 200);
}
$('#atrasPrivado').onclick = () => history.back();

function enviarPrivado(){
  const texto = $('#entradaPriv').value.trim();
  if ((!texto && !imagenPrivada) || !privadoActual) return;
  socket.emit('mensajePrivado', { paraId: privadoActual, texto, imagen: imagenPrivada });
  $('#entradaPriv').value = '';
  $('#entradaPriv').style.height = 'auto';
  imagenPrivada = null;
  $('#previaImagenPriv').classList.remove('abierto');
  $('#entradaPriv').focus();
}
$('#btnEnviarPriv').onclick = enviarPrivado;
$('#entradaPriv').addEventListener('keydown', e => {
  if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); enviarPrivado(); }
});
$('#entradaPriv').addEventListener('input', () => {
  const t = $('#entradaPriv');
  t.style.height = 'auto';
  t.style.height = Math.min(t.scrollHeight, 110) + 'px';
});
$('#btnImagenPriv').onclick = () => $('#archivoImagenPriv').click();
$('#archivoImagenPriv').addEventListener('change', async e => {
  const archivo = e.target.files[0]; e.target.value = '';
  if (!archivo) return;
  if (archivo.type === 'image/gif' && archivo.size > 4.5e6)
    return alert('El GIF es muy pesado (máx. 4.5 MB) 💜');
  imagenPrivada = await leerImagen(archivo, 900, .75);
  $('#imgPreviaPriv').src = imagenPrivada;
  $('#previaImagenPriv').classList.add('abierto');
});
$('#btnQuitarImagenPriv').onclick = () => {
  imagenPrivada = null;
  $('#previaImagenPriv').classList.remove('abierto');
};

function actualizarGloboPrivados(){
  noLeidosPriv.size ? subirGlobo('#globoAmigos', noLeidosPriv.size) : bajarGlobo('#globoAmigos');
}

// Eventos de chats privados y de nombre (se registran al iniciar la app)
function registrarEventosPrivados(){
  socket.on('mensajePrivado', m => {
    const otro = m.autorId === miPerfil.id ? m.paraId : m.autorId;
    if (privadoActual === otro && $('#vistaPrivado').classList.contains('activa')) {
      const z = zonaPriv();
      if (z.querySelector('.vacio')) { z.innerHTML = ''; z._ultimaFecha = ''; }
      pintarMensaje(m, true, z);
    } else if (m.autorId !== miPerfil.id) {
      noLeidosPriv.add(m.autorId);
      actualizarGloboPrivados();
      if (document.hidden) notifLocal(m);
    }
  });
  socket.on('mensajePrivadoBorrado', ({ id }) => {
    const el = zonaPriv().querySelector(`[data-id="${id}"]`);
    if (el) el.remove();
  });
}

/* ═══════════ Editar mi propio nombre ═══════════ */
$('#btnEditarNombre').onclick = () => {
  const actual = miPerfil ? miPerfil.nombre : '';
  const nuevo = prompt('¿Cómo quieres que te vean los demás?', actual);
  if (nuevo === null) return;                 // canceló
  const limpio = nuevo.trim();
  if (limpio.length < 2) return alert('El nombre debe tener al menos 2 letras 💜');
  socket.emit('actualizarNombre', limpio.slice(0, 25));
};

/* Mostrar en el perfil si los datos se guardan de forma permanente */
fetch('/api/estado').then(r => r.json()).then(d => {
  const el = $('#modoAlmacen');
  if (!el) return;
  el.textContent = d.permanente ? 'datos permanentes ✓' : '⚠️ datos temporales (falta MySQL)';
  el.style.color = d.permanente ? '#22C55E' : '#E5484D';
  el.style.fontWeight = '700';
}).catch(() => {});

/* ═══════════════════════════════════════════════════════════
   v14 — El chat privado ahora tiene todo lo del chat global:
   emojis, stickers y borrar mensajes con pulsación larga.
   ═══════════════════════════════════════════════════════════ */
(function montarPanelPrivado(){
  const rejEP = $('#rejillaEmojisPriv'), rejSP = $('#rejillaStickersPriv');
  for (const e of EMOJIS) {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = e;
    b.onclick = () => {
      const t = $('#entradaPriv');
      t.value += e; t.focus();
      t.dispatchEvent(new Event('input'));
    };
    rejEP.appendChild(b);
  }
  for (const st of STICKERS) {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = st;
    b.onclick = () => {
      if (!privadoActual) return;
      socket.emit('mensajePrivado', { paraId: privadoActual, sticker: st });
      $('#panelExtraPriv').classList.remove('abierto');
    };
    rejSP.appendChild(b);
  }
  $('#btnEmojiPriv').onclick = () => $('#panelExtraPriv').classList.toggle('abierto');
  $('#pesEmojisPriv').onclick = () => cambiarPestanaPriv(true);
  $('#pesStickersPriv').onclick = () => cambiarPestanaPriv(false);
  function cambiarPestanaPriv(emojis){
    $('#pesEmojisPriv').classList.toggle('activa', emojis);
    $('#pesStickersPriv').classList.toggle('activa', !emojis);
    rejEP.style.display = emojis ? 'grid' : 'none';
    rejSP.style.display = emojis ? 'none' : 'grid';
  }
  // Mantener presionado para borrar también en el privado
  activarBorradoLargo($('#zonaPrivado'), 'privado');
})();

// El botón atrás también cierra el panel de emojis del privado
const cerrarCapaBase = cerrarCapaAbierta;
cerrarCapaAbierta = function(){
  if ($('#panelExtraPriv').classList.contains('abierto')) {
    $('#panelExtraPriv').classList.remove('abierto');
    return true;
  }
  return cerrarCapaBase();
};

/* ═══════════ Animación de entrada ═══════════ */
(function quitarSplash(){
  const splash = $('#splash');
  if (!splash) return;
  const cerrar = () => {
    splash.classList.add('oculto');
    setTimeout(() => splash.remove(), 700);
  };
  // Se queda un momento para que se vea la animación y luego desaparece
  if (document.readyState === 'complete') setTimeout(cerrar, 1500);
  else window.addEventListener('load', () => setTimeout(cerrar, 1500));
  // Por si algo tarda de más, nunca se queda atorado
  setTimeout(cerrar, 4000);
})();


/* ═══════════ Paleta de temas desplegable ═══════════ */
function abrirPaleta(){
  $('#paletaTemas').classList.add('abierta');
  $('#btnAbrirTemas').classList.add('abierto');
  $('#btnAbrirTemas').setAttribute('aria-expanded', 'true');
}
function cerrarPaleta(){
  $('#paletaTemas').classList.remove('abierta');
  $('#btnAbrirTemas').classList.remove('abierto');
  $('#btnAbrirTemas').setAttribute('aria-expanded', 'false');
}
function alternarPaleta(){
  $('#paletaTemas').classList.contains('abierta') ? cerrarPaleta() : abrirPaleta();
}
$('#btnAbrirTemas').onclick = alternarPaleta;
// Tocar toda la fila también la abre (área más grande, más fácil en el celular)
$('#filaTema').onclick = e => { if (!e.target.closest('.selectorTema')) alternarPaleta(); };
$('#filaTema').style.cursor = 'pointer';

// El botón atrás cierra la paleta antes que cualquier otra cosa
const cerrarCapaPrevia = cerrarCapaAbierta;
cerrarCapaAbierta = function(){
  if ($('#paletaTemas').classList.contains('abierta')) { cerrarPaleta(); return true; }
  return cerrarCapaPrevia();
};
