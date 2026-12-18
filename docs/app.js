const app = document.querySelector('#app');
const nav = document.querySelector('#nav');
const notice = document.querySelector('#notice');
const apiBase = String(window.PET_FINDER_API_URL || '').replace(/\/$/, '');
let token = localStorage.getItem('petFinderToken') || '';
let currentUser = null;
let mapboxToken = '';
let map;

const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const route = () => location.hash.slice(1) || 'inicio';
const show = message => { notice.textContent = message; notice.classList.add('show'); clearTimeout(show.timer); show.timer = setTimeout(() => notice.classList.remove('show'), 4500); };

async function api(path, options = {}) {
  if (!apiBase && location.hostname.endsWith('.github.io')) {
    throw new Error('La API todavía no está configurada para esta publicación');
  }
  const headers = { ...(options.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }), ...(token ? { Authorization: `Bearer ${token}` } : {}) };
  let response;
  try { response = await fetch(apiBase + '/api' + path, { ...options, headers }); }
  catch { throw new Error('No se pudo conectar con el servidor'); }
  const data = response.status === 204 ? null : await response.json().catch(() => null);
  if (!response.ok) throw new Error(data?.error || 'Ocurrió un error');
  return data;
}

function navigation() {
  const links = currentUser
    ? [['inicio', 'Inicio'], ['cerca', 'Cerca de mí'], ['mis-reportes', 'Mis reportes'], ['nuevo', 'Publicar'], ['perfil', 'Perfil']]
    : [['inicio', 'Inicio'], ['cerca', 'Cerca de mí'], ['registro', 'Registrarse'], ['ingreso', 'Ingresar']];
  nav.classList.remove('open');
  document.querySelector('#menu-toggle').setAttribute('aria-expanded', 'false');
  document.querySelector('#menu-toggle').textContent = '☰';
  nav.innerHTML = links.map(([url, label]) => `<a href="#${url}" ${route() === url ? 'aria-current="page"' : ''}>${label}</a>`).join('') + (currentUser ? `<span class="menu-account">${esc(currentUser.email)}</span><a href="#salir">Cerrar sesión</a>` : '');
}

function card(report, own = false) {
  return `<article class="card"><img src="${esc(report.photoUrl)}" alt="Foto de ${esc(report.petName)}"><div class="card-body">
    <h3>${esc(report.petName)}</h3><p class="muted">${esc(report.location)}${report.status === 'encontrada' ? ' · Encontrada' : ''}</p>
    <div class="actions">${own ? `<a class="button" href="#editar/${report.id}">Editar ✎</a>` : `<a class="button danger" href="#reporte/${report.id}">Reportar ♙</a>`}</div>
  </div></article>`;
}

function requireLogin() { if (currentUser) return true; location.hash = 'ingreso'; show('Iniciá sesión para continuar'); return false; }

