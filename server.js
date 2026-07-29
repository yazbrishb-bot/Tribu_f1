// ============================================================
//  TRIBU 💜  —  Red social local  (v3)
//  Registro/Login · Chat · Publicaciones · Amigos · Push
//  Ejecutar:  node server.js
// ============================================================

const express = require('express');
const http = require('http');
const path = require('path');
const fs = require('fs');
const os = require('os');
const crypto = require('crypto');
const { Server } = require('socket.io');
const qrcode = require('qrcode-terminal');
const webpush = require('web-push');
let mysql = null;
try { mysql = require('mysql2/promise'); } catch (e) {}

const PORT = process.env.PORT || 3000;
const RUTA = n => path.join(__dirname, n);
const MAX_MENSAJES = 500;
const MAX_POSTS = 200;
const MAX_PRIVADOS = 300;   // mensajes guardados por cada chat privado

// ---------- Almacenamiento: MySQL (persistente) o archivos (local) ----------
// Si defines las variables de entorno DB_HOST, DB_USER, DB_PASS, DB_NAME
// (y opcional DB_PORT), todo se guarda en MySQL y SOBREVIVE a los reinicios
// de Render. Sin esas variables, se usan archivos JSON locales.
let pool = null;
let modoAlmacen = 'iniciando';
const arranque = Date.now();
const USAR_DB = !!(process.env.DB_HOST && mysql);
let errorDB = null;
if (process.env.DB_HOST && !mysql) {
  errorDB = "Están las variables DB_*, pero falta el paquete 'mysql2'. Revisa que package.json lo incluya y que Render haya corrido 'npm install'.";
}
if (!process.env.DB_HOST) {
  errorDB = 'No está definida la variable DB_HOST en el servidor.';
}

function cargarArchivo(nombre, defecto) {
  try {
    if (fs.existsSync(RUTA(nombre))) return JSON.parse(fs.readFileSync(RUTA(nombre), 'utf8'));
  } catch (e) { console.log(`⚠️  Error leyendo ${nombre}:`, e.message); }
  return defecto;
}

const temporizadores = {};
function guardar(clave, datos) {
  clearTimeout(temporizadores[clave]);
  temporizadores[clave] = setTimeout(() => {
    const json = JSON.stringify(datos);
    if (USAR_DB && pool) {
      pool.query(
        'INSERT INTO almacen (clave, datos) VALUES (?, ?) ON DUPLICATE KEY UPDATE datos = VALUES(datos)',
        [clave, json]
      ).catch(err => console.log(`⚠️  Error guardando ${clave} en MySQL:`, err.message));
    } else {
      fs.writeFile(RUTA(clave), json, err => {
        if (err) console.log(`⚠️  Error guardando ${clave}:`, err.message);
      });
    }
  }, 400);
}

let usuarios = [], mensajes = [], posts = [], sesiones = {}, vapid = null;
let privados = {};   // 'idA|idB' -> [mensajes de ese chat privado]

async function conectarMySQL() {
  const base = {
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT || 4000),
    user: process.env.DB_USER,
    password: process.env.DB_PASS,
    ssl: process.env.DB_SSL === 'off' ? undefined : { minVersion: 'TLSv1.2', rejectUnauthorized: true },
    connectionLimit: 4,
    enableKeepAlive: true
  };
  const nombreBase = process.env.DB_NAME || 'test';
  try {
    pool = mysql.createPool({ ...base, database: nombreBase });
    await pool.query('SELECT 1');
  } catch (err) {
    if (err.code === 'ER_BAD_DB_ERROR' || /unknown database/i.test(err.message || '')) {
      // La base no existe: se crea sola y se vuelve a conectar
      console.log(`ℹ️  La base "${nombreBase}" no existía, creándola…`);
      const temporal = await mysql.createConnection(base);
      await temporal.query(`CREATE DATABASE IF NOT EXISTS \`${nombreBase}\``);
      await temporal.end();
      pool = mysql.createPool({ ...base, database: nombreBase });
      await pool.query('SELECT 1');
    } else {
      throw err;
    }
  }
  await pool.query('CREATE TABLE IF NOT EXISTS almacen (clave VARCHAR(40) PRIMARY KEY, datos LONGTEXT)');
}

