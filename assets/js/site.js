/* ---- SITE.JS - COMPORTAMENTO DAS PÁGINAS PÚBLICAS DO CHAVEIRO SENADOR ---- */
(function () {
    'use strict';

    /* ---- NOTIFICAÇÃO ---- */
    var Notificacao = {

        mostrar: function (mensagem, tipo) {
            var anterior = document.querySelector('.notification');
            if (anterior) anterior.remove();

            var caixa = document.createElement('div');
            caixa.className = 'notification notification-' + (tipo || 'info');
            caixa.setAttribute('role', 'status');

            var conteudo = document.createElement('div');
            conteudo.className = 'notification-content';

            var texto = document.createElement('span');
            texto.className = 'notification-message';
            texto.textContent = mensagem;

            var fechar = document.createElement('button');
            fechar.className = 'notification-close';
            fechar.type = 'button';
            fechar.setAttribute('aria-label', 'Fechar aviso');
            fechar.textContent = '×';
            fechar.addEventListener('click', function () { caixa.remove(); });

            conteudo.appendChild(texto);
            conteudo.appendChild(fechar);
            caixa.appendChild(conteudo);
            document.body.appendChild(caixa);

            setTimeout(function () { if (caixa.parentNode) caixa.remove(); }, 5000);
        }
    };

    var MapaSobDemanda = {
        iniciar: function () {
            var botao = document.querySelector('[data-carregar-mapa]');
            var mapa = document.getElementById('mapa-direto');
            if (!botao || !mapa) return;

            botao.addEventListener('click', function () {
                var origem = mapa.getAttribute('data-src');
                if (!origem) {
                    console.error('O mapa não pode ser carregado: falta o endereço do iframe.');
                    return;
                }
                mapa.src = origem;
                mapa.hidden = false;
                botao.remove();
            });
        }
    };

    /* ---- MENU MOBILE ---- */
    var MenuMobile = {
        iniciar: function () {
            this.botao = document.getElementById('mobile-menu-button');
            this.painel = document.getElementById('mobile-menu');
            this.iconeAbrir = document.getElementById('menu-icon');
            this.iconeFechar = document.getElementById('close-icon');
            if (!this.botao || !this.painel) return;

            var self = this;
            this.botao.setAttribute('aria-expanded', 'false');
            this.botao.setAttribute('aria-controls', 'mobile-menu');

            this.botao.addEventListener('click', function (e) {
                e.stopPropagation();
                self.estaAberto() ? self.fechar() : self.abrir();
            });

            document.querySelectorAll('.mobile-menu-link').forEach(function (link) {
                link.addEventListener('click', function () { self.fechar(); });
            });

            document.addEventListener('click', function (e) {
                if (self.estaAberto() && !self.painel.contains(e.target) && !self.botao.contains(e.target)) {
                    self.fechar();
                }
            });

            document.addEventListener('keydown', function (e) {
                if (e.key === 'Escape' && self.estaAberto()) self.fechar();
            });

            // Ao voltar para a largura de desktop (>= 1024px) o menu mobile some
            var redimensionamentoMenu = null;
            window.addEventListener('resize', function () {
                if (redimensionamentoMenu) cancelAnimationFrame(redimensionamentoMenu);
                redimensionamentoMenu = requestAnimationFrame(function () {
                    redimensionamentoMenu = null;
                    if (window.innerWidth >= 1024 && self.estaAberto()) self.fechar();
                });
            }, { passive: true });
        },

        /** O painel do menu mobile está aberto? */
        estaAberto: function () {
            var h = this.painel.style.maxHeight;
            return !!h && h !== '0px' && h !== '0';
        },

        /** Abre o menu mobile e trava a rolagem da página por trás. */
        abrir: function () {
            this.painel.style.maxHeight = this.painel.scrollHeight + 'px';
            if (this.iconeAbrir) this.iconeAbrir.classList.add('hidden');
            if (this.iconeFechar) this.iconeFechar.classList.remove('hidden');
            this.botao.setAttribute('aria-expanded', 'true');
            document.body.style.overflow = 'hidden'; // trava a rolagem por trás do menu
        },

        fechar: function () {
            this.painel.style.maxHeight = '0';
            if (this.iconeAbrir) this.iconeAbrir.classList.remove('hidden');
            if (this.iconeFechar) this.iconeFechar.classList.add('hidden');
            this.botao.setAttribute('aria-expanded', 'false');
            document.body.style.overflow = '';
        }
    };

    /* ---- CARROSSEL DE MARCAS ---- */
    var CarrosselMarcas = {
        INTERVALO_MS: 6000,

        /** Configura o carrossel de marcas: largura das páginas, setas, bolinhas e pausa no mouse. */
        iniciar: function () {
            this.faixa = document.getElementById('brands-carousel');
            this.moldura = document.getElementById('brands-carousel-wrapper');
            if (!this.faixa || !this.moldura) return;

            var self = this;
            this.paginas = Array.prototype.filter.call(this.faixa.children, function (el) { return el.tagName === 'DIV'; });
            this.total = this.paginas.length || 1;
            this.atual = 0;
            this.indicadores = document.querySelectorAll('.brand-indicator');
            this.timer = null;

            var anterior = document.getElementById('brands-carousel-prev');
            var proximo = document.getElementById('brands-carousel-next');
            if (anterior) anterior.addEventListener('click', function (e) { e.preventDefault(); self.irPara(self.atual - 1); self.reiniciarTimer(); });
            if (proximo) proximo.addEventListener('click', function (e) { e.preventDefault(); self.irPara(self.atual + 1); self.reiniciarTimer(); });

            this.indicadores.forEach(function (bolinha, i) {
                bolinha.setAttribute('role', 'button');
                bolinha.setAttribute('aria-label', 'Ir para o grupo ' + (i + 1) + ' de marcas');
                bolinha.addEventListener('click', function () { self.irPara(i); self.reiniciarTimer(); });
            });

            // Avanço automático desligado para quem pediu menos movimento
            this.reduzirMovimento = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
            this.visivel = true;

            if ('IntersectionObserver' in window) {
                var observer = new IntersectionObserver(function (entradas) {
                    self.visivel = entradas[0].isIntersecting;
                    self.visivel && !document.hidden ? self.reiniciarTimer() : self.pararTimer();
                }, { rootMargin: '100px 0px' });
                observer.observe(this.moldura);
            }

            // Pausa com o mouse em cima, com o foco do teclado ou ao tocar
            ['mouseenter', 'focusin', 'touchstart'].forEach(function (ev) {
                self.moldura.addEventListener(ev, function () { self.pararTimer(); }, { passive: true });
            });
            ['mouseleave', 'focusout'].forEach(function (ev) {
                self.moldura.addEventListener(ev, function () { self.reiniciarTimer(); });
            });
            // Arrastar com o dedo troca de grupo
            var inicio = null;
            this.moldura.addEventListener('touchstart', function (e) { inicio = e.touches[0]; }, { passive: true });
            this.moldura.addEventListener('touchend', function (e) {
                if (!inicio) return;
                var dx = e.changedTouches[0].clientX - inicio.clientX, dy = e.changedTouches[0].clientY - inicio.clientY;
                inicio = null;
                if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) { self.irPara(self.atual + (dx < 0 ? 1 : -1)); self.reiniciarTimer(); }
            }, { passive: true });
            // Não gira enquanto a aba está escondida
            document.addEventListener('visibilitychange', function () {
                document.hidden ? self.pararTimer() : self.reiniciarTimer();
            });

            this.irPara(0);
            this.reiniciarTimer();
        },

        /** Mostra a página "indice" (dá a volta no início/fim). */
        irPara: function (indice) {
            this.atual = (indice + this.total) % this.total;
            this.faixa.style.transform = 'translateX(' + (-this.atual * (100 / this.total)) + '%)';

            var atual = this.atual;
            this.indicadores.forEach(function (bolinha, i) {
                var ativo = i === atual;
                bolinha.classList.toggle('active', ativo);
                bolinha.classList.toggle('bg-blue-600', ativo);
                bolinha.classList.toggle('bg-gray-300', !ativo);
                bolinha.style.width = ativo ? '2rem' : '0.75rem'; // bolinha ativa vira "pílula"
                bolinha.style.height = '0.75rem';
                bolinha.setAttribute('aria-current', ativo ? 'true' : 'false');
            });
        },

        pararTimer: function () {
            if (this.timer) clearInterval(this.timer);
            this.timer = null;
        },

        /** Recomeça a contagem do avanço automático (6 s), se permitido. */
        reiniciarTimer: function () {
            var self = this;
            this.pararTimer();
            if (this.reduzirMovimento || !this.visivel || document.hidden) return;
            this.timer = setInterval(function () { self.irPara(self.atual + 1); }, this.INTERVALO_MS);
        }
    };

    /* ---- FORMULÁRIO DE CONTATO ---- */
    var Formulario = {
        LIMITE_MENSAGEM: 500,

        /** Liga máscara de telefone, contador de caracteres e envio do formulário de contato. */
        iniciar: function () {
            var form = document.getElementById('cta-contact-form');
            if (!form) return;

            var telefone = document.getElementById('cta-phone');
            var mensagem = document.getElementById('cta-message');
            var contador = document.getElementById('cta-charCount');
            var self = this;

            // Máscara do telefone: (11) 99999-9999 ou (11) 9999-9999
            if (telefone) {
                telefone.addEventListener('input', function () {
                    telefone.value = self.mascararTelefone(telefone.value);
                });
            }

            // Contador de caracteres que muda de cor perto do limite
            if (mensagem && contador) {
                mensagem.addEventListener('input', function () {
                    self.atualizarContador(mensagem, contador);
                });
            }

            form.addEventListener('submit', function (e) {
                e.preventDefault();
                var dados = new FormData(form);
                // Nunca confiar no que foi digitado: limpa e limita cada campo
                var campos = {
                    nome: self.limpar(dados.get('name'), 80, false),
                    telefone: self.limpar(dados.get('phone'), 20, false),
                    email: self.limpar(dados.get('email'), 120, false),
                    servico: self.limpar(dados.get('service'), 80, false),
                    mensagem: self.limpar(dados.get('message'), self.LIMITE_MENSAGEM, true)
                };

                var erro = self.validar(campos);
                if (erro) {
                    Notificacao.mostrar(erro, 'error');
                    return;
                }

                var botao = form.querySelector('[type="submit"]');
                if (botao) botao.disabled = true;
                // O site não envia sozinho: abre o programa de e-mail com a mensagem pronta
                self.enviarPorEmail(campos).then(function () {
                    Notificacao.mostrar('Abrimos seu e-mail com a mensagem pronta. É só tocar em Enviar.', 'success');
                    form.reset();
                    if (contador) self.atualizarContador({ value: '' }, contador);
                }).catch(function () {
                    Notificacao.mostrar('Não foi possível abrir o e-mail agora. Tente de novo em instantes.', 'error');
                }).then(function () {
                    if (botao) botao.disabled = false;
                });
            });
        },

        /* Higieniza um campo do formulário: remove caracteres de controle (que poderiam quebrar o e-mail montado), espaços nas pontas e corta no tamanho máximo. */
        limpar: function (valor, max, aceitaLinhas) {
            var texto = String(valor == null ? '' : valor);
            texto = aceitaLinhas
                ? texto.replace(/[\u0000-\u0009\u000B-\u001F\u007F]/g, '')
                : texto.replace(/[\u0000-\u001F\u007F]/g, ' ');
            return texto.trim().slice(0, max);
        },

        /** Formata apenas os dígitos digitados no padrão de telefone brasileiro. */
        mascararTelefone: function (valor) {
            var d = valor.replace(/\D/g, '').slice(0, 11);
            if (d.length <= 2) return d.length ? '(' + d : '';
            if (d.length <= 6) return '(' + d.slice(0, 2) + ') ' + d.slice(2);
            if (d.length <= 10) return '(' + d.slice(0, 2) + ') ' + d.slice(2, 6) + '-' + d.slice(6);
            return '(' + d.slice(0, 2) + ') ' + d.slice(2, 7) + '-' + d.slice(7);
        },

        /** Mostra quantos caracteres foram digitados e muda a cor perto do limite. */
        atualizarContador: function (campo, contador) {
            var n = campo.value.length;
            contador.textContent = n;
            contador.style.color = n > 450 ? '#dc3545' : (n > 400 ? '#ffc107' : '#6c757d');
        },

        /** Retorna a mensagem de erro do primeiro campo inválido, ou '' se tudo ok. */
        validar: function (c) {
            if (c.nome.length < 3 || !/[A-Za-zÀ-ÿ]/.test(c.nome)) return 'Informe seu nome completo.';
            if (c.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.email)) return 'Informe um e-mail válido.';
            if (c.telefone.replace(/\D/g, '').length < 10) return 'Informe um telefone com DDD.';
            if (!c.servico || !this.servicoValido(c.servico)) return 'Selecione o serviço desejado.';
            if (c.mensagem.length < 5) return 'Escreva uma mensagem.';
            return '';
        },

        /** O serviço precisa ser uma das opções da lista (não um valor inventado). */
        servicoValido: function (valor) {
            var opcoes = document.querySelectorAll('#cta-service option');
            for (var i = 0; i < opcoes.length; i++) if (opcoes[i].value && opcoes[i].value === valor) return true;
            return false;
        },

        /** Monta o e-mail e abre o programa de e-mail do visitante (tudo codificado com encodeURIComponent). */
        enviarPorEmail: function (c) {
            var corpo = 'Olá,\n\nRecebemos um novo contato através do site:\n\n' +
                'Nome: ' + c.nome + '\n' +
                'Telefone: ' + c.telefone + '\n' +
                (c.email ? 'E-mail: ' + c.email + '\n' : '') +
                (c.servico ? 'Serviço Desejado: ' + document.querySelector('#cta-service option[value="' + c.servico + '"]').textContent + '\n' : '') +
                'Mensagem: ' + c.mensagem + '\n\n---\nEste email foi enviado automaticamente pelo site.';
            var dados = new URLSearchParams({ subject: 'Novo Contato - Chaveiro e Carimbos Senador', body: corpo });
            return fetch('contato.php', {
                method: 'POST', headers: { 'X-Contato': '1' }, cache: 'no-store',
                body: new URLSearchParams({ c: 'email', t: dados.toString() })
            }).then(function (r) { return r.ok ? r.json() : Promise.reject(new Error('falha')); })
              .then(function (d) { window.location.href = d.url; });
        }
    };

    /* ---- PERGUNTAS ---- */
    var Perguntas = {
        /** Liga o clique de cada pergunta: abre uma resposta por vez e gira a seta. */
        iniciar: function () {
            var perguntas = document.querySelectorAll('.faq-question');
            if (!perguntas.length) return;

            perguntas.forEach(function (pergunta, i) {
                pergunta.setAttribute('type', 'button'); // não envia formulário por engano
                pergunta.setAttribute('aria-expanded', 'false');
                // Liga a pergunta à resposta para leitores de tela
                var resp = pergunta.nextElementSibling;
                if (resp && resp.classList.contains('faq-answer')) {
                    if (!resp.id) resp.id = 'resposta-' + (i + 1);
                    pergunta.setAttribute('aria-controls', resp.id);
                }

                pergunta.addEventListener('click', function () {
                    var resposta = pergunta.nextElementSibling;
                    var estavaAberta = resposta && !resposta.classList.contains('hidden');

                    document.querySelectorAll('.faq-answer').forEach(function (r) { r.classList.add('hidden'); });
                    document.querySelectorAll('.faq-icon').forEach(function (i) { i.classList.remove('rotate-180'); });
                    perguntas.forEach(function (p) { p.setAttribute('aria-expanded', 'false'); });

                    if (resposta && !estavaAberta) {
                        resposta.classList.remove('hidden');
                        var icone = pergunta.querySelector('.faq-icon');
                        if (icone) icone.classList.add('rotate-180');
                        pergunta.setAttribute('aria-expanded', 'true');
                    }
                });
            });
        }
    };

    /* ---- FAQ: BUSCA E FILTROS POR ASSUNTO ---- */
    var FaqBusca = {
        iniciar: function () {
            var campo = document.getElementById('faq-busca');
            var itens = Array.prototype.slice.call(document.querySelectorAll('[data-faq-item]'));
            if (!campo || !itens.length) return;
            var grupos = Array.prototype.slice.call(document.querySelectorAll('[data-faq-grupo]'));
            var filtros = Array.prototype.slice.call(document.querySelectorAll('[data-faq-filtro]'));
            var vazio = document.getElementById('faq-vazio');
            var contagem = document.getElementById('faq-contagem');
            var assunto = 'todas';

            /** Minúsculas e sem acentos, para "fechadura" achar "Fechadúra". */
            var normalizar = function (t) {
                return String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
            };
            // Texto de cada item calculado uma vez só
            var textos = itens.map(function (item) { return normalizar(item.textContent); });

            var aplicar = function () {
                var palavras = normalizar(campo.value).trim().split(/\s+/).filter(Boolean);
                var visiveis = 0;
                itens.forEach(function (item, i) {
                    var okAssunto = assunto === 'todas' || item.getAttribute('data-categoria') === assunto;
                    var okBusca = palavras.every(function (p) { return textos[i].indexOf(p) !== -1; });
                    item.hidden = !(okAssunto && okBusca);
                    if (!item.hidden) visiveis++;
                });
                grupos.forEach(function (g) {
                    g.hidden = !g.querySelector('[data-faq-item]:not([hidden])');
                });
                if (vazio) vazio.hidden = visiveis > 0;
                if (contagem) {
                    contagem.textContent = (palavras.length || assunto !== 'todas')
                        ? (visiveis === 1 ? '1 pergunta encontrada' : visiveis + ' perguntas encontradas')
                        : '';
                }
            };

            campo.addEventListener('input', aplicar);
            filtros.forEach(function (b) {
                b.addEventListener('click', function () {
                    assunto = b.getAttribute('data-faq-filtro');
                    filtros.forEach(function (x) {
                        var ativo = x === b;
                        x.classList.toggle('ativo', ativo);
                        x.setAttribute('aria-pressed', ativo ? 'true' : 'false');
                    });
                    aplicar();
                });
            });
        }
    };

    /* ---- CARROSSÉIS DE SERVIÇOS ---- */
    var Carrosseis = {
        iniciar: function () {
            var self = this;
            document.querySelectorAll('[data-carrossel]').forEach(function (raiz) { self.montar(raiz); });
        },

        /** Prepara um carrossel: setas, bolinhas, teclado, avanço automático e #endereço. */
        montar: function (raiz) {
            var trilho = raiz.querySelector('[data-carrossel-trilho]');
            var anterior = raiz.querySelector('[data-carrossel-anterior]');
            var proximo = raiz.querySelector('[data-carrossel-proximo]');
            var pontos = raiz.querySelector('[data-carrossel-pontos]');
            if (!trilho) return;

            var cartoes = function () { return Array.prototype.slice.call(trilho.children); };
            /** Quantos cartões cabem na largura visível. */
            var porPagina = function () {
                var c = cartoes()[0];
                return c ? Math.max(1, Math.round(trilho.clientWidth / c.getBoundingClientRect().width)) : 1;
            };
            /** Distância entre o início de um cartão e o do seguinte (largura + espaço). */
            var passo = function () {
                var c = cartoes();
                return c.length > 1 ? c[1].offsetLeft - c[0].offsetLeft : trilho.clientWidth;
            };
            var maximo = function () { return Math.max(0, trilho.scrollWidth - trilho.clientWidth); };
            /** Quantas "páginas" existem: a última página sempre encosta no fim da faixa. */
            var totalPaginas = function () {
                var n = cartoes().length, pp = porPagina();
                return n <= pp ? 1 : Math.ceil((n - pp) / pp) + 1;
            };
            /** Página atual, calculada pela posição real da rolagem. */
            var paginaAtual = function () {
                var total = totalPaginas();
                if (trilho.scrollLeft >= maximo() - 4) return total - 1;
                var p = Math.round(trilho.scrollLeft / (porPagina() * passo()));
                return Math.min(Math.max(p, 0), total - 1);
            };
            /** Rola suavemente até a página n (dá a volta no início/fim). */
            var irParaPagina = function (n) {
                var total = totalPaginas();
                n = (n + total) % total; // dá a volta no fim
                var esquerda = n === total - 1 ? maximo() : n * porPagina() * passo();
                trilho.scrollTo({ left: esquerda, behavior: 'smooth' });
            };

            // Bolinhas: refeitas quando muda o número de páginas (ex.: girar o celular)
            var desenharPontos = function () {
                if (!pontos) return;
                var total = totalPaginas();
                if (pontos.children.length !== total) {
                    pontos.innerHTML = '';
                    for (var i = 0; i < total; i++) {
                        var b = document.createElement('button');
                        b.type = 'button';
                        b.setAttribute('aria-label', 'Ir para o grupo ' + (i + 1) + ' de ' + total);
                        b.addEventListener('click', (function (n) { return function () { irParaPagina(n); reiniciar(); }; })(i));
                        pontos.appendChild(b);
                    }
                }
                var atual = paginaAtual();
                Array.prototype.forEach.call(pontos.children, function (b, i) {
                    b.classList.toggle('ativo', i === atual);
                    b.setAttribute('aria-current', i === atual ? 'true' : 'false');
                });
            };

            /** Desabilita as setas no início/fim (exceto com avanço automático). */
            var atualizarSetas = function () {
                var max = trilho.scrollWidth - trilho.clientWidth - 2;
                var auto = raiz.hasAttribute('data-autoplay'); // com avanço automático as setas dão a volta
                if (anterior) anterior.disabled = !auto && trilho.scrollLeft <= 2;
                if (proximo) proximo.disabled = !auto && trilho.scrollLeft >= max;
            };

            if (anterior) anterior.addEventListener('click', function () { irParaPagina(paginaAtual() - 1); reiniciar(); });
            if (proximo) proximo.addEventListener('click', function () { irParaPagina(paginaAtual() + 1); reiniciar(); });

            // Teclado: setas esquerda/direita com o foco no carrossel
            trilho.addEventListener('keydown', function (e) {
                if (e.key === 'ArrowRight') { e.preventDefault(); irParaPagina(paginaAtual() + 1); }
                if (e.key === 'ArrowLeft') { e.preventDefault(); irParaPagina(paginaAtual() - 1); }
            });

            var agendado = null;
            trilho.addEventListener('scroll', function () {
                if (agendado) return;
                agendado = requestAnimationFrame(function () { agendado = null; desenharPontos(); atualizarSetas(); });
            }, { passive: true });
            var redimensionamento = null;
            window.addEventListener('resize', function () {
                if (redimensionamento) cancelAnimationFrame(redimensionamento);
                redimensionamento = requestAnimationFrame(function () {
                    redimensionamento = null;
                    desenharPontos();
                    atualizarSetas();
                });
            }, { passive: true });

            // Avanço automático (só se pedido e se o usuário não preferir menos movimento)
            var intervalo = parseInt(raiz.getAttribute('data-autoplay'), 10);
            var reduzir = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
            var visivel = !('IntersectionObserver' in window);
            var timer = null, pausado = false;
            function parar() {
                if (timer) clearInterval(timer);
                timer = null;
            }
            /** Recomeça o avanço automático, se ativado e se o usuário não pediu menos movimento. */
            function reiniciar() {
                parar();
                if (!intervalo || reduzir || pausado || !visivel || document.hidden) return;
                timer = setInterval(function () { if (!pausado) irParaPagina(paginaAtual() + 1); }, intervalo);
            }
            function pausar() {
                pausado = true;
                parar();
            }
            function retomar() {
                if (raiz.contains(document.activeElement) && document.activeElement !== document.body) return;
                pausado = false;
                reiniciar();
            }
            ['mouseenter', 'focusin', 'touchstart'].forEach(function (ev) {
                raiz.addEventListener(ev, pausar, { passive: true });
            });
            raiz.addEventListener('mouseleave', retomar);
            raiz.addEventListener('touchend', retomar, { passive: true });
            raiz.addEventListener('touchcancel', retomar, { passive: true });
            raiz.addEventListener('focusout', function () {
                if (!raiz.contains(document.activeElement)) retomar();
            });
            document.addEventListener('visibilitychange', function () {
                document.hidden ? parar() : reiniciar();
            });
            if ('IntersectionObserver' in window) {
                var observador = new IntersectionObserver(function (entradas) {
                    visivel = entradas[0].isIntersecting;
                    visivel ? reiniciar() : parar();
                }, { rootMargin: '100px 0px' });
                observador.observe(raiz);
            }

            // Endereço com #servico: rola até o cartão e abre os detalhes
            var abrirDoEndereco = function () {
                var id = decodeURIComponent((location.hash || '').slice(1));
                var alvo = id && document.getElementById(id);
                if (!alvo || alvo.parentNode !== trilho) return;
                trilho.scrollTo({ left: alvo.offsetLeft - trilho.offsetLeft - 4, behavior: 'auto' });
                var det = alvo.querySelector('details');
                if (det) det.open = true;
                raiz.scrollIntoView({ block: 'center' });
                alvo.classList.add('destaque');
                setTimeout(function () { alvo.classList.remove('destaque'); }, 2500);
            };
            window.addEventListener('hashchange', abrirDoEndereco);

            desenharPontos();
            atualizarSetas();
            reiniciar();
            setTimeout(abrirDoEndereco, 150);
        }
    };

    /* ---- CATÁLOGO EM GRADE ---- */
    var Catalogo = {
        iniciar: function () {
            var grade = document.querySelector('.grade-servicos');
            if (!grade) return;
            /** Abre o cartão indicado no endereço (#servico): rola, abre os detalhes e destaca. */
            var abrir = function () {
                var id = decodeURIComponent((location.hash || '').slice(1));
                var alvo = id && document.getElementById(id);
                if (!alvo || !grade.contains(alvo)) return;
                var det = alvo.querySelector('details');
                if (det) det.open = true;
                alvo.scrollIntoView({ block: 'center' });
                alvo.classList.add('destaque');
                setTimeout(function () { alvo.classList.remove('destaque'); }, 2500);
            };
            window.addEventListener('hashchange', abrir);
            setTimeout(abrir, 150);
        }
    };

    /* ---- BUSCA DE MODELOS - CHAVES CODIFICADAS ---- */
    var BuscaModelos = {
        iniciar: function () {
            var caixa = document.querySelector('[data-busca-modelos]');
            var grade = document.querySelector('.grade-marcas');
            if (!caixa || !grade) return;
            var campo = caixa.querySelector('input');
            var resultado = caixa.querySelector('.busca-modelos-resultado');
            var cartoes = Array.prototype.slice.call(grade.querySelectorAll('.marca-chave[data-busca]'));
            var textoInicial = resultado.textContent;

            // Aviso "nada encontrado" (criado uma vez e escondido)
            var vazio = document.createElement('p');
            vazio.className = 'marca-chave-vazio';
            vazio.hidden = true;
            vazio.textContent = 'Não encontramos esse modelo na lista, mas provavelmente fazemos a chave. Consulte pelo WhatsApp.';
            grade.insertBefore(vazio, grade.querySelector('.marca-chave-cta'));

            /** Remove acentos e passa para minúsculas ("Mégane" -> "megane"). */
            var normalizar = function (t) {
                return String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
            };

            /** Aplica o filtro digitado aos cartões e às etiquetas. */
            var filtrar = function () {
                var termo = normalizar(campo.value);
                var marcas = 0, modelos = 0;
                cartoes.forEach(function (c) {
                    var bate = !termo || c.getAttribute('data-busca').indexOf(termo) !== -1;
                    c.classList.toggle('oculto', !bate);
                    c.querySelectorAll('li[data-modelo]').forEach(function (li) {
                        var achou = !!termo && li.getAttribute('data-modelo').indexOf(termo) !== -1;
                        li.classList.toggle('achou', achou);
                        if (achou) modelos++;
                    });
                    if (bate) marcas++;
                });
                vazio.hidden = marcas > 0;
                if (!termo) resultado.textContent = textoInicial;
                else if (!marcas) resultado.textContent = 'Nenhum resultado para "' + campo.value.trim() + '".';
                else resultado.textContent = marcas + (marcas === 1 ? ' marca' : ' marcas') +
                    (modelos ? ' · ' + modelos + (modelos === 1 ? ' modelo encontrado' : ' modelos encontrados') : '');
            };

            /* ---- Marcas recolhíveis no celular ---- */
            var celular = window.matchMedia ? window.matchMedia('(max-width: 639px)') : { matches: false };
            grade.classList.add('recolhivel');

            /** Abre/fecha uma marca e atualiza o aria-expanded. */
            var definirAberto = function (cartao, aberto) {
                cartao.classList.toggle('aberto', aberto);
                var topo = cartao.querySelector('.marca-chave-topo');
                if (topo && celular.matches) topo.setAttribute('aria-expanded', aberto ? 'true' : 'false');
            };

            /** No celular o cabeçalho vira botão; no computador volta ao normal. */
            var prepararTopos = function () {
                cartoes.forEach(function (c) {
                    var topo = c.querySelector('.marca-chave-topo');
                    if (!topo) return;
                    if (celular.matches) {
                        topo.setAttribute('role', 'button');
                        topo.setAttribute('tabindex', '0');
                        topo.setAttribute('aria-expanded', c.classList.contains('aberto') ? 'true' : 'false');
                    } else {
                        ['role', 'tabindex', 'aria-expanded'].forEach(function (a) { topo.removeAttribute(a); });
                    }
                });
            };

            cartoes.forEach(function (c) {
                var topo = c.querySelector('.marca-chave-topo');
                if (!topo) return;
                topo.addEventListener('click', function () {
                    if (celular.matches) definirAberto(c, !c.classList.contains('aberto'));
                });
                topo.addEventListener('keydown', function (e) {
                    if (!celular.matches || (e.key !== 'Enter' && e.key !== ' ')) return;
                    e.preventDefault();
                    definirAberto(c, !c.classList.contains('aberto'));
                });
            });
            prepararTopos();
            if (celular.addEventListener) celular.addEventListener('change', prepararTopos);

            /** Depois de filtrar: marcas encontradas abrem; busca vazia recolhe tudo. */
            var abrirEncontradas = function () {
                var termo = normalizar(campo.value);
                cartoes.forEach(function (c) { definirAberto(c, !!termo && !c.classList.contains('oculto')); });
            };

            campo.addEventListener('input', function () { filtrar(); abrirEncontradas(); });
            campo.addEventListener('keydown', function (e) {
                if (e.key === 'Escape') { campo.value = ''; filtrar(); abrirEncontradas(); }
            });
        }
    };

    /* ---- INICIALIZAÇÃO ---- */
    // Os números de "46 anos", "5 cidades" etc. contam até o valor quando aparecem na tela
    function contarNumeros() {
        var numeros = document.querySelectorAll('.sobre-numeros strong');
        if (!numeros.length || !('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        var observador = new IntersectionObserver(function (entradas) {
            entradas.forEach(function (entrada) {
                if (!entrada.isIntersecting) return;
                observador.unobserve(entrada.target);
                var alvo = entrada.target, texto = alvo.textContent, inicio = null;
                requestAnimationFrame(function passo(agora) {
                    if (inicio === null) inicio = agora;
                    var p = Math.min((agora - inicio) / 1400, 1), suave = 1 - Math.pow(1 - p, 3);
                    alvo.textContent = texto.replace(/\d+/g, function (n) { return Math.round(n * suave); });
                    if (p < 1) requestAnimationFrame(passo);
                });
            });
        }, { threshold: 0.6 });
        numeros.forEach(function (n) { observador.observe(n); });
    }

    // Linha do tempo dos serviços: cada item entra do seu lado e a linha verde acompanha a rolagem
    function animarLinhaTempo() {
        var bloco = document.querySelector('.linha-zigzag');
        if (!bloco || !('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        var observador = new IntersectionObserver(function (entradas) {
            entradas.forEach(function (entrada) {
                if (!entrada.isIntersecting) return;
                entrada.target.classList.add('entrou');
                observador.unobserve(entrada.target);
            });
        }, { rootMargin: '0px 0px -15% 0px' });
        bloco.querySelectorAll(':scope > .relative').forEach(function (item) { observador.observe(item); });
        bloco.classList.add('animada');
        var linha = bloco.querySelector('.linha-tempo-divisoria'), agendado = false;
        if (!linha) return;
        function crescer() {
            agendado = false;
            var r = bloco.getBoundingClientRect();
            linha.style.scale = '1 ' + Math.max(0, Math.min(1, (window.innerHeight * 0.75 - r.top) / r.height));
        }
        window.addEventListener('scroll', function () {
            if (!agendado) { agendado = true; requestAnimationFrame(crescer); }
        }, { passive: true });
        crescer();
    }

    document.addEventListener('DOMContentLoaded', function () {
        // Garante lazy-loading nas páginas que ainda não tenham o atributo.
        // Imagens críticas com fetchpriority="high" permanecem prioritárias.
        document.querySelectorAll('img').forEach(function (imagem) {
            imagem.decoding = 'async';
            if (!imagem.hasAttribute('loading') && !imagem.hasAttribute('fetchpriority')) {
                imagem.loading = 'lazy';
            }
        });

        MenuMobile.iniciar();
        CarrosselMarcas.iniciar();
        Formulario.iniciar();
        Perguntas.iniciar();
        Carrosseis.iniciar();
        Catalogo.iniciar();
        BuscaModelos.iniciar();
        FaqBusca.iniciar();
        MapaSobDemanda.iniciar();
        contarNumeros();
        animarLinhaTempo();
        // Sem internet, mostra a página offline.html em vez do erro do navegador
        if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('/sw.js');

    });
})();
