'use strict';

const $ = id => document.getElementById(id);

const state = { posts: [], accounts: [], media: [], workflows: [], platforms: [] };

const titles = {
  dashboard: ['Overview', 'Your publishing workspace, all in one place.'],
  upload: ['Create post', 'Prepare and preview your content.'],
  media: ['Media library', 'Your saved media records.'],
  posts: ['Post history', 'Your publishing records.'],
  accounts: ['Social accounts', 'Accounts stored in MySQL.'],
  workflows: ['Workflows', 'Automation execution records.']
};

const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
const dateText = value => { if (!value) return '—'; const d = new Date(value); return Number.isNaN(d.getTime()) ? escapeHtml(value) : d.toLocaleString(); };
const empty = message => `<div class="empty">${escapeHtml(message)}</div>`;
const badge = value => { const label = String(value || 'Unknown'); const cssClass = label.toLowerCase().replace(/[^a-z0-9_-]/g, ''); return `<span class="status ${cssClass}">${escapeHtml(label)}</span>`; };

function table(headers, rows) {
  if (!rows.length) return empty('No records found.');
  const heading = headers.map(h => `<th>${escapeHtml(h)}</th>`).join('');
  const body = rows.map(row => `<tr>${row.map(v => `<td>${v}</td>`).join('')}</tr>`).join('');
  return `<table><thead><tr>${heading}</tr></thead><tbody>${body}</tbody></table>`;
}

function navigate(page) {
  if (!titles[page]) return;
  document.querySelectorAll('.page').forEach(el => el.classList.toggle('active', el.id === page));
  document.querySelectorAll('.nav').forEach(el => el.classList.toggle('active', el.dataset.page === page));
  $('heading').textContent = titles[page][0];
  $('subtitle').textContent = titles[page][1];
  window.scrollTo(0, 0);
}

document.querySelectorAll('[data-page]').forEach(el => el.addEventListener('click', () => navigate(el.dataset.page)));
document.querySelectorAll('[data-go]').forEach(el => el.addEventListener('click', () => navigate(el.dataset.go)));
$('new-post').addEventListener('click', () => navigate('upload'));

async function get(route) {
  const response = await fetch(`/api/${route}`, { cache: 'no-store' });
  if (!response.ok) throw new Error(`${route}: HTTP ${response.status}`);
  const data = await response.json();
  if (!Array.isArray(data)) throw new Error(`${route}: invalid API response`);
  return data;
}

async function refresh() {
  const routes = ['posts', 'accounts', 'media', 'workflows', 'platforms'];
  const results = await Promise.allSettled(routes.map(get));
  const failures = [];
  results.forEach((result, i) => {
    const key = routes[i];
    if (result.status === 'fulfilled') state[key] = result.value;
    else failures.push(result.reason.message);
  });
  const coreOk = results[0].status === 'fulfilled' && results[1].status === 'fulfilled';
  $('api-status').textContent = coreOk ? '● Database API online' : '● Connection issue';
  $('api-status').className = `pill ${coreOk ? 'good' : 'bad'}`;
  $('error').classList.toggle('hidden', failures.length === 0);
  $('error').textContent = failures.length ? 'Some data could not load: ' + failures.join('; ') : '';
  render();
}

function render() {
  $('total-posts').textContent = state.posts.length;
  $('published-posts').textContent = state.posts.filter(p => String(p.post_status || '').toLowerCase() === 'published').length;
  $('total-accounts').textContent = state.accounts.length;
  $('total-workflows').textContent = state.workflows.length;
  const sorted = [...state.posts].sort((a, b) => new Date(b.posted_date || 0) - new Date(a.posted_date || 0));
  $('recent-posts').innerHTML = table(['Caption', 'Status', 'Date'], sorted.slice(0, 5).map(p => [escapeHtml(p.caption || 'No caption'), badge(p.post_status), dateText(p.posted_date)]));
  $('platform-summary').innerHTML = state.accounts.length ? state.accounts.map(a => `
    <div class="platform-row"><div class="platform-name"><span class="platform-icon">◎</span><div>
    <strong>${escapeHtml(a.account_name || 'Unnamed account')}</strong><small>${escapeHtml(a.account_identifier || 'No identifier')}</small>
    </div></div>${badge(a.account_status)}</div>
  `).join('') : empty('No connected accounts recorded.');
  $('media-count').textContent = state.media.length + ' items';
  $('media-container').innerHTML = table(['ID', 'Filename', 'Type', 'Caption', 'Status', 'Date'], state.media.map(m => [
    escapeHtml(m.media_id), escapeHtml(m.file_name), escapeHtml(m.media_type), escapeHtml(m.caption || '—'), badge(m.media_status), dateText(m.upload_date)
  ]));
  renderPosts();
  $('accounts-container').innerHTML = state.accounts.length ? state.accounts.map(a => `
    <article class="account-card"><div class="account-avatar">◎</div><h3>${escapeHtml(a.account_name || 'Unnamed account')}</h3>
    <p>${escapeHtml(a.account_identifier || 'No identifier')}</p><p>Platform ID: ${escapeHtml(a.platform_id || '—')}</p>${badge(a.account_status)}</article>
  `).join('') : empty('No account records found.');
  $('workflows-container').innerHTML = table(['ID', 'Workflow', 'Status', 'Media processed', 'Started', 'Completed'], state.workflows.map(w => [
    escapeHtml(w.workflow_id), escapeHtml(w.workflow_name), badge(w.execution_status), escapeHtml(w.media_processed ?? '—'), dateText(w.started_at), dateText(w.completed_at)
  ]));
}

