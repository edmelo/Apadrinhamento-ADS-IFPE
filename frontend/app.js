const API_BASE = location.protocol === 'file:' ? 'http://localhost:8080/api' : '/api';
const SYNC_INTERVAL = 60000;

const ONBOARDING_STEPS = [
  { id: 'completar_perfil', label: 'Completar meu perfil (período, interesses e disponibilidade)' },
  { id: 'conhecer_padrinho', label: 'Escolher um padrinho e enviar pedido de apadrinhamento' },
  { id: 'primeiro_encontro', label: 'Participar do primeiro encontro com meu padrinho' },
  { id: 'explorar_forum', label: 'Ler as perguntas frequentes ou participar do fórum' }
];

const WEEKDAYS_MAP = {
  'Domingo': 0,
  'Segunda-feira': 1,
  'Terça-feira': 2,
  'Quarta-feira': 3,
  'Quinta-feira': 4,
  'Sexta-feira': 5,
  'Sábado': 6
};

const MENTORSHIP_STATUS_LABEL = {
  PENDENTE: 'Aguardando resposta',
  ATIVO: 'Ativo',
  RECUSADO: 'Recusado',
  CANCELADO: 'Cancelado',
  ENCERRADO: 'Encerrado'
};

const MEETING_STATUS_LABEL = {
  PROPOSTO: 'Proposta pendente',
  CONFIRMADO: 'Confirmado',
  RECUSADO: 'Recusado',
  CANCELADO: 'Cancelado',
  CONCLUIDO: 'Realizado'
};

const VIEW_TITLES = {
  inicio: 'Início',
  padrinhos: 'Meu padrinho',
  afilhados: 'Afilhados',
  agenda: 'Agenda',
  mensagens: 'Mensagens',
  forum: 'Fórum',
  faq: 'Perguntas frequentes',
  admin: 'Administração',
  perfil: 'Meu perfil'
};

const state = {
  token: localStorage.getItem('apadrinha_token'),
  user: null,
  mentors: [],
  mentorships: [],
  meetings: [],
  chatContacts: [],
  activeChatMentorshipId: null,
  forumCategories: [],
  questions: [],
  faqItems: [],
  adminIndicators: null,
  adminPending: [],
  notifications: [],
  calendar: null,
  selectedDate: null,
  syncTimer: null,
  lastSync: null,
  profileSlots: [],
  forumTab: 'recent',
  faqCategory: '',
  currentView: 'inicio'
};

const iconPaths = {
  home: '<path d="m3 10 9-7 9 7v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 21v-6h6v6"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
  calendar: '<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  message: '<path d="M21 11.5a8.4 8.4 0 0 1-9 8.5 9.8 9.8 0 0 1-4.3-1L3 20l1.3-3.8A8.4 8.4 0 0 1 3 11.5a8.4 8.4 0 0 1 9-8.5 8.4 8.4 0 0 1 9 8.5z"/>',
  bookmark: '<path d="M19 21 12 16 5 21V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/>',
  chart: '<path d="M3 3v18h18"/><path d="m7 16 4-5 3 3 5-7"/>',
  more: '<circle cx="12" cy="5" r="1" fill="currentColor"/><circle cx="12" cy="12" r="1" fill="currentColor"/><circle cx="12" cy="19" r="1" fill="currentColor"/>',
  bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  send: '<path d="m22 2-7 20-4-9-9-4z"/><path d="M22 2 11 13"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
  x: '<path d="m6 6 12 12M18 6 6 18"/>'
};

// ---------------------------------------------------------------- Utilitários