async function render() {
  navigation();
  if (map) { map.remove(); map = null; }
  const [page, id] = route().split('/');
  if (page === 'salir') { token = ''; currentUser = null; localStorage.removeItem('petFinderToken'); location.hash = 'inicio'; return; }
  if (page === 'inicio') {
    app.innerHTML = `<section class="hero"><div class="hero-art" aria-hidden="true"><span>☂️</span><span>🐕 🐈</span></div><h1>Pet Finder App</h1><p>Encontrá y reportá mascotas perdidas cerca de tu ubicación</p><div class="actions"><a class="button" href="#cerca/auto">Dar mi ubicación actual</a><a class="button green" href="#como-funciona">¿Cómo funciona Pet Finder?</a></div></section>`;
  } else if (page === 'como-funciona') {
    app.innerHTML = `<section class="panel narrow"><h1>¿Cómo funciona?</h1><p>Buscá mascotas perdidas cerca de tu ubicación. Si viste alguna, enviá al dueño el lugar y un teléfono para que pueda contactarte.</p><p>Si perdiste una mascota, registrate y publicá su reporte con foto y ubicación.</p><a class="button green" href="#nuevo">Publicar reporte</a></section>`;
  } else if (page === 'registro' || page === 'ingreso') {
    app.innerHTML = `<section class="panel narrow auth-panel"><div class="auth-art" aria-hidden="true">🐾</div><h1>${page === 'registro' ? 'Registrarse' : 'Iniciar sesión'}</h1><p>Ingresá tus datos para ${page === 'registro' ? 'realizar el registro' : 'iniciar sesión'}.</p><form id="auth-form">
      ${page === 'registro' ? '<label>Nombre<input name="name" autocomplete="name" required minlength="2"></label>' : ''}
      <label>Email<input name="email" type="email" autocomplete="email" required></label>
      <label>Contraseña<input name="password" type="password" autocomplete="${page === 'registro' ? 'new-password' : 'current-password'}" required minlength="8"></label>
      ${page === 'registro' ? '<label>Confirmar contraseña<input name="confirmPassword" type="password" autocomplete="new-password" required minlength="8"></label>' : ''}
      <button>${page === 'registro' ? 'Registrarme' : 'Ingresar'}</button></form><p class="auth-link">${page === 'registro' ? '¿Ya tenés una cuenta? <a href="#ingreso">Iniciar sesión</a>' : '¿Aún no tenés cuenta? <a href="#registro">Registrate</a>'}</p></section>`;
    document.querySelector('#auth-form').addEventListener('submit', async event => {
      event.preventDefault(); const form = event.currentTarget;
      const data = Object.fromEntries(new FormData(form));
      if (page === 'registro' && data.password !== data.confirmPassword) { show('Las contraseñas no coinciden'); return; }
      delete data.confirmPassword;
      try { const result = await api(page === 'registro' ? '/auth/register' : '/auth/login', { method: 'POST', body: JSON.stringify(data) }); token = result.token; currentUser = result.user; localStorage.setItem('petFinderToken', token); location.hash = 'mis-reportes'; }
      catch (error) { show(error.message); }
    });
  } else if (page === 'perfil') {
    if (!requireLogin()) return;
    app.innerHTML = `<section class="panel narrow profile-panel"><h1>Mis datos</h1><div class="profile-actions"><a class="button" href="#datos">Modificar datos personales</a><a class="button" href="#contrasena">Modificar contraseña</a></div><p class="profile-email">${esc(currentUser.email)}</p><a href="#salir">Cerrar sesión</a></section>`;
  } else if (page === 'datos') {
    if (!requireLogin()) return;
    app.innerHTML = `<section class="panel narrow profile-edit"><h1>Datos personales</h1><form id="profile-form"><label>Nombre<input name="name" value="${esc(currentUser.name)}" required minlength="2"></label><label>Localidad<input name="location" value="${esc(currentUser.location)}"></label><button>Guardar</button></form></section>`;
    document.querySelector('#profile-form').addEventListener('submit', async event => { event.preventDefault(); try { currentUser = await api('/me', { method: 'PATCH', body: JSON.stringify(Object.fromEntries(new FormData(event.currentTarget))) }); show('Datos actualizados'); location.hash = 'perfil'; } catch (error) { show(error.message); } });
  } else if (page === 'contrasena') {
    if (!requireLogin()) return;
    app.innerHTML = `<section class="panel narrow profile-edit"><h1>Contraseña</h1><form id="password-form"><label>Contraseña actual<input name="currentPassword" type="password" autocomplete="current-password" required></label><label>Nueva contraseña<input name="newPassword" type="password" autocomplete="new-password" required minlength="8"></label><label>Confirmar nueva contraseña<input name="confirmPassword" type="password" autocomplete="new-password" required minlength="8"></label><button>Guardar</button></form></section>`;
    document.querySelector('#password-form').addEventListener('submit', async event => { event.preventDefault(); const data = Object.fromEntries(new FormData(event.currentTarget)); if (data.newPassword !== data.confirmPassword) { show('Las contraseñas no coinciden'); return; } delete data.confirmPassword; try { await api('/me/password', { method: 'PATCH', body: JSON.stringify(data) }); show('Contraseña actualizada'); location.hash = 'perfil'; } catch (error) { show(error.message); } });
  } else if (page === 'mis-reportes') {
    if (!requireLogin()) return;
    app.innerHTML = '<h1>Mascotas reportadas</h1><div id="list" class="grid"></div>';
    try { const reports = await api('/reports/mine'); document.querySelector('#list').innerHTML = reports.length ? reports.map(r => card(r, true)).join('') : '<div class="empty-state"><p>Aún no reportaste mascotas perdidas</p><div aria-hidden="true">🐶</div><a class="button" href="#nuevo">Publicar reporte</a></div>'; }
    catch (error) { show(error.message); }
  } else if (page === 'nuevo' || page === 'editar') {
    if (!requireLogin()) return;
    let report;
    if (page === 'editar') { try { report = await api(`/reports/${id}`); if (report.userId !== currentUser.id) { show('Ese reporte no es tuyo'); location.hash = 'mis-reportes'; return; } } catch (error) { show(error.message); return; } }
    app.innerHTML = `<section class="panel narrow"><h1>${report ? 'Editar reporte' : 'Publicar mascota'}</h1><form id="report-form">
      <label>Nombre de la mascota<input name="petName" value="${esc(report?.petName)}" required minlength="2"></label>
      <div class="photo-preview" id="photo-preview">${report?.photoUrl ? `<img src="${esc(report.photoUrl)}" alt="Foto actual de ${esc(report.petName)}">` : '<span aria-hidden="true">▧</span>'}</div>
      <label class="button photo-button">${report ? 'Modificar foto' : 'Agregar foto'}<input name="photo" type="file" accept="image/jpeg,image/png,image/webp" ${report ? '' : 'required'}></label>
      <label>Descripción<textarea name="description" required minlength="5">${esc(report?.description)}</textarea></label>
      <label>Estado<select name="status"><option value="perdida" ${report?.status === 'perdida' ? 'selected' : ''}>Perdida</option><option value="encontrada" ${report?.status === 'encontrada' ? 'selected' : ''}>Encontrada</option></select></label>
      <div class="map-fallback">📍<small>Seleccioná un punto de referencia o usá tu ubicación actual.</small></div><div id="map" class="map" hidden></div>
      <p class="form-note">Buscá un punto de referencia para reportar la mascota. Por ejemplo, la ubicación donde la viste por última vez.</p>
      <button type="button" class="secondary" id="use-location">Usar mi ubicación</button>
      <label>Ubicación<input name="location" value="${esc(report?.location)}" required></label>
      <details><summary>Coordenadas</summary><div class="row"><label>Latitud<input name="latitude" type="number" step="any" min="-90" max="90" value="${esc(report?.latitude)}" required></label><label>Longitud<input name="longitude" type="number" step="any" min="-180" max="180" value="${esc(report?.longitude)}" required></label></div></details>
      <button type="submit" class="green">${report ? 'Guardar cambios' : 'Reportar mascota'}</button>${report ? `<button type="button" class="green" id="mark-found">Reportar como encontrado</button><button type="button" class="danger" data-delete="${report.id}">Eliminar reporte</button>` : '<a class="button dark" href="#mis-reportes">Cancelar</a>'}</form></section>`;
    const form = document.querySelector('#report-form');
    form.elements.photo.addEventListener('change', () => { const file = form.elements.photo.files[0]; if (file) { const image = document.createElement('img'); image.src = URL.createObjectURL(file); image.alt = 'Vista previa de la foto'; document.querySelector('#photo-preview').replaceChildren(image); } });
    document.querySelector('#use-location').addEventListener('click', () => useLocation(form));
    document.querySelector('#mark-found')?.addEventListener('click', async () => { if (!confirm('¿Marcar esta mascota como encontrada?')) return; const body = new FormData(form); body.set('status', 'encontrada'); if (!body.get('photo')?.size) body.delete('photo'); try { await api(`/reports/${id}`, { method: 'PATCH', body }); show('Mascota marcada como encontrada'); location.hash = 'mis-reportes'; } catch (error) { show(error.message); } });
    setupMap(form, report ? [report.longitude, report.latitude] : null);
    form.addEventListener('submit', async event => { event.preventDefault(); const button = form.querySelector('button[type="submit"]'); button.disabled = true; try {
      const body = new FormData(form); if (!body.get('photo')?.size) body.delete('photo');
      const result = await api(report ? `/reports/${id}` : '/reports', { method: report ? 'PATCH' : 'POST', body });
      show('Reporte guardado'); location.hash = `reporte/${result.id}`;
    } catch (error) { show(error.message); } finally { button.disabled = false; } });
  } else if (page === 'cerca') {
    app.innerHTML = `<h1>Mascotas perdidas cerca</h1><section class="panel narrow search-panel"><form id="near-form"><div class="row"><label>Latitud<input name="latitude" type="number" step="any" min="-90" max="90" required></label><label>Longitud<input name="longitude" type="number" step="any" min="-180" max="180" required></label></div><label>Radio en metros<input name="radius" type="number" min="100" max="50000" value="10000" required></label><div class="actions"><button>Buscar</button><button type="button" class="secondary" id="use-location">Usar mi ubicación</button></div></form></section><div id="list" class="grid"></div>`;
    const form = document.querySelector('#near-form');
    document.querySelector('#use-location').addEventListener('click', () => { useLocation(form, true); });
    form.addEventListener('submit', async event => { event.preventDefault(); try { const query = new URLSearchParams(new FormData(form)); const reports = await api('/reports/nearby?' + query); document.querySelector('#list').innerHTML = reports.length ? reports.map(r => card(r)).join('') : '<p>No hay reportes de mascotas perdidas en este radio.</p>'; } catch (error) { show(error.message); } });
    if (id === 'auto') useLocation(form, true);
  } else if (page === 'reporte') {
    try { const report = await api(`/reports/${id}`); app.innerHTML = `<h1>${esc(report.petName)}</h1><div class="detail-card">${card(report, currentUser?.id === report.userId)}<p>${esc(report.description)}</p><p>Publicado: ${new Date(report.createdAt).toLocaleDateString('es-AR')}</p></div>${report.status === 'perdida' ? `<section class="panel sighting-panel"><h2>Reportar info de ${esc(report.petName)}</h2><p>Tu información se enviará por email a la persona dueña.</p><form id="sighting-form"><label>Nombre<input name="name" required minlength="2"></label><label>Teléfono<input name="phone" type="tel" required minlength="6"></label><label>¿Dónde lo viste?<input name="location" required minlength="3"></label><label>Detalles adicionales<textarea name="message"></textarea></label><button class="green">Enviar información</button></form></section>` : ''}`;
      document.querySelector('#sighting-form')?.addEventListener('submit', async event => { event.preventDefault(); try { await api(`/reports/${id}/sightings`, { method: 'POST', body: JSON.stringify(Object.fromEntries(new FormData(event.currentTarget))) }); event.currentTarget.reset(); show('Aviso enviado'); } catch (error) { show(error.message); } });
    } catch (error) { app.innerHTML = '<h1>Reporte no disponible</h1>'; show(error.message); }
  } else app.innerHTML = '<h1>Página no encontrada</h1>';
}

