// Constants
const MONTHS = [
    { name: 'January', days: 31 },
    { name: 'February', days: 28 }, // Assuming non-leap year for simplicity
    { name: 'March', days: 31 },
    { name: 'April', days: 30 },
    { name: 'May', days: 31 },
    { name: 'June', days: 30 },
    { name: 'July', days: 31 },
    { name: 'August', days: 31 },
    { name: 'September', days: 30 },
    { name: 'October', days: 31 },
    { name: 'November', days: 30 },
    { name: 'December', days: 31 }
];

// State
let students = JSON.parse(localStorage.getItem('attendance_students')) || [];
let currentMonth = MONTHS[new Date().getMonth()].name; // Default to current month
let currentYear = new Date().getFullYear();
let searchQuery = '';

// DOM Elements
const monthSelect = document.getElementById('month-select');
const searchInput = document.getElementById('search-input');
const tableHeader = document.getElementById('table-header');
const tableBody = document.getElementById('table-body');
const noDataState = document.getElementById('no-data-state');
const tableResponsive = document.querySelector('.table-responsive');
const totalStudentsStat = document.getElementById('total-students-stat');
const monthlyAvgStat = document.getElementById('monthly-avg-stat');
const resetMonthBtn = document.getElementById('reset-month-btn');

// Modal Elements
const studentModal = document.getElementById('student-modal');
const addStudentBtn = document.getElementById('add-student-btn');
const exportBtn = document.getElementById('export-btn');
const closeModalBtn = document.getElementById('close-modal');
const cancelModalBtn = document.getElementById('cancel-modal');
const studentForm = document.getElementById('student-form');
const studentIdInput = document.getElementById('student-id');
const studentNameInput = document.getElementById('student-name');
const studentRollInput = document.getElementById('student-roll');
const modalTitle = document.getElementById('modal-title');

// Initialize
function init() {
    // Set initial month
    monthSelect.value = currentMonth;
    
    // Event Listeners
    monthSelect.addEventListener('change', (e) => {
        currentMonth = e.target.value;
        renderTable();
    });
    
    searchInput.addEventListener('input', (e) => {
        searchQuery = e.target.value.toLowerCase();
        renderTable();
    });
    
    addStudentBtn.addEventListener('click', openAddModal);
    exportBtn.addEventListener('click', handleExportCSV);
    closeModalBtn.addEventListener('click', closeModal);
    cancelModalBtn.addEventListener('click', closeModal);
    
    studentForm.addEventListener('submit', handleStudentSubmit);
    
    resetMonthBtn.addEventListener('click', handleResetMonth);
    
    // Initial Render
    renderTable();
}

// Data Helpers
function saveToLocalStorage() {
    localStorage.setItem('attendance_students', JSON.stringify(students));
}

function getDaysInMonth(monthName) {
    const monthIndex = MONTHS.findIndex(m => m.name === monthName);
    return new Date(currentYear, monthIndex + 1, 0).getDate();
}

function getDayName(year, monthName, date) {
    const monthIndex = MONTHS.findIndex(m => m.name === monthName);
    const d = new Date(year, monthIndex, date);
    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    return days[d.getDay()];
}

function generateId() {
    return Date.now().toString(36) + Math.random().toString(36).substr(2);
}

// Attendance Logic
function toggleAttendance(studentId, date) {
    const student = students.find(s => s.id === studentId);
    if (!student) return;
    
    if (!student.attendance) {
        student.attendance = {};
    }
    if (!student.attendance[currentMonth]) {
        student.attendance[currentMonth] = {};
    }
    
    const currentStatus = student.attendance[currentMonth][date];
    let newStatus;
    
    // Toggle Logic: None -> Present -> Absent -> None
    if (!currentStatus) {
        newStatus = 'Present';
    } else if (currentStatus === 'Present') {
        newStatus = 'Absent';
    } else {
        delete student.attendance[currentMonth][date]; // Set back to None
    }
    
    if (newStatus) {
        student.attendance[currentMonth][date] = newStatus;
    }
    
    saveToLocalStorage();
    renderTable();
}

