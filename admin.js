/* ============================================================
   PÁDEL CLUB — admin.js
   Panel Administrativo: Auth, CRUD Turnos, Filtros, Ganancias
   ============================================================ */

'use strict';

// ─── CREDENCIALES ADMIN ──────────────────────────────────────
// Podés cambiar estos valores directamente
const ADMINS = [
  { user: 'admin',  pass: 'padel2026' },
  { user: 'rafa',   pass: 'rafa1234'  },
];

// ─── PRECIOS Y MULTIPLICADORES ───────────────────────────────
const PRECIOS = {
  'Cancha Cubierta – $9.000/hora':    9000,
  'Cancha Premium – $13.000/hora':   13000,
  'Cancha Descubierta – $7.000/hora': 7000,
};
const MULT = {
  '1 hora': 1, '1 hora y media': 1.5, '2 horas': 2,
};

function calcTotal(cancha, duracion) {
  return (PRECIOS[cancha] || 0) * (MULT[duracion] || 1);
}
function calcSena(total) { return Math.ceil(total * 0.3); }

// ─── STORAGE ─────────────────────────────────────────────────
const STORAGE_KEY    = 'padelclub_turnos';
const SESSION_KEY    = 'padelclub_admin_session';
const DEMO_LOADED_KEY = 'padelclub_demo_loaded';

function loadTurnos() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]'); }
  catch { return []; }
}
function saveTurnos(t) { localStorage.setItem(STORAGE_KEY, JSON.stringify(t)); }

// Escuchar cambios generados en otras pestañas (EJ: Un cliente reservando en index.html)
window.addEventListener('storage', (e) => {
  if (e.key === STORAGE_KEY) {
    refreshAll();
    actualizarHorasModalAdmin();
  }
});

// ─── DEMO DATA (se carga sólo una vez) ───────────────────────
function maybeLoadDemoData() {
  if (localStorage.getItem(DEMO_LOADED_KEY)) return;
  const today = new Date();
  const fmt = (d) => {
    const mm = String(d.getMonth()+1).padStart(2,'0');
    const dd = String(d.getDate()).padStart(2,'0');
    return `${d.getFullYear()}-${mm}-${dd}`;
  };
  const ago = (days) => {
    const d = new Date(today); d.setDate(d.getDate() - days); return fmt(d);
  };
  const today_str = fmt(today);

  const demos = [
    { nombre:'Carlos Ruiz',    tel:'351 111 2233', cancha:'Cancha Cubierta – $9.000/hora',    dur:'1 hora',        fecha: today_str, hora:'09:00', notas:'' },
    { nombre:'María Gómez',   tel:'351 555 7788', cancha:'Cancha Premium – $13.000/hora',    dur:'1 hora y media',fecha: today_str, hora:'11:00', notas:'4 jugadores' },
    { nombre:'Tomás Perez',   tel:'351 888 4411', cancha:'Cancha Descubierta – $7.000/hora', dur:'2 horas',       fecha: today_str, hora:'18:00', notas:'' },
    { nombre:'Lucas Fernández',tel:'351 222 9900', cancha:'Cancha Cubierta – $9.000/hora',    dur:'1 hora',        fecha: ago(1),    hora:'10:00', notas:'' },
    { nombre:'Ana Martínez',  tel:'351 333 6655', cancha:'Cancha Premium – $13.000/hora',    dur:'2 horas',       fecha: ago(1),    hora:'20:00', notas:'Paletas necesarias' },
    { nombre:'Diego García',  tel:'351 444 3322', cancha:'Cancha Descubierta – $7.000/hora', dur:'1 hora',        fecha: ago(2),    hora:'08:00', notas:'' },
    { nombre:'Sofía Herrera', tel:'351 777 1100', cancha:'Cancha Cubierta – $9.000/hora',    dur:'1 hora y media',fecha: ago(3),    hora:'17:00', notas:'' },
  ];

  const turnos = demos.map((d, i) => {
    const total = calcTotal(d.cancha, d.dur);
    return {
      id: Date.now() + i,
      nombre: d.nombre, telefono: d.tel,
      cancha: d.cancha, duracion: d.dur,
      fecha: d.fecha, hora: d.hora,
      notas: d.notas, total, sena: calcSena(total),
      createdAt: new Date().toISOString(),
    };
  });

  saveTurnos(turnos);
  localStorage.setItem(DEMO_LOADED_KEY, '1');
}

