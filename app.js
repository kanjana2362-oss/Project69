// Google Sheet CSV Export URL
const SHEET_URL = 'https://docs.google.com/spreadsheets/d/1m4S9KxXXCYPHdkG6T819V6PigKzfKbxWNgWqA7ma1sk/export?format=csv';

// Default Fallback Dataset (used if fetch fails or runs via file:// protocol)
const DEFAULT_PROJECTS = [
    { code: '001', name: 'อบรมเชิงปฏิบัติการสร้างสื่อดิจิทัล', owner: 'นางสาวอรนุช สมบัติ', department: 'วิชาการ', budget: 85000, spent: 10500, remaining: 74500, progress: 12.35, status: 'อยู่ระหว่างดำเนินการ' },
    { code: '002', name: 'พัฒนาทักษะการเรียนรู้ด้วย AI', owner: 'นายปกรณ์ อินทรา', department: 'วิทยาศาสตร์และเทคโนโลยี', budget: 120000, spent: 32000, remaining: 88000, progress: 26.67, status: 'อยู่ระหว่างดำเนินการ' },
    { code: '003', name: 'กิจกรรมเรียนรู้ร่วมชุมชน', owner: 'นางสาวจิตราภรณ์ ทองแท้', department: 'สังคมศึกษา', budget: 60000, spent: 0, remaining: 60000, progress: 0, status: 'ยังไม่ดำเนินการ' },
    { code: '004', name: 'อบรมพัฒนาบุคลากร', owner: 'นางสาวกฤติยา พลหาญ', department: 'งบประมาณและสินทรัพย์', budget: 20000, spent: 20000, remaining: 0, progress: 100, status: 'ดำเนินการแล้ว' },
    { code: '005', name: 'อบรมภาวะผู้นำให้นักเรียน', owner: 'นางสาวกฤติยา พลหาญ', department: 'วิชาการ', budget: 20000, spent: 0, remaining: 20000, progress: 0, status: 'ยังไม่ดำเนินการ' },
    { code: '006', name: 'เสริมสร้างศักยภาพครูด้วยนวัตกรรม 2', owner: 'นางสาวกฤติยา พลหาญ', department: 'วิชาการ', budget: 20000, spent: 10000, remaining: 10000, progress: 50, status: 'อยู่ระหว่างดำเนินการ' }
];

// Global variables
let allProjects = [];
let filteredProjects = [];
let budgetChart = null;
let statusChart = null;

// Currency Formatter (Thai Baht)
const thbFormatter = new Intl.NumberFormat('th-TH', {
    style: 'currency',
    currency: 'THB',
    minimumFractionDigits: 0,
    maximumFractionDigits: 2
});

// Percent Formatter
const percentFormatter = new Intl.NumberFormat('th-TH', {
    style: 'percent',
    minimumFractionDigits: 0,
    maximumFractionDigits: 2
});

// DOM Elements
const loadingOverlay = document.getElementById('loading-overlay');
const themeToggle = document.getElementById('theme-toggle');
const refreshBtn = document.getElementById('refresh-btn');
const refreshIcon = document.getElementById('refresh-icon');
const errorAlert = document.getElementById('error-alert');
const errorMessage = document.getElementById('error-message');
const syncTimestamp = document.getElementById('sync-timestamp');

// KPI elements
const kpiTotalProjects = document.getElementById('kpi-total-projects');
const kpiTotalBudget = document.getElementById('kpi-total-budget');
const kpiSpentBudget = document.getElementById('kpi-spent-budget');
const kpiSpentPercentage = document.getElementById('kpi-spent-percentage');
const kpiRemainingBudget = document.getElementById('kpi-remaining-budget');
const kpiRemainingPercentage = document.getElementById('kpi-remaining-percentage');
const kpiAvgProgress = document.getElementById('kpi-avg-progress');

// Filter elements
const searchInput = document.getElementById('search-project');
const filterDept = document.getElementById('filter-dept');
const filterStatus = document.getElementById('filter-status');

// Table elements
const tableBody = document.getElementById('projects-table-body');
const tableSubtitle = document.getElementById('table-subtitle');

