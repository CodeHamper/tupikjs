// «1. any GET sets the __Host-tupik_csrf cookie (readable by the page)|1. qualquer GET grava o cookie __Host-tupik_csrf (legível pela página)»
await fetch('/me', { credentials: 'include' });
const token = document.cookie.match(/__Host-tupik_csrf=([^;]+)/)?.[1] ?? '';

// «2. unsafe methods echo it in x-csrf-token|2. métodos inseguros repetem o valor em x-csrf-token»
await fetch('/auth/login', {
  method: 'POST',
  credentials: 'include',
  headers: { 'content-type': 'application/json', 'x-csrf-token': token },
  body: JSON.stringify({ email, password }),
});