// ─── LOGIN ────────────────────────────────────────────────────
const loginScreen    = document.getElementById('loginScreen');
const adminDashboard = document.getElementById('adminDashboard');
const loginForm      = document.getElementById('loginForm');
const loginError     = document.getElementById('loginError');
const adminUser      = document.getElementById('adminUser');
const adminPass      = document.getElementById('adminPass');
const togglePass     = document.getElementById('togglePass');
const logoutBtn      = document.getElementById('logoutBtn');
const logoutBtnMob   = document.getElementById('logoutBtnMobile');
const adminNameDisp  = document.getElementById('adminNameDisplay');

function tryLogin(user, pass) {
  return ADMINS.find(a => a.user === user && a.pass === pass) || null;
}

function enterDashboard(user) {
  sessionStorage.setItem(SESSION_KEY, user);
  loginScreen.classList.add('hidden');
  adminDashboard.classList.remove('hidden');
  adminNameDisp.textContent = user.charAt(0).toUpperCase() + user.slice(1);
  maybeLoadDemoData();
  
  // FLAT PICKR INITS
  if (typeof flatpickr !== 'undefined') {
    flatpickr("#tFecha", { locale: 'es', dateFormat: "Y-m-d", onChange: actualizarHorasModalAdmin });
    flatpickr("#filterDesde", { locale: 'es', dateFormat: "Y-m-d" });
    flatpickr("#filterHasta", { locale: 'es', dateFormat: "Y-m-d" });
  }

  refreshAll();
  setTodayLabel();
}

function doLogout() {
  sessionStorage.removeItem(SESSION_KEY);
  adminDashboard.classList.add('hidden');
  loginScreen.classList.remove('hidden');
  loginForm.reset();
  loginError.classList.remove('show');
}



loginForm.addEventListener('submit', e => {
  e.preventDefault();
  const u = adminUser.value.trim();
  const p = adminPass.value;
  const match = tryLogin(u, p);
  if (match) {
    loginError.classList.remove('show');
    enterDashboard(u);
  } else {
    loginError.classList.add('show');
    adminPass.value = '';
  }
});

togglePass.addEventListener('click', () => {
  const isText = adminPass.type === 'text';
  adminPass.type = isText ? 'password' : 'text';
  togglePass.textContent = isText ? '👁️' : '🙈';
});

logoutBtn.addEventListener('click', doLogout);
logoutBtnMob && logoutBtnMob.addEventListener('click', doLogout);

// ─── SIDEBAR NAVIGATION ───────────────────────────────────────
const navItems    = document.querySelectorAll('.nav-item[data-view]');
const viewSections = document.querySelectorAll('.view-section');
const sidebar     = document.getElementById('sidebar');
const sidebarBurger = document.getElementById('sidebarBurger');

function showView(viewId) {
  viewSections.forEach(v => v.classList.remove('active'));
  navItems.forEach(n => n.classList.remove('active'));
  const view = document.getElementById('view' + capitalize(viewId));
  if (view) view.classList.add('active');
  const nav  = document.getElementById('nav' + capitalize(viewId));
  if (nav)  nav.classList.add('active');
  if (window.innerWidth <= 900) sidebar.classList.remove('open');
  if (viewId === 'ganancias') renderGanancias(currentPeriod);
  if (viewId === 'turnos')    renderTurnosTable(loadTurnos());
}

navItems.forEach(n => n.addEventListener('click', e => {
  e.preventDefault();
  showView(n.dataset.view);
}));

sidebarBurger && sidebarBurger.addEventListener('click', () => {
  sidebar.classList.toggle('open');
});

// Cerrar sidebar al clickear fuera
document.addEventListener('click', e => {
  if (!sidebar.contains(e.target) && !sidebarBurger?.contains(e.target)) {
    sidebar.classList.remove('open');
  }
});

