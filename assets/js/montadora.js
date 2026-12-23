// Páginas por montadora: faz os blocos aparecerem com um pequeno atraso ao rolar (não anima se a pessoa pediu menos movimento).
(() => {
    if (!('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const observador = new IntersectionObserver((entradas) => {
        entradas.filter((e) => e.isIntersecting).forEach((e, i) => {
            e.target.style.setProperty('--atraso', `${Math.min(i, 5) * 90}ms`);
            e.target.classList.add('visto');
            observador.unobserve(e.target);
        });
    }, { rootMargin: '0px 0px -8% 0px' });
    document.querySelectorAll('.cx-sec h2, .cx-row, .cx-degs, .cx-fluxo, .cx-passos li, .cx-faq details, .cx-outros a, .cx-fecho .cx-btn').forEach((el) => {
        el.setAttribute('data-rv', '');
        observador.observe(el);
    });
})();
