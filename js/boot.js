const boot = document.getElementById("boot");
window.addEventListener("load", function(){
  if(window.MathHero) {
    boot.remove();
    return;
  }
  boot.textContent="Game files could not load. Check your connection and tap to retry.";
  boot.onclick=()=>location.reload();
});