function capitalize(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

// ─── LOGIN PARTICLES ─────────────────────────────────────────
(function spawnLoginParticles() {
  const c = document.getElementById('loginParticles');
  if (!c) return;
  const cols = ['rgba(204,255,0,', 'rgba(168,85,247,', 'rgba(255,77,0,'];
  for (let i = 0; i < 14; i++) {
    const p = document.createElement('div');
    const sz = Math.random() * 60 + 10;
    const col = cols[i % cols.length];
    p.style.cssText = `
      position:absolute; border-radius:50%;
      width:${sz}px; height:${sz}px;
      left:${Math.random()*100}%; top:${Math.random()*100}%;
      background:${col}${(Math.random()*0.1+0.02).toFixed(2)});
      animation: float ${(Math.random()*5+5).toFixed(1)}s ease-in-out infinite alternate;
      animation-delay:${(Math.random()*4).toFixed(1)}s;
      pointer-events:none;
    `;
    c.appendChild(p);
  }
  const style = document.createElement('style');
  style.textContent = `
    @keyframes float {
      0%   { transform: translateY(0) scale(1); }
      100% { transform: translateY(-30px) scale(1.1); }
    }
  `;
  document.head.appendChild(style);
})();

// ─── HELPER: FORMATEAR FECHA ─────────────────────────────────
function fmtFecha(isoDate) {
  if (!isoDate) return '—';
  const [y, m, d] = isoDate.split('-');
  return `${d}/${m}/${y}`;
}
function todayStr() {
  const d = new Date();
  return [d.getFullYear(), String(d.getMonth()+1).padStart(2,'0'), String(d.getDate()).padStart(2,'0')].join('-');
}
function setTodayLabel() {
  const el = document.getElementById('fechaHoyLabel');
  if (!el) return;
  const d = new Date();
  el.textContent = d.toLocaleDateString('es-AR', { weekday:'long', year:'numeric', month:'long', day:'numeric' });
}
function fmtPeso(n) { 
  return '$' + (Number(n) || 0).toLocaleString('es-AR'); 
}

function canchaSlug(cancha) {
  if (!cancha) return '';
  if (cancha.includes('Cubierta')) return 'cubierta';
  if (cancha.includes('Premium'))  return 'premium';
  if (cancha.includes('Descubierta')) return 'descubierta';
  return '';
}
function canchaLabel(cancha) {
  if (!cancha) return '—';
  if (cancha.includes('Cubierta')) return 'Cubierta';
  if (cancha.includes('Premium'))  return 'Premium';
  if (cancha.includes('Descubierta')) return 'Descubierta';
  return cancha;
}

// ─── OVERVIEW ────────────────────────────────────────────────
function refreshOverview() {
  const turnos = loadTurnos();
  const hoy = todayStr();
  const turnosHoy = turnos.filter(t => t.fecha === hoy);

  document.getElementById('kpiTotalTurnos').textContent = turnos.length;
  document.getElementById('kpiTurnosHoy').textContent   = turnosHoy.length;

  const gananciaTotal = turnos.reduce((a, t) => a + (t.total || 0), 0);
  const gananciaHoy   = turnosHoy.reduce((a, t) => a + (t.total || 0), 0);

  document.getElementById('kpiGananciaTotal').textContent = fmtPeso(gananciaTotal);
  document.getElementById('kpiGananciaHoy').textContent   = fmtPeso(gananciaHoy);

  // Turnos hoy list
  const list = document.getElementById('turnosHoyList');
  const badge = document.getElementById('badgeTurnosHoy');
  badge.textContent = turnosHoy.length + ' turno' + (turnosHoy.length !== 1 ? 's' : '');

  const sorted = [...turnosHoy].sort((a, b) => (a.hora || '').localeCompare(b.hora || ''));
  if (sorted.length === 0) {
    list.innerHTML = `<div class="empty-state"><div class="empty-icon">🎾</div><p>No hay turnos para hoy.</p></div>`;
  } else {
    list.innerHTML = sorted.map(t => `
      <div class="turno-item">
        <div class="turno-hora">${t.hora}</div>
        <div class="turno-info">
          <div class="turno-nombre">${esc(t.nombre)}</div>
          <div class="turno-meta">${canchaLabel(t.cancha)} · ${t.duracion} · 📱 ${esc(t.telefono)}</div>
        </div>
        <div class="turno-precio">${fmtPeso(t.total)}</div>
      </div>
    `).join('');
  }

  // Ganancias por cancha
  const canches = {
    'Cubierta':    { total: 0, count: 0 },
    'Premium':     { total: 0, count: 0 },
    'Descubierta': { total: 0, count: 0 },
  };
  turnos.forEach(t => {
    const k = canchaLabel(t.cancha);
    if (canches[k]) { canches[k].total += t.total || 0; canches[k].count++; }
  });
  const gGrid = document.getElementById('gananciasCancha');
  gGrid.innerHTML = Object.entries(canches).map(([name, d]) => `
    <div class="cancha-stat">
      <div class="cancha-stat-name">🏟️ Cancha ${name}</div>
      <div class="cancha-stat-val">${fmtPeso(d.total)}</div>
      <div class="cancha-stat-count">${d.count} turno${d.count !== 1 ? 's' : ''}</div>
    </div>
  `).join('');
}

// ─── TURNOS TABLE ─────────────────────────────────────────────
function renderTurnosTable(data) {
  const body  = document.getElementById('turnosBody');
  const empty = document.getElementById('turnosEmpty');
  const sorted = [...data].sort((a, b) => {
    const fd = (a.fecha||'').localeCompare(b.fecha||'');
    return fd !== 0 ? fd : (a.hora||'').localeCompare(b.hora||'');
  });

  if (sorted.length === 0) {
    body.innerHTML = '';
    empty.style.display = '';
    document.getElementById('filterResult').textContent = '';
  } else {
    empty.style.display = 'none';
    body.innerHTML = sorted.map((t, i) => `
      <tr>
        <td style="color:var(--text-muted);font-size:.8rem">${i + 1}</td>
        <td class="td-nombre">${esc(t.nombre)}</td>
        <td style="color:var(--text-dim)">${esc(t.telefono)}</td>
        <td><span class="td-cancha ${canchaSlug(t.cancha)}">${canchaLabel(t.cancha)}</span></td>
        <td style="white-space:nowrap">${fmtFecha(t.fecha)}</td>
        <td style="white-space:nowrap">${t.hora} hs</td>
        <td>${t.duracion}</td>
        <td class="td-precio">${fmtPeso(t.total)}</td>
        <td class="td-sena">${fmtPeso(t.sena)}</td>
        <td>
          <div class="action-btns">
            <button class="btn-edit" title="Editar" onclick="openEditModal('${t.id}')">✏️</button>
            <button class="btn-del"  title="Eliminar" onclick="openDeleteModal('${t.id}', '${esc(t.nombre)}')">🗑️</button>
          </div>
        </td>
      </tr>
    `).join('');
  }
}

// ─── FILTROS ─────────────────────────────────────────────────
document.getElementById('btnFilter').addEventListener('click', applyFilters);
document.getElementById('btnClear').addEventListener('click', clearFilters);

function applyFilters() {
  const desde   = document.getElementById('filterDesde').value;
  const hasta   = document.getElementById('filterHasta').value;
  const cancha  = document.getElementById('filterCancha').value;
  const horario = document.getElementById('filterHorario').value;

  let data = loadTurnos();
  if (desde)   data = data.filter(t => t.fecha >= desde);
  if (hasta)   data = data.filter(t => t.fecha <= hasta);
  if (cancha)  data = data.filter(t => t.cancha.includes(cancha));
  if (horario) data = data.filter(t => t.hora === horario);

  const gananciaFilt = data.reduce((a, t) => a + (t.total || 0), 0);
  const resEl = document.getElementById('filterResult');
  resEl.innerHTML = data.length > 0
    ? `📊 Se encontraron <strong>${data.length}</strong> turno${data.length !== 1 ? 's' : ''} · Ingresos filtrados: <strong style="color:var(--green)">${fmtPeso(gananciaFilt)}</strong>`
    : '';

  renderTurnosTable(data);
}

function clearFilters() {
  document.getElementById('filterDesde').value  = '';
  document.getElementById('filterHasta').value  = '';
  document.getElementById('filterCancha').value = '';
  document.getElementById('filterHorario').value = '';
  document.getElementById('filterResult').textContent = '';
  renderTurnosTable(loadTurnos());
}

// ─── GANANCIAS ────────────────────────────────────────────────
let currentPeriod = 'semana';

document.querySelectorAll('.period-tab').forEach(tab => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.period-tab').forEach(t => t.classList.remove('active'));
    tab.classList.add('active');
    currentPeriod = tab.dataset.period;
    renderGanancias(currentPeriod);
  });
});

