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
    theme: { extend: {
      fontFamily: { titulo: ['Bricolage Grotesque', 'Inter', 'sans-serif'] },
      colors: { senador: { cofre: '#1a1d1c', verde: '#0b7a3b', chave: '#facc15', tinta: '#14201a', nevoa: '#f3f6f2' }, blue: { 50: '#f0fdf4', 100: '#dcfce7', 200: '#bbf7d0', 300: '#86efac', 400: '#4ade80', 500: '#16a34a', 600: '#15803d', 700: '#166534', 800: '#14532d', 900: '#0f3d22' } },} },
    plugins: [],
};
