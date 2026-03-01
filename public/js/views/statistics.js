const StatisticsView = {
  charts: [],
  viewMode: 'monthly',

  render() {
    return `
      <div class="view-header">
        <div class="month-selector" id="stat-month-selector">
          <button class="month-btn" id="stat-prev">◀</button>
          <span class="month-label" id="stat-month-label"></span>
          <button class="month-btn" id="stat-next">▶</button>
        </div>
      </div>
      <div class="filter-bar">
        <button class="filter-btn active" data-mode="monthly">월별</button>
        <button class="filter-btn" data-mode="yearly">연간</button>
      </div>
      <div id="stat-content"></div>
    `;
  },

  async mount() {
    this.updateLabel();
    document.getElementById('stat-prev').onclick = () => {
      if (this.viewMode === 'monthly') {
        App.currentMonth = Format.prevMonth(App.currentMonth);
      } else {
        const y = parseInt(App.currentMonth.split('-')[0]) - 1;
        App.currentMonth = `${y}-${App.currentMonth.split('-')[1]}`;
      }
      this.updateLabel();
      this.loadData();
    };
    document.getElementById('stat-next').onclick = () => {
      if (this.viewMode === 'monthly') {
        App.currentMonth = Format.nextMonth(App.currentMonth);
      } else {
        const y = parseInt(App.currentMonth.split('-')[0]) + 1;
        App.currentMonth = `${y}-${App.currentMonth.split('-')[1]}`;
      }
      this.updateLabel();
      this.loadData();
    };
    document.querySelectorAll('.filter-bar .filter-btn').forEach(btn => {
      btn.onclick = () => {
        document.querySelectorAll('.filter-bar .filter-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        this.viewMode = btn.dataset.mode;
        this.updateLabel();
        this.loadData();
      };
    });
    await this.loadData();
  },

  updateLabel() {
    const label = document.getElementById('stat-month-label');
    if (!label) return;
    if (this.viewMode === 'monthly') {
      label.textContent = Format.yearMonth(App.currentMonth);
    } else {
      label.textContent = `${App.currentMonth.split('-')[0]}년`;
    }
  },

  destroyCharts() {
    this.charts.forEach(c => c.destroy());
    this.charts = [];
  },

  async loadData() {
    this.destroyCharts();
    const container = document.getElementById('stat-content');
    if (this.viewMode === 'monthly') {
      await this.loadMonthly(container);
    } else {
      await this.loadYearly(container);
    }
  },

  async loadMonthly(container) {
    container.innerHTML = `
      <div class="chart-section">
        <h3 class="chart-title">카테고리별 지출</h3>
        <div class="chart-wrap doughnut-wrap"><canvas id="category-chart"></canvas></div>
        <div id="category-ranking" class="ranking-list"></div>
      </div>
      <div class="chart-section">
        <h3 class="chart-title">일별 지출 추이</h3>
        <div class="chart-wrap"><canvas id="daily-chart"></canvas></div>
      </div>
    `;

    try {
      const [breakdown, daily] = await Promise.all([
        API.get('/api/statistics/category-breakdown', { year_month: App.currentMonth, type: 'expense' }),
        API.get('/api/statistics/daily-trend', { year_month: App.currentMonth })
      ]);

      this.renderDoughnut(breakdown);
      this.renderRanking(breakdown);
      this.renderDailyChart(daily);
    } catch (err) {
      container.innerHTML = `<div class="empty-state"><p>데이터를 불러오지 못했습니다</p></div>`;
    }
  },

  async loadYearly(container) {
    container.innerHTML = `
      <div class="chart-section">
        <h3 class="chart-title">월별 수입/지출 추이</h3>
        <div class="chart-wrap"><canvas id="monthly-chart"></canvas></div>
      </div>
    `;
    try {
      const year = App.currentMonth.split('-')[0];
      const data = await API.get('/api/statistics/monthly-trend', { year });
      this.renderMonthlyChart(data);
    } catch (err) {
      container.innerHTML = `<div class="empty-state"><p>데이터를 불러오지 못했습니다</p></div>`;
    }
  },

  COLORS: ['#4A90D9', '#F44336', '#4CAF50', '#FF9800', '#9C27B0', '#00BCD4', '#795548', '#607D8B', '#E91E63', '#3F51B5', '#CDDC39', '#FF5722'],

  renderDoughnut(data) {
    const ctx = document.getElementById('category-chart');
    if (!ctx || data.categories.length === 0) return;

    const chart = new Chart(ctx, {
      type: 'doughnut',
      data: {
        labels: data.categories.map(c => `${c.icon} ${c.name}`),
        datasets: [{
          data: data.categories.map(c => c.amount),
          backgroundColor: this.COLORS.slice(0, data.categories.length),
          borderWidth: 2,
          borderColor: '#fff'
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: (ctx) => {
                const cat = data.categories[ctx.dataIndex];
                return ` ${cat.name}: ${Format.won(cat.amount)} (${cat.percentage}%)`;
              }
            }
          }
        },
        cutout: '55%'
      }
    });
    this.charts.push(chart);
  },

  renderRanking(data) {
    const container = document.getElementById('category-ranking');
    if (!container) return;
    if (data.categories.length === 0) {
      container.innerHTML = '<div class="empty-state small"><p>지출 데이터가 없습니다</p></div>';
      return;
    }
    container.innerHTML = data.categories.map((c, i) => `
      <div class="ranking-item">
        <div class="ranking-left">
          <span class="ranking-num">${i + 1}</span>
          <span class="ranking-icon">${c.icon}</span>
          <span class="ranking-name">${c.name}</span>
        </div>
        <div class="ranking-right">
          <div class="ranking-bar-wrap">
            <div class="ranking-bar" style="width: ${c.percentage}%; background: ${this.COLORS[i % this.COLORS.length]}"></div>
          </div>
          <span class="ranking-amount">${Format.won(c.amount)}</span>
          <span class="ranking-pct">${c.percentage}%</span>
        </div>
      </div>
    `).join('');
  },

  renderDailyChart(days) {
    const ctx = document.getElementById('daily-chart');
    if (!ctx) return;

    const chart = new Chart(ctx, {
      type: 'line',
      data: {
        labels: days.map(d => `${d.day}일`),
        datasets: [{
          label: '지출',
          data: days.map(d => d.expense),
          borderColor: '#F44336',
          backgroundColor: 'rgba(244, 67, 54, 0.1)',
          fill: true,
          tension: 0.3,
          pointRadius: 2
        }, {
          label: '수입',
          data: days.map(d => d.income),
          borderColor: '#4A90D9',
          backgroundColor: 'rgba(74, 144, 217, 0.1)',
          fill: true,
          tension: 0.3,
          pointRadius: 2
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          y: {
            beginAtZero: true,
            ticks: { callback: v => v >= 10000 ? `${Math.round(v / 10000)}만` : v.toLocaleString() }
          }
        },
        plugins: {
          tooltip: {
            callbacks: { label: ctx => ` ${ctx.dataset.label}: ${Format.won(ctx.raw)}` }
          }
        }
      }
    });
    this.charts.push(chart);
  },

  renderMonthlyChart(months) {
    const ctx = document.getElementById('monthly-chart');
    if (!ctx) return;

    const chart = new Chart(ctx, {
      type: 'bar',
      data: {
        labels: months.map(m => `${parseInt(m.month.split('-')[1])}월`),
        datasets: [{
          label: '지출',
          data: months.map(m => m.expense),
          backgroundColor: 'rgba(244, 67, 54, 0.7)',
          borderRadius: 4
        }, {
          label: '수입',
          data: months.map(m => m.income),
          backgroundColor: 'rgba(74, 144, 217, 0.7)',
          borderRadius: 4
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          y: {
            beginAtZero: true,
            ticks: { callback: v => v >= 10000 ? `${Math.round(v / 10000)}만` : v.toLocaleString() }
          }
        },
        plugins: {
          tooltip: {
            callbacks: { label: ctx => ` ${ctx.dataset.label}: ${Format.won(ctx.raw)}` }
          }
        }
      }
    });
    this.charts.push(chart);
  }
};