function renderGanancias(period) {
  const turnos = loadTurnos();
  const today = new Date();
  let desde;

  if (period === 'semana') {
    desde = new Date(today);
    desde.setDate(today.getDate() - 6);
  } else if (period === 'mes') {
    desde = new Date(today.getFullYear(), today.getMonth(), 1);
  } else {
    desde = null;
  }

  const filtered = desde
    ? turnos.filter(t => t.fecha >= isoDate(desde))
    : turnos;

  const total    = filtered.reduce((a, t) => a + (t.total || 0), 0);
  const senas    = filtered.reduce((a, t) => a + (t.sena  || 0), 0);
  const promedio = filtered.length ? Math.floor(total / filtered.length) : 0;

  document.getElementById('gKpiTotal').textContent   = fmtPeso(total);
  document.getElementById('gKpiTurnos').textContent  = filtered.length;
  document.getElementById('gKpiPromedio').textContent = fmtPeso(promedio);
  document.getElementById('gKpiSenas').textContent   = fmtPeso(senas);

  // Desglose por cancha
  const canches = { Cubierta: { total:0, count:0, color:'cyan' }, Premium: { total:0, count:0, color:'yellow' }, Descubierta: { total:0, count:0, color:'green' } };
  filtered.forEach(t => {
    const k = canchaLabel(t.cancha);
    if (canches[k]) { canches[k].total += t.total||0; canches[k].count++; }
  });
  const maxCancha = Math.max(...Object.values(canches).map(c => c.total), 1);
  document.getElementById('gCanchaDesglose').innerHTML = Object.entries(canches).map(([name, d]) => `
    <div class="cancha-desglose-item">
      <div class="cd-label">🏟️ ${name}</div>
      <div class="cd-bar-wrap"><div class="cd-bar ${d.color}" style="width:${Math.round(d.total/maxCancha*100)}%"></div></div>
      <div class="cd-value" style="color:var(--${d.color})">${fmtPeso(d.total)}</div>
    </div>
  `).join('');

  // Ingresos diarios
  const byDay = {};
  filtered.forEach(t => {
    if (!byDay[t.fecha]) byDay[t.fecha] = { total: 0, count: 0, canchas: {} };
    byDay[t.fecha].total += t.total || 0;
    byDay[t.fecha].count++;
    const k = canchaLabel(t.cancha);
    byDay[t.fecha].canchas[k] = (byDay[t.fecha].canchas[k] || 0) + 1;
  });

  const days = Object.keys(byDay).sort((a, b) => b.localeCompare(a));
  const tbody = document.getElementById('ingresosDiariosBody');
  const emptyEl = document.getElementById('ingresosEmpty');

  if (days.length === 0) {
    tbody.innerHTML = '';
    emptyEl.style.display = '';
  } else {
    emptyEl.style.display = 'none';
    tbody.innerHTML = days.map(fecha => {
      const d = byDay[fecha];
      const popular = Object.entries(d.canchas).sort((a,b)=>b[1]-a[1])[0];
      return `
        <tr>
          <td style="white-space:nowrap">${fmtFecha(fecha)}</td>
          <td>${d.count}</td>
          <td class="td-precio">${fmtPeso(d.total)}</td>
          <td><span class="td-cancha ${(popular[0]||'').toLowerCase()}">${popular[0]||'—'}</span></td>
        </tr>
      `;
    }).join('');
  }
}

