/* =============================================
   FITNESS REAL v2 — app.js
   Tono: entrenador argentino, directo, sin IA genérica
   ============================================= */

'use strict';

// ══════════════════════════════════════════════
//  CONFIG
// ══════════════════════════════════════════════
const MAX_USES   = 3;
let   tone       = 'motivador';

// ══════════════════════════════════════════════
//  USAGE COUNTER
// ══════════════════════════════════════════════
function getUsage() {
  const today = new Date().toDateString();
  try {
    const d = JSON.parse(localStorage.getItem('fr_usage') || '{}');
    if (d.date !== today) return { date: today, count: 0 };
    return d;
  } catch { return { date: today, count: 0 }; }
}

function saveUsage(u) {
  try { localStorage.setItem('fr_usage', JSON.stringify(u)); } catch {}
}

function incrementUsage() {
  const u = getUsage();
  u.count++;
  saveUsage(u);
  renderCounter();
}

function canUse() {
  const u = getUsage();
  if (u.count >= MAX_USES) { openPaywall(); return false; }
  return true;
}

function renderCounter() {
  const u = getUsage();
  document.getElementById('usageCount').textContent = u.count;
  const pill = document.getElementById('usagePill');
  if (u.count >= MAX_USES) {
    pill.style.borderColor = 'rgba(255,59,59,0.4)';
    pill.style.color = '#ff6b6b';
  }
}

// ══════════════════════════════════════════════
//  PAYWALL
// ══════════════════════════════════════════════
function openPaywall()  { document.getElementById('paywallOverlay').classList.remove('hidden'); }
function closePaywall() { document.getElementById('paywallOverlay').classList.add('hidden'); }
function handleUpgrade() { alert('Integración de pago próximamente. ¡Gracias por el interés!'); }

// ══════════════════════════════════════════════
//  NAVIGATION
// ══════════════════════════════════════════════
document.querySelectorAll('.tool-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tool-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    const id = btn.dataset.tool;
    document.querySelectorAll('.tool-section').forEach(s => {
      s.classList.toggle('active', false);
      s.classList.toggle('hidden', true);
    });
    const sec = document.getElementById('tool-' + id);
    sec.classList.remove('hidden');
    requestAnimationFrame(() => sec.classList.add('active'));
  });
});

document.querySelectorAll('.tone-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tone-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    tone = btn.dataset.tone;
  });
});

// ══════════════════════════════════════════════
//  HELPERS
// ══════════════════════════════════════════════
function loading(id) {
  const el = document.getElementById(id);
  el.classList.remove('hidden');
  el.innerHTML = `<div class="r-loading">
    <div class="r-spinner"></div>
    <div class="r-spin-txt">ANALIZANDO...</div>
  </div>`;
}

// Typewriter effect
function typewriterRender(el, html) {
  el.classList.remove('hidden');
  el.innerHTML = html;
  // Animate children staggered
  const children = el.children;
  Array.from(children).forEach((child, i) => {
    child.style.opacity = '0';
    child.style.transform = 'translateY(8px)';
    child.style.transition = 'opacity 0.25s ease, transform 0.25s ease';
    setTimeout(() => {
      child.style.opacity = '1';
      child.style.transform = 'translateY(0)';
    }, i * 60);
  });
}