// Modal elements
const projectModal = document.getElementById('project-modal');
const modalCloseBtn = document.getElementById('modal-close-btn');
const modalProjCode = document.getElementById('modal-project-code');
const modalProjName = document.getElementById('modal-project-name');
const modalProjDept = document.getElementById('modal-project-dept');
const modalProjOwner = document.getElementById('modal-project-owner');
const modalProjBudget = document.getElementById('modal-project-budget');
const modalProjSpent = document.getElementById('modal-project-spent');
const modalProjRemaining = document.getElementById('modal-project-remaining');
const modalProjProgress = document.getElementById('modal-project-progress');
const modalProjProgressFill = document.getElementById('modal-project-progress-fill');
const modalProjStatus = document.getElementById('modal-project-status');

// Init application
document.addEventListener('DOMContentLoaded', () => {
    // Initialize Theme
    initTheme();
    
    // Fetch Data
    fetchDashboardData();
    
    // Set up Event Listeners
    setupEventListeners();
});

// --- Theme Management ---
function initTheme() {
    const savedTheme = localStorage.getItem('theme') || 'light';
    document.documentElement.setAttribute('data-theme', savedTheme);
    updateThemeIcon(savedTheme);
}

function toggleTheme() {
    const currentTheme = document.documentElement.getAttribute('data-theme');
    const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
    
    document.documentElement.setAttribute('data-theme', newTheme);
    localStorage.setItem('theme', newTheme);
    updateThemeIcon(newTheme);
    
    // Update ApexCharts themes
    if (budgetChart && statusChart) {
        budgetChart.updateOptions({
            theme: { mode: newTheme }
        });
        statusChart.updateOptions({
            theme: { mode: newTheme }
        });
    }
}

function updateThemeIcon(theme) {
    const icon = themeToggle.querySelector('i');
    if (theme === 'dark') {
        icon.setAttribute('data-lucide', 'sun');
    } else {
        icon.setAttribute('data-lucide', 'moon');
    }
    lucide.createIcons();
}

// --- Event Listeners ---
function setupEventListeners() {
    themeToggle.addEventListener('click', toggleTheme);
    refreshBtn.addEventListener('click', fetchDashboardData);
    
    // Filter controls
    searchInput.addEventListener('input', applyFilters);
    filterDept.addEventListener('change', applyFilters);
    filterStatus.addEventListener('change', applyFilters);
    
    // Close modal triggers
    modalCloseBtn.addEventListener('click', closeModal);
    projectModal.addEventListener('click', (e) => {
        if (e.target === projectModal) closeModal();
    });
    
    // Close modal on Escape key
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') closeModal();
    });
    
    // Document Upload & Drag-and-Drop Event Listeners
    const uploadZone = document.getElementById('doc-upload-zone');
    const fileInput = document.getElementById('doc-file-input');
    
    if (uploadZone && fileInput) {
        // Drag & Drop visual indicators
        ['dragenter', 'dragover'].forEach(eventName => {
            uploadZone.addEventListener(eventName, (e) => {
                e.preventDefault();
                e.stopPropagation();
                uploadZone.classList.add('dragover');
            }, false);
        });
        
        ['dragleave', 'drop'].forEach(eventName => {
            uploadZone.addEventListener(eventName, (e) => {
                e.preventDefault();
                e.stopPropagation();
                uploadZone.classList.remove('dragover');
            }, false);
        });
        
        // Handle drop
        uploadZone.addEventListener('drop', (e) => {
            const dt = e.dataTransfer;
            const files = dt.files;
            handleUserFilesUpload(files);
        });
        
        // Handle click file selection
        fileInput.addEventListener('change', (e) => {
            const files = e.target.files;
            handleUserFilesUpload(files);
        });
    }
}

// --- Data Fetching & Caching (JSONP to bypass CORS on file://) ---
async function fetchDashboardData() {
    // Show spinner loading states
    refreshIcon.classList.add('spinning');
    refreshBtn.disabled = true;
    errorAlert.classList.add('hidden');
    
    // Clean up any old script tag
    const oldScript = document.getElementById('gviz-jsonp-script');
    if (oldScript) oldScript.remove();
    
    // Set a timeout to catch connection failures
    const timeoutId = setTimeout(() => {
        cleanupScript();
        handleLoadError(new Error('ไม่สามารถเชื่อมต่อ Google Sheets ได้ (หมดเวลาการเชื่อมต่อ)'));
    }, 8000);
    
    window.gvizTimeoutId = timeoutId;
    
    // Create script element
    const script = document.createElement('script');
    script.id = 'gviz-jsonp-script';
    // Add cache buster
    const cb = new Date().getTime();
    script.src = `https://docs.google.com/spreadsheets/d/1m4S9KxXXCYPHdkG6T819V6PigKzfKbxWNgWqA7ma1sk/gviz/tq?tqx=responseHandler:googleSheetsCallback&_=${cb}`;
    
    script.onerror = () => {
        cleanupScript();
        handleLoadError(new Error('เกิดข้อผิดพลาดในการโหลดข้อมูล (Network Error)'));
    };
    
    document.body.appendChild(script);
}

