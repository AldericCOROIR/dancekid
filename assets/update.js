'use strict';
// Update button of the menu. Updater.java does the work and reports its state; in a browser the button stays hidden.
if(window.Update){
 const button=document.getElementById('update'),browser=document.getElementById('updatePage'),info=document.getElementById('info'),help=info.textContent;
 let now={state:'idle'},quiet=true; // the search at launch only speaks up for a new version
 const TEXT={
  idle:()=>['Version '+Update.version()],checking:()=>['Recherche…'],current:()=>['À jour : '+Update.version()],
  available:d=>['Installer la '+d.version,'Une nouvelle version est disponible.'],
  download:d=>['Télécharger la '+d.version,'Télécharge-la, désinstalle DanceKid, puis ouvre le fichier téléchargé.'],
  permission:d=>['Installer la '+d.version,'Autorise DanceKid à installer des applis, puis touche encore « Installer ».'],
  downloading:d=>['Téléchargement '+Math.max(0,d.progress)+' %'],installing:()=>['Préparation…'],
  confirm:()=>['Ouvrir l’installateur','Mise à jour prête.'],reopen:()=>['Rouvrir l’installateur','Pas de fenêtre ? Rouvre-la ou passe par le navigateur.'],
  installed:()=>['Installée'],offline:()=>['Réessayer','Recherche impossible. Vérifie la connexion.'],failed:()=>['Réessayer','Téléchargement interrompu. Vérifie la connexion et la place libre.'],
  conflict:()=>['Voir la nouvelle version','Cette copie vient d’une ancienne signature. Désinstalle-la une fois, puis installe la nouvelle.']
 };
 const draw=()=>{const [label,hint]=TEXT[now.state](now);button.textContent=label;info.textContent=hint||help;button.disabled=['checking','downloading','installing'].includes(now.state);button.classList.toggle('new',['available','download','permission','confirm','reopen','conflict'].includes(now.state));browser.hidden=now.state!=='reopen'};
 button.onclick=()=>{
  quiet=false;
  if(now.state==='confirm'||now.state==='reopen')Update.confirm();
  else if(now.state==='conflict'||now.state==='download')Update.openPage();
  else if(['available','permission','failed'].includes(now.state))Update.install();
  else Update.check()
 };
 browser.onclick=()=>Update.openPage();
 addEventListener('app-update',({detail})=>{if(quiet&&!['available','download'].includes(detail.state))return;quiet=false;now=detail;draw()});
 button.hidden=false;button.textContent=TEXT.idle()[0];Update.check()
}
