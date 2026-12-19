// «reported: the client chooses the host|reportado: o cliente escolhe o host»
.post('/hooks/test', { handler: async (ctx) => (await fetch(ctx.body.url)).status })

// «fixed: the host is checked before the call|corrigido: o host é conferido antes da chamada»
.post('/hooks/test', {
  handler: async (ctx) => {
    const target = new URL(ctx.body.url);
    if (target.protocol !== 'https:' || !ALLOWED_HOSTS.has(target.hostname)) return ctx.status(400).json({ error: 'host' });
    return (await fetch(target, { redirect: 'error' })).status;
  },
})

// «reported: request data inside the SQL text and inside the HTML|reportado: dado da requisição dentro do SQL e dentro do HTML»
db.prepare(`SELECT id FROM docs WHERE title LIKE '%${ctx.query.q}%'`).all();
ctx.html(`<h1>${ctx.query.q}</h1>`);

// «fixed: a bound parameter and an escaped value|corrigido: parâmetro vinculado e valor escapado»
db.prepare('SELECT id FROM docs WHERE title LIKE ?').bind(`%${ctx.query.q}%`).all();
ctx.html(`<h1>${escapeHtml(ctx.query.q)}</h1>`);
