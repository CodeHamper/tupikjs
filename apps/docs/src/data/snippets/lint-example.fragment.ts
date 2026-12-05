// «reported: any signed-in user reads any document|reportado: qualquer usuário logado lê qualquer documento»
.get('/:id', { access: 'authenticated', handler: (ctx) => db.select().from(docs).where(eq(docs.id, ctx.params.id)) })

// «fixed: the owner rule|corrigido: a regra de dono»
.get('/:id', { access: { owner: (ctx) => ownerOf(ctx.params.id) }, handler: (ctx) => loadDoc(ctx.params.id) })

// «fixed: the owner in the same filter|corrigido: o dono no mesmo filtro»
.get('/:id', {
  access: 'authenticated',
  handler: (ctx) =>
    db.select({ id: docs.id, title: docs.title }).from(docs)
      .where(and(eq(docs.id, ctx.params.id), eq(docs.ownerId, ctx.principal.id))),
})
