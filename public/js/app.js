const App = {
  currentMonth: Format.currentYearMonth(),

  views: {
    '/': DashboardView,
    '/dashboard': DashboardView,
    '/transactions': TransactionsView,
    '/statistics': StatisticsView,
    '/budget': BudgetView,
    '/recurring': RecurringView
  },

  currentView: null,

  init() {
    window.addEventListener('hashchange', () => this.route());
    this.route();
  },

  route() {
    const hash = window.location.hash.slice(1) || '/';
    const view = this.views[hash];
    if (!view) {
      window.location.hash = '#/';
      return;
    }

    // 이전 뷰 정리 (차트 등)
    if (this.currentView && this.currentView.destroyCharts) {
      this.currentView.destroyCharts();
    }

    this.currentView = view;

    // 네비게이션 활성화 표시
    const viewName = hash === '/' ? 'dashboard' : hash.slice(1);
    document.querySelectorAll('.nav-item, .bottom-nav-item').forEach(el => {
      el.classList.toggle('active', el.dataset.view === viewName);
    });

    // 뷰 렌더링
    const container = document.getElementById('view-container');
    container.innerHTML = view.render();
    view.mount();
  }
};

// 앱 시작
App.init();