function cleanupScript() {
    if (window.gvizTimeoutId) {
        clearTimeout(window.gvizTimeoutId);
        window.gvizTimeoutId = null;
    }
    const script = document.getElementById('gviz-jsonp-script');
    if (script) script.remove();
    
    // Reset refresh button state
    refreshIcon.classList.remove('spinning');
    refreshBtn.disabled = false;
}

// Global Callback for JSONP
window.googleSheetsCallback = function(response) {
    cleanupScript();
    
    if (!response || response.status !== 'ok' || !response.table) {
        handleLoadError(new Error('ข้อมูลที่ได้รับจาก Google Sheets ไม่ถูกต้อง'));
        return;
    }
    
    const updateTime = new Date().toLocaleString('th-TH');
    // Save to cache
    localStorage.setItem('cached_jsonp', JSON.stringify(response));
    localStorage.setItem('cached_time', updateTime);
    
    processDashboardData(response, updateTime, false);
};

function processDashboardData(response, updateTime, isCached) {
    try {
        const cols = response.table.cols;
        // Dynamically find index of document/link column in Google Sheets
        const docColIndex = cols.findIndex(col => col && col.label && (col.label.includes('เอกสาร') || col.label.includes('ลิงก์')));
        
        const rows = response.table.rows;
        allProjects = rows.map(row => {
            const cells = row.c;
            
            const getVal = (index, defaultVal = '') => {
                if (!cells || !cells[index]) return defaultVal;
                return cells[index].v !== null ? cells[index].v : defaultVal;
            };
            
            const getNum = (index) => {
                const val = getVal(index, 0);
                return typeof val === 'number' ? val : parseFloat(val) || 0;
            };
            
            const code = getVal(0, '').toString().trim();
            const name = getVal(1, '').toString().trim();
            const owner = getVal(2, '').toString().trim();
            const department = getVal(3, '').toString().trim();
            const budget = getNum(4);
            const spent = getNum(5);
            const remaining = cells[6] && cells[6].v !== null ? getNum(6) : (budget - spent);
            const progress = getNum(7);
            const status = getVal(8, 'ยังไม่ดำเนินการ').toString().trim();
            
            const documentUrl = docColIndex !== -1 ? getVal(docColIndex, '').toString().trim() : '';
            
            return {
                code,
                name,
                owner,
                department,
                budget,
                spent,
                remaining,
                progress,
                status,
                documentUrl
            };
        }).filter(p => p.code !== '');
        
        // Update last sync text
        syncTimestamp.textContent = `ข้อมูลอัปเดตล่าสุด: ${updateTime} ${isCached ? '(ข้อมูลสำรอง)' : '(ดึงข้อมูลสดสำเร็จ)'}`;
        
        // Render Dashboard components
        renderDashboardWithData();
        
    } catch (error) {
        handleLoadError(error);
    }
}

function renderDashboardWithData() {
    populateDepartmentFilter(allProjects);
    updateSummaryMetrics(allProjects);
    renderCharts(allProjects);
    applyFilters();
    hideLoadingScreen();
}

function handleLoadError(error) {
    console.error('Error loading data:', error);
    
    const cachedJsonpStr = localStorage.getItem('cached_jsonp');
    const cachedTime = localStorage.getItem('cached_time');
    
    if (cachedJsonpStr && cachedTime) {
        errorMessage.innerHTML = `ไม่สามารถเชื่อมต่อข้อมูลสดได้ กำลังแสดงข้อมูลสำรองจากการบันทึกครั้งล่าสุดเมื่อ ${cachedTime}`;
        errorAlert.classList.remove('hidden');
        
        try {
            const cachedResponse = JSON.parse(cachedJsonpStr);
            processDashboardData(cachedResponse, cachedTime, true);
        } catch (e) {
            loadFallbackData(`เกิดข้อผิดพลาดในการดึงข้อมูลแคช: ${e.message}`);
        }
    } else {
        const msg = `เกิดข้อผิดพลาดในการโหลดข้อมูล: ${error.message} (กำลังเปิดใช้งานระบบแสดงข้อมูลสาธิตเริ่มต้น)`;
        loadFallbackData(msg);
    }
}

