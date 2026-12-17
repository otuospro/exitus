(() => {
  const S = window.SITE || {};
  const reduzir = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const celular = matchMedia("(max-width: 760px)").matches;


  /* ── Rolagem que toca o vídeo ─────────────────────────────────────────── */
  const cine = document.querySelector(".cine");
  const canvas = cine && cine.querySelector(".cine-canvas");
  if (cine && canvas && S.frames && S.frames.total) {
    const ctx = canvas.getContext("2d");
    const total = S.frames.total;
    // Numero do quadro no video original: comeco e fim tocam 1 a cada 2 (ver fonte/vestido/abertura-giro.sh)
    const noVideo = (i) => (i < 8 ? i * 2 + 1 : i < 79 ? i + 8 : i < 105 ? 86 + (i - 78) * 0.44 : i < 157 ? i - 7 : 151 + (i - 157) * 2);
    const padrao = celular ? S.frames.mobile : S.frames.desktop;
    const src = (i) => padrao.replace("{n}", String(i + 1).padStart(4, "0"));
    const quadros = new Array(total);
    const caps = [...cine.querySelectorAll(".cap")];
    const indice = [...cine.querySelectorAll(".cap-indice span")];
    const numero = cine.querySelector(".cap-num");
    const barra = cine.querySelector(".cap-barra i");
    // Quando cada capítulo começa no filme (0 a 1): vestido, costura, véu, noiva
    const inicios = [0, 23, 46, 95].map((i) => i / (total - 1));
    let capAtual = 0;
    let alvo = 0, atual = 0, desenhado = -1;

    const carregar = (i) => {
      if (quadros[i]) return quadros[i];
      const img = new Image();
      img.decoding = "async";
      img.src = src(i);
      img.onload = () => { if (Math.round(atual) === i || desenhado === -1) desenhar(i, true); };
      return (quadros[i] = img);
    };

    // Carrega em passadas (1 a cada 8, depois 1 a cada 4…) para cobrir o filme inteiro cedo
    carregar(0);
    {
      const fila = [];
      for (const passo of [8, 4, 2, 1]) for (let i = 0; i < total; i += passo) if (!fila.includes(i)) fila.push(i);
      let k = 0;
      const lote = () => { for (let n = 0; n < 6 && k < fila.length; n++) carregar(fila[k++]); if (k < fila.length) setTimeout(lote, 40); };
      lote();
    }

    const pronto = (i) => quadros[i] && quadros[i].complete && quadros[i].naturalWidth;
    const maisProximo = (i) => {
      for (let d = 0; d < total; d++) {
        if (pronto(i - d)) return i - d;
        if (pronto(i + d)) return i + d;
      }
      return -1;
    };

    const ajustar = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(canvas.clientWidth * dpr);
      canvas.height = Math.round(canvas.clientHeight * dpr);
      desenhado = -1;
      desenhar(Math.round(atual), true);
    };

    function desenhar(i, forcar) {
      const j = maisProximo(i);
      if (j < 0 || (j === desenhado && !forcar)) return;
      const img = quadros[j], q = noVideo(j);
      const cw = canvas.width, ch = canvas.height;
      const emPe = cw / ch < 0.8;
      const topoPx = (emPe ? 62 : 46) * (cw / (canvas.clientWidth || cw)); // o vestido começa abaixo do menu
      // Em pé (celular): a cena ocupa a parte de cima e o texto fica embaixo, no escuro
      const alturaMin = emPe ? ch * 0.7 : ch - topoPx;
      const escala = Math.max(cw / img.naturalWidth, alturaMin / img.naturalHeight);
      const w = img.naturalWidth * escala, h = img.naturalHeight * escala;
      const y = topoPx;
      ctx.fillStyle = "#15110c";
      ctx.fillRect(0, 0, cw, ch);
      // No fim, em pé, a câmera acompanha o rosto da noiva, que olha para a esquerda
      const f = emPe ? Math.min(1, Math.max(0, (q - 96) / 45)) : 0;
      const x = Math.min(0, (cw - w) / 2 + f * f * (3 - 2 * f) * h * 0.1);
      // Tela larga: a noiva vira o rosto e a cena desliza para a direita, para o texto não cobrir o rosto.
      // O vão que abre à esquerda recebe a própria imagem espelhada, sem emenda.
      const g = emPe ? 0 : Math.min(1, Math.max(0, (q - 117) / 70)), dx = g * g * (3 - 2 * g) * w * 0.14;
      if (x + dx > 0) {
        ctx.save(); ctx.translate(x + dx, 0); ctx.scale(-1, 1);
        ctx.drawImage(img, -1, y, w, h); ctx.restore();
      }
      ctx.drawImage(img, x + dx, y, w, h);
      desenhado = j;
    }

    const progresso = () => {
      const r = cine.getBoundingClientRect();
      const curso = cine.offsetHeight - innerHeight;
      return Math.min(1, Math.max(0, -r.top / (curso || 1)));
    };

    const atualizarCapitulos = (p) => {
      let n = 0;
      inicios.forEach((v, i) => { if (p >= v) n = i; });
      if (n !== capAtual) {
        capAtual = n;
        caps.forEach((c, i) => c.classList.toggle("ativo", i === n));
        indice.forEach((c, i) => c.classList.toggle("ativo", i === n));
        numero.textContent = "0" + (n + 1);
        cine.classList.toggle("lado-dir", caps[n].classList.contains("cap--dir"));
      }
      barra.style.transform = `scaleX(${p.toFixed(4)})`;
      cine.classList.toggle("andou", p > 0.02);
    };

    const quadro = () => {
      alvo = progresso() * (total - 1);
      atual += (alvo - atual) * (reduzir ? 1 : 0.18); // suaviza: sensação de filme, não de slide
      if (Math.abs(alvo - atual) < 0.05) atual = alvo;
      desenhar(Math.round(atual));
      atualizarCapitulos(atual / (total - 1));
      requestAnimationFrame(quadro);
    };

    addEventListener("resize", ajustar);
    ajustar();
    // A rolagem é do próprio visitante: o vídeo acompanha mesmo com animações reduzidas
    requestAnimationFrame(quadro);
  }

  /* ── Parallax leve nas artes ──────────────────────────────────────────── */
  const artes = reduzir ? [] : [...document.querySelectorAll(".arte")];
  if (artes.length) {
    const mover = () => {
      for (const a of artes) {
        const r = a.parentElement.getBoundingClientRect();
        if (r.bottom < 0 || r.top > innerHeight) continue;
        const c = (r.top + r.height / 2 - innerHeight / 2) / innerHeight;
        a.style.transform = `translate3d(0, ${(c * -60).toFixed(1)}px, 0) scale(1.08)`;
      }
    };
    addEventListener("scroll", () => requestAnimationFrame(mover), { passive: true });
    mover();
  }

  /* ── Topo, revelar e ano ──────────────────────────────────────────────── */
  const topo = document.querySelector(".topo");
  const whats = document.querySelector(".whats");
  let formNaTela = false; // o botão flutuante se recolhe para não cobrir o "Enviar"
  const aoRolar = () => {
    topo && topo.classList.toggle("rolou", scrollY > 40);
    whats && whats.classList.toggle("visivel", scrollY > innerHeight * 0.6 && !formNaTela);
  };
  const formEl = document.querySelector(".form");
  if (formEl) new IntersectionObserver(([e]) => { formNaTela = e.isIntersecting; aoRolar(); }).observe(formEl);
  addEventListener("scroll", aoRolar, { passive: true });
  aoRolar();

  const io = new IntersectionObserver((es) => es.forEach((e) => {
    if (e.isIntersecting) { e.target.classList.add("visto"); io.unobserve(e.target); }
  }), { threshold: 0.18 });
  document.querySelectorAll(".revelar").forEach((el) => io.observe(el));
  document.querySelectorAll("[data-ano]").forEach((el) => (el.textContent = new Date().getFullYear()));

  /* ── Avaliações: carrossel contínuo + vídeo de flores só quando perto ── */
  const trilho = document.querySelector(".marquee-trilho");
  if (trilho) {
    [...trilho.children].forEach((c) => {
      const copia = c.cloneNode(true);
      copia.setAttribute("aria-hidden", "true");
      trilho.appendChild(copia);
    });
    const mq = trilho.parentElement;
    mq.addEventListener("touchstart", () => mq.classList.add("parado"), { passive: true });
    mq.addEventListener("touchend", () => setTimeout(() => mq.classList.remove("parado"), 2500), { passive: true });
  }
  const avVideo = document.querySelector(".aval-video");
  if (avVideo && celular && avVideo.dataset.posterCel) avVideo.poster = avVideo.dataset.posterCel;
  if (avVideo && "IntersectionObserver" in window) {
    new IntersectionObserver(([e]) => {
      if (e.isIntersecting) {
        if (!avVideo.src) { avVideo.src = celular ? avVideo.dataset.srcCel : avVideo.dataset.src; }
        const p = avVideo.play(); if (p && p.catch) p.catch(() => {});
      } else if (avVideo.src) avVideo.pause();
    }, { rootMargin: "300px 0px" }).observe(avVideo);
  }

  /* ── Números contando do zero quando aparecem na tela ─────────────────── */
  // O número final fica no HTML; só zera na hora de contar e sempre termina no valor certo.
  const contadores = document.querySelectorAll("[data-contar]");
  if (contadores.length && "IntersectionObserver" in window) {
    // Com <span class="num">, só o número muda e o sinal (ex.: "+") fica fixo com estilo próprio
    const escrever = (el, v) => {
      const num = el.querySelector(".num");
      if (num) num.textContent = v; else el.textContent = v + (el.dataset.sufixo || "");
    };
    const contar = (el) => {
      if (el.dataset.contado) return;
      el.dataset.contado = "1";
      const alvo = +el.dataset.contar, dur = 1800, t0 = Date.now();
      const passo = () => {
        const p = Math.min((Date.now() - t0) / dur, 1);
        escrever(el, Math.round(alvo * (1 - Math.pow(1 - p, 3))));
        if (p < 1) setTimeout(passo, 30);
      };
      passo();
    };
    const ioNum = new IntersectionObserver((es) => es.forEach((e) => {
      if (!e.isIntersecting) return;
      ioNum.unobserve(e.target);
      contar(e.target);
    }), { threshold: 0, rootMargin: "0px 0px -15% 0px" });
    contadores.forEach((el) => ioNum.observe(el));
  }

  /* ── Acervo por cor: cada cor abre o WhatsApp pedindo aqueles modelos ─── */
  document.querySelectorAll("[data-cor]").forEach((a) => {
    const num = String((S.whatsapp && S.whatsapp.numero) || "").replace(/\D/g, "");
    const txt = `Olá! Vi o site da Exitus e quero ver os vestidos na cor ${a.dataset.cor}.`;
    a.href = `https://wa.me/${num}?text=${encodeURIComponent(txt)}`;
  });
  document.querySelectorAll("[data-whats]").forEach((a) => {
    const num = String((S.whatsapp && S.whatsapp.numero) || "").replace(/\D/g, "");
    a.href = `https://wa.me/${num}?text=${encodeURIComponent(a.dataset.whats || S.whatsapp.mensagem || "")}`;
    a.target = "_blank"; a.rel = "noopener";
  });

  /* ── Vitrine por cor: as abas trocam as fotos ─────────────────────────── */
  const abas = [...document.querySelectorAll('.cores [role="tab"]')];
  const abrirAba = (aba, foco) => {
    abas.forEach((a) => {
      const ativa = a === aba;
      a.setAttribute("aria-selected", ativa);
      a.tabIndex = ativa ? 0 : -1;
      document.getElementById(a.getAttribute("aria-controls")).hidden = !ativa;
    });
    if (foco) aba.focus();
  };
  abas.forEach((a, i) => {
    a.tabIndex = a.getAttribute("aria-selected") === "true" ? 0 : -1;
    a.addEventListener("click", () => abrirAba(a));
    a.addEventListener("keydown", (e) => {
      const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
      if (d) { e.preventDefault(); abrirAba(abas[(i + d + abas.length) % abas.length], true); }
    });
  });

  /* ── WhatsApp ─────────────────────────────────────────────────────────── */
  if (whats && S.whatsapp) {
    const num = String(S.whatsapp.numero || "").replace(/\D/g, "");
    whats.href = `https://wa.me/${num}?text=${encodeURIComponent(S.whatsapp.mensagem || "")}`;
  }

  /* ── Formulário → e-mail ──────────────────────────────────────────────── */
  const form = document.querySelector(".form");
  if (form && S.contato) {
    const status = form.querySelector(".form-status");
    const botao = form.querySelector("button[type=submit]");
    const avisar = (txt, tipo) => { status.textContent = txt; status.className = `form-status campo--inteiro ${tipo || ""}`; };

    form.addEventListener("submit", async (ev) => {
      ev.preventDefault();
      if (form.elements._honey.value) return; // robô
      let valido = true;
      form.querySelectorAll("[required]").forEach((c) => {
        const ok = c.type === "email" ? /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.value) : c.value.trim().length > 1;
        c.closest(".campo").classList.toggle("erro", !ok);
        if (!ok) valido = false;
      });
      if (!valido) return avisar("Confira os campos destacados.", "falha");

      const dados = Object.fromEntries(new FormData(form));
      delete dados._honey;

      // Sem e-mail configurado: manda os dados pelo WhatsApp
      if (!S.contato.email && !S.contato.web3formsChave && S.whatsapp) {
        const num = String(S.whatsapp.numero || "").replace(/\D/g, "");
        const linhas = [
          `Olá! Vim pelo site da ${S.nome || ""}.`,
          `Nome: ${dados.nome}`,
          `WhatsApp: ${dados.telefone}`,
          dados.ocasiao ? `Ocasião: ${dados.ocasiao}` : "",
          dados.data ? `Data do evento: ${dados.data}` : "",
          dados.mensagem ? `Mensagem: ${dados.mensagem}` : "",
        ].filter(Boolean);
        window.open(`https://wa.me/${num}?text=${encodeURIComponent(linhas.join("\n"))}`, "_blank", "noopener");
        avisar("Abrimos o WhatsApp com seus dados. É só tocar em enviar.", "ok");
        return;
      }
      const assunto = S.contato.assunto || `Novo contato pelo site ${S.nome || ""}`;
      let url, corpo;
      if (S.contato.web3formsChave) {
        url = "https://api.web3forms.com/submit";
        corpo = { access_key: S.contato.web3formsChave, subject: assunto, from_name: S.nome, ...dados };
      } else {
        url = `https://formsubmit.co/ajax/${encodeURIComponent(S.contato.email)}`;
        corpo = { _subject: assunto, _template: "table", _captcha: "false", ...dados };
      }

      botao.disabled = true;
      avisar("Enviando…");
      try {
        const r = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify(corpo),
        });
        const j = await r.json().catch(() => ({}));
        if (!r.ok || j.success === false || j.success === "false") throw new Error(j.message || r.status);
        form.reset();
        avisar("Recebemos seu contato. Em breve falamos com você.", "ok");
      } catch (e) {
        console.warn("Falha no envio do formulário:", e);
        avisar("Não foi possível enviar agora. Chame a gente no WhatsApp.", "falha");
      } finally {
        botao.disabled = false;
      }
    });
  }
})();
