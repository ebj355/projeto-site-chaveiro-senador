// Busca de bairros atendidos: mostra os principais e deixa a pessoa filtrar ou ver todos.
(function () {
  var box = document.querySelector('.areas-busca');
  if (!box) return;
  var campo = box.querySelector('input'), botao = box.querySelector('button'), aviso = box.querySelector('[aria-live]');
  var lista = document.getElementById('lista-bairros'), itens = lista.children, todos = false;
  var destaque = ['Centro', 'Bairro Jardim', 'Campestre', 'Vila Assunção', 'Vila Bastos', 'Vila Pires', 'Casa Branca', 'Utinga', 'Vila Luzita', 'Parque das Nações', 'Jardim Bela Vista', 'Vila Guiomar'];
  function limpa(t) { return t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim(); }
  function mostra() {
    var q = limpa(campo.value), n = 0;
    for (var i = 0; i < itens.length; i++) {
      var ok = q ? limpa(itens[i].textContent).indexOf(q) > -1 : todos || destaque.indexOf(itens[i].textContent) > -1;
      itens[i].hidden = !ok;
      if (ok) n++;
    }
    lista.hidden = !n;
    aviso.textContent = q && !n ? 'Não achamos esse bairro na lista. Chame no WhatsApp.' : '';
    botao.textContent = todos ? 'Mostrar menos' : 'Ver todos os bairros';
    botao.setAttribute('aria-expanded', todos);
  }
  box.hidden = false;
  campo.addEventListener('input', mostra);
  botao.addEventListener('click', function () { todos = !todos; campo.value = ''; mostra(); });
  mostra();
})();
