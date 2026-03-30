/* ============================================================
   PÁDEL CLUB — script.js
   Animaciones, navbar, partículas, booking → WhatsApp + Firebase
   ============================================================ */

import { db, collection, addDoc, getDocs, query, where, onSnapshot } from './firebase-init.js';

// ─── Número de WhatsApp del complejo ─────────────────────────
const WA_NUMBER = '543834340335'; // ← Reemplazá con el número real

// Helper para nombres de cancha bonitos
const canchaLabel = (id) => {
  const map = {
    'cancha1': 'Cancha Cubierta 1',
    'cancha2': 'Cancha Cubierta 2',
    'cancha3': 'Cancha Panorámica',
    'premium': 'Cancha Premium'
  };
  return map[id] || id;
};

// ─── Precios por cancha ───────────────────────────────────────
const PRECIOS = {
  'Cancha Cubierta – $9.000/hora': 9000,
  'Cancha Premium – $13.000/hora': 13000,
  'Cancha Descubierta – $7.000/hora': 7000,
};
const MULTIPLICADORES = {
  '1 hora': 1,
  '1 hora y media': 1.5,
  '2 horas': 2,
};

// ─── 1. NAVBAR ──────────────────────────────────────────────────────────────
const navbar = document.getElementById('navbar');
const navBurger = document.getElementById('navBurger');
const navMobile = document.getElementById('navMobile');
const navMobileClose = document.getElementById('navMobileClose');

window.addEventListener('scroll', () => {
  navbar.classList.toggle('scrolled', window.scrollY > 60);
}, { passive: true });

navBurger.addEventListener('click', () => {
  navBurger.classList.toggle('open');
  navMobile.classList.toggle('open');
  document.body.style.overflow = navMobile.classList.contains('open') ? 'hidden' : '';
});
navMobileClose.addEventListener('click', closeMobileNav);
document.querySelectorAll('.nav-mobile-link').forEach(l => l.addEventListener('click', closeMobileNav));

function closeMobileNav() {
  navBurger.classList.remove('open');
  navMobile.classList.remove('open');
  document.body.style.overflow = '';
}

// ─── 2. HERO BG ZOOM IN ──────────────────────────────────────────────────────
window.addEventListener('load', () => {
  const heroBg = document.getElementById('heroBg');
  if (heroBg) setTimeout(() => heroBg.classList.add('loaded'), 100);
});

// ─── 3. PARALLAX HERO ───────────────────────────────────────────────────────
const heroBg = document.getElementById('heroBg');
window.addEventListener('scroll', () => {
  if (!heroBg) return;
  heroBg.style.transform = `translateY(${window.scrollY * 0.3}px) scale(1)`;
}, { passive: true });

// ─── 4. PARTÍCULAS HERO ────────────────────────────────────────────────────
(function spawnParticles() {
  const container = document.getElementById('heroParticles');
  if (!container) return;
  const colors = ['rgba(204,255,0,', 'rgba(255,77,0,', 'rgba(255,255,255,'];
  for (let i = 0; i < 22; i++) {
    const p = document.createElement('div');
    const size = Math.random() * 70 + 15;
    const col = colors[Math.floor(Math.random() * colors.length)];
    p.classList.add('particle');
    p.style.cssText = `
      width:${size}px; height:${size}px;
      left:${Math.random() * 100}%; top:${Math.random() * 100}%;
      background:${col}${(Math.random() * 0.12 + 0.03).toFixed(2)});
      animation-delay:${(Math.random() * 6).toFixed(2)}s;
      animation-duration:${(Math.random() * 5 + 5).toFixed(2)}s;
    `;
    container.appendChild(p);
  }
})();

// ─── 5. REVEAL ON SCROLL ─────────────────────────────────────────────────────
const revealObs = new IntersectionObserver((entries) => {
  entries.forEach(entry => {
    if (entry.isIntersecting) {
      entry.target.classList.add('visible');
      revealObs.unobserve(entry.target);
    }
  });
}, { threshold: 0.12, rootMargin: '0px 0px -60px 0px' });