function isoDate(d) {
  return [d.getFullYear(), String(d.getMonth()+1).padStart(2,'0'), String(d.getDate()).padStart(2,'0')].join('-');
}

// ─── MODAL: NUEVO / EDITAR TURNO ──────────────────────────────
const turnoModal  = document.getElementById('turnoModal');
const turnoForm   = document.getElementById('turnoForm');
const modalTitle  = document.getElementById('modalTitle');
const modalClose  = document.getElementById('modalClose');
const cancelModal = document.getElementById('cancelModal');
const tNombre     = document.getElementById('tNombre');
const tTelefono   = document.getElementById('tTelefono');
const tCancha     = document.getElementById('tCancha');
const tDuracion   = document.getElementById('tDuracion');
const tFecha      = document.getElementById('tFecha');
const tHora       = document.getElementById('tHora');
const tNotas      = document.getElementById('tNotas');
const modalTotal  = document.getElementById('modalTotal');
const modalSena   = document.getElementById('modalSena');
const turnoIdEl   = document.getElementById('turnoId');

function openNewModal() {
  turnoIdEl.value = '';
  turnoForm.reset();
  modalTitle.textContent = '➕ Nuevo Turno';
  tFecha.min = todayStr();
  updateModalPrice();
  actualizarHorasModalAdmin();
  turnoModal.classList.add('open');
}
function openEditModal(id) {
  const turnos = loadTurnos();
  const t = turnos.find(x => String(x.id) === String(id));
  if (!t) return;
  turnoIdEl.value   = id;
  tNombre.value     = t.nombre;
  tTelefono.value   = t.telefono;
  tCancha.value     = t.cancha;
  tDuracion.value   = t.duracion;
  tFecha.value      = t.fecha;
  tHora.value       = t.hora;
  tNotas.value      = t.notas || '';
  modalTitle.textContent = '✏️ Editar Turno';
  updateModalPrice();
  actualizarHorasModalAdmin();
  turnoModal.classList.add('open');
}

