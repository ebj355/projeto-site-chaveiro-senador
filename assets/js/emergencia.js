document.querySelectorAll('a[data-emergencia]').forEach((a) => {
    a.href = 'tel:+' + [...'865249941155'].reverse().join('');
});
