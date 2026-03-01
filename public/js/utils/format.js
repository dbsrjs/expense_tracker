const Format = {
  won(amount) {
    if (amount === 0) return '₩0';
    const abs = Math.abs(amount);
    const formatted = abs.toLocaleString('ko-KR');
    return amount < 0 ? `-₩${formatted}` : `₩${formatted}`;
  },

  wonSigned(amount, type) {
    const abs = Math.abs(amount);
    const formatted = abs.toLocaleString('ko-KR');
    if (type === 'income') return `+₩${formatted}`;
    return `-₩${formatted}`;
  },

  date(dateStr) {
    const d = new Date(dateStr + 'T00:00:00');
    const days = ['일', '월', '화', '수', '목', '금', '토'];
    return `${d.getMonth() + 1}월 ${d.getDate()}일 (${days[d.getDay()]})`;
  },

  dateShort(dateStr) {
    const d = new Date(dateStr + 'T00:00:00');
    return `${d.getMonth() + 1}/${d.getDate()}`;
  },

  yearMonth(ym) {
    const [y, m] = ym.split('-');
    return `${y}년 ${parseInt(m)}월`;
  },

  today() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  },

  currentYearMonth() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  },

  prevMonth(ym) {
    const [y, m] = ym.split('-').map(Number);
    if (m === 1) return `${y - 1}-12`;
    return `${y}-${String(m - 1).padStart(2, '0')}`;
  },

  nextMonth(ym) {
    const [y, m] = ym.split('-').map(Number);
    if (m === 12) return `${y + 1}-01`;
    return `${y}-${String(m + 1).padStart(2, '0')}`;
  },

  daysRemaining(ym) {
    const [y, m] = ym.split('-').map(Number);
    const lastDay = new Date(y, m, 0).getDate();
    const today = new Date();
    if (today.getFullYear() === y && today.getMonth() + 1 === m) {
      return lastDay - today.getDate();
    }
    return 0;
  },

  parseWonInput(str) {
    return parseInt(str.replace(/[^\d]/g, '')) || 0;
  },

  formatNumberInput(value) {
    const num = parseInt(value.replace(/[^\d]/g, ''));
    if (isNaN(num) || num === 0) return '';
    return num.toLocaleString('ko-KR');
  }
};