function closeModal() { turnoModal.classList.remove('open'); }
modalClose.addEventListener('click', closeModal);
cancelModal.addEventListener('click', closeModal);
turnoModal.addEventListener('click', e => { if (e.target === turnoModal) closeModal(); });

function updateModalPrice() {
  const total = calcTotal(tCancha.value, tDuracion.value);
  const sena  = calcSena(total);
  modalTotal.textContent = fmtPeso(total);
  modalSena.textContent  = fmtPeso(sena);
}
tCancha.addEventListener('change', updateModalPrice);
tDuracion.addEventListener('change', updateModalPrice);

// ─── BLOQUEAR HORARIOS OCUPADOS EN MODAL ADMIN ────────────────────────
const ADMIN_DUR_H = { '1 hora': 1, '1 hora y media': 1.5, '2 horas': 2 };

function actualizarHorasModalAdmin() {
  const fecha  = tFecha.value;
  const cancha = tCancha.value;
  const editId = turnoIdEl.value ? String(turnoIdEl.value) : null;

  // Resetear todas las opciones
  Array.from(tHora.options).forEach(opt => {
    opt.disabled = false;
    opt.textContent = opt.value || 'Seleccioná...';
    opt.style.color = '';
  });

  if (!fecha || !cancha) return;

  // Obtener turnos ocupados, ignorando el que se está editando
  let turnos = [];
  try { turnos = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]'); } catch {}

  const relevantes = turnos.filter(t =>
    t.fecha === fecha &&
    t.cancha === cancha &&
    String(t.id) !== editId
  );

  const ocupados = new Set();
  relevantes.forEach(t => {
    if (!t.hora || !t.hora.includes(':')) return;
    const h0 = parseInt(t.hora.split(':')[0], 10);
    const dur = ADMIN_DUR_H[t.duracion] || 1;
    for (let h = h0; h < h0 + dur; h++) ocupados.add(h);
  });

  Array.from(tHora.options).forEach(opt => {
    if (!opt.value) return;
    const h = parseInt(opt.value.split(':')[0], 10);
    if (ocupados.has(h)) {
      opt.disabled = true;
      opt.textContent = `${opt.value} — 🔴 Ocupado`;
      opt.style.color = '#64748b';
      if (tHora.value === opt.value) tHora.value = '';
    }
  });
}

