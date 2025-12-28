const balanceEl = document.getElementById('balanceAmount');
const incomeEl = document.getElementById('incomeAmount');
const expenseEl = document.getElementById('expenseAmount');
const list = document.getElementById('transactionList');
const form = document.getElementById('transactionForm');
const text = document.getElementById('text');
const amount = document.getElementById('amount');
const dateInput = document.getElementById('date');
const timeInput = document.getElementById('time');
const modal = document.getElementById('transactionModal');
const addBtn = document.getElementById('addBtn');
const closeBtn = document.querySelector('.close-btn');
const radios = document.getElementsByName('type');

// New Elements for Saving Feature
const savingSelectContainer = document.getElementById('savingSelectContainer');
const savingSelect = document.getElementById('savingSelect');

// Savings Elements
const savingModal = document.getElementById('savingModal');
const addGoalBtn = document.getElementById('addGoalBtn');
const closeSavingModal = document.getElementById('closeSavingModal');
const savingForm = document.getElementById('savingForm');
const savingList = document.getElementById('savingsList');
const savingText = document.getElementById('savingText');
const savingTarget = document.getElementById('savingTarget');
const savingCurrent = document.getElementById('savingCurrent');
const colorRadios = document.getElementsByName('color');

// Data Storage
const localStorageTransactions = JSON.parse(localStorage.getItem('transactions'));
let transactions = localStorage.getItem('transactions') !== null ? localStorageTransactions : [];

const localStorageSavings = JSON.parse(localStorage.getItem('savings'));
let savings = localStorage.getItem('savings') !== null ? localStorageSavings : [];


// --- TRANSACTIONS Logic ---

function addTransaction(e) {
    e.preventDefault();

    let type = 'income';
    for (const radio of radios) {
        if (radio.checked) {
            type = radio.value;
            break;
        }
    }

    if (text.value.trim() === '' || amount.value.trim() === '') {
        alert('Mohon isi nama dan jumlah transaksi');
        return;
    }

    // Special Logic for Saving Type
    if (type === 'saving') {
        const savingId = parseInt(savingSelect.value);
        if (!savingId) {
            alert('Mohon pilih target tabungan!');
            return;
        }

        // Update Savings Amount
        const savingIndex = savings.findIndex(s => s.id === savingId);
        if (savingIndex !== -1) {
            savings[savingIndex].current += +amount.value;
            renderSavings(); // refresh savings UI
            // We don't return here, we continue to add transaction log
        }
    }

    // Get Date Time
    const dateVal = dateInput.value || new Date().toISOString().split('T')[0];
    const timeVal = timeInput.value || new Date().toTimeString().split(' ')[0].substring(0, 5);
    const fullDate = new Date(`${dateVal}T${timeVal}`);

    const transaction = {
        id: generateID(),
        text: text.value,
        amount: (type === 'expense' || type === 'saving') ? -Math.abs(+amount.value) : Math.abs(+amount.value),
        type: type,
        date: fullDate.toISOString(),
        savingId: type === 'saving' ? parseInt(savingSelect.value) : null // Link transaction to saving for reference
    };

    transactions.push(transaction);

    // Sort by date newest first
    transactions.sort((a, b) => new Date(b.date) - new Date(a.date));

    updateDOM();
    updateLocalStorage();

    // Reset and Close Modal
    text.value = '';
    amount.value = '';
    dateInput.value = '';
    timeInput.value = '';
    // Reset type to income for next optional
    document.getElementById('type-inc').checked = true;
    toggleSavingSelect();
    modal.style.display = 'none';
}

function updateDOM() {
    list.innerHTML = '';
    transactions.forEach(addTransactionDOM);
    updateValues();
}

function addTransactionDOM(transaction) {
    const sign = transaction.amount < 0 ? '-' : '+';

    let itemClass;
    let icon = ''; // Optional specific icon
    let amountColorClass = '';

    if (transaction.type === 'income') {
        itemClass = 'income';
        amountColorClass = 'income';
    } else if (transaction.type === 'expense') {
        itemClass = 'expense';
        amountColorClass = 'expense';
    } else if (transaction.type === 'saving') {
        itemClass = 'saving'; // We'll style this to look distinct
        amountColorClass = 'expense'; // Still red because money leaves wallet
        icon = '<i class="fa-solid fa-piggy-bank" style="margin-right:5px; color:#c084fc;"></i> ';
    }

    const item = document.createElement('li');
    item.classList.add('transaction-item', itemClass);
    // Custom style for saving item border
    if (transaction.type === 'saving') {
        item.style.borderLeftColor = '#c084fc';
    }

    // Format Date Nicer: "Senin, 1 Jan - 14:00"
    const dateObj = new Date(transaction.date);
    const dateStr = formatDisplayDate(dateObj);

    item.innerHTML = `
        <div class="t-info">
            <h4>${icon}${transaction.text}</h4>
            <small>${dateStr}</small>
        </div>
        <div style="display:flex; align-items:center;">
            <span class="t-amount ${amountColorClass}">${sign}${formatRupiah(Math.abs(transaction.amount))}</span>
            <button class="delete-btn" onclick="removeTransaction(${transaction.id})">
                <i class="fa-solid fa-trash"></i>
            </button>
        </div>
    `;

    list.appendChild(item);
}

