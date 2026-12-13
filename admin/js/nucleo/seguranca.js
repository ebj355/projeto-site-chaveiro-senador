/**
 * =====================================================================
 * SEGURANCA.JS - FUNÇÕES DE SEGURANÇA DO PAINEL ADMINISTRATIVO
 * =====================================================================
 * Reúne tudo o que protege senhas, sessão e dados exibidos:
 *
 *   - sha256()            hash SHA-256 em JavaScript puro (funciona em
 *                         file://, http, https e no Node para testes)
 *   - hashSenha()         PBKDF2-SHA256 com sal aleatório e 600.000
 *                         iteracoes (exige Web Crypto seguro).
 *   - verificarSenha()    compara em tempo constante e recusa formatos
 *                         antigos de senha fraca
 *   - validarSenhaForte() política mínima de senha
 *   - gerarToken()        identificadores aleatórios criptográficos
 *   - esc()               escapa texto antes de colocar em HTML (anti-XSS)
 *   - celulaCSV()         neutraliza fórmulas em planilhas (anti CSV-injection)
 *   - protegerContraFrames() impede que o painel seja aberto dentro de
 *                         um <iframe> de outro site (anti-clickjacking)
 *
 * Exposto em: window.Admin.Seguranca (navegador) ou module.exports (Node)
 *
 * IMPORTANTE: tudo roda no navegador, sem servidor. Isso protege o uso
 * no balcão (funcionário sem senha não entra, senha não fica legível,
 * ações ficam auditadas), mas quem tem acesso ao computador e
 * conhecimento técnico pode ler/alterar o armazenamento do navegador.
 * Ver docs/SEGURANCA.md.
 * =====================================================================
 */
