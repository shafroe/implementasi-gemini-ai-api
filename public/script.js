/**
 * Nusa Travel Buddy — Frontend Logic
 */

// ═══════════════════════════════════════
// STATE
// ═══════════════════════════════════════
const STATE = {
  sessionId: generateSessionId(),
  messages: [],
  isFirstMessage: true,
  isSending: false,
  theme: loadTheme(),
};

// ═══════════════════════════════════════
// DOM REFERENCES
// ═══════════════════════════════════════
const DOM = {
  chatArea:        document.getElementById('chat-area'),
  chatMessages:    document.getElementById('chat-messages'),
  welcomeSection:  document.getElementById('welcome-section'),
  typingIndicator: document.getElementById('typing-indicator'),
  quickReplies:    document.getElementById('quick-replies'),
  messageInput:    document.getElementById('message-input'),
  sendBtn:         document.getElementById('send-btn'),
  themeToggle:     document.getElementById('theme-toggle'),
  exportBtn:       document.getElementById('export-btn'),
  clearBtn:        document.getElementById('clear-btn'),
  toast:           document.getElementById('toast'),
};

// ═══════════════════════════════════════
// UTILITAS
// ═══════════════════════════════════════

function generateSessionId() {
  return 'nusa_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8);
}

function getTimeString() {
  return new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
}

function formatMessage(text) {
  return text
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/^[\-\*] (.+)$/gm, '<span class="li">$1</span>')
    .replace(/^\d+\. (.+)$/gm, '<span class="li-num">$&</span>')
    .replace(/\n/g, '<br>');
}

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

function showToast(message, duration = 2500) {
  DOM.toast.textContent = message;
  DOM.toast.classList.remove('hidden');
  void DOM.toast.offsetWidth;
  DOM.toast.classList.add('show');
  setTimeout(() => {
    DOM.toast.classList.remove('show');
    setTimeout(() => DOM.toast.classList.add('hidden'), 300);
  }, duration);
}

function scrollToBottom() {
  DOM.chatArea.scrollTo({ top: DOM.chatArea.scrollHeight, behavior: 'smooth' });
}

function loadTheme() {
  return localStorage.getItem('nusa-theme') || 'dark';
}

function applyTheme(theme) {
  STATE.theme = theme;
  document.documentElement.setAttribute('data-theme', theme);
  localStorage.setItem('nusa-theme', theme);
  const icon = DOM.themeToggle.querySelector('i');
  icon.className = theme === 'dark' ? 'fa-solid fa-moon' : 'fa-solid fa-sun';
}

// ═══════════════════════════════════════
// RENDERING
// ═══════════════════════════════════════

function hideWelcome() {
  if (!STATE.isFirstMessage) return;
  STATE.isFirstMessage = false;
  DOM.welcomeSection.classList.add('hidden-out');
  setTimeout(() => { DOM.welcomeSection.style.display = 'none'; }, 400);
}

function showWelcome() {
  STATE.isFirstMessage = true;
  DOM.welcomeSection.style.display = '';
  void DOM.welcomeSection.offsetWidth;
  DOM.welcomeSection.classList.remove('hidden-out');
}

function addMessage(text, role, isError = false) {
  const time = getTimeString();
  STATE.messages.push({ role, text, time });

  const wrapper = document.createElement('div');
  wrapper.className = `message message-${role}${isError ? ' message-error' : ''}`;

  const bubble = document.createElement('div');
  bubble.className = 'bubble';

  if (isError) {
    bubble.innerHTML = `<i class="fa-solid fa-circle-exclamation" style="margin-right:6px;"></i>${escapeHtml(text)}`;
  } else if (role === 'user') {
    bubble.textContent = text;
  } else {
    bubble.innerHTML = formatMessage(text);
  }

  const timeEl = document.createElement('span');
  timeEl.className = 'msg-time';
  timeEl.textContent = time;

  bubble.appendChild(timeEl);
  wrapper.appendChild(bubble);
  DOM.chatMessages.appendChild(wrapper);

  scrollToBottom();
  return wrapper;
}

function showTyping() {
  DOM.typingIndicator.classList.remove('hidden');
  scrollToBottom();
}

function hideTyping() {
  DOM.typingIndicator.classList.add('hidden');
}