function explicarErrorDB(err) {
  const c = err.code || '';
  if (c === 'ER_ACCESS_DENIED_ERROR') return 'Usuario o contraseña incorrectos (revisa DB_USER y DB_PASS).';
  if (c === 'ENOTFOUND' || c === 'EAI_AGAIN') return 'No se encontró el servidor (revisa DB_HOST).';
  if (c === 'ETIMEDOUT' || c === 'ECONNREFUSED') return 'No se pudo conectar (revisa DB_HOST y DB_PORT, normalmente 4000).';
  if (/ssl|tls|certificate/i.test(err.message || '')) return 'Problema con el certificado seguro (TLS).';
  return err.message;
}

async function iniciarAlmacen() {
  if (USAR_DB) {
    try {
      await conectarMySQL();
      const [filas] = await pool.query('SELECT clave, datos FROM almacen');
      const mapa = Object.fromEntries(filas.map(f => [f.clave, f.datos]));
      const leer = (clave, defecto) => { try { return mapa[clave] ? JSON.parse(mapa[clave]) : defecto; } catch (e) { return defecto; } };
      usuarios = leer('users.json', []);
      mensajes = leer('messages.json', []);
      posts    = leer('posts.json', []);
      sesiones = leer('sessions.json', {});
      privados = leer('privados.json', {});
      vapid    = leer('vapid.json', null);
      modoAlmacen = 'mysql';
      errorDB = null;
      console.log(`\n🗄️  MySQL CONECTADO (${process.env.DB_HOST})`);
      console.log(`    Los usuarios y contraseñas ya son permanentes.`);
      console.log(`    Usuarios guardados: ${usuarios.length}\n`);
    } catch (e) {
      errorDB = explicarErrorDB(e);
      console.log('\n❌ NO SE PUDO CONECTAR A MySQL');
      console.log('   Motivo:', errorDB);
      console.log('   Se seguirá guardando en archivos: LOS DATOS SE BORRARÁN al reiniciar.');
      console.log('   Abre /api/estado en el navegador para ver el detalle.\n');
      cargarDeArchivos();
    }
  } else {
    cargarDeArchivos();
  }
  if (!vapid) {
    vapid = webpush.generateVAPIDKeys();
    guardar('vapid.json', vapid);
    console.log('🔑 Claves VAPID generadas');
  }
  webpush.setVapidDetails('mailto:tribu@chat.local', vapid.publicKey, vapid.privateKey);
}

function cargarDeArchivos() {
  usuarios = cargarArchivo('users.json', []);
  mensajes = cargarArchivo('messages.json', []);
  posts    = cargarArchivo('posts.json', []);
  sesiones = cargarArchivo('sessions.json', {});
  privados = cargarArchivo('privados.json', {});
  vapid    = cargarArchivo('vapid.json', null);
  modoAlmacen = 'archivos';
  console.log('\n⚠️  📁 GUARDANDO EN ARCHIVOS LOCALES (sin MySQL).');
  console.log('    En Render los datos SE BORRAN cada vez que el servidor reinicia.');
  if (errorDB) console.log('    Motivo:', errorDB);
  console.log('');
}

function notificar(usuario, titulo, cuerpo) {
  if (!usuario || !Array.isArray(usuario.subs)) return;
  const payload = JSON.stringify({ titulo, cuerpo, icono: '/icon-192.png' });
  for (const sub of usuario.subs) {
    webpush.sendNotification(sub, payload).catch(() => {
      // Suscripción caducada: se ignora
    });
  }
}
function notificarATodosMenos(idExcluido, titulo, cuerpo) {
  for (const u of usuarios) if (u.id !== idExcluido) notificar(u, titulo, cuerpo);
}

// ---------- Helpers ----------
const claveChat = (a, b) => [a, b].sort().join('|');
const nuevoId = () => Date.now() + '-' + crypto.randomBytes(4).toString('hex');
const hashear = (pass, sal) => crypto.scryptSync(pass, sal, 64).toString('hex');
const porId = id => usuarios.find(u => u.id === id);
const publico = u => ({ id: u.id, usuario: u.usuario, nombre: u.nombre, foto: u.foto || null });
const directorio = () => Object.fromEntries(usuarios.map(u => [u.id, publico(u)]));
const amistadesDe = u => ({
  amigos: u.amigos, solicitudes: u.solicitudes,
  enviadas: usuarios.filter(x => (x.solicitudes || []).includes(u.id)).map(x => x.id)
});