function renderPosts() {
  const search = $('post-search').value.toLowerCase().trim();
  const filter = $('post-filter').value;
  let posts = [...state.posts].sort((a, b) => new Date(b.posted_date || 0) - new Date(a.posted_date || 0));
  posts = posts.filter(p => {
    const status = String(p.post_status || '').toLowerCase();
    const matchesFilter = filter === 'all' || (filter === 'Published' ? status === 'published' : status !== 'published');
    const matchesSearch = [p.post_id, p.caption, p.post_status, p.platform_post_id].some(v => String(v ?? '').toLowerCase().includes(search));
    return matchesFilter && matchesSearch;
  });
  $('posts-container').innerHTML = table(['ID', 'Caption', 'Status', 'Posted', 'Link'], posts.map(p => [
    escapeHtml(p.post_id), escapeHtml(p.caption || 'No caption'), badge(p.post_status), dateText(p.posted_date),
    /^https?:\/\//i.test(p.post_url || '') ? `<a href="${escapeHtml(p.post_url)}" target="_blank" rel="noopener noreferrer">Open ↗</a>` : '—'
  ]));
}

$('post-search').addEventListener('input', renderPosts);
$('post-filter').addEventListener('change', renderPosts);

let selectedUrl = null;
const fileInput = $('file');
fileInput.addEventListener('change', () => {
  if (selectedUrl) { URL.revokeObjectURL(selectedUrl); selectedUrl = null; }
  const f = fileInput.files[0];
  $('preview').classList.toggle('hidden', !f);
  $('preview').replaceChildren();
  if (!f) return;
  selectedUrl = URL.createObjectURL(f);
  const media = document.createElement(f.type.startsWith('video/') ? 'video' : 'img');
  media.src = selectedUrl;
  if (media.tagName === 'VIDEO') media.controls = true; else media.alt = 'Selected media';
  $('preview').append(media);
});

$('caption').addEventListener('input', () => {
  $('char-count').textContent = $('caption').value.length;
});

$('prepare').addEventListener('click', () => {
  const f = fileInput.files[0];
  const caption = $('caption').value.trim();
  const platform = $('platform-select').value;
  if (!f && !caption) { $('draft').textContent = 'Choose a file or enter a caption first.'; return; }
  $('draft').className = 'draft-preview';
  $('draft').replaceChildren();
  const heading = document.createElement('strong');
  heading.textContent = platform + ' · Local draft preview';
  $('draft').append(heading);
  if (f && selectedUrl) {
    const media = document.createElement(f.type.startsWith('video/') ? 'video' : 'img');
    media.src = selectedUrl;
    if (media.tagName === 'VIDEO') media.controls = true; else media.alt = 'Draft preview';
    $('draft').append(media);
  }
  const text = document.createElement('p');
  text.textContent = caption || 'No caption';
  $('draft').append(text);
});

async function uploadToGoogleDrive() {
  const mediaUrlInput = $('media-url');
  const uploadButton = $('upload-drive');
  const resultBox = $('drive-result');
  const fileInput = $('file');

  if (!uploadButton || !resultBox) return;

  const caption = $('caption').value.trim();
  const platform = $('platform-select').value;
  const imageUrl = mediaUrlInput ? mediaUrlInput.value.trim() : '';
  const file = fileInput ? fileInput.files[0] : null;

  if (!caption || !platform || (!file && !imageUrl)) {
    resultBox.textContent = 'Please enter a caption, select a platform, and provide a file or image URL.';
    resultBox.style.color = 'red';
    return;
  }

  uploadButton.disabled = true;
  resultBox.textContent = `Publishing to ${platform}...`;
  resultBox.style.color = 'black';

  const formData = new FormData();
  formData.append('caption', caption);
  formData.append('platform', platform);
  
  if (file) formData.append('image', file);
  else formData.append('imageUrl', imageUrl);

  try {
    const response = await fetch('/api/publish-post', {
      method: 'POST',
      body: formData
    });

    const result = await response.json();
    if (!response.ok || result.success !== true) throw new Error(result.message || 'Publishing failed');

    resultBox.replaceChildren();
    const message = document.createElement('p');
    message.textContent = result.message; 
    message.style.color = 'green';
    message.style.fontWeight = 'bold';
    resultBox.append(message);

    if (result.url) {
      const link = document.createElement('a');
      link.href = result.url;
      link.target = '_blank';
      link.textContent = 'View uploaded image ↗';
      link.style.display = 'block';
      link.style.marginTop = '8px';
      resultBox.append(link);
    }
    refresh(); 
  } catch (error) {
    resultBox.textContent = 'Error: ' + error.message;
    resultBox.style.color = 'red';
  } finally {
    uploadButton.disabled = false;
  }
}

const uploadDriveButton = $('upload-drive');
if (uploadDriveButton) uploadDriveButton.addEventListener('click', uploadToGoogleDrive);

refresh();