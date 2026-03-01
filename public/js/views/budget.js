const BudgetView = {
  render() {
    return `
      <div class="view-header">
        <div class="month-selector" id="bud-month-selector">
          <button class="month-btn" id="bud-prev">◀</button>
          <span class="month-label" id="bud-month-label"></span>
          <button class="month-btn" id="bud-next">▶</button>
        </div>
      </div>
      <div id="budget-content"></div>
    `;
  },

  async mount() {
    this.updateLabel();
    document.getElementById('bud-prev').onclick = () => {
      App.currentMonth = Format.prevMonth(App.currentMonth);
      this.updateLabel();
      this.loadData();
    };
    document.getElementById('bud-next').onclick = () => {
      App.currentMonth = Format.nextMonth(App.currentMonth);
      this.updateLabel();
      this.loadData();
    };
    await this.loadData();
  },

  updateLabel() {
    const label = document.getElementById('bud-month-label');
    if (label) label.textContent = Format.yearMonth(App.currentMonth);
  },

  async loadData() {
    this.updateLabel();
    const container = document.getElementById('budget-content');
    try {
      const data = await API.get('/api/budgets', { year_month: App.currentMonth });
      const summary = await API.get('/api/statistics/monthly-summary', { year_month: App.currentMonth });
      this.renderContent(container, data, summary);
    } catch (err) {
      container.innerHTML = `<div class="empty-state"><p>데이터를 불러오지 못했습니다</p></div>`;
    }
  },

  renderContent(container, data, summary) {
    const totalBudget = data.totalBudget;
    const daysLeft = Format.daysRemaining(App.currentMonth);

    let totalHtml;
    if (totalBudget) {
      const pctClass = totalBudget.percentage >= 100 ? 'over' : totalBudget.percentage >= 80 ? 'warning' : 'safe';
      totalHtml = `
        <div class="budget-total-card">
          <div class="budget-total-header">
            <h3>전체 월 예산</h3>
            <button class="btn-icon" id="edit-total-budget" title="수정">✏️</button>
          </div>
          <div class="budget-progress-circle ${pctClass}">
            <svg viewBox="0 0 120 120">
              <circle cx="60" cy="60" r="52" fill="none" stroke="#eee" stroke-width="10"/>
              <circle cx="60" cy="60" r="52" fill="none" stroke="currentColor" stroke-width="10"
                stroke-dasharray="${Math.min(totalBudget.percentage, 100) * 3.267} 326.7"
                stroke-linecap="round" transform="rotate(-90 60 60)"/>
            </svg>
            <div class="progress-text">
              <span class="progress-pct">${Math.round(totalBudget.percentage)}%</span>
            </div>
          </div>
          <div class="budget-total-info">
            <div class="budget-info-row">
              <span>예산</span><span>${Format.won(totalBudget.amount)}</span>
            </div>
            <div class="budget-info-row">
              <span>사용</span><span class="expense">${Format.won(totalBudget.spent)}</span>
            </div>
            <div class="budget-info-row">
              <span>남은 금액</span><span class="${totalBudget.remaining >= 0 ? 'positive' : 'negative'}">${Format.won(totalBudget.remaining)}</span>
            </div>
            ${daysLeft > 0 ? `<div class="budget-info-row"><span>남은 일수</span><span>${daysLeft}일</span></div>` : ''}
          </div>
        </div>
      `;
    } else {
      totalHtml = `
        <div class="budget-total-card empty">
          <p>전체 월 예산이 설정되지 않았습니다</p>
          <button class="btn btn-primary" id="set-total-budget">예산 설정하기</button>
        </div>
      `;
    }

    // 카테고리별 예산
    const catHtml = data.categoryBudgets.length > 0 ? data.categoryBudgets.map(b => {
      const pctClass = b.percentage >= 100 ? 'over' : b.percentage >= 80 ? 'warning' : 'safe';
      return `
        <div class="budget-cat-item">
          <div class="budget-cat-header">
            <span>${b.category_icon} ${b.category_name}</span>
            <button class="btn-icon delete-budget" data-id="${b.id}" title="삭제">✕</button>
          </div>
          <div class="budget-bar-wrap">
            <div class="budget-bar ${pctClass}" style="width: ${Math.min(b.percentage, 100)}%"></div>
          </div>
          <div class="budget-cat-info">
            <span>${Format.won(b.spent)} / ${Format.won(b.amount)}</span>
            <span class="${pctClass}">${b.percentage}%</span>
          </div>
        </div>
      `;
    }).join('') : '<div class="empty-state small"><p>카테고리별 예산이 없습니다</p></div>';

    container.innerHTML = `
      ${totalHtml}
      <div class="section">
        <div class="section-header">
          <h3 class="section-title">카테고리별 예산</h3>
          <button class="btn btn-small btn-primary" id="add-cat-budget">+ 추가</button>
        </div>
        <div class="budget-cat-list">${catHtml}</div>
      </div>
    `;

    // 이벤트
    const editBtn = document.getElementById('edit-total-budget');
    const setBtn = document.getElementById('set-total-budget');
    if (editBtn) editBtn.onclick = () => this.openTotalBudgetForm(totalBudget ? totalBudget.amount : 0);
    if (setBtn) setBtn.onclick = () => this.openTotalBudgetForm(0);

    document.getElementById('add-cat-budget').onclick = () => this.openCatBudgetForm(data.categoryBudgets);

    container.querySelectorAll('.delete-budget').forEach(btn => {
      btn.onclick = async () => {
        if (await Modal.confirm('이 예산을 삭제하시겠습니까?')) {
          try {
            await API.delete(`/api/budgets/${btn.dataset.id}`);
            Toast.success('삭제되었습니다');
            this.loadData();
          } catch (err) { Toast.error(err.message); }
        }
      };
    });
  },

  openTotalBudgetForm(currentAmount) {
    Modal.open(`
      <div class="tx-form">
        <h2 class="form-title">전체 월 예산 설정</h2>
        <div class="form-group">
          <label>예산 금액</label>
          <div class="amount-input-wrap">
            <span class="won-prefix">₩</span>
            <input type="text" id="budget-amount" class="form-input amount-input"
              placeholder="0" inputmode="numeric"
              value="${currentAmount ? currentAmount.toLocaleString('ko-KR') : ''}">
          </div>
        </div>
        <div class="form-actions">
          <button class="btn btn-secondary" id="budget-cancel">취소</button>
          <button class="btn btn-primary" id="budget-save">저장</button>
        </div>
      </div>
    `);

    const input = document.getElementById('budget-amount');
    input.addEventListener('input', () => {
      input.value = Format.formatNumberInput(input.value);
    });
    input.focus();

    document.getElementById('budget-cancel').onclick = () => Modal.close();
    document.getElementById('budget-save').onclick = async () => {
      const amount = Format.parseWonInput(input.value);
      if (!amount) { Toast.warning('금액을 입력해주세요'); return; }
      try {
        await API.post('/api/budgets', { category_id: null, year_month: App.currentMonth, amount });
        Toast.success('예산이 설정되었습니다');
        Modal.close();
        this.loadData();
      } catch (err) { Toast.error(err.message); }
    };
  },

  async openCatBudgetForm(existingBudgets) {
    const categories = await API.get('/api/categories', { type: 'expense' });
    const existingIds = existingBudgets.map(b => b.category_id);
    const available = categories.filter(c => !existingIds.includes(c.id));

    if (available.length === 0) {
      Toast.warning('모든 카테고리에 예산이 설정되어 있습니다');
      return;
    }

    Modal.open(`
      <div class="tx-form">
        <h2 class="form-title">카테고리 예산 추가</h2>
        <div class="form-group">
          <label>카테고리</label>
          <div class="category-grid" id="budget-cat-grid">
            ${available.map(c => `
              <button class="category-btn" data-id="${c.id}">
                <span class="cat-icon">${c.icon}</span>
                <span class="cat-name">${c.name}</span>
              </button>
            `).join('')}
          </div>
        </div>
        <div class="form-group">
          <label>예산 금액</label>
          <div class="amount-input-wrap">
            <span class="won-prefix">₩</span>
            <input type="text" id="cat-budget-amount" class="form-input amount-input"
              placeholder="0" inputmode="numeric">
          </div>
        </div>
        <div class="form-actions">
          <button class="btn btn-secondary" id="cat-budget-cancel">취소</button>
          <button class="btn btn-primary" id="cat-budget-save">저장</button>
        </div>
      </div>
    `);

    let selectedCat = null;
    document.querySelectorAll('#budget-cat-grid .category-btn').forEach(btn => {
      btn.onclick = () => {
        document.querySelectorAll('#budget-cat-grid .category-btn').forEach(b => b.classList.remove('selected'));
        btn.classList.add('selected');
        selectedCat = parseInt(btn.dataset.id);
      };
    });

    const input = document.getElementById('cat-budget-amount');
    input.addEventListener('input', () => {
      input.value = Format.formatNumberInput(input.value);
    });

    document.getElementById('cat-budget-cancel').onclick = () => Modal.close();
    document.getElementById('cat-budget-save').onclick = async () => {
      if (!selectedCat) { Toast.warning('카테고리를 선택해주세요'); return; }
      const amount = Format.parseWonInput(input.value);
      if (!amount) { Toast.warning('금액을 입력해주세요'); return; }
      try {
        await API.post('/api/budgets', { category_id: selectedCat, year_month: App.currentMonth, amount });
        Toast.success('예산이 추가되었습니다');
        Modal.close();
        this.loadData();
      } catch (err) { Toast.error(err.message); }
    };
  }
};