// ---------- Servidor ----------
const app = express();
app.use(express.json({ limit: '10mb' }));
// El manifest se sirve con su tipo correcto (PWABuilder lo exige así)
app.get('/manifest.json', (req, res) => {
  res.type('application/manifest+json');
  res.sendFile(RUTA('manifest.json'));
});
app.get('/sw.js', (req, res) => {
  res.type('application/javascript');
  res.set('Service-Worker-Allowed', '/');
  res.sendFile(RUTA('sw.js'));
});

app.use(express.static(__dirname));

const server = http.createServer(app);
const io = new Server(server, { maxHttpBufferSize: 8e6 });

// --- API de autenticación ---
app.post('/api/registro', (req, res) => {
  let { usuario, nombre, contrasena, pregunta, respuesta } = req.body || {};
  usuario = String(usuario || '').trim().toLowerCase().replace(/\s+/g, '');
  nombre = String(nombre || '').trim().slice(0, 25);
  contrasena = String(contrasena || '');
  pregunta = String(pregunta || '').trim().slice(0, 120);
  respuesta = String(respuesta || '').trim().toLowerCase();
  if (usuario.length < 3) return res.status(400).json({ error: 'El usuario debe tener al menos 3 caracteres' });
  if (!nombre) return res.status(400).json({ error: 'Escribe tu nombre' });
  if (contrasena.length < 4) return res.status(400).json({ error: 'La contraseña debe tener al menos 4 caracteres' });
  if (!pregunta || respuesta.length < 2) return res.status(400).json({ error: 'Elige una pregunta de seguridad y su respuesta (para recuperar tu contraseña)' });
  if (usuarios.some(u => u.usuario === usuario)) return res.status(400).json({ error: 'Ese usuario ya existe, elige otro' });
  const sal = crypto.randomBytes(16).toString('hex');
  const respSal = crypto.randomBytes(16).toString('hex');
  const u = { id: nuevoId(), usuario, nombre, sal, hash: hashear(contrasena, sal),
              pregunta, respSal, respHash: hashear(respuesta, respSal),
              foto: null, amigos: [], solicitudes: [], subs: [] };
  usuarios.push(u); guardar('users.json', usuarios);
  const token = crypto.randomBytes(24).toString('hex');
  sesiones[token] = u.id; guardar('sessions.json', sesiones);
  io.emit('directorio', directorio());
  res.json({ token, perfil: publico(u) });
});

app.post('/api/login', (req, res) => {
  let { usuario, contrasena } = req.body || {};
  usuario = String(usuario || '').trim().toLowerCase();
  const u = usuarios.find(x => x.usuario === usuario);
  if (!u || u.hash !== hashear(String(contrasena || ''), u.sal))
    return res.status(401).json({ error: 'Usuario o contraseña incorrectos' });
  const token = crypto.randomBytes(24).toString('hex');
  sesiones[token] = u.id; guardar('sessions.json', sesiones);
  res.json({ token, perfil: publico(u) });
});

// --- Recuperar contraseña (pregunta de seguridad) ---
app.post('/api/pregunta', (req, res) => {
  const usuario = String((req.body || {}).usuario || '').trim().toLowerCase();
  const u = usuarios.find(x => x.usuario === usuario);
  if (!u) return res.status(404).json({ error: 'Ese usuario no existe' });
  if (!u.pregunta) return res.status(400).json({ error: 'Esta cuenta no tiene pregunta de seguridad. Pide a un administrador restablecerla.' });
  res.json({ pregunta: u.pregunta });
});

app.post('/api/recuperar', (req, res) => {
  let { usuario, respuesta, nueva } = req.body || {};
  usuario = String(usuario || '').trim().toLowerCase();
  respuesta = String(respuesta || '').trim().toLowerCase();
  nueva = String(nueva || '');
  const u = usuarios.find(x => x.usuario === usuario);
  if (!u || !u.pregunta) return res.status(404).json({ error: 'Usuario no válido' });
  if (u.respHash !== hashear(respuesta, u.respSal))
    return res.status(401).json({ error: 'La respuesta no coincide' });
  if (nueva.length < 4) return res.status(400).json({ error: 'La nueva contraseña debe tener al menos 4 caracteres' });
  u.sal = crypto.randomBytes(16).toString('hex');
  u.hash = hashear(nueva, u.sal);
  // Cerrar todas las sesiones anteriores de este usuario
  for (const t of Object.keys(sesiones)) if (sesiones[t] === u.id) delete sesiones[t];
  guardar('users.json', usuarios);
  guardar('sessions.json', sesiones);
  res.json({ ok: true });
});