function rnd(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

// ══════════════════════════════════════════════
//  TONE TEXTS — Entrenador argentino real
// ══════════════════════════════════════════════
const T = {
  motivador: {
    rutinaOk:     "Está decente, pero siempre hay margen para mejorar.",
    closing:      ["Dale, aplicalo esta semana y en un mes notás la diferencia.", "Hacelo. No lo pienses más.", "Esta semana lo cambiás y en 4 semanas agradecés haber leído esto."],
    excusaFirme:  "Basta de pensar. Ponete la ropa y salí.",
  },
  estricto: {
    rutinaOk:     "Tiene cosas bien, pero no es suficiente para quedarse tranquilo.",
    closing:      ["Ejecutá. Sin debate.", "Cambialo mañana o seguís en el mismo lugar en 6 meses.", "No hay otra forma de hacerlo."],
    excusaFirme:  "Suficiente. Cerrá esto y andá al gym.",
  },
  amigable: {
    rutinaOk:     "Tiene buena base, hay cosas para pulir.",
    closing:      ["Cualquier duda me preguntás, pero lo que te dije es suficiente para arrancar.", "Un paso a la vez, sin apuro.", "Con estos cambios en 3-4 semanas ya vas a notar algo."],
    excusaFirme:  "Intentalo con lo que tenés. No necesitás condiciones perfectas.",
  },
};

function closing() { return rnd(T[tone].closing); }

// ══════════════════════════════════════════════
//  ① ANALIZADOR DE RUTINA
// ══════════════════════════════════════════════

// Aliases de músculos (keywords → grupo)
const MUSCLE_KW = {
  pecho:    ['pecho','press banca','press inclinado','press declive','aperturas','fondos','flies','butterfly','fly','push up','flexion'],
  espalda:  ['espalda','dominadas','remo','jalones','pulldown','pull down','pull-down','jalón','deadlift','trapecio','hiperextension','rack pull'],
  piernas:  ['piernas','sentadilla','prensa','leg press','zancadas','estocadas','cuadriceps','isquios','femoral','leg curl','leg extension','peso muerto','rdl','rumano'],
  gluteos:  ['gluteos','glúteos','hip thrust','kickback','abduccion','abducción','puente gluteos'],
  hombros:  ['hombros','press militar','press hombros','laterales','vuelo lateral','face pull','elevaciones frontales','elevaciones laterales','arnold'],
  biceps:   ['biceps','bíceps','curl','martillo','hammer curl','predicador','concentrado'],
  triceps:  ['triceps','tríceps','extension tricer','extensión tric','pushdown','press frances','press francés','fondos cerrados','skull','dips','tate press'],
  core:     ['core','abdominales','plancha','crunch','oblicuos','rueda','sit up','situp','dragon flag','ab'],
};

// Peso aproximado de cada ejercicio compuesto como "sets equivalentes"
function detectMuscleVolume(text) {
  const lower = text.toLowerCase();
  const vol = {};

  for (const [muscle, kws] of Object.entries(MUSCLE_KW)) {
    // Contar cuántas veces aparece cualquier keyword
    kws.forEach(kw => {
      if (lower.includes(kw)) {
        // Intentar sacar sets del contexto (Nxrep)
        // Buscamos el número antes del patrón "kw ..." cerca de "NxM" o "N series"
        const setsMatch = findSetsNearKeyword(lower, kw);
        vol[muscle] = (vol[muscle] || 0) + setsMatch;
      }
    });
  }
  return vol;
}

function findSetsNearKeyword(text, kw) {
  // Buscamos en ±80 chars alrededor del keyword
  const idx = text.indexOf(kw);
  if (idx === -1) return 0;
  const window = text.slice(Math.max(0, idx - 80), idx + 80);

  // Patrón "4x10", "3 x 12", "4 series", "3sets"
  const m1 = window.match(/(\d+)\s*[xX×]\s*\d+/);
  const m2 = window.match(/(\d+)\s*(?:series|sets)/);
  if (m1) return parseInt(m1[1]);
  if (m2) return parseInt(m2[1]);
  return 3; // asumimos 3 sets si no encuentra número
}

function countTrainingDays(text) {
  const dayKws = ['lunes','martes','miercoles','miércoles','jueves','viernes','sabado','sábado','domingo',
                  'día 1','dia 1','día 2','dia 2','día 3','dia 3','día 4','dia 4','día 5','dia 5',
                  'día 6','dia 6','day 1','day 2','day 3','day 4','day 5'];
  return dayKws.filter(d => text.toLowerCase().includes(d)).length;
}

function detectSplitType(text, vol, days) {
  const lower = text.toLowerCase();
  const muscleCount = Object.keys(vol).length;

  if (lower.includes('push') && lower.includes('pull') && (lower.includes('leg') || lower.includes('pata'))) return 'ppl';
  if (lower.includes('full body') || lower.includes('fullbody')) return 'full';
  if (days >= 5 && muscleCount >= 5) return 'bro';
  if (days === 4 && (lower.includes('upper') || lower.includes('lower') || lower.includes('tren superior') || lower.includes('tren inferior'))) return 'ul';
  if (days >= 4 && muscleCount >= 4) return 'ul_approx';
  if (days <= 3 && muscleCount >= 4) return 'full_approx';
  return 'mixto';
}

function analyzeRutina() {
  if (!canUse()) return;
  const input = document.getElementById('rutinaInput').value.trim();
  if (!input || input.length < 40) {
    alert('Escribí tu rutina con los ejercicios, sets y días. Necesito más detalle para analizarla bien.');
    return;
  }

  loading('rutinaResult');
  incrementUsage();

  setTimeout(() => {
    const vol     = detectMuscleVolume(input);
    const days    = countTrainingDays(input);
    const split   = detectSplitType(input, vol, days);
    const muscles = Object.keys(vol);
    const totalSets = Object.values(vol).reduce((a, b) => a + b, 0);

    const issues  = [];
    const goods   = [];
    const fixes   = [];

    // ── Análisis de volumen por músculo ──
    const OPTIMAL_MIN = 10, OPTIMAL_MAX = 20;
    const volChips = [];

    for (const [m, sets] of Object.entries(vol)) {
      if (sets < OPTIMAL_MIN) {
        volChips.push({ name: muscleLabel(m), sets, status: 'low' });
      } else if (sets > OPTIMAL_MAX) {
        volChips.push({ name: muscleLabel(m), sets, status: 'high' });
      } else {
        volChips.push({ name: muscleLabel(m), sets, status: 'ok' });
      }
    }

    // ── Frecuencia (Bro Split) ──
    if (split === 'bro') {
      issues.push({
        type: 'error',
        title: 'Frecuencia 1: el error más común del gym',
        body: `Entrenás cada músculo una sola vez por semana. Con eso estás dejando 3-4 días de síntesis proteica sin aprovechar. La ciencia es clara: frecuencia 2 genera 40% más hipertrofia al año sin agregar un minuto extra al gym.`
      });
      fixes.push({
        n: 1,
        text: `Pasate a un <strong>Upper/Lower de 4 días</strong> o a un <strong>Push/Pull/Legs de 6 días</strong>. Bajás el volumen por sesión y subís la frecuencia. Es el mismo tiempo total, mejor distribuido.`
      });
    }

    // ── Split PPL ──
    if (split === 'ppl') {
      goods.push({ title: 'Push/Pull/Legs detectado ✓', body: 'Uno de los mejores splits que existen si lo hacés con frecuencia 2 (PPL x2 en 6 días). Bien distribuido.' });
    }

    // ── Full Body ──
    if ((split === 'full' || split === 'full_approx') && days >= 3) {
      goods.push({ title: 'Full Body bien aplicado ✓', body: 'Con 3+ días de full body tenés frecuencia 3 natural por músculo. Es el split más eficiente para ganar fuerza base.' });
    }

    // ── Volumen bajo general ──
    const lowVol = volChips.filter(c => c.status === 'low');
    if (lowVol.length > 0) {
      const names = lowVol.map(c => c.name).join(', ');
      issues.push({
        type: 'warn',
        title: `Volumen insuficiente en: ${names}`,
        body: `Necesitás un mínimo de 10 sets semanales por músculo para estimular hipertrofia. Con menos que eso, estás manteniendo en el mejor caso.`
      });
      fixes.push({
        n: fixes.length + 1,
        text: `Para ${names}: agregá 1-2 ejercicios más por semana o una segunda sesión de ese grupo. Si ya entrenás 5 días, reacomodá el split para meter el músculo dos veces.`
      });
    }

    // ── Volumen excesivo ──
    const highVol = volChips.filter(c => c.status === 'high');
    if (highVol.length > 0) {
      const names = highVol.map(c => c.name).join(', ');
      issues.push({
        type: 'warn',
        title: `Sobrevolumen en: ${names}`,
        body: `Más de 20 sets por músculo por semana para la mayoría de personas es contraproducente. El músculo no puede recuperarse y el rendimiento cae. Más no es mejor.`
      });
      fixes.push({
        n: fixes.length + 1,
        text: `Bajá a 12-16 sets semanales para ${names}. Mejor 4 series al fallo que 8 a media máquina.`
      });
    }

    // ── Sin piernas ──
    const hasLegs = vol['piernas'] || vol['gluteos'];
    if (!hasLegs) {
      issues.push({
        type: 'error',
        title: 'No estás entrenando piernas',
        body: `Las piernas son el 50% de tu masa muscular. Sin trabajo de piernas bajás la producción de testosterona y GH, los dos principales drivers del crecimiento general. No es opcional.`
      });
      fixes.push({
        n: fixes.length + 1,
        text: `Metele mínimo 2 sesiones de piernas por semana: <strong>sentadilla + peso muerto rumano</strong> es lo mínimo necesario. Si no tenés tiempo, integralo al full body.`
      });
    }

    // ── Días de descanso ──
    const hasRest = input.toLowerCase().match(/descanso|rest|libre|off|recuper/);
    if (!hasRest && days >= 5) {
      issues.push({
        type: 'warn',
        title: 'No veo días de descanso',
        body: `Entrenar todos los días sin descanso no es más efectivo — es una forma segura de no progresar y terminar lesionado. El músculo crece en el descanso, no en el gym.`
      });
      fixes.push({ n: fixes.length + 1, text: 'Metele 1-2 días de descanso activo (caminata, stretching). Tu sistema nervioso lo va a agradecer.' });
    }

    // ── Sin problemas ──
    if (issues.length === 0) {
      goods.push({ title: 'Estructura sólida ✓', body: T[tone].rutinaOk + ' Chequeá el volumen por músculo abajo y la distribución semanal.' });
    }

    // ── HTML ──
    let html = `
      <span class="r-tag tag-y">ANÁLISIS COMPLETADO</span>
      <h3 class="r-title">Tu Rutina</h3>
      <p class="r-meta">Split detectado: <strong>${splitLabel(split)}</strong> · ${days > 0 ? days + ' días' : 'días no detectados'} · ~${totalSets} sets totales estimados</p>
      <hr class="r-divider">`;

    // Chips de volumen por músculo
    if (volChips.length > 0) {
      html += `<p class="r-section-title">Volumen por músculo / semana</p>
        <div class="vol-row">`;
      volChips.forEach(c => {
        const cls = c.status === 'low' ? 'vc-low' : c.status === 'high' ? 'vc-high' : 'vc-ok';
        const icon = c.status === 'low' ? '↓' : c.status === 'high' ? '↑' : '✓';
        html += `<span class="vol-chip ${cls}">${icon} ${c.name} <strong>${c.sets}s</strong></span>`;
      });
      html += `</div>`;
    }

    // Cosas buenas
    goods.forEach(g => {
      html += `<div class="r-block rb-ok"><b>${g.title}</b><span>${g.body}</span></div>`;
    });

    // Problemas
    if (issues.length > 0) {
      html += `<p class="r-section-title">Lo que hay que cambiar</p>`;
      issues.forEach(iss => {
        const cls = iss.type === 'error' ? 'rb-error' : 'rb-warn';
        html += `<div class="r-block ${cls}"><b>${iss.title}</b><span>${iss.body}</span></div>`;
      });
    }

    // Fixes
    if (fixes.length > 0) {
      html += `<div class="r-action"><p class="r-action-title">⚡ CÓMO LO ARREGLÁS</p>`;
      fixes.forEach(f => {
        html += `<p><strong>${f.n}.</strong> ${f.text}</p>`;
      });
      html += `<p class="closing">${closing()}</p></div>`;
    }

    typewriterRender(document.getElementById('rutinaResult'), html);
  }, 800);
}

function muscleLabel(m) {
  const map = { pecho:'Pecho', espalda:'Espalda', piernas:'Piernas', gluteos:'Glúteos', hombros:'Hombros', biceps:'Bíceps', triceps:'Tríceps', core:'Core' };
  return map[m] || m;
}
function splitLabel(s) {
  const map = { bro:'Bro Split (frecuencia 1)', ppl:'Push/Pull/Legs', full:'Full Body', ul:'Upper/Lower', ul_approx:'Upper/Lower aprox.', full_approx:'Full Body aprox.', mixto:'Mixto' };
  return map[s] || s;
}

// ══════════════════════════════════════════════
//  ② ANALIZADOR DE DIETA
// ══════════════════════════════════════════════

// Base de datos de alimentos argentinos con kcal y proteína cada 100g (o por unidad)
const FOODS = [
  // [keyword, kcal, prot_g, porción_g_o_unidad, es_unidad, nombre]
  ['huevo',       70,  6,    1,    true,  'Huevo'],
  ['claras',      17,  3.6,  30,   false, 'Claras'],
  ['pechuga',     165, 31,   150,  false, 'Pechuga de pollo'],
  ['pollo',       165, 25,   200,  false, 'Pollo'],
  ['milanesa',    220, 22,   150,  false, 'Milanesa'],
  ['asado',       280, 25,   200,  false, 'Asado'],
  ['bife',        260, 27,   200,  false, 'Bife'],
  ['carne',       250, 26,   150,  false, 'Carne'],
  ['cerdo',       242, 27,   150,  false, 'Cerdo'],
  ['salmon',      208, 20,   150,  false, 'Salmón'],
  ['atun',        132, 29,   1,    true,  'Lata de atún'],
  ['sardina',     208, 25,   100,  false, 'Sardinas'],
  ['whey',        120, 25,   1,    true,  'Scoop de whey'],
  ['proteina',    120, 25,   1,    true,  'Scoop de proteína'],
  ['arroz',       130, 2.7,  200,  false, 'Arroz cocido'],
  ['fideos',      131, 5,    200,  false, 'Fideos cocidos'],
  ['pasta',       131, 5,    200,  false, 'Pasta'],
  ['papa',        77,  2,    150,  false, 'Papa'],
  ['batata',      86,  1.6,  150,  false, 'Batata'],
  ['avena',       390, 17,   60,   false, 'Avena'],
  ['pan',         250, 8,    50,   false, 'Pan'],
  ['tostada',     50,  1.5,  1,    true,  'Tostada'],
  ['factura',     300, 5,    1,    true,  'Factura'],
  ['medialuna',   200, 4,    1,    true,  'Medialuna'],
  ['galletita',   30,  0.5,  1,    true,  'Galletita'],
  ['alfajor',     280, 4,    1,    true,  'Alfajor'],
  ['leche',       61,  3.2,  250,  false, 'Leche'],
  ['yogur',       60,  3.5,  200,  false, 'Yogur'],
  ['queso',       360, 25,   40,   false, 'Queso'],
  ['ricota',      138, 11,   100,  false, 'Ricota'],
  ['manteca',     717, 0.9,  15,   false, 'Manteca'],
  ['aceite',      884, 0,    10,   false, 'Aceite'],
  ['mayonesa',    680, 1,    20,   false, 'Mayonesa'],
  ['banana',      89,  1.1,  1,    true,  'Banana'],
  ['manzana',     52,  0.3,  1,    true,  'Manzana'],
  ['naranja',     47,  0.9,  1,    true,  'Naranja'],
  ['ensalada',    25,  1.5,  150,  false, 'Ensalada'],
  ['zanahoria',   41,  0.9,  100,  false, 'Zanahoria'],
  ['brocoli',     34,  2.8,  150,  false, 'Brócoli'],
  ['coca',        42,  0,    350,  false, 'Gaseosa'],
  ['gaseosa',     42,  0,    350,  false, 'Gaseosa'],
  ['jugo',        45,  0,    200,  false, 'Jugo'],
  ['cerveza',     43,  0.5,  350,  false, 'Cerveza'],
  ['cafe',        5,   0.3,  200,  false, 'Café'],
  ['mate',        3,   0,    200,  false, 'Mate'],
  ['azucar',      387, 0,    10,   false, 'Azúcar'],
  ['miel',        304, 0.3,  20,   false, 'Miel'],
  ['mermelada',   250, 0.5,  20,   false, 'Mermelada'],
  ['chocolate',   546, 4.9,  30,   false, 'Chocolate'],
  ['helado',      207, 3.5,  100,  false, 'Helado'],
  ['pizza',       266, 11,   100,  false, 'Pizza'],
  ['hamburguesa', 295, 17,   1,    true,  'Hamburguesa'],
  ['empanada',    220, 8,    1,    true,  'Empanada'],
  ['medialunas',  200, 4,    1,    true,  'Medialuna'],
  ['tarta',       300, 8,    150,  false, 'Tarta'],
  ['sandwich',    380, 18,   1,    true,  'Sandwich'],
];

function estimateFood(text) {
  const lower = text.toLowerCase();
  let totalCal = 0, totalProt = 0;
  const found = [];

  for (const [kw, kcalPer, protPer, portion, isUnit, name] of FOODS) {
    if (!lower.includes(kw)) continue;

    // Buscamos cantidad antes o después del keyword
    const re1 = new RegExp(`(\\d+)\\s*(?:${kw})`);
    const re2 = new RegExp(`${kw}[^\\d]{0,10}(\\d+)`);
    const m1  = lower.match(re1);
    const m2  = lower.match(re2);
    let qty   = 1;
    if (m1) qty = parseInt(m1[1]);
    else if (m2) qty = parseInt(m2[1]);

    let cal, prot;
    if (isUnit) {
      cal  = kcalPer * qty;
      prot = protPer * qty;
    } else {
      cal  = Math.round((kcalPer / 100) * portion * qty);
      prot = Math.round((protPer / 100) * portion * qty * 10) / 10;
    }

    totalCal  += cal;
    totalProt += prot;
    found.push({ name, cal, prot });
  }

  return { totalCal: Math.round(totalCal), totalProt: Math.round(totalProt * 10) / 10, found };
}

function analyzeDieta() {
  if (!canUse()) return;
  const input    = document.getElementById('dietaInput').value.trim();
  const peso     = parseInt(document.getElementById('dietPeso').value) || 75;
  const objetivo = document.getElementById('dietObjetivo').value;

  if (!input || input.length < 20) {
    alert('Describí lo que comiste con más detalle (al menos los alimentos principales).');
    return;
  }

  loading('dietaResult');
  incrementUsage();

  setTimeout(() => {
    const { totalCal, totalProt, found } = estimateFood(input);

    // Targets
    const minProt = Math.round(peso * 1.6);
    const maxProt = Math.round(peso * 2.2);
    let targetCal;
    if      (objetivo === 'volumen')      targetCal = Math.round(peso * 38);
    else if (objetivo === 'definicion')   targetCal = Math.round(peso * 28);
    else                                  targetCal = Math.round(peso * 33);

    const calPct    = totalCal > 0 ? Math.min(Math.round((totalCal / targetCal) * 100), 150) : 0;
    const protOk    = totalProt >= minProt;
    const calLow    = totalCal > 0 && totalCal < targetCal * 0.82;
    const calHigh   = totalCal > 0 && totalCal > targetCal * 1.18;
    const calOk     = totalCal > 0 && !calLow && !calHigh;

    // Veredicto principal
    let veredicto, verClass;
    if (objetivo === 'volumen') {
      if (calLow && !protOk)        { veredicto = '❌ Poco combustible y poca proteína — vas a perder músculo'; verClass = 'rb-error'; }
      else if (calLow)              { veredicto = '⚠️ Calorías bajas para ganar — sumá carbohidratos'; verClass = 'rb-warn'; }
      else if (!protOk)             { veredicto = '⚠️ Calorías bien, pero la proteína es insuficiente'; verClass = 'rb-warn'; }
      else if (calHigh && protOk)   { veredicto = '⚠️ Superávit excesivo — vas a ganar más grasa de la necesaria'; verClass = 'rb-warn'; }
      else                          { veredicto = '✅ Esta dieta acompaña bien el objetivo de ganar músculo'; verClass = 'rb-ok'; }
    } else if (objetivo === 'definicion') {
      if (!protOk && calLow)        { veredicto = '❌ Déficit demasiado agresivo y poca proteína — catabolismo seguro'; verClass = 'rb-error'; }
      else if (!protOk)             { veredicto = '⚠️ Con tan poca proteína vas a perder músculo mientras bajás'; verClass = 'rb-warn'; }
      else if (calHigh)             { veredicto = '❌ Para bajar grasa, necesitás déficit — acá estás en superávit'; verClass = 'rb-error'; }
      else if (calOk && protOk)     { veredicto = '✅ Bien encaminada para bajar grasa sin perder músculo'; verClass = 'rb-ok'; }
      else                          { veredicto = '🔶 Pasable, hay cosas para ajustar'; verClass = 'rb-warn'; }
    } else {
      if (calOk && protOk)          { veredicto = '✅ Dieta equilibrada para mantenimiento'; verClass = 'rb-ok'; }
      else                          { veredicto = '⚠️ Hay ajustes para hacer'; verClass = 'rb-warn'; }
    }

    // Solución concreta
    const soluciones = [];
    if (!protOk) {
      const falta = minProt - totalProt;
      const pechugas = Math.ceil(falta / (165 * 0.31));
      const latas    = Math.ceil(falta / 29);
      soluciones.push(`Te faltan <strong>${falta}g de proteína</strong>. Agregá ${pechugas > 1 ? pechugas + ' pechugas de pollo' : '1 pechuga de pollo'} o ${latas} ${latas === 1 ? 'lata' : 'latas'} de atún al día, o un scoop de proteína en polvo (25-30g).`);
    }
    if (calLow && totalCal > 0) {
      const faltan = targetCal - totalCal;
      soluciones.push(`Te faltan <strong>~${faltan} kcal</strong>. Sumá una colación de arroz + pollo o avena con frutas y maní. No hagas déficit mayor al 20% o perdés músculo.`);
    }
    if (calHigh && totalCal > 0) {
      const sobran = totalCal - targetCal;
      soluciones.push(`Tenés <strong>~${sobran} kcal de más</strong>. Bajá porciones de pan, galletitas o azúcar. Son los que más kcal aportan sin saciarte.`);
    }
    if (calOk && protOk) {
      soluciones.push('Seguí así. La consistencia es lo único que importa a largo plazo.');
    }

    // Tabla de alimentos
    let tableHtml = '';
    if (found.length > 0) {
      tableHtml = `<table class="r-table">
        <tr><th>ALIMENTO</th><th>KCAL</th><th>PROT</th></tr>
        ${found.map(f => `<tr><td class="ename">${f.name}</td><td>${f.cal}</td><td>${f.prot}g</td></tr>`).join('')}
        <tr><td class="etotal">TOTAL EST.</td><td class="etotal">${totalCal} kcal</td><td class="etotal">${totalProt}g</td></tr>
      </table>`;
    } else {
      tableHtml = `<div class="r-block rb-warn"><b>No identifiqué alimentos específicos</b><span>Escribí los alimentos con sus nombres comunes (huevo, pollo, arroz, etc.) para un análisis preciso.</span></div>`;
    }

    const barClass  = calLow ? 'bar-low' : calHigh ? 'bar-high' : 'bar-ok';
    const calStatus = calLow  ? 'DÉFICIT EXCESIVO' : calHigh ? 'SUPERÁVIT EXCESIVO' : calOk ? 'EN RANGO' : 'NO ESTIMADO';

    const objLabel = { volumen: 'ganar músculo', definicion: 'bajar grasa', mantenimiento: 'mantener' }[objetivo];

    let html = `
      <span class="r-tag tag-y">ANÁLISIS COMPLETADO</span>
      <h3 class="r-title">Tu Dieta de Hoy</h3>
      <p class="r-meta">Peso: <strong>${peso}kg</strong> · Objetivo: <strong>${objLabel}</strong> · Target: <strong>${targetCal} kcal / ${minProt}-${maxProt}g prot</strong></p>
      <hr class="r-divider">

      <div class="macro-row">
        <div class="macro-card">
          <div class="mv">${totalCal > 0 ? totalCal : '?'}</div>
          <div class="ml">kcal estimadas</div>
        </div>
        <div class="macro-card">
          <div class="mv">${totalProt > 0 ? totalProt + 'g' : '?'}</div>
          <div class="ml">proteína est.</div>
        </div>
        <div class="macro-card">
          <div class="mv">${minProt}g</div>
          <div class="ml">proteína mínima</div>
        </div>
      </div>

      ${totalCal > 0 ? `
      <div class="bar-wrap">
        <div class="bar-label"><span>Calorías: ${calStatus}</span><span>${calPct}% del objetivo</span></div>
        <div class="bar-bg"><div class="bar-fill ${barClass}" style="width:${Math.min(calPct,100)}%"></div></div>
        <div class="bar-label"><span>0</span><span>Target: ${targetCal} kcal</span></div>
      </div>` : ''}

      <div class="r-block ${verClass}"><b>VEREDICTO</b><span>${veredicto}</span></div>

      <p class="r-section-title">Alimentos detectados</p>
      ${tableHtml}

      <div class="r-action">
        <p class="r-action-title">💡 QUÉ HACÉS MAÑANA</p>
        ${soluciones.map(s => `<p>${s}</p>`).join('')}
        <p class="closing">${closing()}</p>
      </div>`;

    typewriterRender(document.getElementById('dietaResult'), html);
  }, 800);
}

// ══════════════════════════════════════════════
//  ③ DESTRUCTOR DE EXCUSAS
// ══════════════════════════════════════════════

const EXCUSAS = [
  {
    kws: ['cansado','cansada','agotado','agotada','sin energia','sin energía','fatiga'],
    resp: {
      motivador: {
        diag:   'El cansancio mental y el cansancio físico no son lo mismo.',
        real:   'Llegaste cansado del laburo — eso es el sistema nervioso, no los músculos. El ejercicio a intensidad moderada baja el cortisol y te deja mejor de lo que llegaste. Está probado. El sofá lo empeora.',
        accion: 'Hacé 5 minutos de calentamiento. Si a los 10 minutos de entrenamiento no sentís mejor, parás. En el 95% de los casos eso no pasa.',
      },
      estricto: {
        diag:   'El cansancio es la excusa default de todos los que no progresan.',
        real:   'Los que tienen el cuerpo que querés van al gym cansados. Todos los días. La diferencia no es la genética ni el tiempo — es que ellos no negocian con las ganas.',
        accion: 'Ponete la ropa ya. No pensés, no analicés. La ropa primero.',
      },
      amigable: {
        diag:   'Llegar cansado al gym es lo más normal del mundo.',
        real:   'El truco es arrancar con menos intensidad. No hace falta que sea la mejor sesión de tu vida — una sesión al 70% suma igual al volumen semanal.',
        accion: 'Hacer algo liviano, aunque sea 25 minutos, vale más que cero. ¿Qué es lo más fácil que podrías hacer hoy?',
      },
    },
  },
  {
    kws: ['tiempo','no tengo tiempo','ocupado','ocupada','trabajo','reuniones','llegué tarde'],
    resp: {
      motivador: {
        diag:   'El tiempo no falta — falta prioridad.',
        real:   'Todo el mundo tiene 24 horas. Los que entrenan y trabajan igual que vos no tienen un código especial: pusieron el entrenamiento en el calendario como una reunión que no se cancela. Así de simple.',
        accion: 'Esta semana entrenás a las 6am o a las 10pm. Elegís la hora pero no el si. Anota en el celu: "Turno gym — inamovible".',
      },
      estricto: {
        diag:   'La falta de tiempo es la excusa más usada y más mentira.',
        real:   'El argentino promedio mira 3,5 horas de pantalla por día. Sacale 45 minutos. El tiempo existe, la prioridad no.',
        accion: '30 minutos de full body son suficientes. No necesitás una hora. ¿30 minutos de verdad no tenés?',
      },
      amigable: {
        diag:   'Los días con poco tiempo son los más difíciles, lo entiendo.',
        real:   'La buena noticia: con 30 minutos bien usados hacés el 80% del trabajo de una sesión larga. La frecuencia es más importante que la duración.',
        accion: 'Te armo una rutina de 30 minutos full body con 5 ejercicios. Probala y después me contás si fue tan imposible.',
      },
    },
  },
  {
    kws: ['llueve','lloviendo','lluvia','frio','frío','hace frio','calor','clima','temporal'],
    resp: {
      motivador: {
        diag:   'El gym tiene techo. Siempre.',
        real:   'Construyeron los gimnasios cubiertos precisamente para que el clima no sea excusa. La pregunta no es si llueve — es si tenés ganas de progresar más que ganas de quedarte en casa.',
        accion: 'Agarrá el bolso ahora. Lluvia + 15 minutos de viaje no es un obstáculo, es lo que diferencia a los que progresan de los que no.',
      },
      estricto: {
        diag:   'Llueve. Y qué.',
        real:   'Los maratonistas corren bajo tormenta. Los militares entrenan a -20°C. Vos tenés que ir a un lugar cubierto, calefaccionado, con música.',
        accion: 'Cerrá el weather app y abrí el bolso.',
      },
      amigable: {
        diag:   'El clima arruina las ganas, lo entiendo completamente.',
        real:   'Si de verdad no podés salir o no querés, podés hacer algo en casa. No es lo mismo pero suma.',
        accion: 'Hacé 20 minutos en casa: sentadillas, flexiones, planchas, estocadas. Sin equipamiento, sin excusas de transporte.',
      },
    },
  },
  {
    kws: ['motivacion','motivación','ganas','no tengo ganas','no quiero','pereza','fiaca','desgano'],
    resp: {
      motivador: {
        diag:   'La motivación es una mentira que te venden en Instagram.',
        real:   'Nadie se levanta con ganas de entrenar todos los días — ni los atletas de élite. La diferencia es que ellos construyeron un hábito que no depende de cómo se sienten. Vos todavía no.',
        accion: 'Una regla: comprometete con 10 minutos. Si a los 10 minutos seguís sin ganas, te vas. Pero tenés que arrancar. El 99% continúa.',
      },
      estricto: {
        diag:   'Esperar motivación para entrenar es como esperar ganas para ir al trabajo.',
        real:   'Nadie espera "tener ganas" de laburar. Van igual. El gym es lo mismo. La motivación no es un requisito — es una consecuencia de hacer las cosas.',
        accion: 'Hoy vas. Fin. La motivación viene después de arrancar, no antes.',
      },
      amigable: {
        diag:   'Hay días que el cuerpo simplemente no pide entrenar.',
        real:   'Está bien no estar al 100% todos los días. Pero hay una diferencia entre descanso necesario y evitar por comodidad.',
        accion: '¿Cuántos días seguidos descansaste? Si son más de 2, el cuerpo ya recuperó. Hacé algo ligero hoy, aunque sea 20 minutos.',
      },
    },
  },
  {
    kws: ['dolor','duele','me duele','lesion','lesión','lastimado','lastimada','molestia'],
    resp: {
      motivador: {
        diag:   'Dolor agudo y DOMS son cosas distintas.',
        real:   'Si es un dolor puntual fuerte o una lesión diagnosticada: descansá y ve al médico — no hay discusión. Pero si es el dolor de haberse ejercitado ayer (DOMS), el movimiento suave acelera la recuperación, no la empeora.',
        accion: 'Evaluá: ¿es dolor agudo y localizado? Para y consulta. ¿Es cansancio muscular general? Hacé una sesión liviana de otro grupo muscular o una caminata de 30 minutos.',
      },
      estricto: {
        diag:   'El DOMS no es excusa para no entrenar.',
        real:   'El dolor muscular post entrenamiento es una señal de adaptación, no de lesión. Los profesionales entrenan con él. Trabajo el músculo que NO duele.',
        accion: '¿Duelen las piernas? Entrenás espalda. ¿Duele el pecho? Hacés piernas. Siempre hay algo para trabajar.',
      },
      amigable: {
        diag:   'El cuerpo habla y hay que escucharlo.',
        real:   'Si es dolor de lesión real, lo primero es recuperarse — sin discusión. Pero si es cansancio muscular del día anterior, mover suavemente ese músculo con poco peso ayuda a drenar el lactato.',
        accion: 'Contame qué te duele específicamente y te digo qué podés o no podés hacer hoy.',
      },
    },
  },
  {
    kws: ['no sirve','no funciona','no veo resultados','no progreso','no cambia nada','igual'],
    resp: {
      motivador: {
        diag:   'Los resultados no se ven en semanas — se ven en meses.',
        real:   'La hipertrofia visible tarda 3-6 meses en un novato entrenando consistentemente. Si no ves cambios, preguntate: ¿estás aplicando sobrecarga progresiva? ¿Comés suficiente proteína? ¿Dormís 7-9hs? Si la respuesta a alguna es no, ahí está el problema.',
        accion: 'Esta semana: anotá el peso con el que hacés cada ejercicio. En 4 semanas revisás. Si subió, estás progresando aunque no te veas diferente todavía.',
      },
      estricto: {
        diag:   'La realidad: la mayoría no progresa porque no registra nada.',
        real:   'Sin registro de cargas no hay sobrecarga progresiva. Sin sobrecarga progresiva no hay crecimiento. Así de mecánico es esto.',
        accion: 'Empezá a anotar pesos y reps. Hoy. Sin eso no se puede hablar de progreso o falta de progreso.',
      },
      amigable: {
        diag:   'No ver resultados es desmotivante, lo entiendo.',
        real:   'Pero los cambios corporales son más lentos que los de fuerza. Chequeá si en el último mes subiste el peso en los ejercicios — eso es progreso real aunque el espejo no lo muestre todavía.',
        accion: 'Tomáte una foto de frente ahora y guardala. En 8 semanas la comparás. El espejo miente por cercanía, la foto no.',
      },
    },
  },
];

function getDefaultExcusa() {
  const defaults = {
    motivador: {
      diag:   'Excusa detectada.',
      real:   'Todas las excusas tienen algo en común: el cerebro buscando la salida fácil. Es biología, no carácter. Pero podés ignorarla.',
      accion: 'Escribí en papel la fecha de hoy y qué ibas a hacer. Firmalo. La próxima que quieras poner excusas, leelo.',
    },
    estricto: {
      diag:   'Excusa no válida.',
      real:   'Cada excusa que te aceptás refuerza el hábito de rendirte. No hay discusión posible.',
      accion: 'Hoy vas. Punto.',
    },
    amigable: {
      diag:   'Entiendo que hoy no es el mejor día.',
      real:   'La vida tiene altibajos y eso es completamente humano. Pero la pregunta es: ¿qué podés hacer aunque sea poco hoy?',
      accion: 'Comprometete con 15 minutos. Si querés parar después, parás. Casi nunca se para.',
    },
  };
  return defaults[tone];
}

function destroyExcusa() {
  if (!canUse()) return;
  const input = document.getElementById('excusaInput').value.trim();
  if (!input || input.length < 5) {
    alert('Escribí tu excusa.');
    return;
  }

  loading('excusaResult');
  incrementUsage();

  setTimeout(() => {
    const lower = input.toLowerCase();
    let match = null;
    for (const ex of EXCUSAS) {
      if (ex.kws.some(k => lower.includes(k))) { match = ex; break; }
    }

    const resp = match ? match.resp[tone] : getDefaultExcusa();
    const toneLabel = { motivador: '🔥 MODO MOTIVADOR', estricto: '💀 MODO ESTRICTO', amigable: '😎 MODO AMIGABLE' }[tone];

    const html = `
      <span class="r-tag tag-r">EXCUSA DETECTADA</span>
      <h3 class="r-title">La Realidad</h3>
      <p class="r-meta">${toneLabel}</p>
      <hr class="r-divider">

      <div class="r-block rb-info"><b>LO QUE ESTÁ PASANDO</b><span>${resp.diag}</span></div>
      <div class="r-block rb-error"><b>LA VERDAD SIN FILTRO</b><span>${resp.real}</span></div>

      <div class="r-action">
        <p class="r-action-title">⚡ ACCIÓN CONCRETA AHORA</p>
        <p>${resp.accion}</p>
        <p style="margin-top:12px;font-size:13px;color:var(--text3);">${T[tone].excusaFirme}</p>
      </div>`;

    typewriterRender(document.getElementById('excusaResult'), html);
  }, 600);
}

// ══════════════════════════════════════════════
//  ④ GENERADOR DE RUTINAS
// ══════════════════════════════════════════════

// Base de ejercicios: compuestos primero, aislamientos al final
// [nombre, tipo, sets_m, reps_m, sets_d, reps_d, descanso_m, descanso_d]
const EJ = {
  pecho: {
    principiante: [
      { n:'Press banca con barra',          t:'compuesto', sm:3, rm:'10-12', sd:3, rd:'12-15', dm:'75s', dd:'45s' },
      { n:'Press inclinado mancuernas',     t:'compuesto', sm:3, rm:'10-12', sd:3, rd:'12-15', dm:'75s', dd:'45s' },
      { n:'Aperturas mancuernas',           t:'aislamiento',sm:2, rm:'12-15', sd:3, rd:'15',   dm:'60s', dd:'30s' },
      { n:'Fondos en paralelas (asistidos)',t:'compuesto', sm:2, rm:'8-10',  sd:2, rd:'12',    dm:'60s', dd:'30s' },
    ],
    intermedio: [
      { n:'Press banca barra (plano)',       t:'compuesto',  sm:4, rm:'8',    sd:4, rd:'12',   dm:'90s', dd:'45s' },
      { n:'Press banca inclinado barra',     t:'compuesto',  sm:3, rm:'8-10', sd:3, rd:'12',   dm:'90s', dd:'45s' },
      { n:'Fondos con lastre',               t:'compuesto',  sm:3, rm:'8-10', sd:3, rd:'12',   dm:'75s', dd:'30s' },
      { n:'Aperturas en cable cruzado',      t:'aislamiento',sm:3, rm:'12',   sd:3, rd:'15',   dm:'60s', dd:'30s' },
      { n:'Press francés (tríceps)',          t:'aislamiento',sm:3, rm:'10',   sd:3, rd:'15',   dm:'60s', dd:'30s' },
    ],
    avanzado: [
      { n:'Press banca barra (5x5 pesado)', t:'compuesto',  sm:5, rm:'5',    sd:4, rd:'10',   dm:'180s',dd:'60s' },
      { n:'Press inclinado barra',          t:'compuesto',  sm:4, rm:'6-8',  sd:4, rd:'12',   dm:'120s',dd:'60s' },
      { n:'Fondos con lastre máximo',       t:'compuesto',  sm:4, rm:'8',    sd:4, rd:'12',   dm:'90s', dd:'45s' },
      { n:'Aperturas cable (3 ángulos)',    t:'aislamiento',sm:3, rm:'12',   sd:4, rd:'15',   dm:'60s', dd:'30s' },
      { n:'Skull crusher barra',            t:'aislamiento',sm:3, rm:'10',   sd:3, rd:'15',   dm:'75s', dd:'30s' },
    ],
  },
  espalda: {
    principiante: [
      { n:'Jalón al pecho (agarre ancho)',   t:'compuesto',  sm:3, rm:'10-12',sd:3, rd:'12-15',dm:'75s', dd:'45s' },
      { n:'Remo sentado en polea',           t:'compuesto',  sm:3, rm:'10-12',sd:3, rd:'12-15',dm:'75s', dd:'45s' },
      { n:'Remo con mancuerna (unilateral)', t:'compuesto',  sm:3, rm:'12/lado',sd:3,rd:'15/lado',dm:'60s',dd:'30s' },
      { n:'Curl bíceps mancuernas',          t:'aislamiento',sm:3, rm:'12',   sd:3, rd:'15',   dm:'60s', dd:'30s' },
    ],
    intermedio: [
      { n:'Dominadas (agarre prono)',        t:'compuesto',  sm:4, rm:'8',    sd:4, rd:'10-12', dm:'90s', dd:'45s' },
      { n:'Peso muerto convencional',        t:'compuesto',  sm:3, rm:'8',    sd:3, rd:'10',    dm:'120s',dd:'60s' },
      { n:'Remo barra (Barbell Row)',        t:'compuesto',  sm:4, rm:'8-10', sd:4, rd:'12',    dm:'90s', dd:'45s' },
      { n:'Jalón agarre neutro',             t:'compuesto',  sm:3, rm:'12',   sd:3, rd:'15',    dm:'60s', dd:'30s' },
      { n:'Curl bíceps barra',               t:'aislamiento',sm:3, rm:'10',   sd:3, rd:'15',    dm:'60s', dd:'30s' },
    ],
    avanzado: [
      { n:'Peso muerto (pesado)',            t:'compuesto',  sm:5, rm:'3-5',  sd:4, rd:'8',     dm:'180s',dd:'75s' },
      { n:'Dominadas con lastre',            t:'compuesto',  sm:4, rm:'8',    sd:4, rd:'12',    dm:'120s',dd:'60s' },
      { n:'Remo barra Pendlay',              t:'compuesto',  sm:4, rm:'8',    sd:4, rd:'12',    dm:'90s', dd:'45s' },
      { n:'Remo en T o máquina chest',       t:'compuesto',  sm:3, rm:'10',   sd:3, rd:'15',    dm:'75s', dd:'30s' },
      { n:'Curl bíceps 21s',                 t:'aislamiento',sm:3, rm:'21',   sd:3, rd:'21',    dm:'75s', dd:'30s' },
    ],
  },
  piernas: {
    principiante: [
      { n:'Sentadilla con barra (técnica)',  t:'compuesto',  sm:4, rm:'10',   sd:4, rd:'12-15', dm:'90s', dd:'60s' },
      { n:'Peso muerto rumano',              t:'compuesto',  sm:3, rm:'12',   sd:3, rd:'12',    dm:'90s', dd:'60s' },
      { n:'Prensa de piernas',               t:'compuesto',  sm:3, rm:'12',   sd:3, rd:'15',    dm:'75s', dd:'45s' },
      { n:'Elevación de gemelos de pie',     t:'aislamiento',sm:3, rm:'15',   sd:3, rd:'20',    dm:'60s', dd:'30s' },
    ],
    intermedio: [
      { n:'Sentadilla trasera',              t:'compuesto',  sm:4, rm:'8',    sd:5, rd:'12',    dm:'120s',dd:'60s' },
      { n:'Peso muerto rumano',              t:'compuesto',  sm:4, rm:'10',   sd:4, rd:'12',    dm:'90s', dd:'60s' },
      { n:'Hip thrust con barra',            t:'compuesto',  sm:4, rm:'10',   sd:4, rd:'12-15', dm:'90s', dd:'45s' },
      { n:'Prensa 45° (pie alto para isquio)',t:'compuesto', sm:3, rm:'12',   sd:3, rd:'15',    dm:'75s', dd:'45s' },
      { n:'Curl femoral acostado',           t:'aislamiento',sm:3, rm:'12',   sd:3, rd:'15',    dm:'60s', dd:'30s' },
    ],
    avanzado: [
      { n:'Sentadilla trasera pesada (5x5)', t:'compuesto',  sm:5, rm:'5',    sd:5, rd:'8',     dm:'180s',dd:'75s' },
      { n:'Peso muerto convencional o sumo', t:'compuesto',  sm:4, rm:'5',    sd:4, rd:'8',     dm:'150s',dd:'75s' },
      { n:'Hip thrust barra pesada',         t:'compuesto',  sm:4, rm:'8',    sd:4, rd:'12',    dm:'90s', dd:'60s' },
      { n:'Sentadilla búlgara',              t:'compuesto',  sm:3, rm:'10/lado',sd:3,rd:'12/lado',dm:'75s',dd:'45s' },
      { n:'Gemelos sentado (alta carga)',    t:'aislamiento',sm:5, rm:'10-12', sd:5, rd:'15',   dm:'60s', dd:'30s' },
    ],
  },
  hombros: {
    principiante: [
      { n:'Press militar mancuernas (sentado)',t:'compuesto', sm:4, rm:'10-12',sd:3, rd:'12-15',dm:'75s', dd:'45s' },
      { n:'Elevaciones laterales',            t:'aislamiento',sm:3, rm:'12-15',sd:3, rd:'15',   dm:'60s', dd:'30s' },
      { n:'Face pulls en polea',              t:'aislamiento',sm:3, rm:'15',   sd:3, rd:'15',   dm:'60s', dd:'30s' },
      { n:'Plancha abdominal',               t:'core',       sm:3, rm:'40s',  sd:3, rd:'45s',  dm:'45s', dd:'30s' },
    ],
    intermedio: [
      { n:'Press militar barra (de pie)',    t:'compuesto',  sm:4, rm:'8',    sd:4, rd:'12',   dm:'90s', dd:'45s' },
      { n:'Press Arnold',                    t:'compuesto',  sm:3, rm:'10-12',sd:3, rd:'15',   dm:'75s', dd:'45s' },
      { n:'Elevaciones laterales (3x drop)', t:'aislamiento',sm:3, rm:'12+drop',sd:3,rd:'15',  dm:'60s', dd:'30s' },
      { n:'Face pulls',                      t:'aislamiento',sm:3, rm:'15',   sd:3, rd:'20',   dm:'60s', dd:'30s' },
      { n:'Rueda abdominal',                 t:'core',       sm:3, rm:'10',   sd:3, rd:'12',   dm:'60s', dd:'30s' },
    ],
    avanzado: [
      { n:'Press militar barra pesado',      t:'compuesto',  sm:5, rm:'5',    sd:4, rd:'10',   dm:'120s',dd:'60s' },
      { n:'Elevaciones laterales (drop-set)',t:'aislamiento',sm:4, rm:'12+8+6',sd:4,rd:'15+12+8',dm:'75s',dd:'45s' },
      { n:'Pájaro (deltoides posterior)',    t:'aislamiento',sm:4, rm:'15',   sd:4, rd:'15',   dm:'60s', dd:'30s' },
      { n:'Face pulls alta carga',           t:'aislamiento',sm:3, rm:'12',   sd:3, rd:'15',   dm:'60s', dd:'30s' },
      { n:'Ab cable crunch pesado',          t:'core',       sm:4, rm:'12',   sd:4, rd:'15',   dm:'60s', dd:'30s' },
    ],
  },
  full: {
    principiante: [
      { n:'Sentadilla con barra',            t:'compuesto',  sm:3, rm:'10',   sd:3, rd:'12',   dm:'90s', dd:'60s' },
      { n:'Press banca con barra',           t:'compuesto',  sm:3, rm:'10',   sd:3, rd:'12',   dm:'90s', dd:'60s' },
      { n:'Remo con mancuerna',              t:'compuesto',  sm:3, rm:'10/lado',sd:3,rd:'12/lado',dm:'75s',dd:'45s' },
      { n:'Press militar mancuernas',        t:'compuesto',  sm:3, rm:'12',   sd:3, rd:'12',   dm:'75s', dd:'45s' },
      { n:'Plancha',                         t:'core',       sm:3, rm:'30s',  sd:3, rd:'40s',  dm:'45s', dd:'30s' },
    ],
    intermedio: [
      { n:'Sentadilla trasera',              t:'compuesto',  sm:4, rm:'8',    sd:4, rd:'12',   dm:'120s',dd:'60s' },
      { n:'Press banca plano',               t:'compuesto',  sm:4, rm:'8',    sd:4, rd:'12',   dm:'120s',dd:'60s' },
      { n:'Peso muerto rumano',              t:'compuesto',  sm:3, rm:'10',   sd:3, rd:'12',   dm:'90s', dd:'60s' },
      { n:'Dominadas o jalón',               t:'compuesto',  sm:3, rm:'8-10', sd:3, rd:'12',   dm:'90s', dd:'45s' },
      { n:'Press militar barra',             t:'compuesto',  sm:3, rm:'10',   sd:3, rd:'12',   dm:'75s', dd:'45s' },
    ],
    avanzado: [
      { n:'Sentadilla trasera (pesada)',     t:'compuesto',  sm:5, rm:'5',    sd:4, rd:'8',    dm:'180s',dd:'75s' },
      { n:'Press banca (pesado)',            t:'compuesto',  sm:4, rm:'5',    sd:4, rd:'10',   dm:'150s',dd:'75s' },
      { n:'Peso muerto',                     t:'compuesto',  sm:3, rm:'5',    sd:3, rd:'8',    dm:'180s',dd:'90s' },
      { n:'Press militar barra',             t:'compuesto',  sm:3, rm:'8',    sd:3, rd:'10',   dm:'90s', dd:'60s' },
      { n:'Dominadas con lastre',            t:'compuesto',  sm:3, rm:'8',    sd:3, rd:'10',   dm:'90s', dd:'60s' },
    ],
  },
};

const CALENTAMIENTO = {
  30: '🔥 Calentamiento (3 min): movilidad articular rápida + 1 serie al 50% del primer ejercicio.',
  45: '🔥 Calentamiento (5 min): 3 min cardio ligero + movilidad de caderas, hombros y rodillas.',
  60: '🔥 Calentamiento (7 min): 5 min caminata/bici a baja intensidad + movilidad completa + 2 series de activación.',
  90: '🔥 Calentamiento (10 min): Cardio + movilidad completa + series de activación por grupo principal.',
};

const VUELTA = {
  30: '',
  45: '❄️ Vuelta (3 min): stretching estático del grupo principal trabajado.',
  60: '❄️ Vuelta (5 min): stretching completo + respiración.',
  90: '❄️ Vuelta (8 min): stretching completo + foam roller opcional.',
};

const TIPS_MUSCULO = [
  'Subí el peso <strong>cada vez que podés hacer más reps de las indicadas</strong>. Sin sobrecarga progresiva no hay crecimiento.',
  'La última serie de cada ejercicio tiene que ser dura — si podés hacer 5 reps más con facilidad, el peso es muy liviano.',
  'Dormí 7-9hs. No es opcional: la hormona de crecimiento se libera en el sueño profundo.',
];
const TIPS_GRASA = [
  'El déficit calórico hace el 80% del trabajo. Esta rutina preserva el músculo mientras bajás.',
  'Mantené los descansos cortos para maximizar el gasto calórico sin sacrificar forma.',
  'Cardio extra opcional: 20-30 min de caminata inclinada post sesión para potenciar la quema.',
];

function generateRutina() {
  if (!canUse()) return;

  const tiempo   = parseInt(document.getElementById('genTiempo').value);
  const objetivo = document.getElementById('genObjetivo').value;
  const nivel    = document.getElementById('genNivel').value;
  const dia      = document.getElementById('genDia').value;

  loading('generadorResult');
  incrementUsage();

  setTimeout(() => {
    const base = EJ[dia] || EJ['full'];
    const pool = base[nivel] || base['intermedio'];
    const isMusculo = objetivo === 'musculo';

    // Cantidad de ejercicios según tiempo
    let maxEj = pool.length;
    if (tiempo === 30) maxEj = Math.min(4, pool.length);
    else if (tiempo === 45) maxEj = Math.min(5, pool.length);
    else if (tiempo === 60) maxEj = Math.min(6, pool.length);

    const ejercicios = pool.slice(0, maxEj);

    // Calcular tiempo estimado
    const tiempoEst = ejercicios.reduce((acc, e) => {
      const s = isMusculo ? e.sm : e.sd;
      const dm = parseInt(isMusculo ? e.dm : e.dd) || 60;
      return acc + s * 45 + s * dm;
    }, 0);
    const minEst = Math.round(tiempoEst / 60);

    const totalSets = ejercicios.reduce((a, e) => a + (isMusculo ? e.sm : e.sd), 0);

    const diaLabel = { full:'Full Body', pecho:'Pecho + Tríceps', espalda:'Espalda + Bíceps', piernas:'Piernas', hombros:'Hombros + Core' }[dia];
    const objLabel = isMusculo ? 'Hipertrofia' : 'Definición';
    const nivLabel = { principiante:'Principiante', intermedio:'Intermedio', avanzado:'Avanzado' }[nivel];

    // Tabla de ejercicios
    const tableRows = ejercicios.map((e, i) => {
      const series = isMusculo ? e.sm : e.sd;
      const reps   = isMusculo ? e.rm : e.rd;
      const desc   = isMusculo ? e.dm : e.dd;
      const badge  = e.t === 'compuesto' ? 'badge-y' : e.t === 'core' ? 'badge-g' : '';
      const badgeLabel = e.t === 'compuesto' ? 'compuesto' : e.t === 'core' ? 'core' : '';
      return `<tr>
        <td><strong>${i+1}</strong></td>
        <td class="ename">${e.n} ${badgeLabel ? `<span class="badge ${badge}">${badgeLabel}</span>` : ''}</td>
        <td>${series}</td>
        <td>${reps}</td>
        <td>${desc}</td>
      </tr>`;
    }).join('');

    const tips = isMusculo ? TIPS_MUSCULO : TIPS_GRASA;
    const tipsHtml = tips.map(t => `<p>· ${t}</p>`).join('');

    const html = `
      <span class="r-tag tag-g">RUTINA GENERADA</span>
      <h3 class="r-title">${diaLabel}</h3>
      <p class="r-meta">${nivLabel} · ${objLabel} · ~${minEst} min · ${totalSets} sets</p>
      <hr class="r-divider">

      <div class="r-block rb-info"><span>${CALENTAMIENTO[tiempo]}</span></div>

      <p class="r-section-title">Ejercicios</p>
      <table class="r-table">
        <tr><th>#</th><th>EJERCICIO</th><th>SERIES</th><th>REPS</th><th>DESCANSO</th></tr>
        ${tableRows}
      </table>

      ${VUELTA[tiempo] ? `<div class="r-block rb-ok"><span>${VUELTA[tiempo]}</span></div>` : ''}

      <div class="r-action">
        <p class="r-action-title">💡 CLAVES PARA HOY</p>
        ${tipsHtml}
        <p class="closing">${closing()}</p>
      </div>`;

    typewriterRender(document.getElementById('generadorResult'), html);
  }, 700);
}

// ══════════════════════════════════════════════
//  INIT
// ══════════════════════════════════════════════
(function init() {
  renderCounter();
})();