tFecha.addEventListener('change', actualizarHorasModalAdmin);
tCancha.addEventListener('change', actualizarHorasModalAdmin);

turnoForm.addEventListener('submit', e => {
  e.preventDefault();
  const total = calcTotal(tCancha.value, tDuracion.value);
  const sena  = calcSena(total);
  const idValue = turnoIdEl.value.trim();
  const id    = idValue !== '' ? idValue : null;

  const turno = {
    id: id || Date.now(),
    nombre: tNombre.value.trim(),
    telefono: tTelefono.value.trim(),
    cancha: tCancha.value,
    duracion: tDuracion.value,
    fecha: tFecha.value,
    hora: tHora.value,
    notas: tNotas.value.trim(),
    total, sena,
    createdAt: id ? undefined : new Date().toISOString(),
  };

  let turnos = loadTurnos();
  if (id) {
    const idx = turnos.findIndex(t => String(t.id) === String(id));
    if (idx !== -1) {
      turno.createdAt = turnos[idx].createdAt;
      turnos[idx] = turno;
    }
    showToast('✅ Turno actualizado', 'success');
  } else {
    turnos.push(turno);
    showToast('✅ Turno agregado', 'success');
  }

  saveTurnos(turnos);
  refreshAll();
  closeModal();
});

// Botones Agregar Turno
document.getElementById('btnAddTurno')?.addEventListener('click', openNewModal);
document.getElementById('btnAddTurno2')?.addEventListener('click', openNewModal);

// ─── MODAL: ELIMINAR ─────────────────────────────────────────
const deleteModal    = document.getElementById('deleteModal');
const cancelDelete   = document.getElementById('cancelDelete');
const confirmDelete  = document.getElementById('confirmDelete');
const deleteNameEl   = document.getElementById('deleteName');
let pendingDeleteId  = null;

function openDeleteModal(id, nombre) {
  pendingDeleteId = id;
  deleteNameEl.textContent = nombre;
  deleteModal.classList.add('open');
}
function closeDeleteModal() { deleteModal.classList.remove('open'); pendingDeleteId = null; }
cancelDelete.addEventListener('click', closeDeleteModal);
deleteModal.addEventListener('click', e => { if (e.target === deleteModal) closeDeleteModal(); });

confirmDelete.addEventListener('click', () => {
  if (!pendingDeleteId) return;

  let turnos = loadTurnos().filter(t => String(t.id) !== String(pendingDeleteId));
  saveTurnos(turnos);
  refreshAll();

  closeDeleteModal();
  showToast('🗑️ Turno eliminado', 'error');
});

// ─── TOAST ───────────────────────────────────────────────────
function showToast(msg, type = 'success') {
  document.querySelectorAll('.admin-toast').forEach(t => t.remove());
  const el = document.createElement('div');
  el.className = `admin-toast ${type}`;
  el.textContent = msg;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 3500);
}

// ─── ESC HTML ────────────────────────────────────────────────
function esc(str) {
  return String(str || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

// ─── REFRESH ALL ─────────────────────────────────────────────
function refreshAll() {
  refreshOverview();
  renderTurnosTable(loadTurnos());
  renderGanancias(currentPeriod);
}

// ─── INIT ─────────────────────────────────────────────────────
// Exportar funciones globales (para los botones inline en la tabla)
window.openEditModal   = openEditModal;
window.openDeleteModal = openDeleteModal;

// ─── AUTO-LOGIN AL CARGAR DOM COMPLETO ───────────────────────
(function checkSession() {
  const s = sessionStorage.getItem(SESSION_KEY);
  if (s) { enterDashboard(s); }
})();