// Fallback loader if offline and no cache
function loadFallbackData(message) {
    errorMessage.innerHTML = message;
    errorAlert.classList.remove('hidden');
    
    // Load default dataset
    allProjects = JSON.parse(JSON.stringify(DEFAULT_PROJECTS));
    
    // Update sync text
    syncTimestamp.textContent = `ข้อมูลเริ่มต้นระบบ (ออฟไลน์/เปิดจากไฟล์ในเครื่อง)`;
    
    // Populate UI
    populateDepartmentFilter(allProjects);
    updateSummaryMetrics(allProjects);
    renderCharts(allProjects);
    applyFilters();
    hideLoadingScreen();
}

// --- CSV Parser ---
function parseCSV(text) {
    const lines = text.split(/\r?\n/);
    if (lines.length === 0) return [];
    
    // Extract headers
    const rawHeaders = lines[0].split(',');
    const headers = rawHeaders.map(h => h.trim().replace(/^"|"$/g, ''));
    const results = [];
    
    for (let i = 1; i < lines.length; i++) {
        const line = lines[i].trim();
        if (!line) continue;
        
        let columns = [];
        let insideQuote = false;
        let entry = '';
        
        for (let j = 0; j < line.length; j++) {
            const char = line[j];
            if (char === '"') {
                insideQuote = !insideQuote;
            } else if (char === ',' && !insideQuote) {
                columns.push(entry.trim().replace(/^"|"$/g, ''));
                entry = '';
            } else {
                entry += char;
            }
        }
        columns.push(entry.trim().replace(/^"|"$/g, ''));
        
        if (columns.length > 0 && columns[0] !== '') {
            const obj = {};
            headers.forEach((header, index) => {
                obj[header] = columns[index] !== undefined ? columns[index] : '';
            });
            results.push(obj);
        }
    }
    return results;
}

// --- Dashboard Render Logic ---
function hideLoadingScreen() {
    if (!loadingOverlay.classList.contains('fade-out')) {
        loadingOverlay.classList.add('fade-out');
        setTimeout(() => {
            loadingOverlay.classList.add('hidden');
        }, 500);
    }
}

function populateDepartmentFilter(projects) {
    const depts = [...new Set(projects.map(p => p.department))].filter(Boolean).sort();
    
    // Keep only the first "All" option and append departments
    filterDept.innerHTML = '<option value="">ทุกกลุ่มงาน (ทั้งหมด)</option>';
    depts.forEach(dept => {
        const option = document.createElement('option');
        option.value = dept;
        option.textContent = dept;
        filterDept.appendChild(option);
    });
}

function updateSummaryMetrics(projects) {
    const totalProjects = projects.length;
    const totalBudget = projects.reduce((sum, p) => sum + p.budget, 0);
    const spentBudget = projects.reduce((sum, p) => sum + p.spent, 0);
    const remainingBudget = projects.reduce((sum, p) => sum + p.remaining, 0);
    
    // Calculate average progress weighted by budget or simple average.
    // We'll use simple average of the projects progress percentage.
    const avgProgress = totalProjects > 0 
        ? projects.reduce((sum, p) => sum + p.progress, 0) / totalProjects 
        : 0;
        
    // Format and set values
    kpiTotalProjects.textContent = totalProjects.toLocaleString('th-TH');
    kpiTotalBudget.textContent = thbFormatter.format(totalBudget);
    kpiSpentBudget.textContent = thbFormatter.format(spentBudget);
    kpiRemainingBudget.textContent = thbFormatter.format(remainingBudget);
    kpiAvgProgress.textContent = `${avgProgress.toFixed(2)}%`;
    
    // Spent percent indicator
    const spentPercent = totalBudget > 0 ? (spentBudget / totalBudget) : 0;
    kpiSpentPercentage.textContent = `${(spentPercent * 100).toFixed(1)}% ของทั้งหมด`;
    
    // Remaining percent indicator
    const remainingPercent = totalBudget > 0 ? (remainingBudget / totalBudget) : 0;
    kpiRemainingPercentage.textContent = `${(remainingPercent * 100).toFixed(1)}% ของทั้งหมด`;
    
    // Change remaining text color based on remaining budget proportion
    const remainingCardTrend = document.getElementById('kpi-remaining-percentage-container');
    if (remainingPercent < 0.1) {
        remainingCardTrend.className = 'kpi-trend down'; // Danger red
    } else if (remainingPercent < 0.3) {
        remainingCardTrend.className = 'kpi-trend warning'; // Warning amber
    } else {
        remainingCardTrend.className = 'kpi-trend up'; // Safe emerald
    }
}