function updateValues() {
    const amounts = transactions.map(transaction => transaction.amount);
    const total = amounts.reduce((acc, item) => (acc += item), 0);

    const income = amounts.filter(item => item > 0).reduce((acc, item) => (acc += item), 0);
    // Expense includes both 'expense' and 'saving' types (negative values)
    const expense = (amounts.filter(item => item < 0).reduce((acc, item) => (acc += item), 0) * -1);

    balanceEl.innerText = formatRupiah(total);
    incomeEl.innerText = formatRupiah(income);
    expenseEl.innerText = formatRupiah(expense);
}

function removeTransaction(id) {
    if (confirm('Hapus transaksi ini?')) {
        const trans = transactions.find(t => t.id === id);

        // If it was a saving transaction, should we reduce the saving goal back?
        // Ideally yes, to keep consistency.
        if (trans && trans.type === 'saving' && trans.savingId) {
            const savingIndex = savings.findIndex(s => s.id === trans.savingId);
            if (savingIndex !== -1) {
                if (confirm('Batalkan juga nominal yang masuk ke target tabungan?')) {
                    savings[savingIndex].current -= Math.abs(trans.amount);
                    renderSavings();
                }
            }
        }

        transactions = transactions.filter(transaction => transaction.id !== id);
        updateDOM();
        updateLocalStorage();
    }
}

// --- SAVINGS Logic ---
function addSaving(e) {
    e.preventDefault();

    let color = '#38bdf8';
    for (const r of colorRadios) {
        if (r.checked) {
            color = r.value;
            break;
        }
    }

    const saving = {
        id: generateID(),
        title: savingText.value,
        target: +savingTarget.value,
        current: +savingCurrent.value,
        color: color
    };

    savings.push(saving);
    renderSavings();
    updateLocalStorage();
    populateSavingSelect(); // Update dropdown list

    // Reset
    savingText.value = '';
    savingTarget.value = '';
    savingCurrent.value = '';
    savingModal.style.display = 'none';
}

function renderSavings() {
    savingList.innerHTML = '';

    savings.forEach(goal => {
        const percent = Math.min(100, Math.round((goal.current / goal.target) * 100));
        const el = document.createElement('div');
        el.className = 'savings-item';
        el.innerHTML = `
            <div class="savings-item-header">
                <div class="savings-info" style="flex:1; margin-bottom:0;">
                    <span style="font-weight:600;">${goal.title}</span>
                </div>
                <button class="delete-btn-savings" onclick="removeSaving(${goal.id})">
                    <i class="fa-solid fa-times"></i>
                </button>
            </div>
            
            <div class="savings-info" style="margin-top:0.5rem;">
               <span style="font-size:0.8rem; color:#94a3b8;">${percent}% Terkumpul</span>
            </div>

            <div class="progress-bar-bg" style="margin: 5px 0;">
                <div class="progress-bar" style="width: ${percent}%; background-color: ${goal.color}"></div>
            </div>
            <div class="savings-info" style="margin-top:5px;">
                <small style="color:#94a3b8">${formatRupiah(goal.current)} / ${formatRupiah(goal.target)}</small>
            </div>
        `;
        savingList.appendChild(el);
    });
}

function removeSaving(id) {
    if (confirm('Hapus target tabungan ini?')) {
        savings = savings.filter(s => s.id !== id);
        renderSavings();
        updateLocalStorage();
        populateSavingSelect();
    }
}

// --- UTILS & HELPERS ---

function populateSavingSelect() {
    savingSelect.innerHTML = '<option value="">-- Pilih Target --</option>';
    savings.forEach(goal => {
        const option = document.createElement('option');
        option.value = goal.id;
        option.innerText = goal.title;
        savingSelect.appendChild(option);
    });
}

function toggleSavingSelect() {
    // Check if savings radio is selected
    const isSaving = document.getElementById('type-sav').checked;
    savingSelectContainer.style.display = isSaving ? 'block' : 'none';

    // Auto populate if empty
    if (isSaving) populateSavingSelect();
}


function generateID() { return Math.floor(Math.random() * 100000000); }
function formatRupiah(num) {
    return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(num);
}
function formatDisplayDate(dateObj) {
    const options = { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' };
    return dateObj.toLocaleDateString('id-ID', options);
}
function updateLocalStorage() {
    localStorage.setItem('transactions', JSON.stringify(transactions));
    localStorage.setItem('savings', JSON.stringify(savings));
}


// Event Listeners
addBtn.addEventListener('click', () => {
    const now = new Date();
    const local = new Date(now.getTime() - (now.getTimezoneOffset() * 60000)).toISOString().slice(0, 16);
    dateInput.value = local.split('T')[0];
    timeInput.value = now.toTimeString().slice(0, 5);

    // Default reset
    document.getElementById('type-inc').checked = true;
    toggleSavingSelect();

    modal.style.display = 'flex';
});

closeBtn.addEventListener('click', () => modal.style.display = 'none');
form.addEventListener('submit', addTransaction);

// Radio Button Change Events
// We attach event to all radios name='type'
radios.forEach(radio => {
    radio.addEventListener('change', toggleSavingSelect);
});


// Savings Events
addGoalBtn.addEventListener('click', () => savingModal.style.display = 'flex');
closeSavingModal.addEventListener('click', () => savingModal.style.display = 'none');
savingForm.addEventListener('submit', addSaving);

window.onclick = function (event) {
    if (event.target == modal) modal.style.display = 'none';
    if (event.target == savingModal) savingModal.style.display = 'none';
}

function init() {
    updateDOM();
    renderSavings();
    populateSavingSelect();
}

init();
