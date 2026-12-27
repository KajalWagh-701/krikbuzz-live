let mode = 'login';
const $ = id => document.getElementById(id);

if (localStorage.getItem('token')) {
  window.location.replace('/');
}

function setMode(nextMode) {
  mode = nextMode;
  document.querySelectorAll('.auth-tab').forEach(tab => tab.classList.toggle('active', tab.dataset.mode === mode));
  const signup = mode === 'signup';
  $('nameField').hidden = !signup;
  $('name').required = signup;
  $('password').autocomplete = signup ? 'new-password' : 'current-password';
  $('authEyebrow').textContent = signup ? 'Join the crowd' : 'Welcome back';
  $('authTitle').textContent = signup ? 'Create your account' : 'Sign in to Krikbuzz';
  $('authSubmit').textContent = signup ? 'Create account' : 'Log in';
  $('switchCopy').textContent = signup ? 'Already have an account?' : 'New to Krikbuzz?';
  $('switchMode').textContent = signup ? 'Log in' : 'Create an account';
  $('authError').textContent = '';
}

document.querySelectorAll('.auth-tab').forEach(tab => tab.addEventListener('click', () => setMode(tab.dataset.mode)));
$('switchMode').addEventListener('click', () => setMode(mode === 'login' ? 'signup' : 'login'));
$('showPassword').addEventListener('click', () => {
  const input = $('password');
  input.type = input.type === 'password' ? 'text' : 'password';
  $('showPassword').textContent = input.type === 'password' ? 'Show' : 'Hide';
});

$('authForm').addEventListener('submit', async event => {
  event.preventDefault();
  const form = event.currentTarget;
  const data = Object.fromEntries(new FormData(form));
  $('authError').textContent = '';
  $('authSubmit').disabled = true;
  try {
    const response = await fetch(`/api/auth/${mode}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'Authentication failed');
    localStorage.setItem('token', result.token);
    window.location.replace('/');
  } catch (error) {
    $('authError').textContent = error.message;
  } finally {
    $('authSubmit').disabled = false;
  }
});
