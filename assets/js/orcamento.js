// Página pública do orçamento: lê o código do endereço (?c=), busca o orçamento no servidor e mostra itens, total e validade.
// Todo texto entra pela propriedade textContent, nunca como HTML.
(async function () {
    'use strict';
    const $ = (id) => document.getElementById(id);
    const reais = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
    const data = (v) => (v ? new Date(v.length === 10 ? v + 'T12:00:00' : v).toLocaleDateString('pt-BR') : '—');

    // Busca o orçamento pelo código; erro 410 significa orçamento vencido.
    async function carregar() {
        const codigo = new URLSearchParams(location.search).get('c');
        if (!codigo) throw new Error('código ausente');
        const r = await fetch('api/painel.php?acao=orcamento-publico&c=' + encodeURIComponent(codigo), { cache: 'no-store' });
        if (!r.ok) throw new Error(r.status === 410 ? 'venceu' : (r.status === 404 ? 'não encontrado' : 'falha'));
        return (await r.json()).orcamento;
    }

    try {
        const o = await carregar();
        $('titulo').textContent = 'Orçamento nº ' + Number(o.numero);
        const vencido = o.validade && new Date(o.validade + 'T23:59:59') < new Date();
        $('datas').textContent = `Emitido em ${data(o.criadoEm)} · válido até ${data(o.validade)}${vencido ? ' (vencido)' : ''}`;
        for (const item of o.itens) {
            const li = document.createElement('li');
            const nome = document.createElement('span');
            nome.textContent = String(item.descricao);
            const info = document.createElement('small');
            info.textContent = [item.categoria, `${Number(item.qtd)} × ${reais.format(Number(item.valor))}`].filter(Boolean).join(' · ');
            nome.appendChild(info);
            const sub = document.createElement('b');
            sub.textContent = reais.format(Number(item.qtd) * Number(item.valor));
            li.append(nome, sub);
            $('itens').appendChild(li);
        }
        $('total').textContent = 'Total: ' + reais.format(Number(o.total));
        $('obs').textContent = o.observacoes || '';
        $('whats').setAttribute('data-t', encodeURIComponent('Olá! Quero falar sobre o orçamento nº ' + Number(o.numero) + '.'));
        $('orcamento').hidden = false;
        $('estado').hidden = true;
    } catch (e) {
        const motivos = { 'venceu': 'Este orçamento venceu.', 'não encontrado': 'Orçamento não encontrado.', 'código ausente': 'Orçamento não encontrado.' };
        $('estado').textContent = motivos[e.message] ? motivos[e.message] + ' Peça um novo link ao Chaveiro e Carimbos Senador.' : 'Não foi possível abrir o orçamento agora. Tente de novo em alguns instantes.';
    }
})();