// ═══════════════════════════════════════
// KIRIM PESAN
// ═══════════════════════════════════════

async function sendMessage(text) {
  if (STATE.isSending || !text.trim()) return;

  const trimmed = text.trim();
  STATE.isSending = true;

  hideWelcome();
  addMessage(trimmed, 'user');

  DOM.sendBtn.classList.add('sending');
  setTimeout(() => DOM.sendBtn.classList.remove('sending'), 500);

  DOM.messageInput.value = '';
  DOM.messageInput.style.height = 'auto';
  DOM.sendBtn.disabled = true;

  showTyping();

  try {
    const response = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: trimmed, sessionId: STATE.sessionId }),
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || 'Terjadi kesalahan saat menghubungi server.');
    }

    hideTyping();
    addMessage(data.response, 'bot');

  } catch (error) {
    hideTyping();
    const errMsg = error.message || 'Koneksi gagal. Pastikan server berjalan.';
    addMessage(errMsg, 'bot', true);
  } finally {
    STATE.isSending = false;
  }
}

// ═══════════════════════════════════════
// EKSPOR CHAT
// ═══════════════════════════════════════

function exportChat() {
  if (STATE.messages.length === 0) {
    showToast('Belum ada percakapan untuk diekspor.');
    return;
  }

  const lines = [
    '╔══════════════════════════════════════╗',
    '║     NUSA — Travel Buddy AI           ║',
    '║     Percakapan Tersimpan              ║',
    '╚══════════════════════════════════════╝',
    `Tanggal: ${new Date().toLocaleDateString('id-ID', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}`,
    `Session:  ${STATE.sessionId}`,
    '─'.repeat(42),
    '',
  ];

  STATE.messages.forEach((msg) => {
    const label = msg.role === 'user' ? 'Kamu' : 'Nusa';
    lines.push(`[${msg.time}] ${label}:`);
    lines.push(msg.text);
    lines.push('');
  });

  lines.push('─'.repeat(42));
  lines.push('Diekspor dari Nusa Travel Buddy — Powered by Gemini 2.5 Flash');

  const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `nusa-chat-${new Date().toISOString().slice(0, 10)}.txt`;
  a.click();
  URL.revokeObjectURL(url);

  showToast('Percakapan berhasil diekspor!');
}

// ═══════════════════════════════════════
// HAPUS CHAT
// ═══════════════════════════════════════

async function clearChat() {
  if (STATE.messages.length === 0 && STATE.isFirstMessage) return;

  try {
    await fetch('/api/clear', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId: STATE.sessionId }),
    });
  } catch (_) { /* tetap lanjut hapus lokal */ }

  STATE.messages = [];
  STATE.sessionId = generateSessionId();
  DOM.chatMessages.innerHTML = '';
  showWelcome();
  showToast('Percakapan dihapus, memory direset.');
}

// ═══════════════════════════════════════
// EVENT LISTENERS
// ═══════════════════════════════════════

DOM.sendBtn.addEventListener('click', () => sendMessage(DOM.messageInput.value));

DOM.messageInput.addEventListener('input', () => {
  DOM.messageInput.style.height = 'auto';
  DOM.messageInput.style.height = Math.min(DOM.messageInput.scrollHeight, 120) + 'px';
  DOM.sendBtn.disabled = DOM.messageInput.value.trim() === '';
});

DOM.messageInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    if (!DOM.sendBtn.disabled) sendMessage(DOM.messageInput.value);
  }
});

document.querySelectorAll('.topic-card').forEach((card) => {
  card.addEventListener('click', () => sendMessage(card.dataset.query));
});

DOM.quickReplies.addEventListener('click', (e) => {
  const chip = e.target.closest('.quick-chip');
  if (chip) sendMessage(chip.dataset.query);
});

DOM.themeToggle.addEventListener('click', () => {
  applyTheme(STATE.theme === 'dark' ? 'light' : 'dark');
});

DOM.exportBtn.addEventListener('click', exportChat);
DOM.clearBtn.addEventListener('click', clearChat);

// ═══════════════════════════════════════
// INISIALISASI
// ═══════════════════════════════════════

(function init() {
  applyTheme(STATE.theme);
  setTimeout(() => DOM.messageInput.focus(), 100);
})();