// --- Cerrar sesión (invalida el token en el servidor) ---
app.post('/api/logout', (req, res) => {
  const t = String((req.body || {}).token || '');
  if (sesiones[t]) { delete sesiones[t]; guardar('sessions.json', sesiones); }
  res.json({ ok: true });
});

// --- Diagnóstico: abre esta dirección en el navegador para saber
//     si los datos se están guardando de forma permanente ---
app.get('/api/estado', (req, res) => {
  res.json({
    version: 14,
    almacenamiento: modoAlmacen,
    permanente: modoAlmacen === 'mysql',
    mensaje: modoAlmacen === 'mysql'
      ? 'OK: los usuarios y contraseñas se guardan en MySQL y sobreviven a los reinicios.'
      : 'ATENCIÓN: se está guardando en archivos. En Render los usuarios SE BORRAN cada vez que el servidor reinicia.',
    motivoDelFallo: errorDB,
    variablesDetectadas: {
      DB_HOST: process.env.DB_HOST ? 'definida ✓' : 'FALTA ✗',
      DB_PORT: process.env.DB_PORT || '(no definida, se usará 4000)',
      DB_USER: process.env.DB_USER ? 'definida ✓' : 'FALTA ✗',
      DB_PASS: process.env.DB_PASS ? 'definida ✓' : 'FALTA ✗',
      DB_NAME: process.env.DB_NAME || '(no definida)'
    },
    moduloMysql2: mysql ? 'instalado ✓' : 'NO INSTALADO ✗',
    usuariosRegistrados: usuarios.length,
    mensajesGlobales: mensajes.length,
    publicaciones: posts.length,
    servidorIniciado: arranque,
    tiempoEncendido: Math.round((Date.now() - arranque) / 1000) + ' s'
  });
});

app.get('/api/vapidPublicKey', (req, res) => res.json({ clave: vapid.publicKey }));

// --- Servidores ICE para las llamadas WebRTC ---
// STUN público de Google (gratis) + TURN opcional por variables de entorno.
// El TURN solo hace falta cuando las dos redes son muy cerradas y no logran
// conectarse directo (pasa a veces con datos móviles).
app.get('/api/ice', (req, res) => {
  const lista = [
    { urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }
  ];
  if (process.env.TURN_URL && process.env.TURN_USER) {
    lista.push({
      urls: process.env.TURN_URL,
      username: process.env.TURN_USER,
      credential: process.env.TURN_PASS || ''
    });
  }
  res.json({ iceServers: lista });
});

// --- Autenticación del socket ---
io.use((socket, next) => {
  const token = socket.handshake.auth && socket.handshake.auth.token;
  const uid = token && sesiones[token];
  const u = uid && porId(uid);
  if (!u) return next(new Error('no-auth'));
  socket.uid = u.id;
  next();
});

const conectados = new Map(); // socket.id -> userId
const enLlamada  = new Map(); // userId -> userId con quien habla
const emitirEnLinea = () => io.emit('enLinea', [...new Set(conectados.values())]);
const socketsDe = uid => [...conectados].filter(([, id]) => id === uid).map(([sid]) => sid);