document.querySelectorAll('.reveal, .reveal-left, .reveal-right').forEach(el => revealObs.observe(el));

// ─── 6. SELECCION DE FECHA (FLATPICKR) ───────────────────────────────────────
(function initDatepicker() {
  const input = document.getElementById('fecha');
  if (!input) return;
  if (typeof flatpickr !== 'undefined') {
    flatpickr(input, {
      locale: 'es',
      minDate: "today",
      dateFormat: "Y-m-d",
      disableMobile: "true",
      onChange: actualizarHorariosDisponibles
    });
  } else {
    const d = new Date();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    input.min = `${d.getFullYear()}-${mm}-${dd}`;
  }
})();

// ─── 6b. HORARIOS OCUPADOS (FIREBASE) ───────────────────────────────────────
// Duración en horas de cada opción
const DURACION_HORAS = { '1 hora': 1, '1 hora y media': 1.5, '2 horas': 2 };

let turnosCache = []; // Caché local sincronizada con Firebase

// Suscripción en tiempo real a Firestore
onSnapshot(collection(db, "turnos"), (snapshot) => {
  turnosCache = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
  actualizarHorariosDisponibles();
});

function getOcupados(fecha, canchaSel) {
  // Validar que turnosCache sea un array
  if (!Array.isArray(turnosCache)) return new Set();

  const turnosFiltrados = turnosCache.filter(t => t.fecha === fecha && t.cancha === canchaSel);

  // Construir un Set de slots de 1h bloqueados por cada turno
  const ocupados = new Set();
  turnosFiltrados.forEach(t => {
    if (!t.hora || !t.hora.includes(':')) return;
    const horaInicio = parseInt(t.hora.split(':')[0], 10);
    const duracion = DURACION_HORAS[t.duracion] || 1;
    for (let h = horaInicio; h < horaInicio + duracion; h++) ocupados.add(h);
  });
  return ocupados;
}

function actualizarHorariosDisponibles() {
  const fechaInput = document.getElementById('fecha');
  const canchaInput = document.getElementById('cancha');
  if (!fechaInput || !canchaInput) return;

  const fecha = fechaInput.value;
  const cancha = canchaInput.value;
  const horaSelect = document.getElementById('hora');
  if (!horaSelect) return;

  // Resetear options
  Array.from(horaSelect.options).forEach(opt => {
    opt.disabled = false;
    opt.textContent = opt.value || 'Seleccioná un horario...';
    opt.style.color = '';
  });

  if (!fecha || !cancha) return;

  const ocupados = getOcupados(fecha, cancha);
  if (ocupados.size === 0) return;

  // Deshabilitar slots ocupados
  Array.from(horaSelect.options).forEach(opt => {
    if (!opt.value) return; // placeholder
    const h = parseInt(opt.value.split(':')[0], 10);
    if (ocupados.has(h)) {
      opt.disabled = true;
      opt.textContent = `${opt.value} — 🔴 Ocupado`;
      opt.style.color = '#ef4444'; // Rojo fuerte
      // Si el usuario ya tenía ese horario seleccionado, limpiarlo
      if (horaSelect.value === opt.value) horaSelect.value = '';
    }
  });
}

// ─── 6c. SINCRONIZACION ─────────────────────────────────────────────────────
// Ya manejada por onSnapshot arriba.
// window.addEventListener('storage', ...) removido ya que usamos Firebase.

// Disparar cuando cambie fecha o cancha
document.getElementById('fecha').addEventListener('change', actualizarHorariosDisponibles);
document.getElementById('cancha').addEventListener('change', actualizarHorariosDisponibles);

// ─── 7. PRECIO PREVIEW ───────────────────────────────────────────────────────
const canchaSelect = document.getElementById('cancha');
const duracionSelect = document.getElementById('duracion');
const pricePreview = document.getElementById('pricePreview');
const totalAmount = document.getElementById('totalAmount');
const señaAviso = document.getElementById('señaAviso');
const señaMonto = document.getElementById('señaMonto');

