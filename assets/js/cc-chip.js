// Páginas de chave codificada: dois quadros de clicar e ver (chave só cortada contra chave programada, e a escada dos casos).
(function(){
  var sec=document.querySelector('.cc-chip');
  if(!sec)return;
  var texto={
    nao:'A chave foi só cortada. O imobilizador não reconhece o chip e o motor não liga.',
    ok:'A chave foi cortada e programada. O imobilizador reconhece o chip e libera o motor.'
  };
  var grupo=sec.querySelector('.cc-opcoes');
  var res=sec.querySelector('.cc-resultado');
  var botoes=sec.querySelectorAll('.cc-op');
  if(!grupo||!res)return;
  grupo.hidden=false;
  function mostrar(e){
    sec.setAttribute('data-estado',e);
    res.textContent=texto[e];
    for(var i=0;i<botoes.length;i++){
      botoes[i].setAttribute('aria-pressed',botoes[i].getAttribute('data-estado')===e?'true':'false');
    }
  }
  for(var i=0;i<botoes.length;i++){
    botoes[i].addEventListener('click',function(){mostrar(this.getAttribute('data-estado'));});
  }
  mostrar('nao');
})();
(function(){
  var esc=document.querySelector('.cc-escada');
  if(!esc)return;
  var degraus=esc.querySelectorAll('.cc-deg');
  function escolher(n){
    esc.setAttribute('data-caso',n);
    for(var i=0;i<degraus.length;i++){
      degraus[i].setAttribute('aria-pressed',degraus[i].getAttribute('data-n')===n?'true':'false');
    }
  }
  for(var i=0;i<degraus.length;i++){
    degraus[i].addEventListener('click',function(){escolher(this.getAttribute('data-n'));});
  }
  escolher('1');
})();
