document.addEventListener('DOMContentLoaded', () => {
    // --- ÉLÉMENTS DU DOM ---
    const inputStart = document.getElementById('stats-start');
    const inputEnd = document.getElementById('stats-end');
    const filterBtns = document.querySelectorAll('.filter-btn');
    const granularityLabel = document.getElementById('chart-granularity-label');
    
    // Boutons de navigation fléchés
    const btnPrev = document.getElementById('btn-prev-date');
    const btnNext = document.getElementById('btn-next-date');

    // Boutons "Voir plus"
    const btnMoreResas = document.getElementById('btn-more-resas');
    const btnMoreUsers = document.getElementById('btn-more-users');
    
    // Bouton de navigation vers l'onglet
    const overviewTabBtn = document.querySelector('li[data-target="overview"]');

    // Instances Chart.js
    let performanceChartInstance = null;
    let demandChartInstance = null;
    let servicesChartInstance = null;
    let daysChartInstance = null;

    // État courant
    let currentRangeType = 'month'; // Par défaut

    // --- 1. GESTION DES DATES & NAVIGATION ---

    function formatDateForInput(date) {
        const y = date.getFullYear();
        const m = String(date.getMonth() + 1).padStart(2, '0');
        const d = String(date.getDate()).padStart(2, '0');
        return `${y}-${m}-${d}`;
    }

    // NOUVEAU : Calcule la période précédente pour la comparaison
    function getPreviousPeriod(startStr, endStr) {
        const start = new Date(startStr);
        const end = new Date(endStr);
        
        // Durée exacte de la période actuelle
        const duration = end.getTime() - start.getTime();
        
        // La fin de la période précédente est 1ms avant le début actuel
        const prevEnd = new Date(start.getTime() - 1);
        const prevStart = new Date(prevEnd.getTime() - duration);
        
        return {
            start: formatDateForInput(prevStart),
            end: formatDateForInput(prevEnd)
        };
    }

    function setDateRange(rangeType) {
        currentRangeType = rangeType;
        const today = new Date();
        let start = new Date(today);
        let end = new Date(today);
        
        // Reset hours
        start.setHours(0,0,0,0);
        end.setHours(23,59,59,999);

        switch(rangeType) {
            case 'day':
                // Déjà set à today
                break;
            case 'week':
                // Lundi de la semaine courante
                const day = today.getDay(); // 0 (dim) - 6 (sam)
                const diff = today.getDate() - day + (day === 0 ? -6 : 1); 
                start.setDate(diff);
                // Dimanche de la semaine courante
                end = new Date(start);
                end.setDate(start.getDate() + 6);
                break;
            case 'month':
                start = new Date(today.getFullYear(), today.getMonth(), 1);
                end = new Date(today.getFullYear(), today.getMonth() + 1, 0);
                break;
            case 'year':
                start = new Date(today.getFullYear(), 0, 1);
                end = new Date(today.getFullYear(), 11, 31);
                break;
            case 'all':
                start = new Date('2023-01-01'); // Date arbitraire de début
                end = new Date(today.getFullYear(), 11, 31);
                break;
        }

        inputStart.value = formatDateForInput(start);
        inputEnd.value = formatDateForInput(end);
        
        updateArrowState();
        updateDashboard();
    }

    function moveDateRange(direction) {
        if(currentRangeType === 'all') return; 

        let start = new Date(inputStart.value);
        let end = new Date(inputEnd.value);
        const dir = direction === 'prev' ? -1 : 1;

        switch(currentRangeType) {
            case 'day':
                start.setDate(start.getDate() + dir);
                end.setDate(end.getDate() + dir);
                break;
            case 'week':
                start.setDate(start.getDate() + (dir * 7));
                end.setDate(end.getDate() + (dir * 7));
                break;
            case 'month':
                start.setMonth(start.getMonth() + dir);
                start.setDate(1);
                end = new Date(start.getFullYear(), start.getMonth() + 1, 0);
                break;
            case 'year':
                start.setFullYear(start.getFullYear() + dir);
                end.setFullYear(end.getFullYear() + dir);
                break;
        }

        inputStart.value = formatDateForInput(start);
        inputEnd.value = formatDateForInput(end);
        updateDashboard();
    }

    function updateArrowState() {
        if(currentRangeType === 'all') {
            btnPrev.disabled = true;
            btnNext.disabled = true;
        } else {
            btnPrev.disabled = false;
            btnNext.disabled = false;
        }
    }

    // Écouteurs
    filterBtns.forEach(btn => btn.addEventListener('click', (e) => {
        filterBtns.forEach(b => b.classList.remove('active'));
        e.target.classList.add('active');
        setDateRange(e.target.dataset.range);
    }));

    if(btnPrev) btnPrev.addEventListener('click', () => moveDateRange('prev'));
    if(btnNext) btnNext.addEventListener('click', () => moveDateRange('next'));
    
    inputStart.addEventListener('change', updateDashboard);
    inputEnd.addEventListener('change', updateDashboard);


    // --- 2. FONCTIONS UTILITAIRES ---
    function toggleList(areaId, btnId) {
        const area = document.getElementById(areaId);
        const btn = document.getElementById(btnId);
        if(!area || !btn) return;

        area.classList.toggle('expanded');
        if(area.classList.contains('expanded')) {
            btn.textContent = 'Réduire';
        } else {
            btn.textContent = 'Voir plus';
            area.scrollTop = 0;
        }
    }
    if(btnMoreResas) btnMoreResas.addEventListener('click', () => toggleList('area-resas', 'btn-more-resas'));
    if(btnMoreUsers) btnMoreUsers.addEventListener('click', () => toggleList('area-users', 'btn-more-users'));

    // NOUVEAU : Calcul de pourcentage d'évolution
    function calculateTrend(current, previous) {
        if (!previous || previous === 0) return 0;
        return ((current - previous) / previous) * 100;
    }

    // --- 3. FETCH & PROCESS DATA ---
    async function getDashboardData(startStr, endStr) {
        try {
            // 1. Calcul des dates précédentes pour comparaison
            const prevDates = getPreviousPeriod(startStr, endStr);

            // 2. Requêtes Parallèles (Actuel + Précédent)
            const [currentRes, prevRes] = await Promise.all([
                fetch(`/api/dashboard/stats?start_date=${startStr}&end_date=${endStr}`),
                fetch(`/api/dashboard/stats?start_date=${prevDates.start}&end_date=${prevDates.end}`)
            ]);

            if (!currentRes.ok) throw new Error('Erreur réseau');
            
            const data = await currentRes.json();
            // On récupère les données précédentes si dispo
            const prevData = prevRes.ok ? await prevRes.json() : { kpi: {} };

            // --- TRAITEMENT DES GRAPHIQUES (Uniquement pour la période actuelle) ---
            
            // Calcul granularité
            const start = new Date(startStr);
            const end = new Date(endStr);
            const s = new Date(start); s.setHours(0,0,0,0);
            const e = new Date(end); e.setHours(0,0,0,0);
            const diffDays = Math.ceil(Math.abs(e - s) / (1000 * 60 * 60 * 24)); 

            let granularity = 'day';
            if (diffDays <= 1) granularity = 'hour';
            else if (diffDays > 32) granularity = 'week';

            const revMap = new Map();
            const resRealMap = new Map();
            const usrMap = new Map();
            const resCreateMap = new Map();

            const getKey = (d) => (granularity === 'hour' && d.hour_str) ? `${d.date_str}-${d.hour_str}` : d.date_str;

            // Remplissage Maps
            if(data.graphData.reservations) {
                data.graphData.reservations.forEach(d => {
                    const key = getKey(d);
                    revMap.set(key, (revMap.get(key) || 0) + d.revenue);
                    resRealMap.set(key, (resRealMap.get(key) || 0) + d.count);
                });
            }
            if(data.graphData.users) {
                data.graphData.users.forEach(d => {
                    const key = getKey(d);
                    usrMap.set(key, (usrMap.get(key) || 0) + d.count);
                });
            }
            if(data.graphData.reservations_created) {
                data.graphData.reservations_created.forEach(d => {
                    const key = getKey(d);
                    resCreateMap.set(key, (resCreateMap.get(key) || 0) + d.count);
                });
            }

            let labels = [];
            let revenueData = [], resasRealData = [];
            let newUsersData = [], resasCreatedData = [];

            // --- Boucles de génération (identique à l'original) ---
            if (granularity === 'hour') {
                const dayStr = startStr;
                const dayOfWeek = start.getDay(); 
                let startHour = 9, endHour = 19;
                try {
                    const openRes = await fetch(`/api/opening-hour-day?day=${dayOfWeek}`);
                    if(openRes.ok) {
                        const openData = await openRes.json();
                        if(openData.open && openData.start_time && openData.end_time) {
                            startHour = parseInt(openData.start_time.split(':')[0], 10);
                            endHour = parseInt(openData.end_time.split(':')[0], 10);
                        }
                    }
                } catch(e) { console.warn(e); }

                for (let i = startHour; i <= endHour; i++) {
                    const hourStr = String(i).padStart(2, '0');
                    const key = `${dayStr}-${hourStr}`;
                    labels.push(`${hourStr}h`);
                    revenueData.push(revMap.get(key) || 0);
                    resasRealData.push(resRealMap.get(key) || 0);
                    newUsersData.push(usrMap.get(key) || 0);
                    resasCreatedData.push(resCreateMap.get(key) || 0);
                }
            } 
            else if (granularity === 'week') {
                let current = new Date(start);
                const day = current.getDay();
                const diff = current.getDate() - day + (day === 0 ? -6 : 1); 
                current.setDate(diff);

                while (current <= end) {
                    const weekLabel = current.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
                    labels.push(weekLabel);
                    let sRev=0, sRes=0, sUsr=0, sCre=0;
                    for(let i=0; i<7; i++) {
                        const lDay = new Date(current); lDay.setDate(current.getDate() + i);
                        const key = formatDateForInput(lDay);
                        sRev += (revMap.get(key) || 0);
                        sRes += (resRealMap.get(key) || 0);
                        sUsr += (usrMap.get(key) || 0);
                        sCre += (resCreateMap.get(key) || 0);
                    }
                    revenueData.push(sRev); resasRealData.push(sRes);
                    newUsersData.push(sUsr); resasCreatedData.push(sCre);
                    current.setDate(current.getDate() + 7);
                }
            }
            else {
                let current = new Date(start);
                current.setHours(12,0,0,0);
                const endDateObj = new Date(end); endDateObj.setHours(12,0,0,0);

                while (current <= endDateObj) {
                    const key = formatDateForInput(current);
                    labels.push(current.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' }));
                    revenueData.push(revMap.get(key) || 0);
                    resasRealData.push(resRealMap.get(key) || 0);
                    newUsersData.push(usrMap.get(key) || 0);
                    resasCreatedData.push(resCreateMap.get(key) || 0);
                    current.setDate(current.getDate() + 1);
                }
            }

            if(granularityLabel) {
                const mapLabels = { 'hour': "Vue Horaire", 'day': "Vue Journalière", 'week': "Vue Hebdomadaire" };
                granularityLabel.textContent = mapLabels[granularity];
            }

            // Retourne les données courantes + les KPI précédents
            return {
                labels, 
                performance: { revenue: revenueData, resas: resasRealData },
                demand: { users: newUsersData, resas_created: resasCreatedData },
                kpi: data.kpi,
                previousKpi: prevData.kpi, // NOUVEAU
                services: data.services,
                days: data.days,
                demographics: data.demographics,
                lists: data.lists
            };

        } catch (err) {
            console.error("Erreur Dashboard:", err);
            return null;
        }
    }

    // --- 4. RENDER FUNCTIONS ---
    
    // NOUVEAU : Fonction générique pour afficher valeur + tendance
    function renderKpiWithTrend(idVal, idTrend, currentVal, prevVal, isCurrency = false, isPercent = false) {
        // 1. Valeur Principale
        const elVal = document.getElementById(idVal);
        if(elVal) {
            if (isCurrency) {
                elVal.innerText = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(currentVal);
            } else if (isPercent) {
                elVal.innerText = currentVal + '%';
            } else {
                elVal.innerText = currentVal;
            }
        }

        // 2. Tendance (Trend)
        const elTrend = document.getElementById(idTrend);
        if(elTrend) {
            if (prevVal === undefined || prevVal === null) {
                elTrend.innerText = '-';
                return;
            }

            let text = '';
            let isPositive = false;

            if (isPercent) {
                // Pour les pourcentages (taux d'occupation), on affiche la différence de points
                const diff = currentVal - prevVal;
                isPositive = diff >= 0;
                text = (diff >= 0 ? '+' : '') + diff.toFixed(1) + ' pts';
            } else {
                // Pour les nombres, on affiche le % d'évolution
                const trend = calculateTrend(currentVal, prevVal);
                isPositive = trend >= 0;
                text = (trend >= 0 ? '+' : '') + trend.toFixed(1) + '%';
            }

            elTrend.innerText = text;
            // Vert si positif, Rouge si négatif
            elTrend.style.color = isPositive ? '#52c41a' : '#ff4d4f';
            elTrend.style.fontWeight = 'bold';
        }
    }

    function updateKPI(kpi, prevKpi) {
        if(!kpi) return;
        
        // CA
        renderKpiWithTrend('kpi-revenue', 'trend-revenue', kpi.revenue, prevKpi?.revenue, true);
        
        // Rendez-vous
        renderKpiWithTrend('kpi-appointments', 'trend-appointments', kpi.appointments, prevKpi?.appointments);
        
        // Taux d'occupation
        renderKpiWithTrend('kpi-occupancy', 'trend-occupancy', kpi.occupancy, prevKpi?.occupancy, false, true);
        
        // Nouveaux clients
        renderKpiWithTrend('kpi-new-users', 'trend-new-users', kpi.newUsers, prevKpi?.newUsers);
    }

    function renderDemographics(demo) {
        if(!demo) return;
        const elAvg = document.getElementById('demo-avg-age');
        if(elAvg) elAvg.innerText = demo.avg;
        const container = document.getElementById('demo-distribution');
        if(container) {
            container.innerHTML = '';
            demo.dist.forEach(d => {
                container.innerHTML += `
                    <div class="age-row">
                        <span class="age-row-label">${d.label}</span>
                        <div class="age-bar-bg"><div class="age-bar-fill" style="width: ${d.val}%"></div></div>
                        <span class="age-row-percent">${d.val}%</span>
                    </div>`;
            });
        }
    }

    function renderLists(data) {
        if(!data) return;
        const resList = document.getElementById('latest-reservations-list');
        if(resList) {
            resList.innerHTML = '';
            data.lists.reservations.forEach(r => {
                const dRdv = new Date(r.meet_date).toLocaleDateString('fr-FR', {day:'2-digit',month:'2-digit'});
                const tRdv = r.meet_hour ? r.meet_hour.replace(':','h') : '';
                const dCrea = new Date(r.created_at);
                const strCrea = `Le ${dCrea.toLocaleDateString('fr-FR', {day:'2-digit',month:'2-digit'})} à ${dCrea.getHours()}h${String(dCrea.getMinutes()).padStart(2,'0')}`;
                
                resList.innerHTML += `
                <li class="list-item">
                    <div class="item-icon">✂️</div>
                    <div class="item-info">
                        <span class="item-primary" style="font-weight:600; color:var(--text-main);">${r.first_name} ${r.last_name}</span>
                        <div style="margin-top:2px;">
                            <span class="item-secondary" style="color:var(--primary-color);">📅 RDV: ${dRdv} - ${tRdv}</span>
                        </div>
                        <span class="item-meta">
                            <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>
                            Réservé : ${strCrea}
                        </span>
                    </div>
                    <button class="btn-item-details" onclick="window.location.href='/dashboard/reservations/${r.id}'">Voir</button>
                </li>`;
            });
        }
        
        const usrList = document.getElementById('latest-users-list');
        if(usrList) {
            usrList.innerHTML = '';
            data.lists.users.forEach(u => {
                const ini = u.first_name ? u.first_name.substring(0,2).toUpperCase() : 'U';
                const dInscr = new Date(u.created_at).toLocaleDateString('fr-FR');
                usrList.innerHTML += `
                <li class="list-item">
                    <div class="item-icon" style="background:var(--hover-color);border:none;">${ini}</div>
                    <div class="item-info">
                        <span class="item-primary">${u.first_name} ${u.last_name}</span>
                        <span class="item-secondary">Inscrit le ${dInscr}</span>
                    </div>
                </li>`;
            });
        }
    }

    function renderCharts(data) {
        if(!data) return;

        const isMobile = window.matchMedia('(max-width: 768px)').matches;
        const primaryColor = getComputedStyle(document.documentElement).getPropertyValue('--primary-color').trim() || '#603ac4';

        // --- 1. Performance Chart ---
        const ctxPerf = document.getElementById('performanceChart');
        if(ctxPerf) {
            if (performanceChartInstance) performanceChartInstance.destroy();
            performanceChartInstance = new Chart(ctxPerf.getContext('2d'), {
                type: 'line',
                data: {
                    labels: data.labels,
                    datasets: [
                        {
                            label: 'CA (€)', data: data.performance.revenue,
                            borderColor: primaryColor, backgroundColor: primaryColor+'20',
                            borderWidth: 2, fill: true, tension: 0.3, yAxisID: 'y', order: 2
                        },
                        {
                            label: 'Nb RDV', data: data.performance.resas,
                            borderColor: '#faad14', backgroundColor: '#faad14',
                            borderWidth: 2, borderDash: [5, 5], tension: 0.1, pointRadius: 3, yAxisID: 'y1', order: 1
                        }
                    ]
                },
                options: { 
                    responsive: true, maintainAspectRatio: false, interaction: { mode: 'index', intersect: false },
                    plugins: { legend: {display: !isMobile, position:'top'} },
                    scales: { 
                        x: { grid: {display:false}, ticks: {display: !isMobile, maxTicksLimit: 10} }, 
                        y: {
                            type: 'linear', display: true, position: 'left', beginAtZero: true, 
                            title: {display: !isMobile, text:'CA (€)'}, ticks: {display: !isMobile}
                        },
                        y1: {
                            type: 'linear', display: true, position: 'right', grid: {display: false}, beginAtZero: true, 
                            title: {display: !isMobile, text:'Nb RDV'}, ticks: {display: !isMobile}
                        }
                    } 
                }
            });
        }

        // --- 2. Demand Chart ---
        const ctxDemand = document.getElementById('demandChart');
        if(ctxDemand) {
            if (demandChartInstance) demandChartInstance.destroy();
            demandChartInstance = new Chart(ctxDemand.getContext('2d'), {
                type: 'bar',
                data: {
                    labels: data.labels,
                    datasets: [
                        { label: 'Prises de RDV', data: data.demand.resas_created, backgroundColor: primaryColor, borderRadius: 4, barPercentage: 0.6 },
                        { label: 'Inscriptions', data: data.demand.users, backgroundColor: '#52c41a', borderRadius: 4, barPercentage: 0.6 }
                    ]
                },
                options: { 
                    responsive: true, maintainAspectRatio: false, interaction: { mode: 'index', intersect: false }, 
                    plugins: { legend: { display: !isMobile, position: 'top' } },
                    scales: { 
                        x: { grid: { display: false }, ticks: { display: !isMobile, maxTicksLimit: 10 } }, 
                        y: { beginAtZero: true, ticks: { display: !isMobile } } 
                    }
                }
            });
        }

        // --- 3. Services ---
        const ctxServ = document.getElementById('servicesChart');
        if(ctxServ) {
            if (servicesChartInstance) servicesChartInstance.destroy();
            servicesChartInstance = new Chart(ctxServ.getContext('2d'), {
                type: 'doughnut',
                data: { labels: data.services.labels, datasets: [{ data: data.services.data, backgroundColor: [primaryColor, '#9b7de8', '#b49cff', '#faad14', '#1890ff'], borderWidth: 0 }] },
                options: { 
                    responsive: true, maintainAspectRatio: false, 
                    plugins: { legend: { display: !isMobile, position: 'bottom', labels: {boxWidth: 10, font: {size: 10}} } }, 
                    cutout: '70%', layout: {padding: 10} 
                }
            });
        }

        // --- 4. Days ---
        const ctxDays = document.getElementById('daysChart');
        if(ctxDays) {
            if (daysChartInstance) daysChartInstance.destroy();
            daysChartInstance = new Chart(ctxDays.getContext('2d'), {
                type: 'bar',
                data: { labels: data.days.labels, datasets: [{ data: data.days.data, backgroundColor: primaryColor, borderRadius: 4, maxBarThickness: 30 }] },
                options: { responsive: true, maintainAspectRatio: false, plugins: { legend: {display:false} }, scales: { x: {grid: {display:false}}, y: {display:false} } }
            });
        }
    }

    // --- 5. INITIALISATION ---
    async function updateDashboard() {
        const start = inputStart.value; 
        const end = inputEnd.value;
        if (!start || !end) return;
        
        const grid = document.querySelector('.dashboard-grid');
        if(grid) grid.style.opacity = '0.5';
        
        const data = await getDashboardData(start, end);
        if(data) {
            // Passe les KPI actuels et précédents pour le calcul de tendance
            updateKPI(data.kpi, data.previousKpi); 
            renderLists(data);
            renderDemographics(data.demographics); 
            renderCharts(data);
        }
        if(grid) grid.style.opacity = '1';
    }

    if (overviewTabBtn) {
        overviewTabBtn.addEventListener('click', () => {
            setTimeout(() => {
                updateDashboard().then(() => {
                    if(performanceChartInstance) performanceChartInstance.resize();
                    if(demandChartInstance) demandChartInstance.resize();
                    if(servicesChartInstance) servicesChartInstance.resize();
                    if(daysChartInstance) daysChartInstance.resize();
                });
            }, 100);
        });
    }

    // Init
    setDateRange('month');
});