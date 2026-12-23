// Telefone de emergência: monta o link tel: ao carregar a página (o número fica invertido no código para não ser colhido por robôs).
document.querySelectorAll('a[data-emergencia]').forEach((a) => {
    a.href = 'tel:+' + [...'865249941155'].reverse().join('');
});
