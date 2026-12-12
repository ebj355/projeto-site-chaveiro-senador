/** Página pública do orçamento aberto pelo QR Code. Só escreve texto (nunca HTML). */
(async function () {
    'use strict';
    const $ = (id) => document.getElementById(id);
    const reais = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
    const data = (v) => (v ? new Date(v.length === 10 ? v + 'T12:00:00' : v).toLocaleDateString('pt-BR') : '—');

    async function carregar() {
        const codigo = new URLSearchParams(location.search).get('c');
        if (codigo) {
            const r = await fetch('api/painel.php?acao=orcamento-publico&c=' + encodeURIComponent(codigo), { cache: 'no-store' });
            if (!r.ok) throw new Error('não encontrado');
            return (await r.json()).orcamento;
        }
        // sem servidor: os itens vêm dentro do próprio link
        const texto = atob(location.hash.slice(3).replace(/-/g, '+').replace(/_/g, '/'));
        return JSON.parse(new TextDecoder().decode(Uint8Array.from(texto, (c) => c.charCodeAt(0))));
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
        $('orcamento').hidden = false;
        $('estado').hidden = true;
    } catch (e) {
        $('estado').textContent = 'Orçamento não encontrado. Peça um novo link pelo (11) 4994-2568.';
    }
})();
