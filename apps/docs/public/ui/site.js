// Comportamentos só do site do Tupik UI: copiar código, copiar a página como Markdown e marcar o índice.
(() => {
  const pt = () => document.documentElement.dataset.lang === 'pt-BR';
  // Rótulo original guardado uma vez: cliques seguidos não gravam "Copiado" como original.
  const originals = new WeakMap();
  const timers = new WeakMap();
  // O botão tem nome acessível próprio ("Copy HTML code"), então a troca do texto não é lida: o resultado
  // vai para uma região de status única, anunciada pelo leitor de tela.
  let status;
  const announce = (text) => {
    if (!status) {
      status = document.createElement('span');
      status.className = 'visually-hidden';
      status.setAttribute('role', 'status');
      document.body.append(status);
    }
    status.textContent = '';
    requestAnimationFrame(() => {
      status.textContent = text;
    });
  };
  const flash = (btn, en, ptText) => {
    if (!originals.has(btn)) originals.set(btn, btn.innerHTML);
    clearTimeout(timers.get(btn));
    btn.dataset.copied = '';
    btn.textContent = pt() ? ptText : en;
    announce(btn.textContent);
    timers.set(
      btn,
      setTimeout(() => {
        btn.innerHTML = originals.get(btn);
        originals.delete(btn);
        delete btn.dataset.copied;
      }, 1600),
    );
  };

  document.addEventListener('click', async (e) => {
    const btn = e.target instanceof Element ? e.target.closest('[data-copy], [data-copy-md]') : null;
    if (!btn) return;
    // Botão de copiar do próprio @tupik/ui (data-copy="#seletor" ou data-copy-text, nos exemplos): quem copia e
    // troca o rótulo é o ui.js. Aqui só os botões do site, que têm data-copy vazio ou data-copy-md.
    if (!btn.hasAttribute('data-copy-md') && (btn.getAttribute('data-copy') || btn.hasAttribute('data-copy-text'))) return;
    try {
      if (btn.hasAttribute('data-copy-md')) {
        const url = (pt() && btn.getAttribute('data-copy-md-pt')) || btn.getAttribute('data-copy-md');
        const res = await fetch(url);
        await navigator.clipboard.writeText(await res.text());
        flash(btn, 'Markdown copied', 'Markdown copiado');
      } else {
        const code = btn.closest('.code-block')?.querySelector('code');
        if (code) await navigator.clipboard.writeText(code.textContent ?? '');
        flash(btn, 'Copied', 'Copiado');
      }
    } catch {
      flash(btn, 'Could not copy', 'Não deu para copiar');
    }
  });

  // Palco local de cada demonstração (Task 8): tema e marca só do .demo-stage vizinho, sem tocar
  // na página nem salvar escolha. O botão não usa data-theme-toggle de propósito: o handler global
  // do ui.js troca o tema do <html> inteiro. No exemplo em iframe (mesma origem), o palco é
  // reaplicado ao documento dele; cross-origin, vale só para a moldura.
  const stageOf = (el) => el?.closest('.demo')?.querySelector(':scope > .demo-stage') ?? null;
  const syncFrame = (stage) => {
    const frame = stage?.querySelector('iframe');
    if (!frame) return;
    try {
      const root = frame.contentDocument?.documentElement;
      if (root) {
        if (stage.dataset.theme) root.dataset.theme = stage.dataset.theme;
        if (stage.dataset.brand) root.dataset.brand = stage.dataset.brand;
      }
    } catch {
      // Documento do iframe inacessível: o palco segue valendo para o contêiner.
    }
  };
  // Rótulo das opções de marca: <option> não esconde o idioma não corrente (como o T faz), então
  // o texto vem de data-en/data-pt conforme pt(), na abertura e quando data-lang troca (EN|PT-BR).
  const syncBrandOptions = () => {
    for (const option of document.querySelectorAll('[data-stage-brand] option')) {
      if (option instanceof HTMLOptionElement) option.textContent = pt() ? (option.dataset.pt ?? '') : (option.dataset.en ?? '');
    }
  };
  syncBrandOptions();
  new MutationObserver(syncBrandOptions).observe(document.documentElement, { attributes: true, attributeFilter: ['data-lang'] });

  // Acento visível da marca do palco: copia o --tk-primary COMPUTADO do palco para a
  // moldura .demo (variável --tk-stage-primary), para que a barra e o filete do palco
  // mudem de cor mesmo quando a demo não tem nenhuma primitiva de marca.
  const syncStageAccent = (stage) => {
    const frame = stage?.closest('.demo');
    if (!frame || !stage) return;
    const primary = getComputedStyle(stage).getPropertyValue('--tk-primary').trim();
    if (primary) frame.style.setProperty('--tk-stage-primary', primary);
  };
  for (const stage of document.querySelectorAll('.demo-stage')) syncStageAccent(stage);

  document.addEventListener('click', (e) => {
    const btn = e.target instanceof Element ? e.target.closest('[data-stage-theme-toggle]') : null;
    if (!btn) return;
    const stage = stageOf(btn);
    if (!stage) return;
    const next = stage.dataset.theme === 'dark' ? 'light' : 'dark';
    stage.dataset.theme = next;
    btn.setAttribute('aria-pressed', String(next === 'dark'));
    btn.textContent = pt() ? (btn.dataset[`${next}Pt`] ?? '') : (btn.dataset[`${next}En`] ?? '');
    syncFrame(stage);
    syncStageAccent(stage);
  });
  document.addEventListener('change', (e) => {
    const select = e.target instanceof Element ? e.target.closest('[data-stage-brand]') : null;
    if (!(select instanceof HTMLSelectElement)) return;
    const stage = stageOf(select);
    if (!stage) return;
    stage.dataset.brand = select.value;
    syncFrame(stage);
    syncStageAccent(stage);
  });
  // "Ver de novo": as entradas rodam uma vez só, muitas vezes antes de a pessoa olhar. A prévia
  // inline volta ao HTML original (<template data-replay-source>) e o motion.js a prepara de novo;
  // o exemplo em iframe recarrega. Clicar na área da prévia também repete, menos em controles.
  const motionHandles = new WeakMap();
  const replay = (stage) => {
    const frame = stage.querySelector('iframe');
    if (frame) {
      frame.contentWindow?.location.reload();
      return;
    }
    const target = stage.querySelector('.demo-preview');
    const source = stage.querySelector('template[data-replay-source]');
    const motion = globalThis.TupikMotion;
    if (!target || !(source instanceof HTMLTemplateElement) || !motion) return;
    motionHandles.get(target)?.destroy();
    target.replaceChildren(source.content.cloneNode(true));
    motionHandles.set(target, motion.init(target));
  };
  document.addEventListener('click', (e) => {
    if (!(e.target instanceof Element)) return;
    const btn = e.target.closest('[data-stage-replay]');
    const stage = btn ? stageOf(btn) : e.target.closest('.demo-stage');
    if (!stage?.closest('.demo')?.querySelector('[data-stage-replay]')) return;
    if (!btn && e.target.closest('a, button, input, select, textarea, label, summary, [tabindex]')) return;
    replay(stage);
  });

  // O script do iframe de exemplo segue o tema global via `storage` e restauraria o tema da
  // página inteira, apagando o tema local do palco. Ao reaplicar o palco em todos os stages,
  // o tema do palco volta a valer dentro do frame.
  window.addEventListener('storage', (e) => {
    if (e.key !== null && e.key !== 'tupik-theme') return;
    for (const stage of document.querySelectorAll('.demo-stage')) syncFrame(stage);
  });
  document.addEventListener(
    'load',
    (e) => {
      if (e.target instanceof HTMLIFrameElement) {
        const stage = e.target.closest('.demo-stage');
        if (stage) syncFrame(stage);
      }
    },
    true,
  );

  // Iframes de exemplo: cada página de exemplo informa a própria altura (pages/ui/examples).
  window.addEventListener('message', (e) => {
    if (e.origin !== location.origin || !e.data || e.data.type !== 'tk-example-height') return;
    for (const frame of document.querySelectorAll('.demo-frame iframe')) {
      if (frame instanceof HTMLIFrameElement && frame.contentWindow === e.source) {
        frame.style.height = `${Math.max(120, Math.min(e.data.height, 2400))}px`;
      }
    }
  });

  // Índice "Nesta página": destaca a seção visível.
  const links = [...document.querySelectorAll('.doc-toc a')];
  if (links.length && 'IntersectionObserver' in window) {
    const map = new Map(links.map((a) => [a.getAttribute('href').slice(1), a]));
    const io = new IntersectionObserver(
      (entries) => {
        for (const en of entries) {
          if (!en.isIntersecting) continue;
          links.forEach((a) => a.removeAttribute('aria-current'));
          map.get(en.target.id)?.setAttribute('aria-current', 'true');
        }
      },
      { rootMargin: '-20% 0px -70% 0px' },
    );
    map.forEach((_, id) => {
      const el = document.getElementById(id);
      if (el) io.observe(el);
    });
  }
})();
