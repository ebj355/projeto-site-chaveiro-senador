// Página inicial nova: faz as seções aparecerem com um pequeno atraso ao rolar (não anima se a pessoa pediu menos movimento).
(() => {
    if (!('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const observador = new IntersectionObserver((entradas) => {
        entradas.filter((e) => e.isIntersecting).forEach((e, i) => {
            e.target.style.setProperty('--atraso', `${Math.min(i, 5) * 70}ms`);
            e.target.classList.add('visto');
            observador.unobserve(e.target);
        });
    }, { rootMargin: '0px 0px -8% 0px' });
    document.querySelectorAll('.nv-rapido-caixa, main section h2, main section h3, #about .grid > *, #partnerships .grid > *, #services [data-carrossel], #gallery > div').forEach((el) => {
        el.setAttribute('data-rv', '');
        observador.observe(el);
    });
})();