(function (raiz) {
    'use strict';

    var ITERACOES_PBKDF2 = 600000;
    /** Tamanho mínimo de qualquer senha do painel. Os textos da tela leem este valor (não escreva o número à mão). */
    var MIN_SENHA = 12;
    var cryptoApi = (typeof crypto !== 'undefined') ? crypto : null;

    /* -----------------------------------------------------------------
       SHA-256 (FIPS 180-4) em JavaScript puro
       ----------------------------------------------------------------- */
    var K = [
        0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
        0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
        0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
        0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
        0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
        0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
        0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
        0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
    ];

    /** Rotação de bits à direita (operação básica do SHA-256). */
    function rotr(n, x) { return (x >>> n) | (x << (32 - n)); }

    /** Converte texto para bytes UTF-8. */
    function utf8(texto) {
        var s = unescape(encodeURIComponent(String(texto)));
        var b = new Array(s.length);
        for (var i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
        return b;
    }

    /** Retorna o SHA-256 do texto em hexadecimal (64 caracteres). */
    function sha256(texto) {
        var bytes = utf8(texto);
        var bitLen = bytes.length * 8;
        bytes.push(0x80);
        while (bytes.length % 64 !== 56) bytes.push(0);
        for (var j = 7; j >= 0; j--) bytes.push(j >= 4 ? 0 : (bitLen >>> (j * 8)) & 0xff);

        var H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
        var W = new Array(64);
        for (var off = 0; off < bytes.length; off += 64) {
            for (var t = 0; t < 16; t++) {
                W[t] = (bytes[off + t * 4] << 24) | (bytes[off + t * 4 + 1] << 16) | (bytes[off + t * 4 + 2] << 8) | bytes[off + t * 4 + 3];
            }
            for (t = 16; t < 64; t++) {
                var s0 = rotr(7, W[t - 15]) ^ rotr(18, W[t - 15]) ^ (W[t - 15] >>> 3);
                var s1 = rotr(17, W[t - 2]) ^ rotr(19, W[t - 2]) ^ (W[t - 2] >>> 10);
                W[t] = (W[t - 16] + s0 + W[t - 7] + s1) | 0;
            }
            var a = H[0], b = H[1], c = H[2], d = H[3], e = H[4], f = H[5], g = H[6], h = H[7];
            for (t = 0; t < 64; t++) {
                var t1 = (h + (rotr(6, e) ^ rotr(11, e) ^ rotr(25, e)) + ((e & f) ^ (~e & g)) + K[t] + W[t]) | 0;
                var t2 = ((rotr(2, a) ^ rotr(13, a) ^ rotr(22, a)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
                h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
            }
            H[0] = (H[0] + a) | 0; H[1] = (H[1] + b) | 0; H[2] = (H[2] + c) | 0; H[3] = (H[3] + d) | 0;
            H[4] = (H[4] + e) | 0; H[5] = (H[5] + f) | 0; H[6] = (H[6] + g) | 0; H[7] = (H[7] + h) | 0;
        }
        return H.map(function (x) { return ('00000000' + (x >>> 0).toString(16)).slice(-8); }).join('');
    }

    /* -----------------------------------------------------------------
       ALEATORIEDADE
       ----------------------------------------------------------------- */

    /** Bytes aleatórios criptográficos em hexadecimal (16 bytes = 32 caracteres). */
    function gerarToken(bytes) {
        var n = bytes || 16;
        if (!Number.isInteger(n) || n < 1) throw new Error('Tamanho de token inválido.');
        if (!cryptoApi || typeof cryptoApi.getRandomValues !== 'function') {
            throw new Error('O navegador não oferece geração segura de números aleatórios.');
        }
        var arr = new Uint8Array(n);
        cryptoApi.getRandomValues(arr);
        return Array.prototype.map.call(arr, function (x) { return ('0' + x.toString(16)).slice(-2); }).join('');
    }

    /* -----------------------------------------------------------------
       SENHAS
       Formato gravado: "pbkdf2$<iterações>$<sal>$<hash>"
       Formatos SHA-256 iterados antigos não são mais aceitos.
       ----------------------------------------------------------------- */

    function webCryptoDisponivel() {
        return !!(cryptoApi && cryptoApi.subtle && typeof TextEncoder !== 'undefined');
    }

    /** Converte bytes (ArrayBuffer) em texto hexadecimal. */
    function hexDeBuffer(buf) {
        return Array.prototype.map.call(new Uint8Array(buf), function (x) { return ('0' + x.toString(16)).slice(-2); }).join('');
    }

    /** Deriva o hash da senha com PBKDF2-SHA256 (Web Crypto). Promise<string hex>. */
    function pbkdf2(senha, sal, iteracoes) {
        var enc = new TextEncoder();
        return cryptoApi.subtle.importKey('raw', enc.encode(senha), 'PBKDF2', false, ['deriveBits'])
            .then(function (chave) {
                return cryptoApi.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(sal), iterations: iteracoes }, chave, 256);
            })
            .then(hexDeBuffer);
    }

    /** SHA-256 iterado (alternativa quando não há Web Crypto). */
    function sha256Iterado(senha, sal, iteracoes) {
        var h = sal + ':' + senha;
        for (var i = 0; i < iteracoes; i++) h = sha256(h + sal);
        return h;
    }

    /** Gera o registro de senha a ser gravado. Retorna uma Promise<string>. */
    function hashSenha(senha) {
        var sal = gerarToken(16);
        if (webCryptoDisponivel()) {
            return pbkdf2(senha, sal, ITERACOES_PBKDF2).then(function (h) {
                return 'pbkdf2$' + ITERACOES_PBKDF2 + '$' + sal + '$' + h;
            });
        }
        return Promise.reject(new Error('Este navegador não permite criar ou verificar senhas com segurança. Use uma versão atualizada do navegador.'));
    }

    /** Comparação em tempo constante (não revela em que posição a senha difere). */
    function iguais(a, b) {
        if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
        var dif = 0;
        for (var i = 0; i < a.length; i++) dif |= a.charCodeAt(i) ^ b.charCodeAt(i);
        return dif === 0;
    }

    /**
     * Confere a senha digitada com o registro gravado. Promise<boolean>.
     * @param {object} usuario precisa ter .senha (formato novo) ou .hash/.sal (formato antigo)
     */
    function verificarSenha(senha, usuario) {
        if (!usuario || typeof usuario.senha !== 'string') return Promise.resolve(false);
        if (usuario.senha) {
            var p = usuario.senha.split('$');
            var tipo = p[0], it = Number(p[1]), sal = p[2], esperado = p[3];
            if (tipo === 'pbkdf2' && webCryptoDisponivel()) {
                if (p.length !== 4 || !/^\d+$/.test(p[1]) || !Number.isInteger(it) || it < 120000 || it > 2000000 ||
                    !/^[0-9a-f]{32}$/i.test(sal) || !/^[0-9a-f]{64}$/i.test(esperado)) return Promise.resolve(false);
                return pbkdf2(senha, sal, it).then(function (h) { return iguais(h, esperado); });
            }
            if (tipo === 'sha256i') {
                return Promise.resolve(false);
            }
            return Promise.resolve(false);
        }
        return Promise.resolve(false);
    }

    /** Registro precisa ser recalculado no formato atual? (migração automática no login) */
    function precisaAtualizarHash(usuario) {
        if (!webCryptoDisponivel()) return false;
        if (!usuario || typeof usuario.senha !== 'string' || !usuario.senha) return true;
        var partes = usuario.senha.split('$');
        var iteracoes = partes.length === 4 && /^\d+$/.test(partes[1]) ? Number(partes[1]) : 0;
        return partes[0] !== 'pbkdf2' || !Number.isInteger(iteracoes) || iteracoes < ITERACOES_PBKDF2;
    }

    /**
     * Política de senha: mínimo 12 caracteres, com letra e número,
     * e diferente do nome de usuário. Retorna '' se ok ou a mensagem de erro.
     */
    function validarSenhaForte(senha, login) {
        senha = String(senha || '');
        if (senha.length < MIN_SENHA) return 'A senha precisa ter pelo menos ' + MIN_SENHA + ' caracteres.';
        if (!/[A-Za-z]/.test(senha) || !/[0-9]/.test(senha)) return 'Use letras e números na senha.';
        if (login && senha.toLowerCase().indexOf(String(login).toLowerCase()) !== -1) return 'A senha não pode conter o nome de usuário.';
        // mesma lista em api/painel.php
        var comuns = ' senha senhas minhasenha password passw admin administrador chaveiro senador chaveirosenador santoandre qwerty qwertyuiop asdfghjkl abc abcd abcdef abcdefgh brasil corinthians palmeiras saopaulo santos flamengo iloveyou mudar trocar teste welcome letmein ';
        var nucleo = senha.toLowerCase().replace(/[^a-z]/g, '');
        if ((nucleo && comuns.indexOf(' ' + nucleo + ' ') !== -1) || new Set(senha).size < 6) return 'Essa senha é muito comum. Escolha outra.';
        return '';
    }

    /**
     * Lista de regras para mostrar enquanto a pessoa digita:
     * [{ok: true/false, texto: '...'}]. Usa as mesmas constantes da validação.
     */
    function regrasSenha(senha, login) {
        senha = String(senha || '');
        var regras = [
            { ok: senha.length >= MIN_SENHA, texto: 'Pelo menos ' + MIN_SENHA + ' caracteres' },
            { ok: /[A-Za-z]/.test(senha), texto: 'Tem letra' },
            { ok: /[0-9]/.test(senha), texto: 'Tem número' }
        ];
        if (login) regras.push({ ok: !senha || senha.toLowerCase().indexOf(String(login).toLowerCase()) === -1, texto: 'Não contém o nome de usuário' });
        return regras;
    }

    /* -----------------------------------------------------------------
       BACKUP CRIPTOGRAFADO (AES-GCM 256 bits, chave derivada da senha por PBKDF2)
       O arquivo guarda sal, iv e dados; sem a senha não dá para ler.
       ----------------------------------------------------------------- */
    var ITERACOES_BACKUP = 200000;
    var FORMATO_CIFRADO = 'chaveiro-senador-painel-cifrado';

    function paraBase64(buf) {
        var bytes = new Uint8Array(buf), s = '';
        for (var i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
        return btoa(s);
    }
    function deBase64(texto) {
        var s = atob(texto), bytes = new Uint8Array(s.length);
        for (var i = 0; i < s.length; i++) bytes[i] = s.charCodeAt(i);
        return bytes;
    }
    function chaveDaSenha(senha, sal, iteracoes) {
        var enc = new TextEncoder();
        return cryptoApi.subtle.importKey('raw', enc.encode(senha), 'PBKDF2', false, ['deriveKey']).then(function (base) {
            return cryptoApi.subtle.deriveKey(
                { name: 'PBKDF2', hash: 'SHA-256', salt: sal, iterations: iteracoes },
                base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
        });
    }

    /** Criptografa o texto com a senha. Promise<objeto que pode ir para JSON.stringify>. */
    function cifrar(texto, senha) {
        if (!webCryptoDisponivel()) return Promise.reject(new Error('Este navegador não oferece criptografia. Baixe o backup sem senha.'));
        var sal = cryptoApi.getRandomValues(new Uint8Array(16));
        var iv = cryptoApi.getRandomValues(new Uint8Array(12));
        return chaveDaSenha(senha, sal, ITERACOES_BACKUP).then(function (chave) {
            return cryptoApi.subtle.encrypt({ name: 'AES-GCM', iv: iv }, chave, new TextEncoder().encode(texto));
        }).then(function (dados) {
            return { sistema: FORMATO_CIFRADO, versao: 1, kdf: 'PBKDF2-SHA256', iteracoes: ITERACOES_BACKUP,
                sal: paraBase64(sal), iv: paraBase64(iv), dados: paraBase64(dados) };
        });
    }

    /** Desfaz cifrar(). Promise<string>; rejeita se a senha estiver errada ou o arquivo alterado. */
    function decifrar(envelope, senha) {
        if (!webCryptoDisponivel()) return Promise.reject(new Error('Este navegador não oferece criptografia.'));
        if (!envelope || envelope.sistema !== FORMATO_CIFRADO) return Promise.reject(new Error('Arquivo não reconhecido.'));
        var it = parseInt(envelope.iteracoes, 10);
        if (!(it >= 100000 && it <= 2000000)) return Promise.reject(new Error('Arquivo não reconhecido.'));
        return chaveDaSenha(senha, deBase64(envelope.sal), it).then(function (chave) {
            return cryptoApi.subtle.decrypt({ name: 'AES-GCM', iv: deBase64(envelope.iv) }, chave, deBase64(envelope.dados));
        }).then(function (buf) {
            return new TextDecoder().decode(buf);
        }, function () {
            throw new Error('Senha incorreta ou arquivo danificado.');
        });
    }

    /* -----------------------------------------------------------------
       SAÍDA SEGURA
       ----------------------------------------------------------------- */

    /** Escapa texto para HTML. Use SEMPRE antes de montar HTML com dados digitados. */
    function esc(texto) {
        return String(texto == null ? '' : texto)
            .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    }

    /**
     * Célula de CSV segura: entre aspas e sem permitir que o Excel
     * interprete o conteúdo como fórmula (=, +, -, @, tab).
     */
    function celulaCSV(valor) {
        var t = String(valor == null ? '' : valor);
        if (/^[=+\-@\t\r]/.test(t)) t = "'" + t;
        return '"' + t.replace(/"/g, '""') + '"';
    }

    /** Impede que a página seja carregada dentro de um iframe de outro site. */
    function protegerContraFrames() {
        try {
            if (raiz.top && raiz.top !== raiz.self) {
                raiz.top.location = raiz.self.location;
            }
        } catch (e) {
            // Se o navegador bloquear o redirecionamento, esconde o conteúdo
            if (raiz.document) raiz.document.documentElement.style.display = 'none';
        }
    }

    var Seguranca = {
        ITERACOES_PBKDF2: ITERACOES_PBKDF2,
        MIN_SENHA: MIN_SENHA,
        FORMATO_CIFRADO: FORMATO_CIFRADO,
        regrasSenha: regrasSenha,
        cifrar: cifrar,
        decifrar: decifrar,
        sha256: sha256,
        gerarToken: gerarToken,
        hashSenha: hashSenha,
        verificarSenha: verificarSenha,
        precisaAtualizarHash: precisaAtualizarHash,
        validarSenhaForte: validarSenhaForte,
        iguais: iguais,
        esc: esc,
        celulaCSV: celulaCSV,
        protegerContraFrames: protegerContraFrames,
        webCryptoDisponivel: webCryptoDisponivel
    };

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = Seguranca;
    } else {
        raiz.Admin = raiz.Admin || {};
        raiz.Admin.Seguranca = Seguranca;
    }
})(typeof window !== 'undefined' ? window : this);
