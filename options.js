/* © Mahdi Ramazanian — AI Chat Exporter Pro v2.0.0 */
'use strict';

const MDW = window.MDW;
const D = MDW.DEFAULTS;
const KEYS = Object.keys(D);

function readForm() {
  const o = {};
  KEYS.forEach((k) => {
    const el = document.getElementById(k);
    if (!el) { o[k] = D[k]; return; }
    if (el.type === 'checkbox') o[k] = el.checked;
    else if (el.type === 'number' || el.type === 'range') o[k] = parseFloat(el.value) || D[k];
    else o[k] = el.value.trim() || (typeof D[k] === 'string' ? (k.startsWith('custom') || k === 'headerText' ? '' : D[k]) : D[k]);
  });
  // Preserve numeric lineSpacing and imageMaxWidth
  o.lineSpacing = parseFloat(o.lineSpacing) || D.lineSpacing;
  o.imageMaxWidth = parseInt(o.imageMaxWidth, 10) || D.imageMaxWidth;
  return o;
}

function writeForm(vals) {
  KEYS.forEach((k) => {
    const el = document.getElementById(k);
    if (!el) return;
    const v = vals[k] !== undefined ? vals[k] : D[k];
    if (el.type === 'checkbox') el.checked = !!v;
    else el.value = String(v);
  });
  updateThemeCardSelection(vals.theme || D.theme);
  updatePreview();
}

function renderThemeCards() {
  const wrap = document.getElementById('themeCards');
  wrap.innerHTML = '';
  Object.values(MDW.THEMES).forEach((th) => {
    const card = document.createElement('div');
    card.className = 'th-card';
    card.dataset.theme = th.id;
    card.innerHTML = `<b>${th.nameFa}</b><div class="swatches">
      <span class="sw" style="background:#${th.primary}"></span>
      <span class="sw" style="background:#${th.accent}"></span>
      <span class="sw" style="background:#${th.headerFill}"></span>
      <span class="sw" style="background:#${th.quoteBg}"></span>
    </div>`;
    card.addEventListener('click', () => {
      document.getElementById('theme').value = th.id;
      updateThemeCardSelection(th.id);
      updatePreview();
    });
    wrap.appendChild(card);
  });
}

function updateThemeCardSelection(themeId) {
  document.querySelectorAll('.th-card').forEach((c) => {
    c.classList.toggle('active', c.dataset.theme === themeId);
  });
}

function updatePreview() {
  const s = readForm();
  const th = MDW.THEMES[s.theme] || MDW.THEMES.academic;
  document.getElementById('qVal').textContent = Math.round(s.imageQuality * 100) + '%';

  // Filename live preview
  const fn = MDW.buildFilename('gemini', 'تحلیل مدار RC', s) + '.docx';
  document.getElementById('fnPreview').textContent = '📄 ' + fn;

  // Badge
  document.getElementById('pvBadge').textContent = `${s.pageSize} · ${s.orientation === 'landscape' ? 'افقی' : 'عمودی'} · ${th.nameFa.split(' ')[0]}`;

  const paper = document.getElementById('pvPaper');
  const isRtl = s.direction !== 'ltr';
  paper.dir = isRtl ? 'rtl' : 'ltr';
  paper.style.fontFamily = `"${s.faFont}", "${s.latinFont}", Tahoma, sans-serif`;
  paper.style.fontSize = Math.max(10, Math.min(18, s.faSize * 0.92)) + 'pt';
  paper.style.lineHeight = String(s.lineSpacing);
  paper.style.padding = s.margins === 'narrow' ? '14px' : s.margins === 'wide' ? '32px' : '22px';

  // Header & Footer
  const pvHdr = document.getElementById('pvHdr');
  const pvFtr = document.getElementById('pvFtr');
  pvHdr.style.display = s.includeHeaderFooter ? 'block' : 'none';
  pvHdr.textContent = s.headerText || 'تحلیل مدار RC و پاسخ فرکانسی — Mahdi Ramazanian';
  pvFtr.style.display = s.includeHeaderFooter ? 'block' : 'none';
  pvFtr.textContent = s.includePageNumbers ? (isRtl ? 'صفحه 1 / 3' : 'Page 1 / 3') : 'Mahdi Ramazanian AI Chat Exporter Pro';

  // Meta Card
  const pvMeta = document.getElementById('pvMeta');
  pvMeta.style.display = s.includeMetadataCard ? 'block' : 'none';
  pvMeta.style.background = '#' + th.zebraFill;
  pvMeta.style.borderInlineStart = `4px solid #${th.accent}`;
  document.getElementById('pvMetaTitle').style.color = '#' + th.primary;
  document.getElementById('pvMetaSub').textContent = `Gemini · ${MDW.formatDate(new Date(), s.dateCalendar, true)}`;

  // Heading & Paragraph with live Persian Normalizer preview
  const pvH1 = document.getElementById('pvH1');
  pvH1.style.color = '#' + th.primary;
  pvH1.style.fontSize = '1.2em';

  const rawSample = 'در اين مدار، فرکانس قطع با فرمول f_c = 1/(2πRC) محاسبه مي شود و خروجي در 159 هرتز به نصف توان مي رسد.';
  const normSample = MDW.normalizePersianText(rawSample, s);
  document.getElementById('pvP1').textContent = normSample;

  // Code Block preview
  const pvCodeH = document.getElementById('pvCodeH');
  const pvCodeB = document.getElementById('pvCodeB');
  pvCodeH.style.background = '#' + th.codeHeaderBg;
  pvCodeH.style.color = '#' + th.primary;
  pvCodeB.style.background = '#' + th.codeBg;
  pvCodeB.style.fontFamily = `"${s.codeFont}", Consolas, monospace`;
  if (s.syntaxHighlight) {
    pvCodeB.innerHTML = `<span style="color:#d73a49;font-weight:700">def</span> cutoff(R, C): <span style="color:#6a737d;font-style:italic"># Hz</span>\n    <span style="color:#d73a49;font-weight:700">return</span> <span style="color:#005cc5">1</span> / (<span style="color:#005cc5">2</span> * <span style="color:#005cc5">3.1415</span> * R * C)`;
  } else {
    pvCodeB.textContent = 'def cutoff(R, C): # Hz\n    return 1 / (2 * 3.1415 * R * C)';
  }

  // Table preview
  const thRow = document.getElementById('pvThRow');
  thRow.style.background = '#' + th.headerFill;
  thRow.style.color = '#' + th.headerText;
  document.getElementById('pvZebraRow').style.background = s.zebraTables ? '#' + th.zebraFill : '#ffffff';
}