function calculateAttendance(student, targetMonth = null) {
    let totalRecorded = 0;
    let totalPresent = 0;
    
    if (!student.attendance) return 0;
    
    if (targetMonth) {
        // Monthly calculation
        const monthData = student.attendance[targetMonth];
        if (!monthData) return 0;
        
        const daysMarked = Object.values(monthData);
        totalRecorded = daysMarked.length;
        totalPresent = daysMarked.filter(status => status === 'Present').length;
    } else {
        // Overall calculation
        for (const month in student.attendance) {
            const daysMarked = Object.values(student.attendance[month]);
            totalRecorded += daysMarked.length;
            totalPresent += daysMarked.filter(status => status === 'Present').length;
        }
    }
    
    if (totalRecorded === 0) return -1;
    return (totalPresent / totalRecorded) * 100;
}

// UI Rendering
function renderTable() {
    updateStats();
    
    // Filter students
    const filteredStudents = students.filter(student => 
        student.name.toLowerCase().includes(searchQuery) || 
        student.roll.toLowerCase().includes(searchQuery)
    );
    
    if (students.length === 0) {
        tableResponsive.classList.add('hidden');
        noDataState.classList.remove('hidden');
        return;
    }
    
    tableResponsive.classList.remove('hidden');
    noDataState.classList.add('hidden');
    
    const daysInMonth = getDaysInMonth(currentMonth);
    
    // 1. Render Headers
    let headerHTML = `
        <th class="sticky-col">Roll No</th>
        <th class="sticky-col">Name</th>
    `;
    
    for (let i = 1; i <= daysInMonth; i++) {
        const dayName = getDayName(currentYear, currentMonth, i);
        const isWeekend = dayName === 'Sat' || dayName === 'Sun'; 
        
        let colClass = '';
        if (dayName === 'Sun') colClass = 'sunday-column';
        else if (dayName === 'Fri') colClass = 'friday-column';
        
        headerHTML += `
            <th class="${isWeekend ? 'weekend' : ''} ${colClass}">
                <div class="header-date">
                    <span class="date-num">${i}</span>
                    <span class="day-name">${dayName}</span>
                </div>
            </th>`;
    }
    
    headerHTML += `
        <th>Monthly P/T</th>
        <th>Monthly %</th>
        <th>Overall %</th>
        <th>Actions</th>
    `;
    
    tableHeader.innerHTML = headerHTML;
    
    // 2. Render Rows
    tableBody.innerHTML = '';
    
    if (filteredStudents.length === 0) {
        tableBody.innerHTML = `<tr><td colspan="${daysInMonth + 5}">No students match your search.</td></tr>`;
        return;
    }
    
    filteredStudents.forEach(student => {
        const tr = document.createElement('tr');
        
        // Ensure data structures exist
        const monthAttendance = (student.attendance && student.attendance[currentMonth]) || {};
        
        // Calculate percentages
        const monthlyPercent = calculateAttendance(student, currentMonth);
        const overallPercent = calculateAttendance(student);
        
        let rowHTML = `
            <td class="sticky-col roll-cell">${student.roll}</td>
            <td class="sticky-col student-name-cell">${student.name}</td>
        `;
        
        // Render days
        for (let i = 1; i <= daysInMonth; i++) {
            const status = monthAttendance[i];
            let btnClass = '';
            let btnText = '-';
            
            const dayName = getDayName(currentYear, currentMonth, i);
            let colClass = '';
            if (dayName === 'Sun') colClass = 'sunday-column';
            else if (dayName === 'Fri') colClass = 'friday-column';
            
            if (status === 'Present') {
                btnClass = 'present';
                btnText = '✓';
            } else if (status === 'Absent') {
                btnClass = 'absent';
                btnText = '✕';
            } else {
                const isWeekend = dayName === 'Sat' || dayName === 'Sun';
                if (isWeekend) btnClass = 'weekend-btn';
            }
            
            rowHTML += `
                <td class="${colClass}">
                    <button class="attendance-btn ${btnClass}" onclick="toggleAttendance('${student.id}', ${i})" title="Toggle attendance for ${i} ${currentMonth}">
                        ${btnText}
                    </button>
                </td>
            `;
        }
        
        // Calculate Present/Total for the month
        let monthTotal = 0;
        let monthPresent = 0;
        if(student.attendance && student.attendance[currentMonth]) {
            const daysMarked = Object.values(student.attendance[currentMonth]);
            monthTotal = daysMarked.length;
            monthPresent = daysMarked.filter(s => s === 'Present').length;
        }
        
        // Percentages and Actions
        rowHTML += `
            <td><span class="badge" style="background: rgba(255,255,255,0.1); color: var(--text-primary)">${monthPresent} / ${monthTotal}</span></td>
            <td>${getBadgeHTML(monthlyPercent)}</td>
            <td>${getBadgeHTML(overallPercent)}</td>
            <td>
                <button class="icon-btn" onclick="openEditModal('${student.id}')" title="Edit Student">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>
                </button>
                <button class="icon-btn delete" onclick="deleteStudent('${student.id}')" title="Delete Student">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
                </button>
            </td>
        `;
        
        tr.innerHTML = rowHTML;
        tableBody.appendChild(tr);
    });
}