// --- Chart Visualizations (ApexCharts) ---
function renderCharts(projects) {
    const themeMode = document.documentElement.getAttribute('data-theme') || 'light';
    
    // 1. Process data for Budget Comparison by Department
    const depts = [...new Set(projects.map(p => p.department))].filter(Boolean);
    const deptBudget = depts.map(dept => {
        return projects.filter(p => p.department === dept).reduce((sum, p) => sum + p.budget, 0);
    });
    const deptSpent = depts.map(dept => {
        return projects.filter(p => p.department === dept).reduce((sum, p) => sum + p.spent, 0);
    });
    
    // 2. Process data for Project Status Breakdown
    const statusCounts = {
        'ยังไม่ดำเนินการ': 0,
        'อยู่ระหว่างดำเนินการ': 0,
        'ดำเนินการแล้ว': 0
    };
    projects.forEach(p => {
        const s = p.status;
        if (statusCounts.hasOwnProperty(s)) {
            statusCounts[s]++;
        } else {
            statusCounts[s] = (statusCounts[s] || 0) + 1;
        }
    });

    // --- Chart 1: Column Chart for Budget/Spent by Dept ---
    const budgetChartOptions = {
        series: [{
            name: 'งบประมาณโครงการ',
            data: deptBudget
        }, {
            name: 'งบประมาณใช้จริง',
            data: deptSpent
        }],
        chart: {
            type: 'bar',
            height: 320,
            fontFamily: 'Sarabun, sans-serif',
            toolbar: { show: false },
            background: 'transparent'
        },
        plotOptions: {
            bar: {
                horizontal: false,
                columnWidth: '55%',
                borderRadius: 6
            },
        },
        dataLabels: {
            enabled: false
        },
        stroke: {
            show: true,
            width: 2,
            colors: ['transparent']
        },
        xaxis: {
            categories: depts,
            labels: {
                style: { colors: 'var(--text-secondary)' }
            }
        },
        yaxis: {
            title: {
                text: 'งบประมาณ (บาท)',
                style: { color: 'var(--text-secondary)', fontWeight: 500 }
            },
            labels: {
                style: { colors: 'var(--text-secondary)' },
                formatter: function (val) {
                    return val >= 1000 ? (val / 1000) + 'k' : val;
                }
            }
        },
        fill: {
            opacity: 1,
            colors: ['#a78bfa', '#f472b6']
        },
        colors: ['#a78bfa', '#f472b6'],
        legend: {
            position: 'top',
            labels: { colors: 'var(--text-primary)' }
        },
        theme: {
            mode: themeMode
        },
        tooltip: {
            y: {
                formatter: function (val) {
                    return thbFormatter.format(val);
                }
            }
        },
        grid: {
            borderColor: 'var(--border-color)',
            strokeDashArray: 4
        }
    };

    if (budgetChart) {
        budgetChart.destroy();
    }
    budgetChart = new ApexCharts(document.querySelector("#budget-chart"), budgetChartOptions);
    budgetChart.render();

    // --- Chart 2: Donut Chart for Project Status ---
    const statusChartOptions = {
        series: [
            statusCounts['ยังไม่ดำเนินการ'] || 0,
            statusCounts['อยู่ระหว่างดำเนินการ'] || 0,
            statusCounts['ดำเนินการแล้ว'] || 0
        ],
        labels: ['ยังไม่ดำเนินการ', 'อยู่ระหว่างดำเนินการ', 'ดำเนินการแล้ว'],
        chart: {
            type: 'donut',
            height: 320,
            fontFamily: 'Sarabun, sans-serif',
            background: 'transparent'
        },
        colors: ['#fda4af', '#7dd3fc', '#c084fc'], // Pastel Pink (Not Started), Pastel Sky Blue (In Progress), Pastel Purple (Completed)
        stroke: {
            show: true,
            colors: ['var(--card-bg)']
        },
        legend: {
            position: 'bottom',
            labels: { colors: 'var(--text-primary)' }
        },
        dataLabels: {
            enabled: true,
            formatter: function (val, opts) {
                // Show count instead of percentage if small
                return opts.w.config.series[opts.seriesIndex] + " โครงการ";
            }
        },
        plotOptions: {
            pie: {
                donut: {
                    size: '65%',
                    labels: {
                        show: true,
                        total: {
                            show: true,
                            label: 'โครงการทั้งหมด',
                            color: 'var(--text-secondary)',
                            formatter: function (w) {
                                return w.globals.seriesTotals.reduce((a, b) => a + b, 0) + ' โครงการ';
                            }
                        }
                    }
                }
            }
        },
        theme: {
            mode: themeMode
        },
        tooltip: {
            y: {
                formatter: function (val) {
                    return val + ' โครงการ';
                }
            }
        }
    };

    if (statusChart) {
        statusChart.destroy();
    }
    statusChart = new ApexCharts(document.querySelector("#status-chart"), statusChartOptions);
    statusChart.render();
}

