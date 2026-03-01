const DashboardView = {
  render() {
    return `
      <div class="view-header">
        <div class="month-selector" id="dash-month-selector">
          <button class="month-btn" id="dash-prev-month">◀</button>
          <span class="month-label" id="dash-month-label"></span>
          <button class="month-btn" id="dash-next-month">▶</button>
        </div>
      </div>
      <div id="budget-alerts"></div>
      <div class="summary-cards" id="summary-cards">
        <div class="summary-card income-card">
          <span class="card-label">수입</span>
          <span class="card-amount" id="total-income">₩0</span>
        </div>
        <div class="summary-card expense-card">
          <span class="card-label">지출</span>
          <span class="card-amount" id="total-expense">₩0</span>
        </div>
        <div class="summary-card balance-card">
          <span class="card-label">잔액</span>
          <span class="card-amount" id="total-balance">₩0</span>
        </div>
      </div>
      <div class="section">
        <div class="section-header">
          <h2 class="section-title">최근 거래</h2>
          <a href="#/transactions" class="section-link">전체보기 →</a>
        </div>
        <div id="recent-transactions"></div>
      </div>
      <div id="upcoming-section"></div>
      <button class="fab" id="dash-add-btn">+</button>
    `;
  },

  async mount() {
    this.updateMonthLabel();
    document.getElementById('dash-prev-month').onclick = () => {
      App.currentMonth = Format.prevMonth(App.currentMonth);
      this.updateMonthLabel();
      this.loadData();
    };
    document.getElementById('dash-next-month').onclick = () => {
      App.currentMonth = Format.nextMonth(App.currentMonth);
      this.updateMonthLabel();
      this.loadData();
    };
    document.getElementById('dash-add-btn').onclick = () => TransactionsView.openForm();
    await this.loadData();
  },

  updateMonthLabel() {
    const label = document.getElementById('dash-month-label');
    if (label) label.textContent = Format.yearMonth(App.currentMonth);
  },

  async loadData() {
    this.updateMonthLabel();
    await Promise.all([this.loadSummary(), this.loadAlerts(), this.loadRecent(), this.loadUpcoming()]);
  },

  async loadSummary() {
    try {
      const data = await API.get('/api/statistics/monthly-summary', { year_month: App.currentMonth });
      document.getElementById('total-income').textContent = Format.won(data.totalIncome);
      document.getElementById('total-expense').textContent = Format.won(data.totalExpense);

      const balanceEl = document.getElementById('total-balance');
      balanceEl.textContent = Format.won(data.balance);
      balanceEl.className = `card-amount ${data.balance >= 0 ? 'positive' : 'negative'}`;
    } catch (err) { console.error(err); }
  },

  async loadAlerts() {
    try {
      const data = await API.get('/api/statistics/budget-alerts', { year_month: App.currentMonth });
      const container = document.getElementById('budget-alerts');
      const alerts = [];

      if (data.totalAlert) {
        const level = data.totalAlert.percentage >= 100 ? 'danger' : 'warning';
        alerts.push(`<div class="alert alert-${level}">전체 예산의 ${data.totalAlert.percentage}%를 사용했습니다 (${Format.won(data.totalAlert.spent)} / ${Format.won(data.totalAlert.amount)})</div>`);
      }
      data.categoryAlerts.forEach(a => {
        const level = a.percentage >= 100 ? 'danger' : 'warning';
        alerts.push(`<div class="alert alert-${level}">${a.category_icon} ${a.category_name} 예산의 ${a.percentage}%를 사용했습니다</div>`);
      });

      container.innerHTML = alerts.join('');
    } catch (err) { /* 예산 없으면 무시 */ }
  },

  async loadRecent() {
    const container = document.getElementById('recent-transactions');
    try {
      const result = await API.get('/api/transactions', { year_month: App.currentMonth, limit: 10 });
      const txs = result.transactions;

      if (txs.length === 0) {
        container.innerHTML = `<div class="empty-state small"><p>이번 달 거래가 없습니다</p></div>`;
        return;
      }

      container.innerHTML = txs.map(tx => `
        <div class="transaction-item compact">
          <div class="tx-left">
            <span class="tx-icon">${tx.category_icon}</span>
            <div class="tx-info">
              <span class="tx-category">${tx.category_name}</span>
              <span class="tx-date-small">${Format.dateShort(tx.date)}</span>
            </div>
          </div>
          <span class="tx-amount ${tx.type}">${Format.wonSigned(tx.amount, tx.type)}</span>
        </div>
      `).join('');
    } catch (err) {
      container.innerHTML = `<div class="empty-state small"><p>불러오기 실패</p></div>`;
    }
  },

  async loadUpcoming() {
    const section = document.getElementById('upcoming-section');
    try {
      const items = await API.get('/api/recurring/upcoming', { year_month: App.currentMonth });
      if (items.length === 0) {
        section.innerHTML = '';
        return;
      }

      const totalUpcoming = items.reduce((s, i) => s + i.amount, 0);
      section.innerHTML = `
        <div class="section">
          <div class="section-header">
            <h2 class="section-title">결제 예정</h2>
            <a href="#/recurring" class="section-link">관리 →</a>
          </div>
          ${items.map(item => `
            <div class="transaction-item compact upcoming-item">
              <div class="tx-left">
                <span class="tx-icon">${item.category_icon}</span>
                <div class="tx-info">
                  <span class="tx-category">${item.name}</span>
                  <span class="tx-date-small">매월 ${item.billing_day}일 예정</span>
                </div>
              </div>
              <span class="tx-amount upcoming-amount">${Format.won(item.amount)}</span>
            </div>
          `).join('')}
          <div class="upcoming-total">
            <span>예정 합계</span>
            <span>${Format.won(totalUpcoming)}</span>
          </div>
        </div>
      `;
    } catch (err) { section.innerHTML = ''; }
  }
};
