/* Botão "Ler mais" dos textos recolhidos no celular */
document.addEventListener('click',function(e){
  var b=e.target.closest&&e.target.closest('.ler-mais-mob');
  if(!b)return;
  var s=b.previousElementSibling;
  if(!s||!s.classList.contains('resumo-mob'))return;
  if(!b.dataset.t)b.dataset.t=b.textContent;
  var a=s.classList.toggle('aberto');
  b.textContent=a?'Ler menos':b.dataset.t;
  b.setAttribute('aria-expanded',a?'true':'false');
  if(!a)s.scrollIntoView({block:'start'});
});
(function(){var m=window.matchMedia&&window.matchMedia('(min-width:768px)');if(!m)return;var t=document.querySelectorAll('details.tipo');if(!t.length)return;function a(){for(var i=0;i<t.length;i++){if(m.matches)t[i].open=true;}}a();document.addEventListener('click',function(e){var s=e.target.closest&&e.target.closest('details.tipo>summary');if(s&&m.matches)e.preventDefault();});})();