function updateStats() {
    totalStudentsStat.textContent = students.length;
    
    if (students.length === 0) {
        monthlyAvgStat.textContent = '0%';
        return;
    }
    
    let totalMonthlyPercent = 0;
    let studentsWithRecord = 0;
    
    students.forEach(student => {
        if (student.attendance && student.attendance[currentMonth] && Object.keys(student.attendance[currentMonth]).length > 0) {
            const percent = calculateAttendance(student, currentMonth);
            if(percent !== -1) {
                totalMonthlyPercent += percent;
                studentsWithRecord++;
            }
        }
    });
    
    if (studentsWithRecord === 0) {
        monthlyAvgStat.textContent = '0%';
    } else {
        const avg = (totalMonthlyPercent / studentsWithRecord).toFixed(1);
        monthlyAvgStat.textContent = `${avg}%`;
    }
}

function getBadgeHTML(percentage) {
    if (percentage === -1) return '<span class="badge">N/A</span>';
    
    const formatted = percentage.toFixed(1) + '%';
    if (percentage >= 75) return `<span class="badge good">${formatted}</span>`;
    if (percentage >= 50) return `<span class="badge average">${formatted}</span>`;
    return `<span class="badge poor">${formatted}</span>`;
}

// Student Management
function handleStudentSubmit(e) {
    e.preventDefault();
    
    const id = studentIdInput.value;
    const name = studentNameInput.value.trim();
    const roll = studentRollInput.value.trim();
    
    if (!name || !roll) {
        showToast('Please fill all fields', 'error');
        return;
    }
    
    // Check for duplicate roll number (ignoring current student if editing)
    const isDuplicate = students.some(s => s.roll === roll && s.id !== id);
    if (isDuplicate) {
        showToast('Roll number already exists!', 'error');
        return;
    }
    
    if (id) {
        // Edit existing
        const studentIndex = students.findIndex(s => s.id === id);
        if (studentIndex !== -1) {
            students[studentIndex].name = name;
            students[studentIndex].roll = roll;
            showToast('Student updated successfully');
        }
    } else {
        // Add new
        students.push({
            id: generateId(),
            name,
            roll,
            attendance: {}
        });
        showToast('Student added successfully');
    }
    
    saveToLocalStorage();
    closeModal();
    renderTable();
}

function deleteStudent(id) {
    if (confirm('Are you sure you want to delete this student? All their attendance records will be lost.')) {
        students = students.filter(s => s.id !== id);
        saveToLocalStorage();
        showToast('Student deleted');
        renderTable();
    }
}

