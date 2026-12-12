/**
 * Configuração do Tailwind CSS usada para gerar assets/css/tailwind.min.css.
 *
 * O site antes carregava o Tailwind pela internet (cdn.tailwindcss.com), que
 * monta o CSS dentro do navegador a cada visita: pesado e lento no celular.
 * Agora o CSS é gerado uma vez, só com as classes que as páginas usam.
 *
 * Sempre que adicionar classes novas nas páginas ou nos scripts, gere de novo:
 *     npm run build        (ver package.json)
 */
module.exports = {
    // Arquivos onde o Tailwind procura as classes usadas
    content: [
        './*.html',
        './admin/*.html',
        './assets/js/**/*.js',
        './admin/js/**/*.js',
    ],
    theme: { extend: {} },
    plugins: [],
};
