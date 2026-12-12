(function (raiz, factory) {
    'use strict';
    var api = factory(raiz.Admin && raiz.Admin.Regras);
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
    else {
        raiz.Admin = raiz.Admin || {};
        raiz.Admin.OCRPlaca = api;
    }
})(typeof window !== 'undefined' ? window : globalThis, function (Regras) {
    'use strict';

    function extrairPlaca(texto) {
        if (!Regras) return '';
        var partes = String(texto || '').toUpperCase().match(/[A-Z0-9]+/g) || [];
        var candidatas = {};
        for (var inicio = 0; inicio < partes.length; inicio++) {
            var candidato = '';
            for (var fim = inicio; fim < partes.length && fim < inicio + 7; fim++) {
                candidato += partes[fim];
                if (candidato.length > 7) break;
                if (candidato.length === 7 && Regras.placaValida(candidato)) {
                    candidatas[Regras.normalizarPlaca(candidato)] = true;
                }
            }
        }
        var placas = Object.keys(candidatas);
        return placas.length === 1 ? placas[0] : '';
    }

    function LeitorEstavel(confiancaMinima, leiturasNecessarias) {
        this.confiancaMinima = confiancaMinima || 70;
        this.leiturasNecessarias = leiturasNecessarias || 3;
        this.placa = '';
        this.leituras = 0;
    }

    LeitorEstavel.prototype.resetar = function () {
        this.placa = '';
        this.leituras = 0;
    };

    LeitorEstavel.prototype.adicionar = function (texto, confianca) {
        var placa = extrairPlaca(texto);
        if (!placa || !Number.isFinite(confianca) || confianca < this.confiancaMinima) {
            this.resetar();
            return { placa: '', leituras: 0, estavel: false };
        }
        if (placa === this.placa) this.leituras++;
        else {
            this.placa = placa;
            this.leituras = 1;
        }
        return {
            placa: placa,
            leituras: this.leituras,
            estavel: this.leituras >= this.leiturasNecessarias
        };
    };

    return { extrairPlaca: extrairPlaca, LeitorEstavel: LeitorEstavel };
});
