const RecurringView = {
  render() {
    return `
      <div class="view-header">
        <h2 class="page-title">고정지출 관리</h2>
        <p class="page-desc">매월 반복되는 구독료, 회비 등을 등록하고 한 번에 적용하세요</p>
      </div>
      <div class="recurring-actions">
        <button class="btn btn-primary" id="apply-recurring">
          📥 이번 달 일괄 적용
        </button>
        <button class="btn btn-secondary" id="add-recurring">+ 고정지출 추가</button>
      </div>
      <div id="recurring-list" class="recurring-list"></div>
    `;
  },

  async mount() {
    document.getElementById('add-recurring').onclick = () => this.openForm();
    document.getElementById('apply-recurring').onclick = () => this.applyAll();
    await this.loadList();
  },

  async loadList() {
    const container = document.getElementById('recurring-list');
    try {
      const items = await API.get('/api/recurring');

      if (items.length === 0) {
        container.innerHTML = `
          <div class="empty-state">
            <div class="empty-icon">🔄</div>
            <p>등록된 고정지출이 없습니다</p>
            <p class="empty-sub">구독료, 보험료, 회비 등을 등록해보세요</p>
          </div>
        `;
        return;
      }

      const totalMonthly = items.filter(i => i.is_active).reduce((s, i) => s + i.amount, 0);

      let html = `
        <div class="recurring-summary">
          <span>매월 고정지출 합계</span>
          <span class="expense">${Format.won(totalMonthly)}</span>
        </div>
      `;

      html += items.map(item => `
        <div class="recurring-item ${item.is_active ? '' : 'inactive'}">
          <div class="recurring-left">
            <span class="tx-icon">${item.category_icon}</span>
            <div class="recurring-info">
              <span class="recurring-name">${item.name}</span>
              <span class="recurring-detail">${item.category_name} · 매월 ${item.billing_day}일</span>
              ${item.memo ? `<span class="recurring-memo">${item.memo}</span>` : ''}
            </div>
          </div>
          <div class="recurring-right">
            <span class="recurring-amount">${Format.won(item.amount)}</span>
            <div class="recurring-btns">
              <button class="btn-icon toggle-btn" data-id="${item.id}" data-active="${item.is_active}" title="${item.is_active ? '비활성화' : '활성화'}">
                ${item.is_active ? '✅' : '⬜'}
              </button>
              <button class="btn-icon edit-recurring" data-id="${item.id}" title="수정">✏️</button>
              <button class="btn-icon delete-recurring" data-id="${item.id}" title="삭제">🗑️</button>
            </div>
          </div>
        </div>
      `).join('');

      container.innerHTML = html;

      // 이벤트
      container.querySelectorAll('.edit-recurring').forEach(btn => {
        btn.onclick = () => this.openForm(btn.dataset.id);
      });
      container.querySelectorAll('.delete-recurring').forEach(btn => {
        btn.onclick = async () => {
          if (await Modal.confirm('이 고정지출을 삭제하시겠습니까?')) {
            try {
              await API.delete(`/api/recurring/${btn.dataset.id}`);
              Toast.success('삭제되었습니다');
              this.loadList();
            } catch (err) { Toast.error(err.message); }
          }
        };
      });
      container.querySelectorAll('.toggle-btn').forEach(btn => {
        btn.onclick = async () => {
          try {
            const isActive = btn.dataset.active === '1';
            await API.put(`/api/recurring/${btn.dataset.id}`, { is_active: !isActive });
            Toast.success(isActive ? '비활성화되었습니다' : '활성화되었습니다');
            this.loadList();
          } catch (err) { Toast.error(err.message); }
        };
      });
    } catch (err) {
      container.innerHTML = `<div class="empty-state"><p>데이터를 불러오지 못했습니다</p></div>`;
      Toast.error(err.message);
    }
  },

  async applyAll() {
    if (!await Modal.confirm(`${Format.yearMonth(App.currentMonth)}의 고정지출을 일괄 적용하시겠습니까?\n\n이미 적용된 항목은 건너뜁니다.`)) return;

    try {
      const result = await API.post('/api/recurring/apply', { year_month: App.currentMonth });
      if (result.applied === 0 && result.skipped > 0) {
        Toast.warning(`이미 모두 적용되었습니다 (${result.skipped}건 건너뜀)`);
      } else if (result.applied === 0) {
        Toast.warning('적용할 고정지출이 없습니다');
      } else {
        Toast.success(`${result.applied}건 적용 완료${result.skipped > 0 ? ` (${result.skipped}건 건너뜀)` : ''}`);
      }
    } catch (err) { Toast.error(err.message); }
  },

  async openForm(editId = null) {
    let editData = null;
    if (editId) {
      const items = await API.get('/api/recurring');
      editData = items.find(i => i.id === parseInt(editId));
      if (!editData) { Toast.error('항목을 찾을 수 없습니다'); return; }
    }

    const categories = await API.get('/api/categories', { type: 'expense' });

    Modal.open(`
      <div class="tx-form">
        <h2 class="form-title">${editData ? '고정지출 수정' : '고정지출 추가'}</h2>
        <div class="form-group">
          <label>이름</label>
          <input type="text" id="rec-name" class="form-input" placeholder="예: 넷플릭스, 헬스장"
            value="${editData ? editData.name : ''}">
        </div>
        <div class="form-group">
          <label>금액</label>
          <div class="amount-input-wrap">
            <span class="won-prefix">₩</span>
            <input type="text" id="rec-amount" class="form-input amount-input"
              placeholder="0" inputmode="numeric"
              value="${editData ? editData.amount.toLocaleString('ko-KR') : ''}">
          </div>
        </div>
        <div class="form-group">
          <label>결제일</label>
          <input type="number" id="rec-day" class="form-input" min="1" max="31"
            placeholder="매월 결제되는 날짜" value="${editData ? editData.billing_day : ''}">
        </div>
        <div class="form-group">
          <label>카테고리</label>
          <div class="category-grid" id="rec-category-grid">
            ${categories.map(c => `
              <button class="category-btn ${editData && editData.category_id === c.id ? 'selected' : ''}" data-id="${c.id}">
                <span class="cat-icon">${c.icon}</span>
                <span class="cat-name">${c.name}</span>
              </button>
            `).join('')}
          </div>
        </div>
        <div class="form-group">
          <label>메모</label>
          <input type="text" id="rec-memo" class="form-input" placeholder="메모 (선택)"
            value="${editData ? editData.memo : ''}">
        </div>
        <div class="form-actions">
          <button class="btn btn-secondary" id="rec-cancel">취소</button>
          <button class="btn btn-primary" id="rec-save">저장</button>
        </div>
      </div>
    `);

    let selectedCategory = editData ? editData.category_id : null;

    document.querySelectorAll('#rec-category-grid .category-btn').forEach(btn => {
      btn.onclick = () => {
        document.querySelectorAll('#rec-category-grid .category-btn').forEach(b => b.classList.remove('selected'));
        btn.classList.add('selected');
        selectedCategory = parseInt(btn.dataset.id);
      };
    });

    const amountInput = document.getElementById('rec-amount');
    amountInput.addEventListener('input', () => {
      amountInput.value = Format.formatNumberInput(amountInput.value);
    });

    document.getElementById('rec-cancel').onclick = () => Modal.close();
    document.getElementById('rec-save').onclick = async () => {
      const name = document.getElementById('rec-name').value.trim();
      const amount = Format.parseWonInput(amountInput.value);
      const billing_day = parseInt(document.getElementById('rec-day').value) || 1;
      const memo = document.getElementById('rec-memo').value;

      if (!name) { Toast.warning('이름을 입력해주세요'); return; }
      if (!amount) { Toast.warning('금액을 입력해주세요'); return; }
      if (!selectedCategory) { Toast.warning('카테고리를 선택해주세요'); return; }

      try {
        const body = { name, amount, category_id: selectedCategory, billing_day, memo };
        if (editData) {
          await API.put(`/api/recurring/${editData.id}`, body);
          Toast.success('수정되었습니다');
        } else {
          await API.post('/api/recurring', body);
          Toast.success('추가되었습니다');
        }
        Modal.close();
        this.loadList();
      } catch (err) { Toast.error(err.message); }
    };
  }
};