function showStatus(msg) {
  const ok = document.getElementById('ok');
  ok.textContent = msg;
  setTimeout(() => { ok.textContent = ''; }, 2400);
}

document.addEventListener('DOMContentLoaded', async () => {
  renderThemeCards();
  const s = await MDW.getSettings();
  writeForm(s);

  // Tab switching
  document.querySelectorAll('.tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.tab').forEach((b) => b.classList.remove('active'));
      document.querySelectorAll('.tab-body').forEach((p) => p.classList.remove('active'));
      btn.classList.add('active');
      document.getElementById('tab-' + btn.dataset.tab).classList.add('active');
    });
  });

  // Live preview updates on any input change
  KEYS.forEach((k) => {
    const el = document.getElementById(k);
    if (!el) return;
    el.addEventListener('input', updatePreview);
    el.addEventListener('change', updatePreview);
  });

  // Save settings
  document.getElementById('saveBtn').addEventListener('click', () => {
    const data = readForm();
    chrome.storage.sync.set(data, () => showStatus('ذخیره شد ✓'));
  });

  // Export JSON backup
  document.getElementById('btnExportJson').addEventListener('click', () => {
    const data = readForm();
    const blob = new Blob([JSON.stringify({ app: 'MahdiRamazanian-AI-Chat-Exporter', version: MDW.VERSION, settings: data }, null, 2)], { type: 'application/json' });
    const u = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = u; a.download = 'mahdi-exporter-settings.json'; a.click();
    setTimeout(() => URL.revokeObjectURL(u), 3000);
    showStatus('پشتیبان دانلود شد ✓');
  });

  // Import JSON backup
  const fileInp = document.getElementById('jsonFile');
  document.getElementById('btnImportJson').addEventListener('click', () => fileInp.click());
  fileInp.addEventListener('change', () => {
    const f = fileInp.files && fileInp.files[0];
    if (!f) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || '{}'));
        const imported = parsed.settings || parsed;
        const merged = Object.assign({}, D, imported);
        chrome.storage.sync.set(merged, () => {
          writeForm(merged);
          showStatus('تنظیمات بازیابی شد ✓');
        });
      } catch (e) {
        showStatus('فایل JSON نامعتبر است ✗');
      }
    };
    reader.readAsText(f);
    fileInp.value = '';
  });

  // Reset defaults
  document.getElementById('btnReset').addEventListener('click', () => {
    chrome.storage.sync.set(D, () => {
      writeForm(D);
      showStatus('بازگردانی شد ✓');
    });
  });
});