function handleResetMonth() {
    if (students.length === 0) return;
    
    if (confirm(`Are you sure you want to reset all attendance records for ${currentMonth}?`)) {
        students.forEach(student => {
            if (student.attendance && student.attendance[currentMonth]) {
                delete student.attendance[currentMonth];
            }
        });
        saveToLocalStorage();
        showToast(`${currentMonth} records reset successfully`);
        renderTable();
    }
}

// Modal Handling
function handleExportCSV() {
    if (students.length === 0) {
        showToast('No data to export', 'error');
        return;
    }
    
    const daysInMonth = getDaysInMonth(currentMonth);
    let csvContent = "";
    
    // Header Row
    let header = ["Name", "Roll No", "Month"];
    for (let i = 1; i <= daysInMonth; i++) {
        header.push(i);
    }
    header.push("Total Present", "Total Days", "%");
    csvContent += header.join(",") + "\r\n";
    
    // Filter students to match UI
    const filteredStudents = students.filter(student => 
        student.name.toLowerCase().includes(searchQuery) || 
        student.roll.toLowerCase().includes(searchQuery)
    );
    
    if (filteredStudents.length === 0) {
        showToast('No matching records to export', 'error');
        return;
    }
    
    // Data Rows
    filteredStudents.forEach(student => {
        // Enclose strings in quotes to avoid comma issues
        let row = [
            `"${student.name}"`, 
            `"${student.roll}"`, 
            currentMonth
        ];
        
        const monthAttendance = (student.attendance && student.attendance[currentMonth]) || {};
        let totalPresent = 0;
        let totalMarked = 0;
        
        for (let i = 1; i <= daysInMonth; i++) {
            const status = monthAttendance[i];
            if (status === 'Present') {
                row.push("Present");
                totalPresent++;
                totalMarked++;
            } else if (status === 'Absent') {
                row.push("Absent");
                totalMarked++;
            } else {
                row.push("-");
            }
        }
        
        row.push(totalPresent);
        row.push(totalMarked);
        
        let percent = totalMarked === 0 ? "N/A" : ((totalPresent / totalMarked) * 100).toFixed(1) + "%";
        row.push(percent);
        
        csvContent += row.join(",") + "\r\n";
    });
    
    // Create Blob and download
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `attendance_report_${currentMonth}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    
    showToast('Export successful');
}

// Modal Handling
function openAddModal() {
    studentIdInput.value = '';
    studentNameInput.value = '';
    studentRollInput.value = '';
    modalTitle.textContent = 'Add New Student';
    studentModal.classList.add('active');
    setTimeout(() => studentNameInput.focus(), 100);
}

function openEditModal(id) {
    const student = students.find(s => s.id === id);
    if (!student) return;
    
    studentIdInput.value = student.id;
    studentNameInput.value = student.name;
    studentRollInput.value = student.roll;
    modalTitle.textContent = 'Edit Student';
    studentModal.classList.add('active');
}

function closeModal() {
    studentModal.classList.remove('active');
}

// Close modal on outside click
studentModal.addEventListener('click', (e) => {
    if (e.target === studentModal) {
        closeModal();
    }
});

// Toast Notification
function showToast(message, type = 'success') {
    const toastContainer = document.getElementById('toast-container');
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    
    const icon = type === 'success' 
        ? '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg>'
        : '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"></circle><line x1="15" y1="9" x2="9" y2="15"></line><line x1="9" y1="9" x2="15" y2="15"></line></svg>';
        
    toast.innerHTML = `
        ${icon}
        <span>${message}</span>
    `;
    
    toastContainer.appendChild(toast);
    
    // Trigger animation
    setTimeout(() => toast.classList.add('show'), 10);
    
    // Remove after 3 seconds
    setTimeout(() => {
        toast.classList.remove('show');
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}

// Start app
document.addEventListener('DOMContentLoaded', init);
