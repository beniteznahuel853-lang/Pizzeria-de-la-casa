// Service Worker
if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js');
}

// PWA Install
let deferredPrompt;
window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    document.getElementById('installBanner').classList.add('show');
});

document.getElementById('installBtn').addEventListener('click', async () => {
    if (deferredPrompt) {
        deferredPrompt.prompt();
        const { outcome } = await deferredPrompt.userChoice;
        deferredPrompt = null;
        document.getElementById('installBanner').classList.remove('show');
        if (outcome === 'accepted') showNotification('✅ App instalada');
    }
});

// DATOS
let ventas = JSON.parse(localStorage.getItem('pizzeriaVentas')) || [];
let gastos = JSON.parse(localStorage.getItem('pizzeriaGastos')) || [];
let inventario = JSON.parse(localStorage.getItem('pizzeriaInventario')) || {
    'Harina': 50,
    'Queso': 30,
    'Tomate': 20,
    'Jamón': 15,
    'Aceitunas': 10,
    'Morrones': 10
};

// CALENDARIO
let currentYear = new Date().getFullYear();
let currentMonth = new Date().getMonth();
let selectedDate = null;

const monthNames = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
const dayNames = ['D', 'L', 'M', 'M', 'J', 'V', 'S'];

function renderCalendar() {
    const firstDay = new Date(currentYear, currentMonth, 1);
    const lastDay = new Date(currentYear, currentMonth + 1, 0);
    const daysInMonth = lastDay.getDate();
    const startingDayOfWeek = firstDay.getDay();
    
    document.getElementById('calendarMonth').textContent = `${monthNames[currentMonth]} ${currentYear}`;
    
    const grid = document.getElementById('calendarGrid');
    grid.innerHTML = '';
    
    // Headers
    dayNames.forEach(day => {
        const header = document.createElement('div');
        header.className = 'calendar-day-header';
        header.textContent = day;
        grid.appendChild(header);
    });
    
    // Empty cells
    for (let i = 0; i < startingDayOfWeek; i++) {
        const empty = document.createElement('div');
        empty.className = 'calendar-day empty';
        grid.appendChild(empty);
    }
    
    // Days
    const today = new Date();
    for (let day = 1; day <= daysInMonth; day++) {
        const dayEl = document.createElement('div');
        dayEl.className = 'calendar-day';
        
        const dateStr = `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
        
        // Check if today
        if (day === today.getDate() && currentMonth === today.getMonth() && currentYear === today.getFullYear()) {
            dayEl.classList.add('today');
        }
        
        // Check if selected
        if (selectedDate === dateStr) {
            dayEl.classList.add('selected');
        }
        
        // Check if has data
        const hasVentas = ventas.some(v => v.fecha === dateStr);
        const hasGastos = gastos.some(g => g.fecha === dateStr);
        if (hasVentas || hasGastos) {
            dayEl.classList.add('has-data');
            const indicator = document.createElement('div');
            indicator.className = 'calendar-day-indicator';
            indicator.textContent = '●';
            dayEl.appendChild(indicator);
        }
        
        const numberEl = document.createElement('div');
        numberEl.className = 'calendar-day-number';
        numberEl.textContent = day;
        dayEl.insertBefore(numberEl, dayEl.firstChild);
        
        dayEl.onclick = () => selectDate(dateStr);
        grid.appendChild(dayEl);
    }
}

function selectDate(dateStr) {
    selectedDate = dateStr;
    renderCalendar();
    
    // Show date info
    const date = new Date(dateStr + 'T00:00:00');
    const dateText = `${date.getDate()} de ${monthNames[date.getMonth()]} de ${date.getFullYear()}`;
    document.getElementById('selectedDateText').textContent = dateText;
    document.getElementById('selectedDateInfo').style.display = 'block';
    
    // Calculate stats for selected date
    const dayVentas = ventas.filter(v => v.fecha === dateStr).reduce((sum, v) => sum + v.total, 0);
    const dayGastos = gastos.filter(g => g.fecha === dateStr).reduce((sum, g) => sum + g.monto, 0);
    const dayBalance = dayVentas - dayGastos;
    
    document.getElementById('dayVentas').textContent = `$${dayVentas.toLocaleString()}`;
    document.getElementById('dayGastos').textContent = `$${dayGastos.toLocaleString()}`;
    document.getElementById('dayBalance').textContent = `$${dayBalance.toLocaleString()}`;
    document.getElementById('dayBalance').style.color = dayBalance >= 0 ? '#27AE60' : '#E74C3C';
}

function prevMonth() {
    currentMonth--;
    if (currentMonth < 0) {
        currentMonth = 11;
        currentYear--;
    }
    renderCalendar();
}

function nextMonth() {
    currentMonth++;
    if (currentMonth > 11) {
        currentMonth = 0;
        currentYear++;
    }
    renderCalendar();
}

function today() {
    const now = new Date();
    currentYear = now.getFullYear();
    currentMonth = now.getMonth();
    const todayStr = `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    selectDate(todayStr);
}

// VENTAS
function registrarVenta() {
    const fecha = document.getElementById('ventaFecha').value;
    const pizza = document.getElementById('ventaPizza').value;
    const cantidad = parseInt(document.getElementById('ventaCantidad').value);
    const precio = parseFloat(document.getElementById('ventaPrecio').value);
    
    if (!fecha || !cantidad || !precio) {
        showNotification('❌ Completá todos los campos');
        return;
    }
    
    const venta = {
        id: Date.now(),
        fecha: fecha,
        pizza: pizza,
        cantidad: cantidad,
        precio: precio,
        total: cantidad * precio
    };
    
    ventas.push(venta);
    saveData();
    renderVentas();
    renderCaja();
    renderCalendar();
    showNotification('✅ Venta registrada');
    
    // Reset
    document.getElementById('ventaCantidad').value = 1;
}

function eliminarVenta(id) {
    if (confirm('¿Eliminar esta venta?')) {
        ventas = ventas.filter(v => v.id !== id);
        saveData();
        renderVentas();
        renderCaja();
        renderCalendar();
        showNotification('🗑️ Venta eliminada');
    }
}

function renderVentas() {
    const hoy = document.getElementById('ventaFecha').value || new Date().toISOString().split('T')[0];
    const ventasHoy = ventas.filter(v => v.fecha === hoy);
    
    const list = document.getElementById('ventasList');
    if (ventasHoy.length === 0) {
        list.innerHTML = '<div style="text-align:center; color:#aaa; padding:20px;">No hay ventas registradas</div>';
        return;
    }
    
    list.innerHTML = ventasHoy.map(v => `
        <div class="item-card">
            <div class="item-info">
                <div class="item-name">${v.cantidad}x ${v.pizza}</div>
                <div class="item-detail">$${v.precio.toLocaleString()} c/u = $${v.total.toLocaleString()}</div>
            </div>
            <div class="item-actions">
                <button class="btn btn-danger btn-sm" onclick="eliminarVenta(${v.id})">Eliminar</button>
            </div>
        </div>
    `).join('');
}

// GASTOS
function registrarGasto() {
    const fecha = document.getElementById('gastoFecha').value;
    const concepto = document.getElementById('gastoConcepto').value;
    const categoria = document.getElementById('gastoCategoria').value;
    const monto = parseFloat(document.getElementById('gastoMonto').value);
    
    if (!fecha || !concepto || !monto) {
        showNotification('❌ Completá todos los campos');
        return;
    }
    
    const gasto = {
        id: Date.now(),
        fecha: fecha,
        concepto: concepto,
        categoria: categoria,
        monto: monto
    };
    
    gastos.push(gasto);
    saveData();
    renderGastos();
    renderCaja();
    renderCalendar();
    showNotification('✅ Gasto registrado');
    
    // Reset
    document.getElementById('gastoConcepto').value = '';
    document.getElementById('gastoMonto').value = '';
}

function eliminarGasto(id) {
    if (confirm('¿Eliminar este gasto?')) {
        gastos = gastos.filter(g => g.id !== id);
        saveData();
        renderGastos();
        renderCaja();
        renderCalendar();
        showNotification('🗑️ Gasto eliminado');
    }
}

function renderGastos() {
    const hoy = document.getElementById('gastoFecha').value || new Date().toISOString().split('T')[0];
    const gastosHoy = gastos.filter(g => g.fecha === hoy);
    
    const list = document.getElementById('gastosList');
    if (gastosHoy.length === 0) {
        list.innerHTML = '<div style="text-align:center; color:#aaa; padding:20px;">No hay gastos registrados</div>';
        return;
    }
    
    list.innerHTML = gastosHoy.map(g => `
        <div class="item-card">
            <div class="item-info">
                <div class="item-name">${g.concepto}</div>
                <div class="item-detail">${g.categoria} - $${g.monto.toLocaleString()}</div>
            </div>
            <div class="item-actions">
                <button class="btn btn-danger btn-sm" onclick="eliminarGasto(${g.id})">Eliminar</button>
            </div>
        </div>
    `).join('');
}

// INVENTARIO
function actualizarInventario() {
    const item = document.getElementById('inventarioItem').value;
    const cantidad = parseFloat(document.getElementById('inventarioCantidad').value);
    
    if (!cantidad) {
        showNotification('❌ Ingresá una cantidad');
        return;
    }
    
    inventario[item] = cantidad;
    saveData();
    renderInventario();
    showNotification('✅ Inventario actualizado');
}

function renderInventario() {
    const list = document.getElementById('inventarioList');
    list.innerHTML = Object.entries(inventario).map(([item, cantidad]) => {
        const alerta = cantidad < 10 ? 'border-color: #E74C3C; background: #3a1a1a;' : '';
        const alertaText = cantidad < 10 ? '⚠️ Stock bajo' : '';
        return `
            <div class="item-card" style="${alerta}">
                <div class="item-info">
                    <div class="item-name">${item}</div>
                    <div class="item-detail">${cantidad} kg ${alertaText}</div>
                </div>
            </div>
        `;
    }).join('');
}

// CAJA
function renderCaja() {
    const hoy = new Date().toISOString().split('T')[0];
    const ventasHoy = ventas.filter(v => v.fecha === hoy).reduce((sum, v) => sum + v.total, 0);
    const gastosHoy = gastos.filter(g => g.fecha === hoy).reduce((sum, g) => sum + g.monto, 0);
    const balance = ventasHoy - gastosHoy;
    
    document.getElementById('cajaVentas').textContent = `$${ventasHoy.toLocaleString()}`;
    document.getElementById('cajaGastos').textContent = `$${gastosHoy.toLocaleString()}`;
    document.getElementById('cajaBalance').textContent = `$${balance.toLocaleString()}`;
    document.getElementById('cajaBalance').style.color = balance >= 0 ? '#27AE60' : '#E74C3C';
}

// REPORTES
function generarReporte() {
    const periodo = document.getElementById('reportePeriodo').value;
    const ahora = new Date();
    
    let ventasFiltradas, gastosFiltrados;
    
    switch(periodo) {
        case 'hoy':
            const hoy = ahora.toISOString().split('T')[0];
            ventasFiltradas = ventas.filter(v => v.fecha === hoy);
            gastosFiltrados = gastos.filter(g => g.fecha === hoy);
            break;
        case 'semana':
            const inicioSemana = new Date(ahora);
            inicioSemana.setDate(ahora.getDate() - ahora.getDay());
            ventasFiltradas = ventas.filter(v => new Date(v.fecha) >= inicioSemana);
            gastosFiltrados = gastos.filter(g => new Date(g.fecha) >= inicioSemana);
            break;
        case 'mes':
            ventasFiltradas = ventas.filter(v => {
                const fecha = new Date(v.fecha);
                return fecha.getMonth() === ahora.getMonth() && fecha.getFullYear() === ahora.getFullYear();
            });
            gastosFiltrados = gastos.filter(g => {
                const fecha = new Date(g.fecha);
                return fecha.getMonth() === ahora.getMonth() && fecha.getFullYear() === ahora.getFullYear();
            });
            break;
        case 'ano':
            ventasFiltradas = ventas.filter(v => new Date(v.fecha).getFullYear() === ahora.getFullYear());
            gastosFiltrados = gastos.filter(g => new Date(g.fecha).getFullYear() === ahora.getFullYear());
            break;
    }
    
    const totalVentas = ventasFiltradas.reduce((sum, v) => sum + v.total, 0);
    const totalGastos = gastosFiltrados.reduce((sum, g) => sum + g.monto, 0);
    const balance = totalVentas - totalGastos;
    const pizzasVendidas = ventasFiltradas.reduce((sum, v) => sum + v.cantidad, 0);
    
    document.getElementById('reporteStats').innerHTML = `
        <div class="stat-card">
            <div class="stat-label">Total Ventas</div>
            <div class="stat-value">$${totalVentas.toLocaleString()}</div>
        </div>
        <div class="stat-card">
            <div class="stat-label">Total Gastos</div>
            <div class="stat-value">$${totalGastos.toLocaleString()}</div>
        </div>
        <div class="stat-card">
            <div class="stat-label">Balance</div>
            <div class="stat-value" style="color: ${balance >= 0 ? '#27AE60' : '#E74C3C'}">$${balance.toLocaleString()}</div>
        </div>
        <div class="stat-card">
            <div class="stat-label">Pizzas Vendidas</div>
            <div class="stat-value">${pizzasVendidas}</div>
        </div>
    `;
}

// UTILS
function saveData() {
    localStorage.setItem('pizzeriaVentas', JSON.stringify(ventas));
    localStorage.setItem('pizzeriaGastos', JSON.stringify(gastos));
    localStorage.setItem('pizzeriaInventario', JSON.stringify(inventario));
}

function showNotification(message) {
    const notif = document.createElement('div');
    notif.className = 'notification';
    notif.textContent = message;
    document.body.appendChild(notif);
    setTimeout(() => notif.remove(), 2500);
}

function switchTab(tabName) {
    document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
    document.querySelectorAll('.panel').forEach(p => p.classList.remove('active'));
    event.target.classList.add('active');
    document.getElementById(tabName).classList.add('active');
}

// INIT
document.addEventListener('DOMContentLoaded', () => {
    const hoy = new Date().toISOString().split('T')[0];
    document.getElementById('ventaFecha').value = hoy;
    document.getElementById('gastoFecha').value = hoy;
    
    renderCalendar();
    renderVentas();
    renderGastos();
    renderInventario();
    renderCaja();
    generarReporte();
    today();
});