// --- Filters & Searching ---
function applyFilters() {
    const searchVal = searchInput.value.toLowerCase().trim();
    const deptVal = filterDept.value;
    const statusVal = filterStatus.value;
    
    filteredProjects = allProjects.filter(p => {
        const matchesSearch = p.name.toLowerCase().includes(searchVal) || 
                              p.owner.toLowerCase().includes(searchVal) ||
                              p.code.includes(searchVal);
        const matchesDept = deptVal === '' || p.department === deptVal;
        const matchesStatus = statusVal === '' || p.status === statusVal;
        
        return matchesSearch && matchesDept && matchesStatus;
    });
    
    renderProjectsTable(filteredProjects);
}

// --- Projects Table Render ---
function renderProjectsTable(projects) {
    // Clear skeletons and previous rows
    tableBody.innerHTML = '';
    
    // Update subtitle
    tableSubtitle.textContent = `แสดง ${projects.length} โครงการ จากทั้งหมด ${allProjects.length} โครงการ`;
    
    if (projects.length === 0) {
        const emptyRow = document.createElement('tr');
        emptyRow.innerHTML = `
            <td colspan="9" style="text-align: center; padding: 3rem; color: var(--text-secondary);">
                <i data-lucide="folder-open" style="margin: 0 auto 0.5rem auto; display: block; width: 36px; height: 36px; color: var(--text-muted);"></i>
                ไม่พบโครงการที่ค้นหาหรือเข้าเกณฑ์การคัดกรอง
            </td>
        `;
        tableBody.appendChild(emptyRow);
        lucide.createIcons();
        return;
    }
    
    projects.forEach(p => {
        const row = document.createElement('tr');
        row.setAttribute('data-code', p.code);
        
        // Status Badge class helper
        let badgeClass = 'not-started';
        if (p.status === 'ดำเนินการแล้ว') badgeClass = 'completed';
        else if (p.status === 'อยู่ระหว่างดำเนินการ') badgeClass = 'in-progress';
        
        // Render progress color
        let progressColor = 'var(--danger)';
        if (p.progress >= 100) progressColor = 'var(--success)';
        else if (p.progress >= 30) progressColor = 'var(--warning)';
        else if (p.progress > 0) progressColor = 'var(--info)';
        
        row.innerHTML = `
            <td><span class="project-code">${p.code}</span></td>
            <td>
                <div class="project-name">
                    ${p.name}
                    ${p.documentUrl ? `<span class="doc-badge" title="มีเอกสารจัดซื้อจัดจ้างแนบ" onclick="event.stopPropagation(); window.open('${p.documentUrl}', '_blank')"><i data-lucide="file-text" style="width: 11px; height: 11px;"></i></span>` : ''}
                </div>
            </td>
            <td><span class="project-dept">${p.department}</span></td>
            <td>${p.owner}</td>
            <td class="currency">${thbFormatter.format(p.budget)}</td>
            <td class="currency">${p.spent > 0 ? thbFormatter.format(p.spent) : '-'}</td>
            <td class="currency">${thbFormatter.format(p.remaining)}</td>
            <td class="progress-cell">
                <div class="progress-bar-container">
                    <div class="progress-bar-fill" style="width: ${p.progress}%; background-color: ${progressColor}"></div>
                </div>
                <div class="progress-percent">${p.progress}%</div>
            </td>
            <td><span class="status-badge ${badgeClass}">${p.status}</span></td>
        `;
        
        // Click to open details modal
        row.addEventListener('click', () => {
            openProjectDetails(p.code);
        });
        
        tableBody.appendChild(row);
    });
    
    // Activate lucide icons inside dynamically appended elements
    lucide.createIcons();
}