function updatePrice() {
  const cancha = canchaSelect.value;
  const duracion = duracionSelect.value;
  if (!cancha || !duracion) {
    pricePreview.classList.remove('show');
    if (señaAviso) señaAviso.style.display = 'none';
    return;
  }
  const total = (PRECIOS[cancha] || 0) * (MULTIPLICADORES[duracion] || 1);
  const seña = Math.ceil(total * 0.30);
  totalAmount.textContent = `$${total.toLocaleString('es-AR')}`;
  pricePreview.classList.add('show');
  if (señaAviso) {
    señaMonto.textContent = ` — $${seña.toLocaleString('es-AR')}`;
    señaAviso.style.display = 'flex';
  }
}
canchaSelect.addEventListener('change', updatePrice);
duracionSelect.addEventListener('change', updatePrice);

// Re-verificar disponibilidad cuando cambia la cancha (ya enlazado arriba, pero updatePrice también
// necesita dispararse primero — el orden de los listeners es correcto).

// ─── 8. FORM → WHATSAPP ──────────────────────────────────────────────────────
const bookingForm = document.getElementById('bookingForm');
const modalOverlay = document.getElementById('modalOverlay');
bookingForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  
  // 1. Obtener datos
  const nombre = document.getElementById('nombre').value.trim();
  const telefono = document.getElementById('telefono').value.trim();
  const cancha = document.getElementById('cancha').value;
  const duracion = document.getElementById('duracion').value;
  const fecha = document.getElementById('fecha').value;
  const hora = document.getElementById('hora').value;
  const notas = document.getElementById('notas').value.trim();

  // 2. Validación básica
  if (!nombre || !telefono || !cancha || !duracion || !fecha || !hora) {
    showToast('⚠️ Por favor completa todos los campos del formulario.');
    return;
  }

  const submitBtn = document.getElementById('submitBooking');
  const oldText = submitBtn.innerHTML;
  
  try {
    // 3. Mostrar estado de carga
    submitBtn.classList.add('loading');
    submitBtn.disabled = true;
    submitBtn.innerHTML = '<span>Procesando reserva...</span>';

    // 4. Preparar datos para Firestore
    const total = (PRECIOS[cancha] || 0) * (MULTIPLICADORES[duracion] || 1);
    const seña = Math.ceil(total * 0.30);
    const nuevoTurno = {
      nombre, telefono, cancha, duracion, fecha, hora, notas,
      total, sena: seña, createdAt: new Date().toISOString(),
      estado: 'pendiente'
    };

    // 5. Guardar en FIREBASE (Esto asegura que aparezca en admin.html)
    console.log("Intentando guardar reserva:", nuevoTurno);
    try {
      const docRef = await addDoc(collection(db, "turnos"), nuevoTurno);
      console.log("✅ Guardado exitoso con ID:", docRef.id);
    } catch (dbError) {
      console.error("❌ ERROR ESPECÍFICO DE FIREBASE:", dbError.code, dbError.message);
      throw dbError; // Re-lanzamos para que llegue al catch principal
    }

    // 6. Preparar y abrir WhatsApp
    const [y, m, d] = fecha.split('-');
    const fechaFmt = `${d}/${m}/${y}`;
    const lineas = [
      `*SOLICITUD DE TURNO — PÁDEL CLUB* 🎾`,
      `----------------------------------------`,
      `Estimados, solicito confirmar la siguiente reserva:`,
      ``,
      `👤 *Cliente:* ${nombre}`,
      `📱 *Contacto:* ${telefono}`,
      ``,
      `🏟️ *Cancha:* ${canchaLabel(cancha)}`,
      `📅 *Fecha:* ${fechaFmt}`,
      `🕐 *Horario:* ${hora} hs (${duracion})`,
      ``,
      `💰 *Inversión Total:* $${total.toLocaleString('es-AR')}`,
      `💳 *Seña (30%):* $${seña.toLocaleString('es-AR')}`,
      `🏦 *Alias Mercado Pago:* san.mezza`,
      ``,
      notas ? `📝 *Notas adicionales:* ${notas}\n` : "",
      `⚠️ *Importante:* El turno quedará confirmado una vez enviado el comprobante de la seña correspondiente.`,
      ``,
      `_Enviado desde el Sistema de Gestión de Pádel Club_`,
    ].filter(l => l !== null).join('\n');

    const waUrl = `https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(lineas)}`;
    window.open(waUrl, '_blank');

    // 7. Éxito visual y reset
    modalOverlay.classList.add('open');
    bookingForm.reset();
    if (typeof updatePrice === 'function') updatePrice();
    if (typeof actualizarHorariosDisponibles === 'function') actualizarHorariosDisponibles();

  } catch (error) {
    console.error("Error en el proceso de reserva:", error);
    showToast('❌ Hubo un error al procesar tu reserva. Reintenta por favor.');
  } finally {
    // Restaurar botón
    submitBtn.classList.remove('loading');
    submitBtn.disabled = false;
    submitBtn.innerHTML = oldText;
  }
});