function useLocation(form, submit = false) {
  if (!navigator.geolocation) { show('Tu navegador no permite usar la ubicación'); return; }
  navigator.geolocation.getCurrentPosition(position => {
    form.elements.latitude.value = position.coords.latitude;
    form.elements.longitude.value = position.coords.longitude;
    if (map) map.flyTo({ center: [position.coords.longitude, position.coords.latitude], zoom: 14 });
    if (submit) form.requestSubmit();
  }, () => show('No se pudo obtener tu ubicación. Ingresá las coordenadas manualmente.'), { enableHighAccuracy: true });
}

function setupMap(form, center) {
  if (!mapboxToken) return;
  const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = 'https://api.mapbox.com/mapbox-gl-js/v3.17.0/mapbox-gl.css'; document.head.append(css);
  const script = document.createElement('script'); script.src = 'https://api.mapbox.com/mapbox-gl-js/v3.17.0/mapbox-gl.js';
  script.onload = () => {
    if (!document.querySelector('#map')) return;
    mapboxgl.accessToken = mapboxToken;
    document.querySelector('#map').hidden = false;
    document.querySelector('.map-fallback')?.remove();
    map = new mapboxgl.Map({ container: 'map', style: 'mapbox://styles/mapbox/streets-v12', center: center || [-58.3816, -34.6037], zoom: center ? 13 : 10 });
    const marker = new mapboxgl.Marker({ draggable: true });
    if (center) marker.setLngLat(center).addTo(map);
    const choose = point => { marker.setLngLat(point).addTo(map); form.elements.latitude.value = point.lat; form.elements.longitude.value = point.lng; };
    map.on('click', event => choose(event.lngLat));
    marker.on('dragend', () => choose(marker.getLngLat()));
  };
  document.body.append(script);
}

document.addEventListener('click', async event => {
  const button = event.target.closest('[data-delete]'); if (!button) return;
  if (!confirm('¿Eliminar este reporte?')) return;
  try { await api(`/reports/${button.dataset.delete}`, { method: 'DELETE' }); show('Reporte eliminado'); if (route() === 'mis-reportes') render(); else location.hash = 'mis-reportes'; }
  catch (error) { show(error.message); }
});

document.querySelector('#menu-toggle').addEventListener('click', event => {
  const open = nav.classList.toggle('open');
  event.currentTarget.setAttribute('aria-expanded', String(open));
  event.currentTarget.textContent = open ? '×' : '☰';
});

window.addEventListener('hashchange', () => render().catch(error => show(error.message)));
(async () => {
  try { mapboxToken = (await api('/config')).mapboxPublicToken; } catch { /* mapa opcional */ }
  if (token) { try { currentUser = await api('/me'); } catch { token = ''; localStorage.removeItem('petFinderToken'); } }
  render().catch(error => show(error.message));
})();