// --- Details Modal Operations ---
function openProjectDetails(projectCode) {
    const project = allProjects.find(p => p.code === projectCode);
    if (!project) return;
    
    // Populate Modal Details
    modalProjCode.textContent = project.code;
    modalProjName.textContent = project.name;
    modalProjDept.textContent = project.department || 'ไม่ระบุกลุ่มงาน';
    modalProjOwner.textContent = project.owner || 'ไม่ระบุผู้รับผิดชอบ';
    modalProjBudget.textContent = thbFormatter.format(project.budget);
    modalProjSpent.textContent = thbFormatter.format(project.spent);
    modalProjRemaining.textContent = thbFormatter.format(project.remaining);
    modalProjProgress.textContent = `${project.progress}%`;
    
    // Modal progress bar fill
    let progressColor = 'var(--danger)';
    if (project.progress >= 100) progressColor = 'var(--success)';
    else if (project.progress >= 30) progressColor = 'var(--warning)';
    else if (project.progress > 0) progressColor = 'var(--info)';
    
    modalProjProgressFill.style.width = `${project.progress}%`;
    modalProjProgressFill.style.backgroundColor = progressColor;
    
    // Modal status badge
    let badgeClass = 'not-started';
    if (project.status === 'ดำเนินการแล้ว') badgeClass = 'completed';
    else if (project.status === 'อยู่ระหว่างดำเนินการ') badgeClass = 'in-progress';
    
    modalProjStatus.className = `status-badge ${badgeClass}`;
    modalProjStatus.textContent = project.status;
    
    // Render procurement documents in modal
    renderModalDocuments(project.code, project.documentUrl);
    
    // Add active class to overlay to show modal
    projectModal.classList.add('active');
}

function closeModal() {
    projectModal.classList.remove('active');
}

// --- Procurement Document System Helpers ---

function formatBytes(bytes, decimals = 2) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const dm = decimals < 0 ? 0 : decimals;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
}

function handleUserFilesUpload(files) {
    if (!files || files.length === 0) return;
    const projectCode = modalProjCode.textContent;
    const project = allProjects.find(p => p.code === projectCode);
    if (!project) return;
    
    for (let i = 0; i < files.length; i++) {
        const file = files[i];
        // Limit file size to 2MB to avoid localStorage quota limits
        if (file.size > 2 * 1024 * 1024) {
            alert(`ไฟล์ "${file.name}" มีขนาดใหญ่เกินไป (จำกัดขนาดไม่เกิน 2MB เพื่อความปลอดภัยของเบราว์เซอร์ในการรันแบบ Offline)`);
            continue;
        }
        
        const reader = new FileReader();
        reader.onload = function(event) {
            const fileBase64 = event.target.result;
            const userDocsKey = `user_docs_${projectCode}`;
            const existingDocs = JSON.parse(localStorage.getItem(userDocsKey) || '[]');
            
            const newDoc = {
                id: 'doc_' + new Date().getTime() + '_' + Math.random().toString(36).substr(2, 5),
                name: file.name,
                size: formatBytes(file.size),
                date: new Date().toLocaleDateString('th-TH') + ' ' + new Date().toLocaleTimeString('th-TH'),
                type: file.type,
                content: fileBase64
            };
            
            existingDocs.push(newDoc);
            localStorage.setItem(userDocsKey, JSON.stringify(existingDocs));
            
            // Re-render documents list in modal
            renderModalDocuments(projectCode, project.documentUrl);
        };
        reader.readAsDataURL(file);
    }
}

