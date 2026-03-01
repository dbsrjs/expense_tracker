const Modal = {
  open(html) {
    const overlay = document.getElementById('modal-overlay');
    const content = document.getElementById('modal-content');
    content.innerHTML = html;
    overlay.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
  },

  close() {
    const overlay = document.getElementById('modal-overlay');
    overlay.classList.add('hidden');
    document.body.style.overflow = '';
  },

  confirm(message) {
    return new Promise((resolve) => {
      this.open(`
        <div class="modal-confirm">
          <p class="confirm-message">${message}</p>
          <div class="confirm-actions">
            <button class="btn btn-secondary" id="confirm-cancel">취소</button>
            <button class="btn btn-danger" id="confirm-ok">확인</button>
          </div>
        </div>
      `);
      document.getElementById('confirm-cancel').onclick = () => { this.close(); resolve(false); };
      document.getElementById('confirm-ok').onclick = () => { this.close(); resolve(true); };
    });
  }
};

// 모달 외부 클릭 시 닫기
document.getElementById('modal-overlay').addEventListener('click', (e) => {
  if (e.target === e.currentTarget) Modal.close();
});
