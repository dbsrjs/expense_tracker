const TransactionsView = {
  currentFilter: 'all',

  render() {
    return `
      <div class="view-header">
        <div class="month-selector" id="tx-month-selector">
          <button class="month-btn" id="tx-prev-month">◀</button>
          <span class="month-label" id="tx-month-label"></span>
          <button class="month-btn" id="tx-next-month">▶</button>
        </div>
      </div>
      <div class="filter-bar">
        <button class="filter-btn active" data-filter="all">전체</button>
        <button class="filter-btn" data-filter="income">수입</button>
        <button class="filter-btn" data-filter="expense">지출</button>
      </div>
      <div id="transactions-list" class="transactions-list"></div>
      <button class="fab" id="add-transaction-btn">+</button>
    `;
  },

  async mount() {
    this.updateMonthLabel();
    this.bindEvents();
    await this.loadTransactions();
  },

  bindEvents() {
    document.getElementById('tx-prev-month').onclick = () => {
      App.currentMonth = Format.prevMonth(App.currentMonth);
      this.updateMonthLabel();
      this.loadTransactions();
    };
    document.getElementById('tx-next-month').onclick = () => {
      App.currentMonth = Format.nextMonth(App.currentMonth);
      this.updateMonthLabel();
      this.loadTransactions();
    };
    document.querySelectorAll('.filter-btn').forEach(btn => {
      btn.onclick = () => {
        document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        this.currentFilter = btn.dataset.filter;
        this.loadTransactions();
      };
    });
    document.getElementById('add-transaction-btn').onclick = () => this.openForm();
  },

  updateMonthLabel() {
    const label = document.getElementById('tx-month-label');
    if (label) label.textContent = Format.yearMonth(App.currentMonth);
  },

  async loadTransactions() {
    const container = document.getElementById('transactions-list');
    try {
      const params = { year_month: App.currentMonth, limit: 200 };
      if (this.currentFilter !== 'all') params.type = this.currentFilter;
      const result = await API.get('/api/transactions', params);
      const txs = result.transactions;

      if (txs.length === 0) {
        container.innerHTML = `
          <div class="empty-state">
            <div class="empty-icon">📝</div>
            <p>이번 달 내역이 없습니다</p>
            <p class="empty-sub">아래 + 버튼으로 첫 거래를 추가해보세요</p>
          </div>
        `;
        return;
      }

      // 날짜별 그룹
      const groups = {};
      txs.forEach(tx => {
        if (!groups[tx.date]) groups[tx.date] = [];
        groups[tx.date].push(tx);
      });

      let html = '';
      for (const [date, items] of Object.entries(groups)) {
        const dayTotal = items.reduce((sum, tx) => {
          return sum + (tx.type === 'income' ? tx.amount : -tx.amount);
        }, 0);
        html += `
          <div class="date-group">
            <div class="date-header">
              <span class="date-label">${Format.date(date)}</span>
              <span class="date-total ${dayTotal >= 0 ? 'positive' : 'negative'}">${Format.won(dayTotal)}</span>
            </div>
            ${items.map(tx => `
              <div class="transaction-item" data-id="${tx.id}">
                <div class="tx-left">
                  <span class="tx-icon">${tx.category_icon}</span>
                  <div class="tx-info">
                    <span class="tx-category">${tx.category_name}</span>
                    ${tx.memo ? `<span class="tx-memo">${tx.memo}</span>` : ''}
                  </div>
                </div>
                <div class="tx-right">
                  <span class="tx-amount ${tx.type}">${Format.wonSigned(tx.amount, tx.type)}</span>
                  <div class="tx-actions">
                    <button class="btn-icon edit-btn" data-id="${tx.id}" title="수정">✏️</button>
                    <button class="btn-icon delete-btn" data-id="${tx.id}" title="삭제">🗑️</button>
                  </div>
                </div>
              </div>
            `).join('')}
          </div>
        `;
      }
      container.innerHTML = html;

      // 수정/삭제 이벤트
      container.querySelectorAll('.edit-btn').forEach(btn => {
        btn.onclick = (e) => { e.stopPropagation(); this.openForm(btn.dataset.id); };
      });
      container.querySelectorAll('.delete-btn').forEach(btn => {
        btn.onclick = async (e) => {
          e.stopPropagation();
          if (await Modal.confirm('이 거래를 삭제하시겠습니까?')) {
            try {
              await API.delete(`/api/transactions/${btn.dataset.id}`);
              Toast.success('삭제되었습니다');
              this.loadTransactions();
            } catch (err) { Toast.error(err.message); }
          }
        };
      });
    } catch (err) {
      container.innerHTML = `<div class="empty-state"><p>데이터를 불러오지 못했습니다</p></div>`;
      Toast.error(err.message);
    }
  },

  async openForm(editId = null) {
    let editData = null;
    if (editId) {
      try { editData = await API.get(`/api/transactions/${editId}`); }
      catch (err) { Toast.error(err.message); return; }
    }

    const categories = await API.get('/api/categories');
    const currentType = editData ? editData.type : 'expense';

    const formHtml = `
      <div class="tx-form">
        <h2 class="form-title">${editData ? '거래 수정' : '거래 추가'}</h2>
        <div class="type-toggle">
          <button class="type-btn ${currentType === 'expense' ? 'active' : ''}" data-type="expense">지출</button>
          <button class="type-btn ${currentType === 'income' ? 'active' : ''}" data-type="income">수입</button>
        </div>
        <div class="form-group">
          <label>날짜</label>
          <input type="date" id="tx-date" value="${editData ? editData.date : Format.today()}" class="form-input">
        </div>
        <div class="form-group">
          <label>금액</label>
          <div class="amount-input-wrap">
            <span class="won-prefix">₩</span>
            <input type="text" id="tx-amount" class="form-input amount-input"
              placeholder="0" inputmode="numeric"
              value="${editData ? editData.amount.toLocaleString('ko-KR') : ''}">
          </div>
        </div>
        <div class="form-group">
          <label>카테고리</label>
          <div class="category-grid" id="category-grid"></div>
        </div>
        <div class="form-group">
          <label>메모</label>
          <input type="text" id="tx-memo" class="form-input" placeholder="메모 (선택)" value="${editData ? editData.memo : ''}">
        </div>
        <div class="form-actions">
          <button class="btn btn-secondary" id="form-cancel">취소</button>
          <button class="btn btn-primary" id="form-save">저장</button>
        </div>
      </div>
    `;

    Modal.open(formHtml);

    let selectedType = currentType;
    let selectedCategory = editData ? editData.category_id : null;

    const renderCategories = () => {
      const grid = document.getElementById('category-grid');
      const filtered = categories.filter(c => c.type === selectedType);
      grid.innerHTML = filtered.map(c => `
        <button class="category-btn ${c.id === selectedCategory ? 'selected' : ''}" data-id="${c.id}">
          <span class="cat-icon">${c.icon}</span>
          <span class="cat-name">${c.name}</span>
        </button>
      `).join('');
      grid.querySelectorAll('.category-btn').forEach(btn => {
        btn.onclick = () => {
          grid.querySelectorAll('.category-btn').forEach(b => b.classList.remove('selected'));
          btn.classList.add('selected');
          selectedCategory = parseInt(btn.dataset.id);
        };
      });
    };

    renderCategories();

    // 타입 토글
    document.querySelectorAll('.type-btn').forEach(btn => {
      btn.onclick = () => {
        document.querySelectorAll('.type-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        selectedType = btn.dataset.type;
        selectedCategory = null;
        renderCategories();
      };
    });

    // 금액 포맷팅
    const amountInput = document.getElementById('tx-amount');
    amountInput.addEventListener('input', () => {
      const pos = amountInput.selectionStart;
      const oldLen = amountInput.value.length;
      amountInput.value = Format.formatNumberInput(amountInput.value);
      const newLen = amountInput.value.length;
      amountInput.setSelectionRange(pos + (newLen - oldLen), pos + (newLen - oldLen));
    });

    document.getElementById('form-cancel').onclick = () => Modal.close();
    document.getElementById('form-save').onclick = async () => {
      const date = document.getElementById('tx-date').value;
      const amount = Format.parseWonInput(amountInput.value);
      const memo = document.getElementById('tx-memo').value;

      if (!amount) { Toast.warning('금액을 입력해주세요'); return; }
      if (!selectedCategory) { Toast.warning('카테고리를 선택해주세요'); return; }
      if (!date) { Toast.warning('날짜를 선택해주세요'); return; }

      try {
        const body = { type: selectedType, amount, category_id: selectedCategory, date, memo };
        if (editData) {
          await API.put(`/api/transactions/${editData.id}`, body);
          Toast.success('수정되었습니다');
        } else {
          await API.post('/api/transactions', body);
          Toast.success('저장되었습니다');
        }
        Modal.close();
        // 현재 뷰에 따라 적절히 새로고침
        if (App.currentView === TransactionsView) {
          this.loadTransactions();
        } else if (App.currentView === DashboardView) {
          DashboardView.loadData();
        }
      } catch (err) { Toast.error(err.message); }
    };
  }
};
