(() => {
  const stage = document.querySelector('#authCardStage');
  if (!stage) return;
  document.querySelectorAll('[data-flip-to]').forEach(link => link.addEventListener('click', event => {
    event.preventDefault();
    const signup = link.dataset.flipTo === 'signup';
    stage.classList.toggle('is-flipped', signup);
    const url = signup ? '/signup' : '/login';
    history.pushState({authMode: signup ? 'signup' : 'login'}, '', url);
    document.title = `${signup ? 'Create your workspace' : 'Secure sign in'} — THRYVEX`;
  }));
  window.addEventListener('popstate', () => stage.classList.toggle('is-flipped', location.pathname === '/signup'));
  document.querySelectorAll('[data-toggle-password]').forEach(button => button.addEventListener('click', () => {
    const input = document.getElementById(button.dataset.togglePassword);
    if (!input) return;
    input.type = input.type === 'password' ? 'text' : 'password';
    button.setAttribute('aria-label', input.type === 'password' ? 'Show password' : 'Hide password');
  }));
  const password = document.querySelector('#signupPassword');
  const track = document.querySelector('.strength-track');
  const label = document.querySelector('#strengthLabel b');
  if (password && track && label) password.addEventListener('input', () => {
    const value = password.value;
    let score = 0;
    if (value.length >= 12) score++;
    if (/[a-z]/.test(value) && /[A-Z]/.test(value)) score++;
    if (/\d/.test(value)) score++;
    if (/[^A-Za-z0-9]/.test(value)) score++;
    track.dataset.level = String(score);
    label.textContent = value.length ? ['WEAK','FAIR','GOOD','STRONG'][Math.max(0, score - 1)] : '—';
  });
})();
