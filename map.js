const map = L.map('map', { attributionControl: false }).setView([51.6608, 39.2003], 13);
L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19 }).addTo(map);
let events = [];
function loadEvents() {
    const saved = localStorage.getItem('my_notes');
    events = saved ? JSON.parse(saved) : [];
    render();
}
function saveEvents() {
    localStorage.setItem('my_notes', JSON.stringify(events));
}
function addEvent(lat, lng, address, desc, eventDateTime) {
    events.push({
        id: Date.now().toString(),
        lat, lng, address,
        description: desc,
        eventDateTime: eventDateTime || '',
        createdAt: Date.now()
    });
    saveEvents();
    render();
}
function deleteEvent(id) {
    events = events.filter(e => e.id !== id);
    saveEvents();
    render();
}
function editEvent(id, newDesc, newDateTime) {
    const ev = events.find(e => e.id === id);
    if (ev) {
        if (newDesc !== undefined) ev.description = newDesc;
        if (newDateTime !== undefined) ev.eventDateTime = newDateTime;
        ev.createdAt = Date.now();
        saveEvents();
        render();
    }
}
let markersLayer = L.layerGroup().addTo(map);
let markerMap = new Map();
function renderMarkers() {
    markersLayer.clearLayers();
    markerMap.clear();
    events.forEach(ev => {
        if (ev.lat && ev.lng) {
            const marker = L.marker([ev.lat, ev.lng]).addTo(markersLayer);
            const popupContent = `<b>${escapeHtml(ev.description)}</b><br>${escapeHtml(ev.address)}<br>${ev.eventDateTime ? `📅 ${ev.eventDateTime}<br>` : ''}<small>📝 ${new Date(ev.createdAt).toLocaleString()}</small>`;
            marker.bindPopup(popupContent);
            markerMap.set(ev.id, marker);
        }
    });
}
function renderList() {
    const container = document.getElementById('eventsList');
    if (!events.length) {
        container.innerHTML = '<div style="padding:20px;text-align:center;">Нет заметок</div>';
        return;
    }
    const sorted = [...events].sort((a, b) => b.createdAt - a.createdAt);
    container.innerHTML = sorted.map(ev => `
        <div class="event-item" data-id="${ev.id}" data-lat="${ev.lat || ''}" data-lng="${ev.lng || ''}">
            <div class="event-address">📍 ${escapeHtml(ev.address || 'без адреса')}</div>
            <div class="event-desc">${escapeHtml(ev.description)}</div>
            ${ev.eventDateTime ? `<div class="event-meta">📅 ${escapeHtml(ev.eventDateTime)}</div>` : ''}
            <div class="event-meta">🕒 ${new Date(ev.createdAt).toLocaleString()}</div>
            <div class="event-actions">
                <button class="edit-btn" data-id="${ev.id}">✏️</button>
                <button class="delete-btn" data-id="${ev.id}">❌</button>
            </div>
        </div>
    `).join('');
    document.querySelectorAll('.event-item').forEach(el => {
        el.addEventListener('click', (e) => {
            if (e.target.classList.contains('edit-btn') || e.target.classList.contains('delete-btn')) return;
            const lat = el.dataset.lat, lng = el.dataset.lng;
            if (lat && lng) {
                map.flyTo([parseFloat(lat), parseFloat(lng)], 15);
                markerMap.get(el.dataset.id)?.openPopup();
            }
        });
    });
    document.querySelectorAll('.edit-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            const ev = events.find(e => e.id === btn.dataset.id);
            const newDesc = prompt('Новое описание:', ev.description);
            const newDateTime = prompt('Дата и время (YYYY-MM-DD HH:MM) или оставьте пустым:', ev.eventDateTime);
            if (newDesc !== null || newDateTime !== null)
                editEvent(ev.id, newDesc !== null ? newDesc : ev.description, newDateTime !== null ? newDateTime : ev.eventDateTime);
        });
    });
    document.querySelectorAll('.delete-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            if (confirm('Удалить заметку')) deleteEvent(btn.dataset.id);
        });
    });
}
function render() {
    renderMarkers();
    renderList();
}
function escapeHtml(str) {
    if (!str) return '';
    return str.replace(/[&<>]/g, m => m === '&' ? '&amp;' : m === '<' ? '&lt;' : '&gt;');
}
let tempMarker = null, selectedLat = null, selectedLng = null;
function openForm() {
    document.getElementById('addForm').style.display = 'flex';
}
function closeForm() {
    document.getElementById('addForm').style.display = 'none';
    if (tempMarker) map.removeLayer(tempMarker);
    tempMarker = null;
    selectedLat = null;
    selectedLng = null;
}
map.on('click', (e) => {
    selectedLat = e.latlng.lat;
    selectedLng = e.latlng.lng;
    if (tempMarker) map.removeLayer(tempMarker);
    tempMarker = L.marker([selectedLat, selectedLng]).addTo(map).bindPopup('📍 Выбрано').openPopup();
    document.getElementById('addressInput').value = '';
    document.getElementById('activityText').value = '';
    document.getElementById('eventDate').value = '';
    document.getElementById('eventTime').value = '';
    openForm();
});
document.getElementById('newNoteBtn').onclick = () => {
    selectedLat = null;
    selectedLng = null;
    if (tempMarker) map.removeLayer(tempMarker);
    document.getElementById('addressInput').value = '';
    document.getElementById('activityText').value = '';
    document.getElementById('eventDate').value = '';
    document.getElementById('eventTime').value = '';
    openForm();
};
document.getElementById('cancelBtn').onclick = closeForm;
document.getElementById('submitBtn').onclick = () => {
    const desc = document.getElementById('activityText').value.trim();
    let addr = document.getElementById('addressInput').value.trim();
    let eventDateTime = `${document.getElementById('eventDate').value} ${document.getElementById('eventTime').value}`.trim();
    if (!desc) {
        alert('Введите текст заметки');
        return;
    }
    if (!addr) addr = 'без адреса';
    if (selectedLat !== null && selectedLng !== null) {
        addEvent(selectedLat, selectedLng, addr, desc, eventDateTime);
    } else {
        events.push({
            id: Date.now().toString(),
            lat: null, lng: null,
            address: addr,
            description: desc,
            eventDateTime: eventDateTime,
            createdAt: Date.now()
        });
        saveEvents();
        render();
    }
    closeForm();
};
document.getElementById('searchBtn').onclick = async () => {
    const query = document.getElementById('searchInput').value.trim();
    if (!query) {
        alert('Введите название места');
        return;
    }
    try {
        const response = await fetch(`https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(query)}&format=json&limit=1`);
        const data = await response.json();
        if (data && data[0]) {
            const lat = parseFloat(data[0].lat);
            const lon = parseFloat(data[0].lon);
            map.flyTo([lat, lon], 16);
            if (tempMarker) map.removeLayer(tempMarker);
            tempMarker = L.marker([lat, lon]).addTo(map).bindPopup(`🔍 ${query}`).openPopup();
            selectedLat = lat;
            selectedLng = lon;
            document.getElementById('addressInput').value = data[0].display_name;
            openForm();
        } else {
            alert('Место не найдено');
        }
    } catch (error) {
        alert('Ошибка поиска');
    }
};
document.getElementById('searchInput').addEventListener('keypress', (e) => {
    if (e.key === 'Enter') document.getElementById('searchBtn').click();
});
loadEvents();