io.on('connection', socket => {
  const yo = () => porId(socket.uid);
  conectados.set(socket.id, socket.uid);

  // Estado inicial
  socket.emit('directorio', directorio());
  socket.emit('historial', mensajes);
  socket.emit('feed', posts);
  socket.emit('miPerfil', publico(yo()));
  socket.emit('amistades', amistadesDe(yo()));
  emitirEnLinea();

  // ---------- CHAT ----------
  socket.on('mensaje', data => {
    const u = yo(); if (!u) return;
    const msg = {
      id: nuevoId(), autorId: u.id, nombre: u.nombre,
      texto: typeof data.texto === 'string' ? data.texto.slice(0, 3000) : '',
      imagen: typeof data.imagen === 'string' && data.imagen.startsWith('data:image/') ? data.imagen : null,
      sticker: typeof data.sticker === 'string' ? data.sticker.slice(0, 8) : null,
      hora: new Date().toISOString()
    };
    if (!msg.texto && !msg.imagen && !msg.sticker) return;
    mensajes.push(msg);
    if (mensajes.length > MAX_MENSAJES) mensajes = mensajes.slice(-MAX_MENSAJES);
    guardar('messages.json', mensajes);
    io.emit('mensaje', msg);
    const resumen = msg.sticker ? msg.sticker : (msg.texto ? msg.texto.slice(0, 60) : '📷 Foto');
    notificarATodosMenos(u.id, `💬 ${u.nombre}`, resumen);
  });

  socket.on('borrarMensaje', id => {
    const i = mensajes.findIndex(m => m.id === id);
    if (i === -1 || mensajes[i].autorId !== socket.uid) return;
    mensajes.splice(i, 1); guardar('messages.json', mensajes);
    io.emit('mensajeBorrado', id);
  });

  socket.on('borrarTodo', () => {
    mensajes = []; guardar('messages.json', mensajes);
    io.emit('chatVaciado', yo().nombre);
  });

  socket.on('escribiendo', activo => {
    socket.broadcast.emit('escribiendo', { nombre: yo().nombre, activo: !!activo });
  });

  // ---------- PERFIL ----------
  socket.on('actualizarFoto', foto => {
    const u = yo(); if (!u) return;
    if (typeof foto === 'string' && foto.startsWith('data:image/') && foto.length < 300000) {
      u.foto = foto; guardar('users.json', usuarios);
      io.emit('directorio', directorio());
      socket.emit('miPerfil', publico(u));
    }
  });

  socket.on('suscribirPush', sub => {
    const u = yo(); if (!u || !sub || !sub.endpoint) return;
    u.subs = (u.subs || []).filter(s => s.endpoint !== sub.endpoint);
    u.subs.push(sub);
    if (u.subs.length > 5) u.subs = u.subs.slice(-5);
    guardar('users.json', usuarios);
  });

  // ---------- PUBLICACIONES ----------
  socket.on('publicar', data => {
    const u = yo(); if (!u) return;
    const p = {
      id: nuevoId(), autorId: u.id,
      texto: typeof data.texto === 'string' ? data.texto.slice(0, 3000) : '',
      imagen: typeof data.imagen === 'string' && data.imagen.startsWith('data:image/') ? data.imagen : null,
      hora: new Date().toISOString(), likes: [], comentarios: []
    };
    if (!p.texto && !p.imagen) return;
    posts.unshift(p);
    if (posts.length > MAX_POSTS) posts = posts.slice(0, MAX_POSTS);
    guardar('posts.json', posts);
    io.emit('nuevaPublicacion', p);
  });

  socket.on('meGusta', postId => {
    const p = posts.find(x => x.id === postId); if (!p) return;
    const i = p.likes.indexOf(socket.uid);
    i === -1 ? p.likes.push(socket.uid) : p.likes.splice(i, 1);
    guardar('posts.json', posts);
    io.emit('publicacionActualizada', p);
    if (i === -1 && p.autorId !== socket.uid)
      notificar(porId(p.autorId), '💜 Nuevo me gusta', `A ${yo().nombre} le gustó tu publicación`);
  });

  socket.on('comentar', ({ postId, texto }) => {
    const p = posts.find(x => x.id === postId); if (!p) return;
    texto = String(texto || '').trim().slice(0, 500);
    if (!texto) return;
    p.comentarios.push({ id: nuevoId(), autorId: socket.uid, texto, hora: new Date().toISOString() });
    guardar('posts.json', posts);
    io.emit('publicacionActualizada', p);
    if (p.autorId !== socket.uid)
      notificar(porId(p.autorId), '💬 Nuevo comentario', `${yo().nombre}: ${texto.slice(0, 60)}`);
  });

  socket.on('borrarPublicacion', postId => {
    const i = posts.findIndex(x => x.id === postId);
    if (i === -1 || posts[i].autorId !== socket.uid) return;
    posts.splice(i, 1); guardar('posts.json', posts);
    io.emit('publicacionBorrada', postId);
  });

  // ---------- AMIGOS ----------
  socket.on('buscarUsuarios', (texto, cb) => {
    texto = String(texto || '').trim().toLowerCase();
    if (!texto || typeof cb !== 'function') return cb && cb([]);
    const res = usuarios
      .filter(u => u.id !== socket.uid &&
        (u.usuario.includes(texto) || u.nombre.toLowerCase().includes(texto)))
      .slice(0, 15).map(publico);
    cb(res);
  });

  socket.on('solicitudAmistad', aId => {
    const u = yo(), destino = porId(aId);
    if (!destino || destino.id === u.id) return;
    if (u.amigos.includes(aId) || destino.solicitudes.includes(u.id)) return;
    destino.solicitudes.push(u.id);
    guardar('users.json', usuarios);
    for (const [sid, uid] of conectados) if (uid === aId)
      io.to(sid).emit('amistades', amistadesDe(destino));
    notificar(destino, '👥 Solicitud de amistad', `${u.nombre} quiere ser tu amig@`);
    socket.emit('avisoAmistad', `Solicitud enviada a ${destino.nombre} 💜`);
    socket.emit('amistades', amistadesDe(u));
  });

  socket.on('responderSolicitud', ({ deId, aceptar }) => {
    const u = yo(), origen = porId(deId);
    const i = u.solicitudes.indexOf(deId);
    if (i === -1) return;
    u.solicitudes.splice(i, 1);
    if (aceptar && origen) {
      if (!u.amigos.includes(deId)) u.amigos.push(deId);
      if (!origen.amigos.includes(u.id)) origen.amigos.push(u.id);
      notificar(origen, '💜 ¡Nueva amistad!', `${u.nombre} aceptó tu solicitud`);
      for (const [sid, uid] of conectados) if (uid === deId)
        io.to(sid).emit('amistades', amistadesDe(origen));
    }
    guardar('users.json', usuarios);
    socket.emit('amistades', amistadesDe(u));
  });

  // ---------- CHATS PRIVADOS (1 a 1) ----------
  // El chat global sigue igual; esto es aparte, entre dos personas.
  socket.on('abrirPrivado', (otroId, cb) => {
    const u = yo(); if (!u || typeof cb !== 'function') return;
    cb(privados[claveChat(u.id, otroId)] || []);
  });

  socket.on('mensajePrivado', data => {
    const u = yo(); if (!u) return;
    const paraId = data && data.paraId;
    const destino = porId(paraId);
    if (!destino || destino.id === u.id) return;
    const msg = {
      id: nuevoId(), autorId: u.id, paraId,
      texto: typeof data.texto === 'string' ? data.texto.slice(0, 3000) : '',
      imagen: typeof data.imagen === 'string' && data.imagen.startsWith('data:image/') ? data.imagen : null,
      sticker: typeof data.sticker === 'string' ? data.sticker.slice(0, 8) : null,
      hora: new Date().toISOString()
    };
    if (!msg.texto && !msg.imagen && !msg.sticker) return;
    const clave = claveChat(u.id, paraId);
    if (!privados[clave]) privados[clave] = [];
    privados[clave].push(msg);
    if (privados[clave].length > MAX_PRIVADOS) privados[clave] = privados[clave].slice(-MAX_PRIVADOS);
    guardar('privados.json', privados);
    // Se entrega a los dos: al que escribe y al que recibe
    for (const sid of [...socketsDe(u.id), ...socketsDe(paraId)])
      io.to(sid).emit('mensajePrivado', msg);
    const resumen = msg.sticker || (msg.texto ? msg.texto.slice(0, 60) : '📷 Foto');
    notificar(destino, `💬 ${u.nombre} (privado)`, resumen);
  });

  socket.on('borrarMensajePrivado', ({ otroId, id }) => {
    const u = yo(); if (!u) return;
    const clave = claveChat(u.id, otroId);
    const lista = privados[clave]; if (!lista) return;
    const i = lista.findIndex(m => m.id === id);
    if (i === -1 || lista[i].autorId !== u.id) return;
    lista.splice(i, 1);
    guardar('privados.json', privados);
    for (const sid of [...socketsDe(u.id), ...socketsDe(otroId)])
      io.to(sid).emit('mensajePrivadoBorrado', { id, otroId: u.id });
  });

  // ---------- CAMBIAR MI NOMBRE (solo el propio) ----------
  socket.on('actualizarNombre', nombre => {
    const u = yo(); if (!u) return;
    nombre = String(nombre || '').trim().slice(0, 25);
    if (nombre.length < 2) return socket.emit('avisoAmistad', 'El nombre debe tener al menos 2 letras');
    u.nombre = nombre;
    guardar('users.json', usuarios);
    io.emit('directorio', directorio());
    socket.emit('miPerfil', publico(u));
    socket.emit('avisoAmistad', 'Nombre actualizado 💜');
  });

  // ---------- LLAMADAS WebRTC (P2P) ----------
  // El servidor SOLO hace de "señalizador": pasa recados entre los dos
  // celulares para que se pongan de acuerdo. El audio y video viajan
  // directo de un dispositivo a otro, sin pasar por aquí.
  socket.on('llamar', ({ aId, video }) => {
    const u = yo(); if (!u) return;
    if (!u.amigos.includes(aId)) return socket.emit('llamadaError', 'Solo puedes llamar a tus amigos');
    const destinos = socketsDe(aId);
    if (!destinos.length) return socket.emit('llamadaError', 'Esa persona no está en línea');
    if (enLlamada.has(aId)) return socket.emit('llamadaError', 'Está en otra llamada');
    enLlamada.set(u.id, aId);
    enLlamada.set(aId, u.id);
    for (const sid of destinos)
      io.to(sid).emit('llamadaEntrante', { deId: u.id, nombre: u.nombre, video: !!video });
    notificar(porId(aId), video ? '📹 Videollamada' : '📞 Llamada', `${u.nombre} te está llamando`);
  });

  socket.on('respuestaLlamada', ({ aId, aceptar }) => {
    const u = yo(); if (!u) return;
    for (const sid of socketsDe(aId))
      io.to(sid).emit('respuestaLlamada', { deId: u.id, aceptar: !!aceptar });
    if (!aceptar) { enLlamada.delete(u.id); enLlamada.delete(aId); }
  });

  // Relevo de ofertas, respuestas y candidatos ICE
  socket.on('senal', ({ aId, datos }) => {
    const u = yo(); if (!u) return;
    for (const sid of socketsDe(aId))
      io.to(sid).emit('senal', { deId: u.id, datos });
  });

  socket.on('colgar', aId => {
    const u = yo(); if (!u) return;
    enLlamada.delete(u.id); enLlamada.delete(aId);
    for (const sid of socketsDe(aId)) io.to(sid).emit('colgar', { deId: u.id });
  });

  socket.on('disconnect', () => {
    conectados.delete(socket.id);
    // Si se cae en medio de una llamada, avisar al otro
    const otro = enLlamada.get(socket.uid);
    if (otro && !socketsDe(socket.uid).length) {
      enLlamada.delete(socket.uid); enLlamada.delete(otro);
      for (const sid of socketsDe(otro)) io.to(sid).emit('colgar', { deId: socket.uid });
    }
    emitirEnLinea();
  });
});