function renderModalDocuments(projectCode, googleSheetDocUrl) {
    const docsList = document.getElementById('modal-docs-list');
    if (!docsList) return;
    docsList.innerHTML = '';
    
    let hasDocs = false;
    
    // 1. Render Google Sheet document link
    if (googleSheetDocUrl) {
        hasDocs = true;
        const docItem = document.createElement('div');
        docItem.className = 'doc-item';
        docItem.innerHTML = `
            <div class="doc-info">
                <div class="doc-icon"><i data-lucide="file-text"></i></div>
                <div class="doc-details">
                    <div class="doc-name">เอกสารจัดซื้อจัดจ้างหลัก (ระบบ)</div>
                    <div class="doc-meta">ลิงก์แนบจาก Google Sheet</div>
                </div>
            </div>
            <div class="doc-actions">
                <button class="doc-btn" title="เปิดเอกสาร" onclick="window.open('${googleSheetDocUrl}', '_blank')">
                    <i data-lucide="external-link" style="width: 14px; height: 14px;"></i>
                </button>
            </div>
        `;
        docsList.appendChild(docItem);
    }
    
    // 2. Render user-uploaded documents from localStorage
    const userDocsKey = `user_docs_${projectCode}`;
    const userDocs = JSON.parse(localStorage.getItem(userDocsKey) || '[]');
    
    if (userDocs.length > 0) {
        hasDocs = true;
        userDocs.forEach(doc => {
            const docItem = document.createElement('div');
            docItem.className = 'doc-item';
            
            // Determine icon based on file type
            let iconName = 'file';
            if (doc.type.includes('pdf')) iconName = 'file-text';
            else if (doc.type.includes('image')) iconName = 'image';
            else if (doc.type.includes('sheet') || doc.type.includes('excel')) iconName = 'table-properties';
            
            docItem.innerHTML = `
                <div class="doc-info">
                    <div class="doc-icon"><i data-lucide="${iconName}"></i></div>
                    <div class="doc-details">
                        <div class="doc-name" title="${doc.name}">${doc.name}</div>
                        <div class="doc-meta">${doc.size} | อัปโหลดเมื่อ ${doc.date}</div>
                    </div>
                </div>
                <div class="doc-actions">
                    <button class="doc-btn download-doc-btn" data-id="${doc.id}" title="ดาวน์โหลด">
                        <i data-lucide="download" style="width: 14px; height: 14px;"></i>
                    </button>
                    <button class="doc-btn danger-hover delete-doc-btn" data-id="${doc.id}" title="ลบไฟล์">
                        <i data-lucide="trash-2" style="width: 14px; height: 14px;"></i>
                    </button>
                </div>
            `;
            
            // Bind actions
            docItem.querySelector('.download-doc-btn').addEventListener('click', (e) => {
                e.stopPropagation();
                downloadBase64File(doc.content, doc.name);
            });
            
            docItem.querySelector('.delete-doc-btn').addEventListener('click', (e) => {
                e.stopPropagation();
                if (confirm(`คุณต้องการลบเอกสาร "${doc.name}" ใช่หรือไม่?`)) {
                    deleteUserDocument(projectCode, doc.id, googleSheetDocUrl);
                }
            });
            
            docsList.appendChild(docItem);
        });
    }
    
    if (!hasDocs) {
        const emptyDiv = document.createElement('div');
        emptyDiv.style.textAlign = 'center';
        emptyDiv.style.padding = '1.25rem';
        emptyDiv.style.color = 'var(--text-muted)';
        emptyDiv.style.fontSize = '0.8rem';
        emptyDiv.style.background = 'rgba(255,255,255,0.01)';
        emptyDiv.style.borderRadius = '10px';
        emptyDiv.innerHTML = `
            <i data-lucide="file-warning" style="display: block; margin: 0 auto 0.25rem auto; width: 20px; height: 20px; color: var(--text-muted);"></i>
            ยังไม่มีเอกสารแนบในโครงการนี้
        `;
        docsList.appendChild(emptyDiv);
    }
    
    lucide.createIcons();
}

function downloadBase64File(base64Content, fileName) {
    const link = document.createElement('a');
    link.href = base64Content;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}

function deleteUserDocument(projectCode, docId, googleSheetDocUrl) {
    const userDocsKey = `user_docs_${projectCode}`;
    const existingDocs = JSON.parse(localStorage.getItem(userDocsKey) || '[]');
    const updatedDocs = existingDocs.filter(doc => doc.id !== docId);
    localStorage.setItem(userDocsKey, JSON.stringify(updatedDocs));
    
    // Re-render
    renderModalDocuments(projectCode, googleSheetDocUrl);
}