modalClose.addEventListener('click', () => modalOverlay.classList.remove('open'));
modalOverlay.addEventListener('click', e => { if (e.target === modalOverlay) modalOverlay.classList.remove('open'); });

// ─── 9. TOAST DE ERROR ────────────────────────────────────────────────────────
function showToast(msg) {
  document.querySelector('.toast-notif')?.remove();
  const t = document.createElement('div');
  t.className = 'toast-notif';
  t.textContent = msg;
  t.style.cssText = `
    position:fixed; bottom:5rem; left:50%; transform:translateX(-50%);
    background:#131920; color:#f87171;
    border:1px solid rgba(248,113,113,0.4);
    padding:.85rem 1.5rem; border-radius:8px;
    font-size:.9rem; font-weight:600;
    z-index:9999; box-shadow:0 8px 30px rgba(0,0,0,.5);
    animation:fadeUp .3s ease;
    white-space:nowrap;
  `;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 4000);
}

// ─── 10. SMOOTH SCROLL ───────────────────────────────────────────────────────
document.querySelectorAll('a[href^="#"]').forEach(a => {
  a.addEventListener('click', e => {
    const target = document.querySelector(a.getAttribute('href'));
    if (target) {
      e.preventDefault();
      window.scrollTo({ top: target.getBoundingClientRect().top + window.scrollY - 80, behavior: 'smooth' });
    }
  });
});

// ─── 11. INICIAR REVEALS VISIBLES AL CARGAR ──────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  setTimeout(() => {
    document.querySelectorAll('.reveal, .reveal-left, .reveal-right').forEach(el => {
      if (el.getBoundingClientRect().top < window.innerHeight * 0.9) el.classList.add('visible');
    });
  }, 250);
});

