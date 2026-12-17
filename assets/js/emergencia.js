// Botão "Ligar" das páginas de erro, que não podem depender do servidor.
document.querySelectorAll('a[data-emergencia]').forEach((a) => {
    a.href = 'tel:+' + [...'865249941155'].reverse().join('');
});