function renderIcons(root = document) {
  root.querySelectorAll('[data-icon]').forEach(el => {
    if (!el.querySelector('svg')) {
      el.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${iconPaths[el.dataset.icon] || ''}</svg>`;
    }
  });
}

const escapeHtml = v => String(v ?? '').replace(/[&<>'"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[c]));
const initials = name => String(name || '?').trim().split(/\s+/).slice(0, 2).map(n => n[0]).join('').toUpperCase();
const normalize = v => String(v || '').normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim();
const roleLabel = role => ({ AFILHADO: 'Afilhado', PADRINHO: 'Padrinho', ADMIN: 'Administração' }[role] || '');

function avatarHtml(person, extraClass = 'avatar-green') {
  if (person?.avatarUrl) {
    return `<span class="avatar ${extraClass}"><img src="${escapeHtml(person.avatarUrl)}" alt="${escapeHtml(person.name || 'Foto')}" /></span>`;
  }
  return `<span class="avatar ${extraClass}">${escapeHtml(initials(person?.name))}</span>`;
}

function setAvatarElement(el, person) {
  if (!el) return;
  if (person?.avatarUrl) {
    el.innerHTML = `<img src="${escapeHtml(person.avatarUrl)}" alt="${escapeHtml(person.name || 'Foto')}" />`;
  } else {
    el.textContent = initials(person?.name);
  }
}

let toastTimer = null;
function showToast(msg) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 3200);
}

function formatDateTime(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  return d.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

function formatDateShort(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' }).replace(/\.$/, '');
}

function formatTime(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}

function toDateKey(d) {
  const dt = d instanceof Date ? d : new Date(d);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
}

function toLocalInputValue(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}T${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function parseAvailabilitySlots(person) {
  if (!person) return [];
  const raw = String(person.availabilitySlots || '').trim();
  if (!raw) return [];
  return raw.split(';').map(s => s.trim()).filter(Boolean).map(item => {
    const [day, start, end] = item.split('|').map(x => String(x || '').trim());
    return day && start ? { day, start, end: end || '' } : null;
  }).filter(Boolean);
}

function serializeSlots(slots) {
  return (slots || []).map(s => `${s.day}|${s.start}|${s.end || ''}`).join(';');
}

function slotsToHuman(slots) {
  return (slots || []).map(s => s.end ? `${s.day} ${s.start} às ${s.end}` : `${s.day} ${s.start}`).join(', ');
}

function slotShift(start) {
  const hour = Number(String(start || '0').split(':')[0]);
  if (hour < 12) return 'manha';
  if (hour < 18) return 'tarde';
  return 'noite';
}

function nextDateForSlot(dayName, timeStr) {
  const targetDay = WEEKDAYS_MAP[dayName];
  const [h, m] = String(timeStr || '14:00').split(':').map(Number);
  const d = new Date();
  d.setSeconds(0, 0);
  if (targetDay !== undefined) {
    let diff = (targetDay - d.getDay() + 7) % 7;
    d.setDate(d.getDate() + diff);
    d.setHours(h || 14, m || 0, 0, 0);
    if (d <= new Date()) d.setDate(d.getDate() + 7);
  } else {
    d.setDate(d.getDate() + 1);
    d.setHours(h || 14, m || 0, 0, 0);
  }
  return d;
}

// ---------------------------------------------------------------- API Client

async function api(path, options = {}) {
  const headers = { ...(options.headers || {}) };
  if (state.token) headers.Authorization = `Bearer ${state.token}`;
  if (options.body !== undefined && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined
  });
  if (res.status === 401 && state.token && !path.startsWith('/auth/')) {
    logout(false);
    throw new Error('Sua sessão expirou. Entre novamente.');
  }
  if (res.status === 204) return null;
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  if (!res.ok) {
    const msg = data?.message || data?.error || (typeof data === 'string' && data) || `Erro ${res.status}`;
    throw new Error(msg);
  }
  return data;
}

// ---------------------------------------------------------------- Autenticação

function setAuthScreenVisible(visible) {
  document.getElementById('auth-screen')?.classList.toggle('hidden', !visible);
}

function switchAuthTab(tab) {
  document.querySelectorAll('[data-auth-tab]').forEach(b => b.classList.toggle('active', b.dataset.authTab === tab));
  document.getElementById('login-form')?.classList.toggle('hidden', tab !== 'login');
  document.getElementById('register-form')?.classList.toggle('hidden', tab !== 'register');
}

function validateRegisterForm(form) {
  const name = form.name.value.trim();
  const email = form.email.value.trim();
  const password = form.password.value;
  const confirm = form.confirmPassword.value;
  const errors = { name: '', email: '', password: '', confirmPassword: '' };
  if (name.length < 3) errors.name = 'Informe seu nome completo (mínimo 3 caracteres).';
  if (!/^[^\s@]+@([a-z0-9-]+\.)*ifpe\.edu\.br$/i.test(email)) errors.email = 'Use um e-mail institucional terminado em ifpe.edu.br.';
  if (password.length < 8 || password.length > 64 || /\s/.test(password) || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    errors.password = 'Use de 8 a 64 caracteres com letras, números e sem espaços.';
  }
  if (confirm !== password) errors.confirmPassword = 'As senhas não coincidem.';

  let valid = true;
  Object.entries(errors).forEach(([field, msg]) => {
    const el = form.querySelector(`[data-error-for="${field}"]`);
    const input = form.querySelector(`[name="${field}"]`);
    if (el) el.textContent = msg;
    if (input) input.setAttribute('aria-invalid', msg ? 'true' : 'false');
    if (msg) valid = false;
  });
  return valid;
}

async function handleLogin(e) {
  e.preventDefault();
  const form = e.currentTarget;
  const errEl = document.getElementById('login-error');
  errEl.textContent = '';
  try {
    const data = await api('/auth/login', {
      method: 'POST',
      body: { email: form.email.value.trim(), password: form.password.value }
    });
    resetFiltersAndState();
    state.token = data.token;
    state.user = data.user;
    localStorage.setItem('apadrinha_token', data.token);
    await loadAllData();
    setAuthScreenVisible(false);
    navigateTo(state.user.role === 'ADMIN' ? 'admin' : 'inicio');
    startAutoSync();
  } catch (err) {
    errEl.textContent = err.message;
  }
}

async function handleRegister(e) {
  e.preventDefault();
  const form = e.currentTarget;
  const errEl = document.getElementById('register-error');
  errEl.textContent = '';
  if (!validateRegisterForm(form)) return;
  try {
    const data = await api('/auth/register', {
      method: 'POST',
      body: {
        name: form.name.value.trim(),
        email: form.email.value.trim(),
        password: form.password.value,
        role: form.role.value
      }
    });
    resetFiltersAndState();
    state.token = data.token;
    state.user = data.user;
    localStorage.setItem('apadrinha_token', data.token);
    await loadAllData();
    setAuthScreenVisible(false);
    showToast('Conta criada com sucesso.');
    navigateTo('inicio');
    startAutoSync();
  } catch (err) {
    errEl.textContent = err.message;
  }
}

function resetFiltersAndState() {
  state.mentors = [];
  state.mentorships = [];
  state.meetings = [];
  state.chatContacts = [];
  state.activeChatMentorshipId = null;
  state.questions = [];
  state.faqItems = [];
  state.adminIndicators = null;
  state.adminPending = [];
  state.notifications = [];
  state.calendar = null;
  state.selectedDate = null;
  state.profileSlots = [];
  state.forumTab = 'recent';
  state.faqCategory = '';
  state.currentView = 'inicio';

  const clearIds = ['mentor-filter-subject', 'mentor-filter-day', 'mentor-filter-time', 'forum-search', 'forum-category', 'faq-search'];
  clearIds.forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = '';
  });
  const vacancy = document.getElementById('mentor-filter-vacancy');
  if (vacancy) vacancy.checked = true;
  const threadPanel = document.getElementById('chat-thread-panel');
  if (threadPanel) {
    delete threadPanel.dataset.renderedMentorshipId;
    delete threadPanel.dataset.renderedCanSend;
  }
}

function logout(notify = true) {
  stopAutoSync();
  state.token = null;
  state.user = null;
  resetFiltersAndState();
  localStorage.removeItem('apadrinha_token');
  closeModal();
  setAuthScreenVisible(true);
  if (notify) showToast('Você saiu da sua conta.');
}

// ---------------------------------------------------------------- Carga de dados

async function loadAllData(silent = false) {
  if (!state.token) return;
  state.user = await api('/users/me');
  const isAdmin = state.user.role === 'ADMIN';
  const requests = [
    api('/forum/meta'),
    api('/questions'),
    api('/faq')
  ];
  if (!isAdmin) {
    requests.push(api('/mentors'), api('/mentorships'), api('/meetings'), api('/chat/contacts'));
  } else {
    requests.push(api('/admin/indicators'), api('/admin/pending'));
  }
  const settled = await Promise.allSettled(requests);
  const val = (idx, fallback) => settled[idx]?.status === 'fulfilled' ? (settled[idx].value ?? fallback) : fallback;
  const firstError = settled.find(r => r.status === 'rejected')?.reason;

  state.forumCategories = val(0, { categories: [] })?.categories || state.forumCategories;
  state.questions = val(1, state.questions);
  state.faqItems = val(2, state.faqItems);
  if (!isAdmin) {
    state.mentors = val(3, state.mentors);
    state.mentorships = val(4, state.mentorships);
    state.meetings = val(5, state.meetings);
    state.chatContacts = val(6, state.chatContacts);
  } else {
    state.mentors = [];
    state.mentorships = [];
    state.meetings = [];
    state.chatContacts = [];
    state.adminIndicators = val(3, state.adminIndicators || {});
    state.adminPending = val(4, state.adminPending);
  }
  state.lastSync = new Date();
  applyRoleVisibility();
  updateSidebarUser();
  buildNotifications();
  renderAll();
  if (firstError && !silent) {
    showToast(firstError.message || 'Alguns dados não puderam ser carregados.');
  }
}

function startAutoSync() {
  stopAutoSync();
  state.syncTimer = setInterval(() => {
    loadAllData(true).catch(() => {});
  }, SYNC_INTERVAL);
}

function stopAutoSync() {
  if (state.syncTimer) {
    clearInterval(state.syncTimer);
    state.syncTimer = null;
  }
}

// ---------------------------------------------------------------- Navegação e Papéis

function applyRoleVisibility() {
  const role = state.user?.role || '';
  document.querySelectorAll('[data-roles]').forEach(el => {
    const allowed = el.dataset.roles.split(',').map(s => s.trim());
    el.hidden = !allowed.includes(role);
  });
}

function updateSidebarUser() {
  const u = state.user;
  if (!u) return;
  setAvatarElement(document.getElementById('sidebar-avatar'), u);
  const nameEl = document.querySelector('.profile-card strong');
  const subEl = document.querySelector('.profile-card small');
  if (nameEl) nameEl.textContent = u.name;
  if (subEl) subEl.textContent = [roleLabel(u.role), u.period].filter(Boolean).join(' • ');

  // Badges do menu
  const pendingRequestsCount = u.role === 'PADRINHO'
    ? state.mentorships.filter(m => m.status === 'PENDENTE').length
    : 0;
  const badgeAfilhados = document.getElementById('nav-badge-afilhados');
  if (badgeAfilhados) {
    badgeAfilhados.textContent = pendingRequestsCount;
    badgeAfilhados.hidden = pendingRequestsCount === 0;
  }

  const pendingMeetingsForMe = state.meetings.filter(me => me.status === 'PROPOSTO' && me.proposedBy !== u.role).length;
  const badgeAgenda = document.getElementById('nav-badge-agenda');
  if (badgeAgenda) {
    badgeAgenda.textContent = pendingMeetingsForMe;
    badgeAgenda.hidden = pendingMeetingsForMe === 0;
  }
}

function navigateTo(viewId) {
  const target = document.getElementById(viewId);
  if (!target || target.hidden) {
    viewId = state.user?.role === 'ADMIN' ? 'admin' : 'inicio';
  }
  state.currentView = viewId;
  document.querySelectorAll('.view').forEach(v => v.classList.toggle('active', v.id === viewId));
  document.querySelectorAll('.nav-item[data-view]').forEach(b => b.classList.toggle('active', b.dataset.view === viewId));
  const bc = document.querySelector('.breadcrumb');
  if (bc) bc.textContent = `Apadrinha ADS / ${VIEW_TITLES[viewId] || viewId}`;
  document.querySelector('.sidebar')?.classList.remove('open');

  if (viewId === 'perfil') populateProfileForm();
  if (viewId === 'mensagens') renderChatPage();
  window.scrollTo({ top: 0, behavior: 'instant' });
}

// ---------------------------------------------------------------- Helpers de domínio

function getMyActiveMentorships() {
  return state.mentorships.filter(m => m.status === 'ATIVO');
}

function getMyPendingMentorships() {
  return state.mentorships.filter(m => m.status === 'PENDENTE');
}

function getMyHistoryMentorships() {
  return state.mentorships.filter(m => ['RECUSADO', 'CANCELADO', 'ENCERRADO'].includes(m.status));
}

function counterpartOf(mentorship) {
  if (!mentorship || !state.user) return null;
  return state.user.role === 'PADRINHO' ? mentorship.godchild : mentorship.mentor;
}

function mentorshipById(id) {
  return state.mentorships.find(m => Number(m.id) === Number(id));
}

function isMeetingResponder(meeting) {
  return meeting.status === 'PROPOSTO' && meeting.proposedBy !== state.user?.role;
}

function isMeetingProposer(meeting) {
  return meeting.proposedBy === state.user?.role;
}

function hasCompletedMeeting(mentorshipId) {
  return state.meetings.some(me => Number(me.mentorshipId) === Number(mentorshipId) && me.status === 'CONCLUIDO');
}

// ---------------------------------------------------------------- Renderização Geral

function renderAll() {
  if (!state.user) return;
  if (state.user.role !== 'ADMIN') {
    renderHome();
    if (state.user.role === 'AFILHADO') renderMentorsPage();
    if (state.user.role === 'PADRINHO') renderGodchildrenPage();
    renderAgenda();
    if (state.currentView === 'mensagens') renderChatPage();
  } else {
    renderAdmin();
  }
  renderForum();
  renderFaq();
  renderNotifications();
  if (state.currentView === 'perfil') populateProfileForm();
  renderIcons();
}

// ---------------------------------------------------------------- INÍCIO

function renderHome() {
  const u = state.user;
  const incomplete = !u.period || !u.interests || !u.availabilitySlots;
  const banner = document.getElementById('profile-banner');
  if (banner) {
    banner.hidden = !incomplete;
    const text = document.getElementById('profile-banner-text');
    if (text) {
      text.textContent = u.role === 'PADRINHO'
        ? 'Informe período, interesses e sua disponibilidade semanal para que os ingressantes encontrem seu perfil.'
        : 'Informe período, interesses e disponibilidade para que os padrinhos conheçam você.';
    }
  }

  // Card principal de apadrinhamento
  const card = document.getElementById('home-mentorship-card');
  if (card) {
    if (u.role === 'AFILHADO') {
      const active = getMyActiveMentorships()[0];
      const pending = getMyPendingMentorships()[0];
      if (active) {
        const mentor = active.mentor;
        const slots = parseAvailabilitySlots(mentor);
        card.innerHTML = `
          <div class="card-heading">
            <div><p class="eyebrow">SEU PADRINHO</p><h2>${escapeHtml(mentor.name)}</h2></div>
            <span class="status"><b></b>Ativo</span>
          </div>
          <p>${escapeHtml([mentor.period, mentor.interests].filter(Boolean).join(' • ') || 'Veterano de ADS')}</p>
          ${slots.length ? `<div class="mentor-availability-box"><small>Disponibilidade de referência</small><div class="slot-chips">${slots.map(s => `<span class="slot-chip">${escapeHtml(s.day)} ${escapeHtml(s.start)}${s.end ? `–${escapeHtml(s.end)}` : ''}</span>`).join('')}</div></div>` : ''}
          <div class="mentor-footer">
            <button class="outline small-action-btn" data-open-chat="${active.id}"><i data-icon="send"></i>Mensagens</button>
            <button class="primary small-action-btn" data-propose-for="${active.id}"><i data-icon="calendar"></i>Propor encontro</button>
            <button class="text-button" data-view="padrinhos">Ver detalhes <i data-icon="arrow"></i></button>
          </div>`;
      } else if (pending) {
        card.innerHTML = `
          <div class="card-heading">
            <div><p class="eyebrow">PEDIDO DE APADRINHAMENTO</p><h2>${escapeHtml(pending.mentor.name)}</h2></div>
            <span class="badge yellow">Aguardando resposta</span>
          </div>
          <p>Você enviou um pedido em ${formatDateShort(pending.requestedAt)}. Enquanto aguarda, não é possível enviar outro pedido.</p>
          <blockquote class="message-quote">“${escapeHtml(pending.message)}”</blockquote>
          <div class="mentor-footer">
            <button class="cancel-match-btn" data-cancel-mentorship="${pending.id}">Cancelar pedido</button>
            <button class="text-button" data-view="padrinhos">Ir para Meu padrinho <i data-icon="arrow"></i></button>
          </div>`;
      } else {
        card.innerHTML = `
          <div class="card-heading">
            <div><p class="eyebrow">APADRINHAMENTO</p><h2>Você ainda não tem padrinho</h2></div>
          </div>
          <p>Escolha um veterano com vagas disponíveis e envie um pedido de apadrinhamento com uma breve apresentação.</p>
          <div class="mentor-footer">
            <button class="primary" data-view="padrinhos">Escolher padrinho <i data-icon="arrow"></i></button>
          </div>`;
      }
    } else {
      const actives = getMyActiveMentorships();
      const pending = getMyPendingMentorships();
      const vagasLivres = Math.max(0, 3 - actives.length);
      card.innerHTML = `
        <div class="card-heading">
          <div><p class="eyebrow">SEUS AFILHADOS</p><h2>${actives.length} de 3 vagas ocupadas</h2></div>
          <span class="status"><b></b>${vagasLivres > 0 ? `${vagasLivres} vaga(s) livre(s)` : 'Sem vagas'}</span>
        </div>
        <p>${pending.length > 0 ? `Você tem ${pending.length} pedido(s) aguardando resposta.` : 'Nenhum pedido pendente no momento.'}</p>
        <div class="mentor-footer">
          <button class="primary small-action-btn" data-view="afilhados">Gerenciar afilhados</button>
          <button class="outline small-action-btn" data-view="mensagens"><i data-icon="send"></i>Mensagens</button>
        </div>`;
    }
  }

  // Próximo encontro
  const nextEl = document.getElementById('next-meeting');
  if (nextEl) {
    const now = new Date();
    const pendingToAnswer = state.meetings
      .filter(me => isMeetingResponder(me) && new Date(me.startsAt) > now)
      .sort((a, b) => new Date(a.startsAt) - new Date(b.startsAt))[0];
    const nextConfirmed = state.meetings
      .filter(me => me.status === 'CONFIRMADO' && new Date(me.startsAt) > now)
      .sort((a, b) => new Date(a.startsAt) - new Date(b.startsAt))[0];
    const featured = pendingToAnswer || nextConfirmed;

    if (featured) {
      const m = mentorshipById(featured.mentorshipId);
      const other = counterpartOf(m);
      const dt = new Date(featured.startsAt);
      const month = dt.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '').toUpperCase();
      const awaitingMe = isMeetingResponder(featured);
      nextEl.innerHTML = `
        <div class="calendar-chip"><strong>${String(dt.getDate()).padStart(2, '0')}</strong><small>${escapeHtml(month)}</small></div>
        <p class="eyebrow">${awaitingMe ? 'PROPOSTA PARA RESPONDER' : 'PRÓXIMO ENCONTRO CONFIRMADO'}</p>
        <h2>${escapeHtml(featured.title)}</h2>
        <p><i data-icon="clock"></i>${formatTime(featured.startsAt)} • ${featured.durationMinutes} min • ${escapeHtml(featured.format || 'A combinar')}</p>
        <p>Com ${escapeHtml(other?.name || 'participante')}</p>
        <div class="mentor-footer">
          ${awaitingMe
            ? `<button class="primary small-action-btn" data-accept-meeting="${featured.id}">Aceitar</button><button class="cancel-match-btn" data-refuse-meeting="${featured.id}">Recusar</button>`
            : `<button class="text-button" data-view="agenda">Abrir agenda <i data-icon="arrow"></i></button>`}
        </div>`;
    } else {
      const hasActive = getMyActiveMentorships().length > 0;
      nextEl.innerHTML = `
        <p class="eyebrow">AGENDA</p>
        <h2>Nenhum encontro agendado</h2>
        <p>${hasActive ? 'Proponha um encontro na Agenda para combinar data e horário.' : 'Os encontros ficam disponíveis depois que o apadrinhamento estiver ativo.'}</p>
        ${hasActive ? `<div class="mentor-footer"><button class="outline small-action-btn" data-open-modal="encontro"><i data-icon="plus"></i>Propor encontro</button></div>` : ''}`;
    }
  }

  // Checklist (Afilhado) ou Pedidos pendentes (Padrinho)
  if (u.role === 'AFILHADO') {
    const done = new Set(u.completedSteps || []);
    const counter = document.getElementById('checklist-counter');
    const bar = document.getElementById('checklist-progress-bar');
    const list = document.getElementById('checklist-items');
    if (counter) counter.textContent = `${done.size}/${ONBOARDING_STEPS.length}`;
    if (bar) bar.style.width = `${Math.round((done.size / ONBOARDING_STEPS.length) * 100)}%`;
    if (list) {
      list.innerHTML = ONBOARDING_STEPS.map(step => `
        <label class="${done.has(step.id) ? 'checked' : ''}">
          <input type="checkbox" data-step-id="${step.id}" ${done.has(step.id) ? 'checked' : ''} />
          <span>${escapeHtml(step.label)}</span>
        </label>`).join('');
    }
  } else if (u.role === 'PADRINHO') {
    const pendingCard = document.getElementById('home-pending-card');
    if (pendingCard) {
      const pending = getMyPendingMentorships();
      pendingCard.innerHTML = `
        <div class="card-heading">
          <div><p class="eyebrow">PENDÊNCIAS</p><h2>Pedidos recebidos</h2></div>
          <strong style="color:var(--green)">${pending.length}</strong>
        </div>
        ${pending.length
          ? pending.slice(0, 2).map(m => `
              <div class="activity-row">
                ${avatarHtml(m.godchild, 'avatar-purple')}
                <div>
                  <strong>${escapeHtml(m.godchild.name)}</strong>
                  <p>${escapeHtml(m.message)}</p>
                  <div class="inline-actions">
                    <button class="primary small-action-btn" data-accept-mentorship="${m.id}">Aceitar</button>
                    <button class="cancel-match-btn" data-refuse-mentorship="${m.id}">Recusar</button>
                  </div>
                </div>
              </div>`).join('')
          : '<p>Nenhum pedido aguardando sua resposta.</p>'}`;
    }
  }

  // Perguntas recentes do fórum
  const actEl = document.getElementById('activity-list');
  if (actEl) {
    const recent = state.questions.slice(0, 4);
    actEl.innerHTML = recent.length
      ? recent.map(q => `
          <div class="activity-row clickable-row" data-open-question="${q.id}">
            <span class="activity-icon ${q.acceptedAnswerId ? 'green' : 'purple'}"><i data-icon="${q.acceptedAnswerId ? 'check' : 'message'}"></i></span>
            <div>
              <strong>${escapeHtml(q.title)}</strong>
              <p>${escapeHtml(q.category)} • ${q.votes} útil(eis) • ${q.answerCount} resposta(s)${q.acceptedAnswerId ? ' • Resolvida' : ''}</p>
              <small>Por ${escapeHtml(q.author?.name)} em ${formatDateShort(q.createdAt)}</small>
            </div>
          </div>`).join('')
      : '<p class="empty-state">Nenhuma pergunta publicada no fórum ainda.</p>';
  }
  renderIcons(document.getElementById('inicio'));
}

// ---------------------------------------------------------------- MEU PADRINHO (AFILHADO)

function renderMentorsPage() {
  const panel = document.getElementById('my-mentorship-panel');
  const active = getMyActiveMentorships()[0];
  const pending = getMyPendingMentorships()[0];
  const history = getMyHistoryMentorships();

  if (panel) {
    let html = '';
    if (active) {
      const mentor = active.mentor;
      const slots = parseAvailabilitySlots(mentor);
      const canReview = hasCompletedMeeting(active.id);
      html += `
        <article class="card my-mentorship-card">
          <div class="request-card">
            ${avatarHtml(mentor, 'avatar-green large')}
            <div>
              <div class="request-meta">
                <span class="status"><b></b>Apadrinhamento ativo</span>
                <small>${escapeHtml(mentor.period || '')}</small>
              </div>
              <h2>${escapeHtml(mentor.name)}</h2>
              <p>${escapeHtml(mentor.bio || 'Veterano de ADS disponível para acompanhar sua jornada.')}</p>
              ${mentor.interests ? `<div class="pills" style="margin:10px 0 6px">${mentor.interests.split(',').map(i => `<span class="pill">${escapeHtml(i.trim())}</span>`).join('')}</div>` : ''}
              ${slots.length ? `<div class="slot-chips" style="margin-top:8px">${slots.map(s => `<span class="slot-chip green">${escapeHtml(s.day)} ${escapeHtml(s.start)}${s.end ? `–${escapeHtml(s.end)}` : ''}</span>`).join('')}</div>` : ''}
            </div>
            <div class="request-actions">
              <button class="outline" data-open-chat="${active.id}"><i data-icon="send"></i>Mensagens</button>
              <button class="primary" data-propose-for="${active.id}"><i data-icon="calendar"></i>Propor encontro</button>
              ${canReview ? (active.reviewed ? '<button class="outline" disabled><i data-icon="check"></i>Avaliado</button>' : `<button class="outline" data-open-review="${active.id}">Avaliar</button>`) : ''}
              <button class="cancel-match-btn" data-end-mentorship="${active.id}">Encerrar</button>
            </div>
          </div>
        </article>`;
    } else if (pending) {
      html += `
        <article class="card my-mentorship-card">
          <div class="request-card">
            ${avatarHtml(pending.mentor, 'avatar-purple large')}
            <div>
              <div class="request-meta">
                <span class="badge yellow">Pedido enviado — aguardando resposta</span>
                <small>Enviado em ${formatDateTime(pending.requestedAt)}</small>
              </div>
              <h2>${escapeHtml(pending.mentor.name)}</h2>
              <p><strong>Sua mensagem:</strong> ${escapeHtml(pending.message)}</p>
            </div>
            <div class="request-actions">
              <button class="cancel-match-btn" data-cancel-mentorship="${pending.id}">Cancelar pedido</button>
            </div>
          </div>
        </article>`;
    }
    if (history.length) {
      html += `
        <details class="history-box" style="margin-top:14px">
          <summary>Histórico de pedidos anteriores (${history.length})</summary>
          <div class="request-list" style="margin-top:10px">
            ${history.map(m => `
              <article class="card request-card">
                ${avatarHtml(m.mentor, 'avatar-orange')}
                <div>
                  <div class="request-meta">
                    <span class="badge">${escapeHtml(MENTORSHIP_STATUS_LABEL[m.status] || m.status)}</span>
                    <small>${formatDateShort(m.updatedAt || m.requestedAt)}</small>
                  </div>
                  <h2>${escapeHtml(m.mentor.name)}</h2>
                  <p>${escapeHtml(m.message || '')}</p>
                </div>
                ${m.status === 'ENCERRADO' && hasCompletedMeeting(m.id) ? `<div class="request-actions">${m.reviewed ? '<button class="outline" disabled><i data-icon="check"></i>Avaliado</button>' : `<button class="outline" data-open-review="${m.id}">Avaliar</button>`}</div>` : ''}
              </article>`).join('')}
          </div>
        </details>`;
    }
    panel.innerHTML = html;
  }

  // Lista de padrinhos disponíveis com filtros
  const subj = normalize(document.getElementById('mentor-filter-subject')?.value || '');
  const day = document.getElementById('mentor-filter-day')?.value || '';
  const shift = document.getElementById('mentor-filter-time')?.value || '';
  const onlyVacancy = document.getElementById('mentor-filter-vacancy')?.checked ?? true;
  const blockedByExisting = Boolean(active || pending);

  const filtered = state.mentors.filter(item => {
    const m = item.mentor;
    const slots = parseAvailabilitySlots(m);
    if (onlyVacancy && !item.hasVacancy) return false;
    if (subj && !normalize(`${m.name} ${m.interests} ${m.bio}`).includes(subj)) return false;
    if (day && !slots.some(s => s.day === day)) return false;
    if (shift && !slots.some(s => slotShift(s.start) === shift)) return false;
    return true;
  });

  const titleEl = document.getElementById('mentor-list-title');
  if (titleEl) {
    titleEl.textContent = `Padrinhos disponíveis (${filtered.length})`;
  }

  const grid = document.getElementById('mentor-grid');
  if (!grid) return;
  if (!filtered.length) {
    grid.innerHTML = '<div class="card empty-state" style="grid-column:1/-1">Nenhum padrinho encontrado com esses filtros.</div>';
    renderIcons(document.getElementById('padrinhos'));
    return;
  }

  grid.innerHTML = filtered.map(item => {
    const m = item.mentor;
    const slots = parseAvailabilitySlots(m);
    const interests = (m.interests || '').split(',').map(s => s.trim()).filter(Boolean);
    const isMyPending = pending && Number(pending.mentor.id) === Number(m.id);
    const isMyActive = active && Number(active.mentor.id) === Number(m.id);

    let actionBtn = '';
    if (isMyActive) {
      actionBtn = `<button class="match-active-btn" disabled><i data-icon="check"></i>Seu padrinho atual</button>`;
    } else if (isMyPending) {
      actionBtn = `<button class="match-sent-btn" disabled>Pedido enviado</button>`;
    } else if (!item.hasVacancy) {
      actionBtn = `<button class="outline" disabled>Sem vagas (${item.activeGodchildren}/${item.capacity})</button>`;
    } else if (blockedByExisting) {
      actionBtn = `<button class="outline" disabled title="Você já tem um pedido pendente ou padrinho ativo">Indisponível enquanto houver pedido/padrinho</button>`;
    } else {
      actionBtn = `<button class="primary" data-request-mentor="${m.id}">Pedir apadrinhamento</button>`;
    }

    return `
      <article class="card mentor-card">
        <div>
          <div class="mentor-person">
            ${avatarHtml(m, 'avatar-green large')}
            <div>
              <h2>${escapeHtml(m.name)}</h2>
              <p class="course">${escapeHtml(m.period || 'Veterano ADS')} • ${item.hasVacancy ? `${item.capacity - item.activeGodchildren} vaga(s)` : 'Sem vagas'}</p>
            </div>
          </div>
          <p class="bio">${escapeHtml(m.bio || 'Disponível para orientar ingressantes de ADS.')}</p>
          ${interests.length ? `<div class="pills">${interests.map(i => `<span class="pill">${escapeHtml(i)}</span>`).join('')}</div>` : ''}
          <div class="mentor-card-availability">
            <strong>Disponibilidade de referência</strong>
            ${slots.length
              ? `<div class="slot-chips">${slots.map(s => `<span class="slot-chip">${escapeHtml(s.day)} ${escapeHtml(s.start)}${s.end ? `–${escapeHtml(s.end)}` : ''}</span>`).join('')}</div>`
              : '<span class="field-hint">Não informada</span>'}
          </div>
        </div>
        <div class="mentor-actions">${actionBtn}</div>
      </article>`;
  }).join('');
  renderIcons(document.getElementById('padrinhos'));
}

// ---------------------------------------------------------------- AFILHADOS (PADRINHO)

function renderGodchildrenPage() {
  const pending = getMyPendingMentorships();
  const actives = getMyActiveMentorships();
  const history = getMyHistoryMentorships();

  const pendingEl = document.getElementById('pending-requests');
  if (pendingEl) {
    pendingEl.innerHTML = pending.length
      ? pending.map(m => `
          <article class="card request-card">
            ${avatarHtml(m.godchild, 'avatar-purple large')}
            <div>
              <div class="request-meta">
                <span class="badge yellow">Pedido de apadrinhamento</span>
                <small>${escapeHtml(m.godchild.period || '')} • enviado em ${formatDateTime(m.requestedAt)}</small>
              </div>
              <h2>${escapeHtml(m.godchild.name)}</h2>
              <p><strong>Mensagem de apresentação:</strong> ${escapeHtml(m.message)}</p>
              ${m.godchild.interests ? `<p style="margin-top:6px"><small>Interesses: ${escapeHtml(m.godchild.interests)}</small></p>` : ''}
            </div>
            <div class="request-actions">
              <button class="primary" data-accept-mentorship="${m.id}">Aceitar pedido</button>
              <button class="cancel-match-btn" data-refuse-mentorship="${m.id}">Recusar</button>
            </div>
          </article>`).join('')
      : '<div class="card empty-state">Nenhum pedido aguardando sua resposta.</div>';
  }

  const titleEl = document.getElementById('active-godchildren-title');
  if (titleEl) titleEl.textContent = `Afilhados ativos (${actives.length}/3)`;

  const activeEl = document.getElementById('active-godchildren');
  if (activeEl) {
    activeEl.innerHTML = actives.length
      ? actives.map(m => `
          <article class="card request-card">
            ${avatarHtml(m.godchild, 'avatar-green large')}
            <div>
              <div class="request-meta">
                <span class="status"><b></b>Ativo</span>
                <small>${escapeHtml(m.godchild.period || '')}</small>
              </div>
              <h2>${escapeHtml(m.godchild.name)}</h2>
              <p>${escapeHtml(m.godchild.interests || m.godchild.bio || 'Ingressante de ADS')}</p>
            </div>
            <div class="request-actions">
              <button class="outline" data-open-chat="${m.id}"><i data-icon="send"></i>Mensagens</button>
              <button class="primary" data-propose-for="${m.id}"><i data-icon="calendar"></i>Propor encontro</button>
              <button class="cancel-match-btn" data-end-mentorship="${m.id}">Encerrar</button>
            </div>
          </article>`).join('')
      : '<div class="card empty-state">Você ainda não acompanha nenhum afilhado ativo.</div>';
  }

  const histEl = document.getElementById('mentorship-history');
  if (histEl) {
    histEl.innerHTML = history.length
      ? history.map(m => `
          <article class="card request-card">
            ${avatarHtml(m.godchild, 'avatar-orange')}
            <div>
              <div class="request-meta">
                <span class="badge">${escapeHtml(MENTORSHIP_STATUS_LABEL[m.status] || m.status)}</span>
                <small>${formatDateShort(m.updatedAt || m.requestedAt)}</small>
              </div>
              <h2>${escapeHtml(m.godchild.name)}</h2>
              <p>${escapeHtml(m.message || '')}</p>
            </div>
          </article>`).join('')
      : '<p class="empty-state">Nenhum registro no histórico.</p>';
  }
  renderIcons(document.getElementById('afilhados'));
}

// ---------------------------------------------------------------- AGENDA

function renderAgenda() {
  if (!state.calendar) {
    const now = new Date();
    state.calendar = new Date(now.getFullYear(), now.getMonth(), 1);
  }
  const year = state.calendar.getFullYear();
  const month = state.calendar.getMonth();
  const titleEl = document.getElementById('calendar-title');
  if (titleEl) {
    const monthLabel = state.calendar.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
    titleEl.textContent = monthLabel.charAt(0).toUpperCase() + monthLabel.slice(1);
  }

  const activeMeetingDates = new Set(
    state.meetings
      .filter(me => ['PROPOSTO', 'CONFIRMADO', 'CONCLUIDO'].includes(me.status))
      .map(me => toDateKey(me.startsAt))
  );

  const firstWeekday = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const todayKey = toDateKey(new Date());
  const daysEl = document.getElementById('calendar-days');

  if (daysEl) {
    let cells = '';
    for (let i = 0; i < firstWeekday; i++) {
      cells += '<span class="day muted-day"></span>';
    }
    for (let day = 1; day <= daysInMonth; day++) {
      const key = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      const classes = ['day'];
      if (key === todayKey) classes.push('is-today');
      if (state.selectedDate === key) classes.push('selected');
      if (activeMeetingDates.has(key)) classes.push('has-event');
      cells += `<button type="button" class="${classes.join(' ')}" data-select-date="${key}"><span>${day}</span>${activeMeetingDates.has(key) ? '<i></i>' : ''}</button>`;
    }
    daysEl.innerHTML = cells;
  }

  const syncEl = document.getElementById('calendar-sync');
  if (syncEl && state.lastSync) {
    syncEl.textContent = `Atualizado às ${state.lastSync.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`;
  }

  const scheduleEl = document.getElementById('schedule');
  if (!scheduleEl) return;

  const filtered = state.selectedDate
    ? state.meetings.filter(me => toDateKey(me.startsAt) === state.selectedDate)
    : state.meetings;

  const sorted = [...filtered].sort((a, b) => new Date(a.startsAt) - new Date(b.startsAt));
  const heading = state.selectedDate
    ? `Encontros em ${state.selectedDate.split('-').reverse().join('/')} <button class="text-button" data-clear-date style="margin-left:10px">Ver todos</button>`
    : 'Todos os encontros';

  if (!sorted.length) {
    scheduleEl.innerHTML = `<h2>${heading}</h2><div class="card empty-state">Nenhum encontro ${state.selectedDate ? 'nesta data' : 'registrado ainda'}.</div>`;
    return;
  }

  const now = new Date();
  scheduleEl.innerHTML = `<h2>${heading}</h2>` + sorted.map(me => {
    const m = mentorshipById(me.mentorshipId);
    const other = counterpartOf(m);
    const starts = new Date(me.startsAt);
    const isPast = starts <= now;
    const isMuted = ['CANCELADO', 'RECUSADO'].includes(me.status);
    const responder = isMeetingResponder(me);
    const proposer = isMeetingProposer(me);

    let statusDetail = MEETING_STATUS_LABEL[me.status] || me.status;
    if (me.status === 'PROPOSTO') {
      if (isPast) {
        statusDetail = 'Proposta expirada';
      } else {
        statusDetail = responder ? 'Proposta recebida — aguardando sua resposta' : `Proposta enviada — aguardando ${other?.name || 'resposta'}`;
      }
    }

    const actions = [];
    if (me.status === 'PROPOSTO' && responder && !isPast) {
      actions.push(`<button class="primary small-action-btn" data-accept-meeting="${me.id}">Aceitar encontro</button>`);
      actions.push(`<button class="cancel-match-btn" data-refuse-meeting="${me.id}">Recusar</button>`);
    } else if (me.status === 'PROPOSTO' && responder && isPast) {
      actions.push(`<button class="cancel-match-btn" data-refuse-meeting="${me.id}">Recusar proposta expirada</button>`);
    }
    if (me.status === 'PROPOSTO' && proposer) {
      actions.push(`<button class="text-button danger" data-cancel-meeting="${me.id}">Cancelar proposta</button>`);
    }
    if (me.status === 'CONFIRMADO' && !isPast) {
      actions.push(`<button class="text-button danger" data-cancel-meeting="${me.id}">Desmarcar encontro</button>`);
    }
    if (me.status === 'CONFIRMADO' && isPast) {
      actions.push(`<button class="primary small-action-btn" data-complete-meeting="${me.id}">Marcar como realizado</button>`);
    }

    return `
      <article class="event ${isMuted ? 'muted-event' : ''}">
        <div class="time">${formatTime(me.startsAt)}<br><small style="color:var(--muted);font-weight:500">${formatDateShort(me.startsAt)}</small></div>
        <div style="flex:1">
          <span class="event-type">${escapeHtml(statusDetail.toUpperCase())}</span>
          <h3>${escapeHtml(me.title)}</h3>
          <p>Com ${escapeHtml(other?.name || 'participante')} • ${me.durationMinutes} min • ${escapeHtml(me.format || 'A combinar')}</p>
          ${actions.length ? `<div class="event-actions">${actions.join('')}</div>` : ''}
        </div>
      </article>`;
  }).join('');
}

function exportCalendarIcs() {
  const confirmed = state.meetings.filter(me => me.status === 'CONFIRMADO');
  if (!confirmed.length) {
    showToast('Não há encontros confirmados para exportar.');
    return;
  }
  const fmt = d => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Apadrinha ADS IFPE//PT-BR'];
  confirmed.forEach(me => {
    const start = new Date(me.startsAt);
    const end = new Date(start.getTime() + me.durationMinutes * 60000);
    lines.push('BEGIN:VEVENT', `UID:apadrinha-${me.id}@ifpe.edu.br`, `DTSTART:${fmt(start)}`, `DTEND:${fmt(end)}`, `SUMMARY:${me.title}`, `DESCRIPTION:Formato: ${me.format || 'A combinar'}`, 'END:VEVENT');
  });
  lines.push('END:VCALENDAR');
  const blob = new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'agenda-apadrinha-ads.ics';
  a.click();
  URL.revokeObjectURL(url);
  showToast('Arquivo .ics exportado.');
}

// ---------------------------------------------------------------- MENSAGENS

function renderChatContactsOnly() {
  const listEl = document.getElementById('chat-contacts-list');
  if (!listEl) return;
  listEl.innerHTML = state.chatContacts.map(c => {
    const active = Number(c.mentorshipId) === Number(state.activeChatMentorshipId);
    return `
      <button type="button" class="chat-contact-item ${active ? 'active' : ''}" data-select-chat="${c.mentorshipId}">
        ${avatarHtml(c.contact, c.canSend ? 'avatar-green' : 'avatar-orange')}
        <div class="chat-contact-body">
          <div class="chat-contact-top">
            <strong>${escapeHtml(c.contact.name)}</strong>
            <small>${c.lastMessageAt ? formatDateShort(c.lastMessageAt) : ''}</small>
          </div>
          <div class="chat-contact-sub">
            <span class="chat-contact-badge ${c.canSend ? 'unlocked' : 'muted'}">${c.canSend ? 'Ativo' : 'Encerrado (leitura)'}</span>
          </div>
          <p class="chat-contact-preview">${escapeHtml(c.lastMessage || 'Nenhuma mensagem ainda')}</p>
        </div>
      </button>`;
  }).join('');
}

function renderChatPage() {
  const listEl = document.getElementById('chat-contacts-list');
  const threadEl = document.getElementById('chat-thread-panel');
  if (!listEl || !threadEl) return;

  if (!state.chatContacts.length) {
    delete threadEl.dataset.renderedMentorshipId;
    delete threadEl.dataset.renderedCanSend;
    listEl.innerHTML = '<div class="chat-contacts-empty"><p>Nenhuma conversa disponível ainda. As mensagens são liberadas assim que um pedido de apadrinhamento é aceito.</p></div>';
    threadEl.innerHTML = '<div class="chat-thread-empty"><h2>Sem conversas ativas</h2><p>Quando você tiver um apadrinhamento ativo, poderá conversar por aqui.</p></div>';
    return;
  }

  if (!state.activeChatMentorshipId || !state.chatContacts.some(c => Number(c.mentorshipId) === Number(state.activeChatMentorshipId))) {
    state.activeChatMentorshipId = state.chatContacts[0].mentorshipId;
  }

  renderChatContactsOnly();
  loadChatThread(state.activeChatMentorshipId);
}

async function loadChatThread(mentorshipId, forceScroll = false) {
  const threadEl = document.getElementById('chat-thread-panel');
  if (!threadEl || !mentorshipId) return;
  const contactInfo = state.chatContacts.find(c => Number(c.mentorshipId) === Number(mentorshipId));
  if (!contactInfo) return;

  try {
    const msgs = await api(`/mentorships/${mentorshipId}/messages`);
    const messagesHtml = msgs.length
      ? msgs.map(msg => {
          const mine = Number(msg.sender?.id) === Number(state.user?.id);
          return `
            <div class="chat-bubble ${mine ? 'mine' : ''}">
              <span class="chat-bubble-meta">${escapeHtml(msg.sender?.name)} • ${formatDateTime(msg.createdAt)}</span>
              <p>${escapeHtml(msg.content)}</p>
            </div>`;
        }).join('')
      : '<p class="empty-state">Nenhuma mensagem enviada ainda. Comece a conversa abaixo.</p>';

    const sameThread = Number(threadEl.dataset.renderedMentorshipId) === Number(mentorshipId)
      && threadEl.dataset.renderedCanSend === String(Boolean(contactInfo.canSend));
    const existingBox = document.getElementById('chat-messages-box');

    if (sameThread && existingBox) {
      const wasNearBottom = existingBox.scrollHeight - existingBox.scrollTop - existingBox.clientHeight < 60;
      existingBox.innerHTML = messagesHtml;
      if (forceScroll || wasNearBottom) existingBox.scrollTop = existingBox.scrollHeight;
      return;
    }

    threadEl.dataset.renderedMentorshipId = String(mentorshipId);
    threadEl.dataset.renderedCanSend = String(Boolean(contactInfo.canSend));
    threadEl.innerHTML = `
      <div class="chat-thread-header">
        <div class="chat-thread-person">
          ${avatarHtml(contactInfo.contact, contactInfo.canSend ? 'avatar-green large' : 'avatar-orange large')}
          <div>
            <h2>${escapeHtml(contactInfo.contact.name)}</h2>
            <p>${escapeHtml([roleLabel(contactInfo.contact.role), contactInfo.contact.period].filter(Boolean).join(' • '))}</p>
          </div>
        </div>
        ${contactInfo.canSend ? `<button class="outline small-action-btn" data-propose-for="${mentorshipId}"><i data-icon="calendar"></i>Propor encontro</button>` : ''}
      </div>
      <div class="chat-status-banner ${contactInfo.canSend ? 'unlocked' : 'locked'}">
        ${contactInfo.canSend ? 'Apadrinhamento ativo — você pode enviar mensagens.' : 'Apadrinhamento encerrado — histórico disponível apenas para leitura.'}
      </div>
      <div class="chat-messages-box chat-page-messages" id="chat-messages-box">${messagesHtml}</div>
      ${contactInfo.canSend
        ? `<form id="chat-send-form" class="chat-input-row" data-chat-mentorship="${mentorshipId}">
            <textarea name="content" placeholder="Escreva sua mensagem..." maxlength="2000" required></textarea>
            <button class="primary" type="submit"><i data-icon="send"></i>Enviar</button>
          </form>`
        : ''}`;
    renderIcons(threadEl);
    const box = document.getElementById('chat-messages-box');
    if (box) box.scrollTop = box.scrollHeight;
  } catch (err) {
    threadEl.innerHTML = `<p class="empty-state">${escapeHtml(err.message)}</p>`;
  }
}

// ---------------------------------------------------------------- FÓRUM (estilo Stack Overflow)

function renderForum() {
  const catSelect = document.getElementById('forum-category');
  if (catSelect) {
    const prev = catSelect.value;
    catSelect.innerHTML = '<option value="">Todas as categorias</option>' +
      state.forumCategories.map(c => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join('');
    catSelect.value = prev;
  }

  document.querySelectorAll('[data-forum-tab]').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.forumTab === state.forumTab);
  });

  const term = normalize(document.getElementById('forum-search')?.value || '');
  const selectedCat = catSelect?.value || '';

  let list = state.questions.filter(q => {
    if (selectedCat && q.category !== selectedCat) return false;
    if (term && !normalize(`${q.title} ${q.content} ${q.category} ${q.author?.name}`).includes(term)) return false;
    if (state.forumTab === 'unanswered' && q.answerCount > 0) return false;
    if (state.forumTab === 'mine' && Number(q.author?.id) !== Number(state.user?.id)) return false;
    return true;
  });

  if (state.forumTab === 'votes') {
    list = [...list].sort((a, b) => b.votes - a.votes || new Date(b.createdAt) - new Date(a.createdAt));
  } else {
    list = [...list].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  }

  const countEl = document.getElementById('forum-count');
  if (countEl) {
    countEl.textContent = `${list.length} ${list.length === 1 ? 'pergunta' : 'perguntas'}`;
  }

  const container = document.getElementById('question-list');
  if (!container) return;
  if (!list.length) {
    container.innerHTML = '<div class="card empty-state">Nenhuma pergunta encontrada com esses filtros.</div>';
    return;
  }

  container.innerHTML = list.map(q => {
    const resolved = Boolean(q.acceptedAnswerId);
    const hasAnswers = q.answerCount > 0;
    const answerBoxClass = resolved ? 'so-stat accepted' : hasAnswers ? 'so-stat answered' : 'so-stat';
    return `
      <article class="so-question-card">
        <div class="so-stats">
          <div class="so-stat"><strong>${q.votes}</strong><span>${q.votes === 1 ? 'voto' : 'votos'}</span></div>
          <div class="${answerBoxClass}"><strong>${q.answerCount}</strong><span>${q.answerCount === 1 ? 'resposta' : 'respostas'}</span></div>
        </div>
        <div class="so-body">
          <div class="so-header">
            <h2><button type="button" data-open-question="${q.id}">${escapeHtml(q.title)}</button></h2>
            ${resolved ? '<span class="status-badge answered">✓ Resolvida</span>' : ''}
          </div>
          <p class="so-excerpt">${escapeHtml(q.content.length > 180 ? `${q.content.slice(0, 180)}…` : q.content)}</p>
          <div class="so-footer">
            <span class="cat-badge">${escapeHtml(q.category)}</span>
            <small>Perguntado por <strong>${escapeHtml(q.author?.name)}</strong> em ${formatDateShort(q.createdAt)}</small>
          </div>
        </div>
      </article>`;
  }).join('');
}

async function openQuestionModal(questionId) {
  try {
    const [q, answers] = await Promise.all([
      api(`/questions/${questionId}`),
      api(`/questions/${questionId}/answers`)
    ]);
    const isAuthor = Number(q.author?.id) === Number(state.user?.id);
    const canVoteQuestion = !isAuthor;

    const answersHtml = answers.length
      ? answers.map(a => {
          const isMyAnswer = Number(a.author?.id) === Number(state.user?.id);
          return `
            <article class="so-answer ${a.accepted ? 'is-accepted' : ''}">
              <div class="so-vote-col">
                <button type="button" class="vote-btn ${a.votedByMe ? 'voted' : ''}" data-vote-answer="${a.id}" data-question-id="${q.id}" ${isMyAnswer ? 'disabled title="Você não pode votar na própria resposta"' : ''}>
                  ▲ <span>${a.votes}</span>
                </button>
              </div>
              <div class="so-answer-body">
                ${a.accepted ? '<span class="accepted-tag">✓ Resposta aceita pelo autor</span>' : ''}
                <p class="topic-body">${escapeHtml(a.content)}</p>
                <div class="so-answer-footer">
                  <small>Respondido por <strong>${escapeHtml(a.author?.name)}</strong> (${roleLabel(a.author?.role)}) em ${formatDateTime(a.createdAt)}</small>
                  ${isAuthor
                    ? `<button type="button" class="text-button" data-accept-answer="${a.id}" data-question-id="${q.id}">${a.accepted ? 'Desfazer aceite' : '✓ Aceitar resposta'}</button>`
                    : ''}
                </div>
              </div>
            </article>`;
        }).join('')
      : '<p class="empty-state">Nenhuma resposta ainda. Seja o primeiro a ajudar!</p>';

    openModal(`
      <div class="so-modal-question">
        <div class="so-vote-col">
          <button type="button" class="vote-btn ${q.votedByMe ? 'voted' : ''}" data-vote-question="${q.id}" ${!canVoteQuestion ? 'disabled title="Você não pode votar na própria pergunta"' : ''}>
            ▲ <span>${q.votes}</span>
          </button>
        </div>
        <div style="flex:1">
          <span class="cat-badge">${escapeHtml(q.category)}</span>
          <h2 style="margin-top:8px">${escapeHtml(q.title)}</h2>
          <p class="topic-body">${escapeHtml(q.content)}</p>
          <small style="color:var(--muted)">Por ${escapeHtml(q.author?.name)} em ${formatDateTime(q.createdAt)}</small>
        </div>
      </div>
      <h3 style="margin:20px 0 10px">${answers.length} ${answers.length === 1 ? 'Resposta' : 'Respostas'}</h3>
      <div class="answer-list">${answersHtml}</div>
      <form id="answer-form" data-question-id="${q.id}" style="margin-top:16px">
        <label>Sua resposta
          <textarea name="content" required maxlength="3000" placeholder="Escreva uma resposta clara e objetiva..."></textarea>
        </label>
        <button class="primary" type="submit">Publicar resposta</button>
      </form>
    `, true);
  } catch (err) {
    showToast(err.message);
  }
}

// ---------------------------------------------------------------- FAQ

function renderFaq() {
  const categories = [...new Set(state.faqItems.map(f => f.category))];
  const bar = document.getElementById('faq-categories-bar');
  if (bar) {
    bar.innerHTML = `<button type="button" class="filter ${state.faqCategory === '' ? 'active' : ''}" data-faq-cat="">Todas</button>` +
      categories.map(c => `<button type="button" class="filter ${state.faqCategory === c ? 'active' : ''}" data-faq-cat="${escapeHtml(c)}">${escapeHtml(c)}</button>`).join('');
  }

  const term = normalize(document.getElementById('faq-search')?.value || '');
  const filtered = state.faqItems.filter(f => {
    if (state.faqCategory && f.category !== state.faqCategory) return false;
    if (term && !normalize(`${f.question} ${f.answer} ${f.category}`).includes(term)) return false;
    return true;
  });

  const listEl = document.getElementById('faq-list');
  if (!listEl) return;
  if (!filtered.length) {
    listEl.innerHTML = '<div class="card empty-state">Nenhuma pergunta frequente encontrada.</div>';
    return;
  }

  const isAdmin = state.user?.role === 'ADMIN';
  listEl.innerHTML = `<div class="faq-list">${filtered.map(item => `
    <details class="faq-item">
      <summary>
        <span class="faq-summary-left">
          <span class="faq-cat-pill">${escapeHtml(item.category)}</span>
          <span>${escapeHtml(item.question)}</span>
        </span>
        <span class="faq-chevron">▾</span>
      </summary>
      <div class="faq-answer">
        <p>${escapeHtml(item.answer)}</p>
        ${isAdmin ? `
          <footer>
            <span>Atualizada em ${formatDateShort(item.updatedAt)}</span>
            <div class="inline-actions">
              <button type="button" class="text-button" data-edit-faq="${item.id}">Editar</button>
              <button type="button" class="text-button danger" data-delete-faq="${item.id}">Excluir</button>
            </div>
          </footer>` : ''}
      </div>
    </details>`).join('')}</div>`;
}

// ---------------------------------------------------------------- ADMINISTRAÇÃO

function renderAdmin() {
  const metricsEl = document.getElementById('admin-metrics');
  const ind = state.adminIndicators || {};
  if (metricsEl) {
    const cards = [
      { label: 'AFILHADOS', value: ind.afilhados ?? 0, color: 'green', icon: 'users' },
      { label: 'PADRINHOS', value: ind.padrinhos ?? 0, color: 'purple', icon: 'users' },
      { label: 'APADRINHAMENTOS ATIVOS', value: ind.apadrinhamentosAtivos ?? 0, color: 'blue', icon: 'check' },
      { label: 'PEDIDOS PENDENTES', value: ind.pedidosPendentes ?? 0, color: 'orange', icon: 'clock' },
      { label: 'PERGUNTAS SEM RESPOSTA', value: ind.perguntasSemResposta ?? 0, color: 'purple', icon: 'message' }
    ];
    metricsEl.innerHTML = cards.map(c => `
      <article class="metric">
        <span class="metric-icon ${c.color}"><i data-icon="${c.icon}"></i></span>
        <div><p>${c.label}</p><strong>${c.value}</strong></div>
      </article>`).join('');
  }

  const pendingEl = document.getElementById('admin-pending');
  if (pendingEl) {
    if (!state.adminPending.length) {
      pendingEl.innerHTML = '<p class="empty-state">Nenhum pedido pendente no momento.</p>';
      return;
    }
    pendingEl.innerHTML = `
      <div class="table-row table-head"><span>AFILHADO</span><span>PADRINHO</span><span>ENVIADO EM</span><span>STATUS</span></div>
      ${state.adminPending.map(m => `
        <div class="table-row">
          <span><strong>${escapeHtml(m.godchild?.name)}</strong></span>
          <span>${escapeHtml(m.mentor?.name)}</span>
          <span>${formatDateTime(m.requestedAt)}</span>
          <span class="badge yellow">Aguardando resposta</span>
        </div>`).join('')}`;
  }
}

// ---------------------------------------------------------------- PERFIL

function populateProfileForm() {
  const u = state.user;
  if (!u) return;
  setAvatarElement(document.getElementById('profile-avatar-preview'), u);
  document.getElementById('profile-name-heading').textContent = u.name;
  document.getElementById('profile-email-heading').textContent = `${u.email} • ${roleLabel(u.role)}`;
  document.getElementById('remove-photo-btn').hidden = !u.avatarUrl;
  document.getElementById('profile-name-input').value = u.name || '';
  const periodSelect = document.getElementById('profile-period-select');
  if (periodSelect) periodSelect.value = u.period || '';
  document.getElementById('profile-interests-input').value = u.interests || '';
  document.getElementById('profile-bio-input').value = u.bio || '';
  state.profileSlots = parseAvailabilitySlots(u);
  renderProfileSlots();
}

function renderProfileSlots() {
  const el = document.getElementById('profile-slots-list');
  if (!el) return;
  el.innerHTML = state.profileSlots.length
    ? state.profileSlots.map((s, idx) => `
        <span class="slot-chip green">
          ${escapeHtml(s.day)} ${escapeHtml(s.start)}${s.end ? ` às ${escapeHtml(s.end)}` : ''}
          <button type="button" data-remove-slot="${idx}" aria-label="Remover horário">×</button>
        </span>`).join('')
    : '<span class="field-hint">Nenhum horário cadastrado.</span>';
}

// ---------------------------------------------------------------- NOTIFICAÇÕES

function buildNotifications() {
  const u = state.user;
  if (!u) return;
  const archived = new Set(u.archivedNotifications || []);
  const read = new Set(u.readNotifications || []);
  const items = [];

  if (u.role === 'PADRINHO') {
    getMyPendingMentorships().forEach(m => {
      items.push({
        id: `mentorship-req-${m.id}`,
        title: `Novo pedido de ${m.godchild.name}`,
        body: m.message,
        view: 'afilhados',
        icon: 'users'
      });
    });
  }
  state.meetings.filter(me => isMeetingResponder(me)).forEach(me => {
    const m = mentorshipById(me.mentorshipId);
    const other = counterpartOf(m);
    items.push({
      id: `meeting-prop-${me.id}`,
      title: `Proposta de encontro: ${me.title}`,
      body: `${other?.name || 'Participante'} propôs para ${formatDateTime(me.startsAt)}`,
      view: 'agenda',
      icon: 'calendar'
    });
  });

  state.notifications = items
    .filter(n => !archived.has(n.id))
    .map(n => ({ ...n, unread: !read.has(n.id) }));
}

function renderNotifications() {
  const btnBadge = document.querySelector('#notifications-button b');
  const unreadCount = state.notifications.filter(n => n.unread).length;
  if (btnBadge) {
    btnBadge.textContent = unreadCount;
    btnBadge.hidden = unreadCount === 0;
  }
  const listEl = document.getElementById('notifications-list');
  if (!listEl) return;
  if (!state.notifications.length) {
    listEl.innerHTML = '<p class="notifications-empty">Nenhuma notificação no momento.</p>';
    return;
  }
  listEl.innerHTML = state.notifications.map(n => `
    <div class="notification-row ${n.unread ? 'unread' : ''}">
      <button type="button" class="notification-item" data-notif-open="${n.view}" data-notif-id="${n.id}">
        <span class="activity-icon green"><i data-icon="${n.icon}"></i></span>
        <div><strong>${escapeHtml(n.title)}</strong><p>${escapeHtml(n.body)}</p></div>
      </button>
      <div class="notification-item-actions">
        ${n.unread ? `<button type="button" class="notif-action-btn" data-notif-read="${n.id}">Lida</button>` : ''}
        <button type="button" class="notif-action-btn archive" data-notif-archive="${n.id}">Arquivar</button>
      </div>
    </div>`).join('');
  renderIcons(listEl);
}

// ---------------------------------------------------------------- MODAIS

function openModal(html, wide = false) {
  const backdrop = document.getElementById('modal');
  const modalBox = backdrop?.querySelector('.modal');
  const content = document.getElementById('modal-content');
  if (!backdrop || !content) return;
  modalBox?.classList.toggle('modal-wide', wide);
  content.innerHTML = html;
  backdrop.classList.add('open');
  renderIcons(content);
}

function closeModal() {
  document.getElementById('modal')?.classList.remove('open');
}

function openRequestMentorshipModal(mentorId) {
  const item = state.mentors.find(i => Number(i.mentor.id) === Number(mentorId));
  if (!item) return;
  openModal(`
    <h2>Pedir apadrinhamento</h2>
    <p>Envie uma mensagem curta se apresentando para <strong>${escapeHtml(item.mentor.name)}</strong>. O padrinho decide se aceita ou recusa o pedido.</p>
    <form id="mentorship-request-form" data-mentor-id="${mentorId}">
      <label>Mensagem de apresentação (10 a 500 caracteres)
        <textarea name="message" required minlength="10" maxlength="500" placeholder="Ex.: Oi! Estou no 1º período de ADS e gostaria de ajuda para organizar os estudos de Lógica."></textarea>
      </label>
      <button class="primary" type="submit">Enviar pedido de apadrinhamento</button>
    </form>
  `);
}

function renderMeetingAvailabilityHtml(mentorshipId) {
  const chosen = mentorshipById(mentorshipId);
  const other = counterpartOf(chosen);
  const slots = parseAvailabilitySlots(other);
  if (!slots.length) return '';
  return `
    <div class="mentor-availability-preview">
      <strong>Disponibilidade de referência de ${escapeHtml(other?.name)}</strong>
      <small class="field-hint">Clique em um horário para preencher a próxima data disponível (é só sugestão, não reserva).</small>
      <div class="mentor-slots-picker">
        ${slots.map(s => `<button type="button" class="slot-option-btn" data-pick-slot="${escapeHtml(s.day)}|${escapeHtml(s.start)}"><span>${escapeHtml(s.day)}</span><small>${escapeHtml(s.start)}${s.end ? ` às ${escapeHtml(s.end)}` : ''}</small></button>`).join('')}
      </div>
    </div>`;
}

function openProposeMeetingModal(preselectedMentorshipId = null) {
  const actives = getMyActiveMentorships();
  if (!actives.length) {
    showToast('Você precisa de um apadrinhamento ativo para propor um encontro.');
    return;
  }
  const chosenId = preselectedMentorshipId || actives[0].id;
  const chosen = mentorshipById(chosenId) || actives[0];
  const defaultDate = new Date(Date.now() + 24 * 60 * 60 * 1000);
  defaultDate.setHours(14, 0, 0, 0);

  openModal(`
    <h2>Propor encontro</h2>
    <p>Escolha data, horário e formato. O encontro só fica confirmado depois que a outra pessoa aceitar a proposta.</p>
    <form id="propose-meeting-form">
      <label>Apadrinhamento
        <select name="mentorshipId" id="meeting-mentorship-select">
          ${actives.map(m => `<option value="${m.id}" ${Number(m.id) === Number(chosen.id) ? 'selected' : ''}>${escapeHtml(counterpartOf(m)?.name)}</option>`).join('')}
        </select>
      </label>
      <div id="meeting-availability-preview">${renderMeetingAvailabilityHtml(chosen.id)}</div>
      <label>Assunto do encontro
        <input name="title" required maxlength="120" placeholder="Ex.: Organização dos estudos de Lógica" />
      </label>
      <div class="field-pair">
        <label>Data e horário
          <input type="datetime-local" name="startsAt" id="meeting-starts-at" value="${toLocalInputValue(defaultDate)}" required />
        </label>
        <label>Duração (minutos)
          <select name="durationMinutes">
            <option value="30">30 min</option>
            <option value="45" selected>45 min</option>
            <option value="60">60 min</option>
            <option value="90">90 min</option>
          </select>
        </label>
      </div>
      <label>Formato
        <select name="format">
          <option value="Videochamada">Videochamada</option>
          <option value="Presencial">Presencial (campus)</option>
        </select>
      </label>
      <button class="primary" type="submit">Enviar proposta de encontro</button>
    </form>
  `);
}

function openCreateQuestionModal() {
  const categories = state.forumCategories.length
    ? state.forumCategories
    : ['Lógica e programação', 'Disciplinas e provas', 'Rotina acadêmica', 'Estágio e carreira', 'Vida no campus'];
  openModal(`
    <h2>Fazer pergunta no fórum</h2>
    <p>Escreva sua dúvida de forma clara para que padrinhos e colegas possam ajudar.</p>
    <form id="create-question-form">
      <label>Título da pergunta (10 a 150 caracteres)
        <input name="title" required minlength="10" maxlength="150" placeholder="Ex.: Como configurar o JDK e VS Code para Java?" />
      </label>
      <label>Categoria
        <select name="category" required>
          ${categories.map(c => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join('')}
        </select>
      </label>
      <label>Detalhes da dúvida
        <textarea name="content" required maxlength="3000" placeholder="Explique o contexto e o que você já tentou..."></textarea>
      </label>
      <button class="primary" type="submit">Publicar pergunta</button>
    </form>
  `);
}

function openFaqModal(item = null) {
  const categories = ['Apadrinhamento', 'Encontros e mensagens', 'Conta e perfil', 'Vida acadêmica'];
  openModal(`
    <h2>${item ? 'Editar pergunta frequente' : 'Adicionar pergunta frequente'}</h2>
    <p>Mantenha perguntas e respostas curtas e diretas (máximo de 400 caracteres na resposta).</p>
    <form id="faq-form" data-faq-id="${item?.id || ''}">
      <label>Categoria
        <select name="category" required>
          ${categories.map(c => `<option value="${c}" ${item?.category === c ? 'selected' : ''}>${c}</option>`).join('')}
        </select>
      </label>
      <label>Pergunta (até 120 caracteres)
        <input name="question" required maxlength="120" value="${escapeHtml(item?.question || '')}" />
      </label>
      <label>Resposta curta (até 400 caracteres)
        <textarea name="answer" required maxlength="400">${escapeHtml(item?.answer || '')}</textarea>
      </label>
      <button class="primary" type="submit">${item ? 'Salvar alterações' : 'Adicionar à FAQ'}</button>
    </form>
  `);
}

function openReviewModal(mentorshipId) {
  openModal(`
    <h2>Avaliar apadrinhamento</h2>
    <p>Sua avaliação ajuda a melhorar o programa de apadrinhamento de ADS.</p>
    <form id="review-form" data-mentorship-id="${mentorshipId}">
      <label>Nota (1 a 5)
        <select name="rating" required>
          <option value="5">5 — Excelente</option>
          <option value="4">4 — Muito bom</option>
          <option value="3">3 — Bom</option>
          <option value="2">2 — Regular</option>
          <option value="1">1 — Precisa melhorar</option>
        </select>
      </label>
      <label>Comentário (opcional)
        <textarea name="comment" maxlength="1500" placeholder="Conte como foi o acompanhamento..."></textarea>
      </label>
      <button class="primary" type="submit">Enviar avaliação</button>
    </form>
  `);
}

// ---------------------------------------------------------------- Eventos

function bindEvents() {
  // Auth
  document.querySelectorAll('[data-auth-tab]').forEach(btn =>
    btn.addEventListener('click', () => switchAuthTab(btn.dataset.authTab))
  );
  document.getElementById('login-form')?.addEventListener('submit', handleLogin);
  document.getElementById('register-form')?.addEventListener('submit', handleRegister);
  document.querySelectorAll('[data-demo]').forEach(btn => {
    btn.addEventListener('click', () => {
      const [email, password] = btn.dataset.demo.split('|');
      const form = document.getElementById('login-form');
      if (!form) return;
      switchAuthTab('login');
      form.email.value = email;
      form.password.value = password;
      form.requestSubmit();
    });
  });

  // Mobile menu
  document.querySelector('.mobile-menu')?.addEventListener('click', () => {
    document.querySelector('.sidebar')?.classList.toggle('open');
  });

  // Notificações toggle
  const notifBtn = document.getElementById('notifications-button');
  const notifPanel = document.getElementById('notifications-panel');
  notifBtn?.addEventListener('click', e => {
    e.stopPropagation();
    const open = notifPanel.hidden;
    notifPanel.hidden = !open;
    notifBtn.setAttribute('aria-expanded', String(open));
  });
  document.addEventListener('click', e => {
    if (notifPanel && !notifPanel.hidden && !e.target.closest('#notifications')) {
      notifPanel.hidden = true;
      notifBtn?.setAttribute('aria-expanded', 'false');
    }
  });

  // Filtros
  ['mentor-filter-subject', 'mentor-filter-day', 'mentor-filter-time', 'mentor-filter-vacancy'].forEach(id => {
    document.getElementById(id)?.addEventListener('input', renderMentorsPage);
    document.getElementById(id)?.addEventListener('change', renderMentorsPage);
  });
  document.getElementById('forum-search')?.addEventListener('input', renderForum);
  document.getElementById('forum-category')?.addEventListener('change', renderForum);
  document.getElementById('faq-search')?.addEventListener('input', renderFaq);

  // Perfil: foto e horários
  const photoInput = document.getElementById('profile-photo-input');
  document.getElementById('change-photo-btn')?.addEventListener('click', () => photoInput?.click());
  photoInput?.addEventListener('change', async e => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1_500_000) {
      showToast('Escolha uma imagem menor que 1,5 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        state.user = await api('/users/me/photo', { method: 'POST', body: { avatarUrl: reader.result } });
        updateSidebarUser();
        populateProfileForm();
        showToast('Foto atualizada.');
      } catch (err) { showToast(err.message); }
    };
    reader.readAsDataURL(file);
  });
  document.getElementById('remove-photo-btn')?.addEventListener('click', async () => {
    try {
      state.user = await api('/users/me/photo', { method: 'POST', body: { avatarUrl: '' } });
      updateSidebarUser();
      populateProfileForm();
      showToast('Foto removida.');
    } catch (err) { showToast(err.message); }
  });
  document.getElementById('profile-add-slot-btn')?.addEventListener('click', () => {
    const day = document.getElementById('profile-slot-day').value;
    const start = document.getElementById('profile-slot-start').value;
    const end = document.getElementById('profile-slot-end').value;
    if (!start || (end && end <= start)) {
      showToast('Informe um horário válido (fim maior que o início).');
      return;
    }
    state.profileSlots.push({ day, start, end });
    renderProfileSlots();
  });
  document.getElementById('profile-cancel-btn')?.addEventListener('click', populateProfileForm);
  document.getElementById('profile-form')?.addEventListener('submit', async e => {
    e.preventDefault();
    const f = e.currentTarget;
    try {
      state.user = await api('/users/me', {
        method: 'PUT',
        body: {
          name: f.name.value.trim(),
          period: f.period.value,
          interests: f.interests.value.trim(),
          availabilitySlots: serializeSlots(state.profileSlots),
          availability: slotsToHuman(state.profileSlots),
          bio: f.bio.value.trim(),
          avatarUrl: state.user.avatarUrl
        }
      });
      updateSidebarUser();
      showToast('Perfil salvo com sucesso.');
      await loadAllData(true);
    } catch (err) { showToast(err.message); }
  });

  // Modal close
  document.querySelector('.modal-close')?.addEventListener('click', closeModal);
  document.getElementById('modal')?.addEventListener('click', e => {
    if (e.target.id === 'modal') closeModal();
  });

  // Delegação global de cliques
  document.addEventListener('click', async e => {
    const el = e.target.closest('button, a, [data-open-question]');
    if (!el) return;

    if (el.matches('[data-logout]')) { logout(); return; }
    if (el.matches('[data-view]')) { e.preventDefault(); navigateTo(el.dataset.view); return; }
    if (el.matches('[data-open-modal="encontro"]')) { openProposeMeetingModal(); return; }
    if (el.matches('[data-open-modal="pergunta"]')) { openCreateQuestionModal(); return; }
    if (el.matches('[data-open-modal="faq"]')) { openFaqModal(); return; }
    if (el.matches('[data-export-ics]')) { exportCalendarIcs(); return; }

    // Apadrinhamento
    if (el.dataset.requestMentor) { openRequestMentorshipModal(el.dataset.requestMentor); return; }
    if (el.dataset.acceptMentorship) {
      try {
        await api(`/mentorships/${el.dataset.acceptMentorship}/accept`, { method: 'POST' });
        showToast('Pedido aceito! Apadrinhamento ativo.');
        await loadAllData();
      } catch (err) { showToast(err.message); }
      return;
    }
    if (el.dataset.refuseMentorship) {
      if (!confirm('Deseja recusar este pedido de apadrinhamento?')) return;
      try {
        await api(`/mentorships/${el.dataset.refuseMentorship}/refuse`, { method: 'POST' });
        showToast('Pedido recusado.');
        await loadAllData();
      } catch (err) { showToast(err.message); }
      return;
    }
    if (el.dataset.cancelMentorship) {
      if (!confirm('Deseja cancelar seu pedido de apadrinhamento?')) return;
      try {
        await api(`/mentorships/${el.dataset.cancelMentorship}/cancel`, { method: 'POST' });
        showToast('Pedido cancelado. Agora você pode escolher outro padrinho.');
        await loadAllData();
      } catch (err) { showToast(err.message); }
      return;
    }
    if (el.dataset.endMentorship) {
      if (!confirm('Deseja encerrar este apadrinhamento? Encontros futuros serão cancelados.')) return;
      try {
        await api(`/mentorships/${el.dataset.endMentorship}/end`, { method: 'POST' });
        showToast('Apadrinhamento encerrado.');
        await loadAllData();
      } catch (err) { showToast(err.message); }
      return;
    }
    if (el.dataset.openReview) { openReviewModal(el.dataset.openReview); return; }

    // Encontros
    if (el.dataset.proposeFor) { openProposeMeetingModal(el.dataset.proposeFor); return; }
    if (el.dataset.pickSlot) {
      const [day, start] = el.dataset.pickSlot.split('|');
      const input = document.getElementById('meeting-starts-at');
      if (input) input.value = toLocalInputValue(nextDateForSlot(day, start));
      document.querySelectorAll('.slot-option-btn').forEach(b => b.classList.toggle('selected', b === el));
      return;
    }
    if (el.dataset.acceptMeeting) {
      try {
        await api(`/meetings/${el.dataset.acceptMeeting}/accept`, { method: 'POST' });
        showToast('Encontro confirmado!');
        await loadAllData();
      } catch (err) { showToast(err.message); }
      return;
    }
    if (el.dataset.refuseMeeting) {
      try {
        await api(`/meetings/${el.dataset.refuseMeeting}/refuse`, { method: 'POST' });
        showToast('Proposta de encontro recusada.');
        await loadAllData();
      } catch (err) { showToast(err.message); }
      return;
    }
    if (el.dataset.cancelMeeting) {
      if (!confirm('Deseja cancelar este encontro?')) return;
      try {
        await api(`/meetings/${el.dataset.cancelMeeting}/cancel`, { method: 'POST' });
        showToast('Encontro cancelado.');
        await loadAllData();
      } catch (err) { showToast(err.message); }
      return;
    }
    if (el.dataset.completeMeeting) {
      try {
        await api(`/meetings/${el.dataset.completeMeeting}/complete`, { method: 'POST' });
        showToast('Encontro marcado como realizado.');
        await loadAllData();
      } catch (err) { showToast(err.message); }
      return;
    }

    // Calendário
    if (el.dataset.calendar !== undefined) {
      const delta = Number(el.dataset.calendar);
      if (delta === 0) {
        const now = new Date();
        state.calendar = new Date(now.getFullYear(), now.getMonth(), 1);
        state.selectedDate = null;
      } else {
        state.calendar = new Date(state.calendar.getFullYear(), state.calendar.getMonth() + delta, 1);
      }
      renderAgenda();
      return;
    }
    if (el.dataset.selectDate) {
      state.selectedDate = state.selectedDate === el.dataset.selectDate ? null : el.dataset.selectDate;
      renderAgenda();
      return;
    }
    if (el.matches('[data-clear-date]')) {
      state.selectedDate = null;
      renderAgenda();
      return;
    }

    // Chat
    if (el.dataset.openChat) {
      state.activeChatMentorshipId = Number(el.dataset.openChat);
      navigateTo('mensagens');
      return;
    }
    if (el.dataset.selectChat) {
      state.activeChatMentorshipId = Number(el.dataset.selectChat);
      renderChatPage();
      return;
    }

    // Fórum
    if (el.dataset.forumTab) {
      state.forumTab = el.dataset.forumTab;
      renderForum();
      return;
    }
    if (el.dataset.openQuestion) {
      openQuestionModal(el.dataset.openQuestion);
      return;
    }
    if (el.dataset.voteQuestion) {
      try {
        await api(`/questions/${el.dataset.voteQuestion}/vote`, { method: 'POST' });
        await loadAllData(true);
        openQuestionModal(el.dataset.voteQuestion);
      } catch (err) { showToast(err.message); }
      return;
    }
    if (el.dataset.voteAnswer) {
      try {
        await api(`/answers/${el.dataset.voteAnswer}/vote`, { method: 'POST' });
        await loadAllData(true);
        openQuestionModal(el.dataset.questionId);
      } catch (err) { showToast(err.message); }
      return;
    }
    if (el.dataset.acceptAnswer) {
      try {
        await api(`/questions/${el.dataset.questionId}/accept/${el.dataset.acceptAnswer}`, { method: 'POST' });
        await loadAllData(true);
        openQuestionModal(el.dataset.questionId);
      } catch (err) { showToast(err.message); }
      return;
    }

    // FAQ
    if (el.dataset.faqCat !== undefined) {
      state.faqCategory = el.dataset.faqCat;
      renderFaq();
      return;
    }
    if (el.dataset.editFaq) {
      const item = state.faqItems.find(f => Number(f.id) === Number(el.dataset.editFaq));
      if (item) openFaqModal(item);
      return;
    }
    if (el.dataset.deleteFaq) {
      if (!confirm('Deseja excluir esta pergunta da FAQ?')) return;
      try {
        await api(`/faq/${el.dataset.deleteFaq}`, { method: 'DELETE' });
        showToast('Pergunta removida da FAQ.');
        await loadAllData();
      } catch (err) { showToast(err.message); }
      return;
    }

    // Perfil slots
    if (el.dataset.removeSlot !== undefined) {
      state.profileSlots.splice(Number(el.dataset.removeSlot), 1);
      renderProfileSlots();
      return;
    }

    // Notificações
    if (el.dataset.notifOpen) {
      const id = el.dataset.notifId;
      const view = el.dataset.notifOpen;
      if (notifPanel) notifPanel.hidden = true;
      try {
        state.user = await api('/notifications/read', { method: 'POST', body: { ids: [id] } });
        buildNotifications();
        renderNotifications();
      } catch {}
      navigateTo(view);
      return;
    }
    if (el.dataset.notifRead) {
      try {
        state.user = await api('/notifications/read', { method: 'POST', body: { ids: [el.dataset.notifRead] } });
        buildNotifications();
        renderNotifications();
      } catch (err) { showToast(err.message); }
      return;
    }
    if (el.dataset.notifArchive) {
      try {
        state.user = await api('/notifications/archive', { method: 'POST', body: { ids: [el.dataset.notifArchive] } });
        buildNotifications();
        renderNotifications();
      } catch (err) { showToast(err.message); }
      return;
    }
    if (el.matches('[data-notifications-read]')) {
      const ids = state.notifications.map(n => n.id);
      if (!ids.length) return;
      try {
        state.user = await api('/notifications/read', { method: 'POST', body: { ids } });
        buildNotifications();
        renderNotifications();
      } catch (err) { showToast(err.message); }
      return;
    }
    if (el.matches('[data-notifications-archive-all]')) {
      const ids = state.notifications.map(n => n.id);
      if (!ids.length) return;
      try {
        state.user = await api('/notifications/archive', { method: 'POST', body: { ids } });
        buildNotifications();
        renderNotifications();
      } catch (err) { showToast(err.message); }
    }
  });

  // Checklist de primeiros passos e seleção de afilhado no modal de encontro
  document.addEventListener('change', async e => {
    if (e.target.id === 'meeting-mentorship-select') {
      const preview = document.getElementById('meeting-availability-preview');
      if (preview) preview.innerHTML = renderMeetingAvailabilityHtml(e.target.value);
      return;
    }
    if (!e.target.matches('[data-step-id]')) return;
    const checked = [...document.querySelectorAll('[data-step-id]:checked')].map(i => i.dataset.stepId);
    try {
      state.user = await api('/users/me/steps', { method: 'PUT', body: { completedSteps: checked } });
      renderHome();
    } catch (err) { showToast(err.message); }
  });

  // Enviar mensagem com Enter (Shift+Enter para quebra de linha)
  document.addEventListener('keydown', e => {
    if (e.key === 'Enter' && !e.shiftKey && e.target.matches('#chat-send-form textarea')) {
      e.preventDefault();
      e.target.closest('form')?.requestSubmit();
    }
  });

  // Submissão de formulários dinâmicos (modais e chat)
  document.addEventListener('submit', async e => {
    const form = e.target;
    if (form.id === 'mentorship-request-form') {
      e.preventDefault();
      try {
        await api('/mentorships', {
          method: 'POST',
          body: { mentorId: Number(form.dataset.mentorId), message: form.message.value.trim() }
        });
        closeModal();
        showToast('Pedido de apadrinhamento enviado!');
        await loadAllData();
      } catch (err) { showToast(err.message); }
    } else if (form.id === 'propose-meeting-form') {
      e.preventDefault();
      try {
        await api('/meetings', {
          method: 'POST',
          body: {
            mentorshipId: Number(form.mentorshipId.value),
            title: form.title.value.trim(),
            startsAt: form.startsAt.value,
            durationMinutes: Number(form.durationMinutes.value),
            format: form.format.value
          }
        });
        closeModal();
        showToast('Proposta de encontro enviada!');
        await loadAllData();
      } catch (err) { showToast(err.message); }
    } else if (form.id === 'create-question-form') {
      e.preventDefault();
      try {
        await api('/questions', {
          method: 'POST',
          body: {
            title: form.title.value.trim(),
            category: form.category.value,
            content: form.content.value.trim()
          }
        });
        closeModal();
        showToast('Pergunta publicada no fórum.');
        await loadAllData();
      } catch (err) { showToast(err.message); }
    } else if (form.id === 'answer-form') {
      e.preventDefault();
      const qId = form.dataset.questionId;
      try {
        await api(`/questions/${qId}/answers`, {
          method: 'POST',
          body: { content: form.content.value.trim() }
        });
        showToast('Resposta publicada.');
        await loadAllData(true);
        openQuestionModal(qId);
      } catch (err) { showToast(err.message); }
    } else if (form.id === 'faq-form') {
      e.preventDefault();
      const id = form.dataset.faqId;
      const body = {
        category: form.category.value,
        question: form.question.value.trim(),
        answer: form.answer.value.trim()
      };
      try {
        if (id) {
          await api(`/faq/${id}`, { method: 'PUT', body });
          showToast('Pergunta frequente atualizada.');
        } else {
          await api('/faq', { method: 'POST', body });
          showToast('Pergunta adicionada à FAQ.');
        }
        closeModal();
        await loadAllData();
      } catch (err) { showToast(err.message); }
    } else if (form.id === 'review-form') {
      e.preventDefault();
      try {
        await api('/reviews', {
          method: 'POST',
          body: {
            mentorshipId: Number(form.dataset.mentorshipId),
            rating: Number(form.rating.value),
            comment: form.comment.value.trim()
          }
        });
        closeModal();
        showToast('Avaliação enviada! Obrigado.');
        await loadAllData(true);
      } catch (err) { showToast(err.message); }
    } else if (form.id === 'chat-send-form') {
      e.preventDefault();
      const mentorshipId = form.dataset.chatMentorship;
      const content = form.content.value.trim();
      if (!content) return;
      try {
        await api(`/mentorships/${mentorshipId}/messages`, { method: 'POST', body: { content } });
        form.content.value = '';
        state.chatContacts = await api('/chat/contacts');
        renderChatContactsOnly();
        await loadChatThread(mentorshipId, true);
      } catch (err) { showToast(err.message); }
    }
  });
}

// ---------------------------------------------------------------- Inicialização

async function init() {
  renderIcons();
  bindEvents();
  if (state.token) {
    try {
      await loadAllData(true);
      if (!state.user) throw new Error('Sessão inválida');
      setAuthScreenVisible(false);
      navigateTo(state.user.role === 'ADMIN' ? 'admin' : 'inicio');
      startAutoSync();
    } catch {
      logout(false);
    }
  } else {
    setAuthScreenVisible(true);
  }
}

init();