// ─── 12. CONTADOR ANIMADO EN STATS ───────────────────────────────────────────
function animateCounter(el, target, suffix = '') {
  const duration = 1800;
  const start = performance.now();
  const isFloat = String(target).includes('.');

  const tick = (now) => {
    const progress = Math.min((now - start) / duration, 1);
    const eased = 1 - Math.pow(1 - progress, 3);
    const value = isFloat
      ? (eased * target).toFixed(1)
      : Math.floor(eased * target);
    el.textContent = value + suffix;
    if (progress < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

const statsObserver = new IntersectionObserver((entries) => {
  entries.forEach(entry => {
    if (!entry.isIntersecting) return;
    entry.target.querySelectorAll('.stat-num[data-target]').forEach(el => {
      animateCounter(el, parseFloat(el.dataset.target), el.dataset.suffix || '');
    });
    statsObserver.unobserve(entry.target);
  });
}, { threshold: 0.5 });

const statsBar = document.querySelector('.hero-stats');
if (statsBar) statsObserver.observe(statsBar);

console.log('%c🎾 PÁDEL CLUB — Córdoba, Argentina', 'color:#ccff00;font-size:1.2rem;font-weight:bold;');
console.log('%cReservá tu turno y jugá como un pro 🚀', 'color:#ff4d00;font-size:.9rem;');

// ─── 13. SISTEMA DE PERFIL CLIENTE (LOCAL) ───────────────────────────────────
const loginOverlay = document.getElementById('loginOverlay');
const loginClose = document.getElementById('loginClose');
const btnUserLogin = document.getElementById('btnUserLogin');
const btnUserLoginMob = document.getElementById('btnUserLoginMob');
const loginForm = document.getElementById('loginForm');
const profilePanel = document.getElementById('profilePanel');
const btnLogout = document.getElementById('btnLogout');

// Variables Form de Reserva para autocompletar
const elReservaNombre = document.getElementById('nombre');
const elReservaTel = document.getElementById('telefono');

function loadClientProfile() {
  const sessionData = localStorage.getItem('padelClientSession');
  if (sessionData) {
    const user = JSON.parse(sessionData);
    // Cambiar texto de los botones de Nav
    if (btnUserLogin) {
      btnUserLogin.innerHTML = `👤 ${user.nombre.split(' ')[0]}`;
      btnUserLogin.style.color = 'var(--cyan)';
      btnUserLogin.style.borderColor = 'var(--cyan)';
    }
    if (btnUserLoginMob) btnUserLoginMob.innerHTML = `👤 ${user.nombre.split(' ')[0]}`;
    
    // Autocompletar la reserva
    if (elReservaNombre) elReservaNombre.value = user.nombre;
    if (elReservaTel) elReservaTel.value = user.telefono;

    // Configurar layout del modal
    loginForm.style.display = 'none';
    profilePanel.style.display = 'block';
    document.getElementById('pAvatar').textContent = user.nombre.charAt(0).toUpperCase();
    document.getElementById('pName').textContent = user.nombre;
    document.getElementById('pTel').textContent = user.telefono;
    document.getElementById('loginTitle').textContent = 'Tu Perfil';
  } else {
    // Estado deslogueado
    if (btnUserLogin) {
      btnUserLogin.innerHTML = 'Iniciar Sesión';
      btnUserLogin.style.color = '';
      btnUserLogin.style.borderColor = '';
    }
    if (btnUserLoginMob) btnUserLoginMob.innerHTML = 'Iniciar Sesión';
    
    // Configurar layout del modal
    loginForm.style.display = 'flex';
    profilePanel.style.display = 'none';
    document.getElementById('loginTitle').textContent = 'Bienvenido Jugador';
    loginForm.reset();
  }
}

// Abrir Modal
function openLoginModal(e) {
  if (e) e.preventDefault();
  loadClientProfile();
  loginOverlay.classList.add('open');
  // Cerrar mobile nav si estaba abierto
  const navMob = document.getElementById('navMobile');
  if (navMob) navMob.classList.remove('open');
}

if (btnUserLogin) btnUserLogin.addEventListener('click', openLoginModal);
if (btnUserLoginMob) btnUserLoginMob.addEventListener('click', openLoginModal);

// Cerrar Modal
if (loginClose) loginClose.addEventListener('click', () => loginOverlay.classList.remove('open'));
if (loginOverlay) {
  loginOverlay.addEventListener('click', e => {
    if (e.target === loginOverlay) loginOverlay.classList.remove('open');
  });
}

// Submitir Formulario de Login
if (loginForm) {
  loginForm.addEventListener('submit', e => {
    e.preventDefault();
    const nombre = document.getElementById('lNombre').value.trim();
    const tel = document.getElementById('lTelefono').value.trim();
    if (!nombre || !tel) {
      showToast('⚠️ Ingresá tu nombre y teléfono para continuar.');
      return;
    }
    const user = { nombre, telefono: tel };
    localStorage.setItem('padelClientSession', JSON.stringify(user));
    showToast('✅ ¡Sesión iniciada con éxito!');
    loadClientProfile();
    loginOverlay.classList.remove('open');
  });
}

// Cerrar Sesión
if (btnLogout) {
  btnLogout.addEventListener('click', () => {
    localStorage.removeItem('padelClientSession');
    if (elReservaNombre) elReservaNombre.value = '';
    if (elReservaTel) elReservaTel.value = '';
    showToast('👋 ¡Sesión cerrada!');
    loadClientProfile();
    loginOverlay.classList.remove('open');
  });
}

// Iniciar estado
document.addEventListener('DOMContentLoaded', loadClientProfile);
