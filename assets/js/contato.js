/* Soluções A & B · Dados de contato (o único lugar para editar)
 * whatsapp: número com DDD, só dígitos (ex.: 11912345678). Vazio = botões de WhatsApp escondidos.
 * email: e-mail de atendimento. responsavel: nome ou razão social que responde pelos dados (LGPD).
 */
(function () {
  window.FT = window.FT || {};
  const CONTATO = {
    whatsapp: '16992051993',
    email: '', // vazio = some do site inteiro. Colocar aqui o e-mail do André quando tiver
    responsavel: 'Gabriel Antônio Martins',
    documento: '', // CPF ou CNPJ, se quiser mostrar na política de privacidade
    mensagem: 'Olá! Vi o site da Soluções A & B e quero saber mais.'
  };

  const digitos = String(CONTATO.whatsapp).replace(/\D/g, '');
  const numero = digitos ? (digitos.length <= 11 ? '55' + digitos : digitos) : '';
  const linkWhats = (msg = CONTATO.mensagem) => numero ? 'https://wa.me/' + numero + '?text=' + encodeURIComponent(msg) : null;
  const foneTxt = () => {
    const d = digitos.length > 11 ? digitos.slice(2) : digitos;
    return d.length === 11 ? `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}` : d.length === 10 ? `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}` : d;
  };

  /* Preenche a página: [data-whats] vira link do WhatsApp (some se não houver número),
     [data-contato="email|responsavel|documento|fone"] recebe o texto, [data-se-contato="x"] some se x estiver vazio ("algum" = some se não houver WhatsApp nem e-mail) */
  function aplicar(root = document) {
    root.querySelectorAll('[data-whats]').forEach(a => {
      const url = linkWhats(a.dataset.whats || undefined);
      if (url) { a.href = url; a.target = '_blank'; a.rel = 'noopener'; a.hidden = false; } else a.hidden = true;
    });
    const valores = { email: CONTATO.email, responsavel: CONTATO.responsavel, documento: CONTATO.documento, fone: foneTxt() };
    root.querySelectorAll('[data-contato]').forEach(el => {
      const v = valores[el.dataset.contato];
      if (el.tagName === 'A' && el.dataset.contato === 'email') { if (v) el.href = 'mailto:' + v; }
      if (v) { el.textContent = v; el.classList.remove('pendente'); }
    });
    root.querySelectorAll('[data-contato-mail]').forEach(a => { if (CONTATO.email) a.href = 'mailto:' + CONTATO.email + '?subject=' + encodeURIComponent('Soluções A & B'); });
    root.querySelectorAll('[data-se-contato]').forEach(el => {
      const k = el.dataset.seContato;
      el.hidden = !(k === 'whatsapp' ? numero : k === 'algum' ? (numero || CONTATO.email) : valores[k]);
    });
  }

  FT.contato = { CONTATO, linkWhats, aplicar, temWhats: !!numero };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => aplicar());
  else aplicar();
})();