// ---------- Arranque ----------
function obtenerIPLocal() {
  const redes = os.networkInterfaces();
  for (const n of Object.keys(redes))
    for (const r of redes[n])
      if (r.family === 'IPv4' && !r.internal) return r.address;
  return 'localhost';
}

iniciarAlmacen().then(() => {
server.listen(PORT, '0.0.0.0', () => {
  const ip = obtenerIPLocal();
  const url = `http://${ip}:${PORT}`;
  console.log('\n════════════════════════════════════════════');
  console.log('   💜  TRIBU v14 — Red social  💜');
  console.log('   Login · Chat · Privados · Publicaciones · Amigos');
  console.log('════════════════════════════════════════════');
  console.log(`\n  En esta computadora:  http://localhost:${PORT}`);
  console.log(`  En los celulares:     ${url}`);
  console.log('\n  ⚠️  Las notificaciones push solo funcionan');
  console.log('     con HTTPS (por ejemplo en Render).\n');
  qrcode.generate(url, { small: true });
  console.log('  Ctrl + C para detener el servidor\n');
});
}).catch(err => {
  console.error('\n❌ NO SE PUDO CONECTAR A MySQL');
  console.error('   Motivo:', explicarErrorDB(err));
  console.error('   Revisa las variables de entorno en Render:');
  console.error('   DB_HOST, DB_PORT (4000), DB_USER, DB_PASS, DB_NAME\n');
  process.exit(1);
});
