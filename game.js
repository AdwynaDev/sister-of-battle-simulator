"use strict";

// SISTER OF BATTLE SIMULATOR — mini-campagne tactique, sans dépendances.
// Chaque case est numérotée de 0 à 79 sur une grille de 10 × 8.

const LARGEUR = 10;
const HAUTEUR = 8;
const PV_MAX = 12;
const PA_MAX = 3;
const CLE_SAUVEGARDE = "sororitas-campagne-v1";

const MISSIONS = [
  {
    titre: "Les portes de la pénitence",
    secteur: "Bastion d'Opale",
    texte: "Une patrouille hérétique occupe le parvis. Reprenez le bastion.",
    depart: 71,
    murs: [12,13,22,27,32,37,42,47,52,57,62,63],
    ennemis: [{position:14,pv:4},{position:26,pv:4},{position:45,pv:4}]
  },
  {
    titre: "Les cendres de la chapelle",
    secteur: "Chapelle Sainte-Vigile",
    texte: "La chapelle a été profanée. Purifiez les salles abandonnées.",
    depart: 74,
    murs: [11,12,13,16,26,31,36,41,46,51,56,61,62,63,66],
    ennemis: [{position:4,pv:5},{position:18,pv:4},{position:34,pv:4},{position:58,pv:5}]
  },
  {
    titre: "La dernière flamme",
    secteur: "Sanctuaire du Serment",
    texte: "Le chef insurgé attend derrière ses gardes. Le sanctuaire doit être repris.",
    depart: 75,
    murs: [11,12,17,22,27,32,37,42,47,52,57,62,67],
    ennemis: [{position:3,pv:5},{position:15,pv:7,chef:true},{position:24,pv:5},{position:48,pv:5}]
  }
];

const $ = (id) => document.getElementById(id);
const ecrans = ["menu", "help", "game", "result"];
const plateau = $("board");
let jeu = null;
let messages = [];

function montrerEcran(id) {
  ecrans.forEach((nom) => $(nom).classList.toggle("hidden", nom !== id));
  window.scrollTo(0, 0);
}

function afficherMessage(texte) {
  $("announcement").textContent = texte;
  messages.unshift(texte);
  messages = messages.slice(0, 7);
  $("log").replaceChildren();
  messages.forEach((message) => {
    const ligne = document.createElement("li");
    ligne.textContent = message;
    $("log").appendChild(ligne);
  });
}

function fabriquerMission(numero, pv = PV_MAX, foi = 0) {
  const modele = MISSIONS[numero];
  return {
    mission: numero,
    position: modele.depart,
    pv: Math.min(PV_MAX, pv),
    foi,
    pa: PA_MAX,
    tour: 1,
    ennemis: modele.ennemis.map((ennemi, index) => ({...ennemi, id: index})),
    termine: false
  };
}

function nouvelleCampagne() {
  jeu = fabriquerMission(0);
  messages = [];
  afficherMessage("La Soeur Séraphine entre en mission. Que l'Empereur guide ses pas.");
  sauvegarder(false);
  montrerEcran("game");
  afficherJeu();
}

function missionActuelle() { return MISSIONS[jeu.mission]; }
function colonne(position) { return position % LARGEUR; }
function ligne(position) { return Math.floor(position / LARGEUR); }
function distance(a,b) { return Math.abs(colonne(a)-colonne(b)) + Math.abs(ligne(a)-ligne(b)); }
function occupe(position) { return jeu.ennemis.some((e) => e.position === position && e.pv > 0); }
function mur(position) { return missionActuelle().murs.includes(position); }
function voisinage(position) {
  const liste = [];
  if (ligne(position) > 0) liste.push(position-LARGEUR);
  if (ligne(position) < HAUTEUR-1) liste.push(position+LARGEUR);
  if (colonne(position) > 0) liste.push(position-1);
  if (colonne(position) < LARGEUR-1) liste.push(position+1);
  return liste;
}

function deplacementsPossibles() {
  if (!jeu || jeu.termine || jeu.pa < 1) return [];
  return voisinage(jeu.position).filter((position) => !mur(position) && !occupe(position));
}

// La ligne entre deux cases suit les centres des cases (algorithme de Bresenham).
function ligneDeVue(depart, arrivee) {
  let x = colonne(depart), y = ligne(depart);
  const xFin = colonne(arrivee), yFin = ligne(arrivee);
  const dx = Math.abs(xFin-x), dy = Math.abs(yFin-y);
  const sx = x < xFin ? 1 : -1, sy = y < yFin ? 1 : -1;
  let erreur = dx-dy;
  while (x !== xFin || y !== yFin) {
    const doubleErreur = 2*erreur;
    if (doubleErreur > -dy) { erreur -= dy; x += sx; }
    if (doubleErreur < dx) { erreur += dx; y += sy; }
    if (x === xFin && y === yFin) break;
    if (mur(y*LARGEUR+x)) return false;
  }
  return true;
}

function aPortee(depart, arrivee, portee) {
  return Math.max(Math.abs(colonne(depart)-colonne(arrivee)),Math.abs(ligne(depart)-ligne(arrivee))) <= portee
    && ligneDeVue(depart,arrivee);
}

function afficherJeu() {
  if (!jeu) return;
  const mission = missionActuelle();
  $("mission-number").textContent = `Mission ${jeu.mission+1} / ${MISSIONS.length}`;
  $("mission-title").textContent = mission.titre;
  $("mission-story").textContent = mission.texte;
  $("sector-label").textContent = mission.secteur;
  $("hp-label").textContent = `${jeu.pv} / ${PV_MAX}`;
  $("hp-bar").style.width = `${(jeu.pv/PV_MAX)*100}%`;
  $("faith-label").textContent = jeu.foi;
  $("ap-label").textContent = `${jeu.pa} / ${PA_MAX}`;
  $("turn-label").textContent = jeu.tour;
  $("enemy-label").textContent = jeu.ennemis.length;
  $("ap-dots").replaceChildren();
  for (let i=0;i<PA_MAX;i++) {
    const point=document.createElement("span");
    if (i<jeu.pa) point.className="active";
    $("ap-dots").appendChild(point);
  }
  $("heal").disabled = jeu.pa<2 || jeu.pv===PV_MAX || jeu.termine;
  $("end-turn").disabled = jeu.termine;
  const mouvements = deplacementsPossibles();
  plateau.replaceChildren();
  for (let position=0;position<LARGEUR*HAUTEUR;position++) {
    const caseHtml = document.createElement("button");
    caseHtml.type="button";
    caseHtml.className="tile floor";
    caseHtml.dataset.position=String(position);
    caseHtml.setAttribute("role","gridcell");
    const ennemi=jeu.ennemis.find((e)=>e.position===position);
    if (mur(position)) {
      caseHtml.className="tile wall"; caseHtml.textContent="▦";
      caseHtml.setAttribute("aria-label","Mur");caseHtml.disabled=true;
    } else if (position===jeu.position) {
      caseHtml.className="tile player";caseHtml.textContent="⚜";
      caseHtml.setAttribute("aria-label","Sœur Séraphine");
    } else if (ennemi) {
      caseHtml.className="tile enemy";
      if (jeu.pa>=2 && aPortee(jeu.position,position,4)) caseHtml.classList.add("target");
      caseHtml.textContent=ennemi.chef?"♛":"◆";
      caseHtml.title=`${ennemi.chef?"Chef hérétique":"Hérétique"} : ${ennemi.pv} PV`;
      caseHtml.setAttribute("aria-label",caseHtml.title);
    } else if(mouvements.includes(position)) {
      caseHtml.className="tile move";caseHtml.textContent="·";
      caseHtml.setAttribute("aria-label","Case accessible");
    } else {
      caseHtml.setAttribute("aria-label","Case libre hors de portée");
    }
    plateau.appendChild(caseHtml);
  }
}

function clicCase(position) {
  if (!jeu || jeu.termine) return;
  const ennemi=jeu.ennemis.find((e)=>e.position===position);
  if(ennemi) { tirer(ennemi);return; }
  if(!deplacementsPossibles().includes(position)) {
    afficherMessage(jeu.pa===0?"Plus de points d'action : terminez le tour.":"Destination inaccessible : avancez sur une case verte.");
    return;
  }
  jeu.position=position;
  jeu.pa--;
  afficherMessage("La Sœur avance avec détermination. −1 PA.");
  afficherJeu();
}

function tirer(ennemi) {
  if (jeu.pa<2) { afficherMessage("Il faut 2 PA pour tirer au bolter.");return; }
  if (!aPortee(jeu.position,ennemi.position,4)) { afficherMessage("Cible trop éloignée ou masquée par un mur.");return; }
  jeu.pa-=2;
  const degats=3;
  ennemi.pv-=degats;
  if(ennemi.pv<=0) {
    jeu.ennemis=jeu.ennemis.filter((e)=>e.id!==ennemi.id);
    jeu.foi++;
    afficherMessage(`Bolter : ${degats} dégâts. Ennemi éliminé ! +1 Foi.`);
  } else {
    afficherMessage(`Bolter : ${degats} dégâts. Il reste ${ennemi.pv} PV à la cible.`);
  }
  if (jeu.ennemis.length===0) { victoire();return; }
  afficherJeu();
}

function prier() {
  if (!jeu || jeu.termine || jeu.pa<2 || jeu.pv===PV_MAX) return;
  jeu.pa-=2;
  const avant=jeu.pv;
  jeu.pv=Math.min(PV_MAX,jeu.pv+3);
  afficherMessage(`Prière exaucée : +${jeu.pv-avant} PV. −2 PA.`);
  afficherJeu();
}

function tourEnnemi() {
  if (!jeu || jeu.termine) return;
  jeu.pa=0;
  // Copie de la liste pour éviter les effets de bord durant les actions.
  for (const ennemi of [...jeu.ennemis]) {
    if (jeu.pv<=0) break;
    if (aPortee(ennemi.position,jeu.position,3)) {
      jeu.pv=Math.max(0,jeu.pv-2);
      afficherMessage(`${ennemi.chef?"Le chef":"Un hérétique"} ouvre le feu : −2 PV.`);
      continue;
    }
    const libres=voisinage(ennemi.position).filter((p)=>!mur(p)&&!occupe(p)&&p!==jeu.position);
    libres.sort((a,b)=>distance(a,jeu.position)-distance(b,jeu.position));
    if(libres.length && distance(libres[0],jeu.position)<distance(ennemi.position,jeu.position)) {
      ennemi.position=libres[0];
    }
  }
  if(jeu.pv<=0) { defaite();return; }
  jeu.tour++;
  jeu.pa=PA_MAX;
  afficherMessage(`Tour ${jeu.tour}. Les points d'action sont restaurés.`);
  afficherJeu();
  sauvegarder(false);
}

function victoire() {
  jeu.termine=true;
  const derniere=jeu.mission===MISSIONS.length-1;
  $("result-kicker").textContent=derniere?"Campagne accomplie":"Mission accomplie";
  $("result-icon").textContent="⚜";
  $("result-title").textContent=derniere?"Le sanctuaire est délivré":"Le secteur est purifié";
  $("result-text").textContent=derniere
    ? `La Sœur Séraphine a repris les trois secteurs. Foi gagnée : ${jeu.foi}. L'Empereur protège !`
    : `Vous avez survécu avec ${jeu.pv} PV. La campagne continue : préparez-vous à la prochaine mission.`;
  $("result-next").textContent=derniere?"Recommencer une campagne":"Mission suivante";
  if(derniere) localStorage.removeItem(CLE_SAUVEGARDE);
  else {
    // La prochaine mission est prête pour une reprise même si l'on quitte cet écran.
    const suivante=fabriquerMission(jeu.mission+1,Math.min(PV_MAX,jeu.pv+4),jeu.foi);
    try {localStorage.setItem(CLE_SAUVEGARDE,JSON.stringify(suivante));} catch(erreur) { /* stockage facultatif */ }
  }
  actualiserEtatSauvegarde();
  montrerEcran("result");
}

function prochaineMission() {
  if (!jeu || jeu.mission===MISSIONS.length-1) { nouvelleCampagne();return; }
  // Un repos entre les missions restaure 4 PV sans dépasser le maximum.
  jeu=fabriquerMission(jeu.mission+1,Math.min(PV_MAX,jeu.pv+4),jeu.foi);
  messages=[];
  afficherMessage("Un bref repos restaure jusqu'à 4 PV. Nouvelle mission !");
  sauvegarder(false);
  montrerEcran("game");
  afficherJeu();
}

function defaite() {
  jeu.termine=true;
  localStorage.removeItem(CLE_SAUVEGARDE);
  actualiserEtatSauvegarde();
  $("result-kicker").textContent="Défaite";
  $("result-icon").textContent="✝";
  $("result-title").textContent="La flamme s'est éteinte";
  $("result-text").textContent="La Sœur Séraphine est tombée au combat. Son serment demeure. Recommencez la campagne pour retenter votre chance.";
  $("result-next").textContent="Recommencer la campagne";
  montrerEcran("result");
}

function sauvegarder(annoncer=true) {
  if (!jeu || jeu.termine) return;
  try {
    localStorage.setItem(CLE_SAUVEGARDE,JSON.stringify(jeu));
    actualiserEtatSauvegarde();
    if(annoncer) afficherMessage("Campagne sauvegardée sur cet ordinateur.");
  } catch(erreur) {
    if(annoncer) afficherMessage("Impossible de sauvegarder : stockage du navigateur indisponible.");
  }
}

function lireSauvegarde() {
  try {
    const texte=localStorage.getItem(CLE_SAUVEGARDE);
    if(!texte) return null;
    const valeur=JSON.parse(texte);
    if(!valeur || !Number.isInteger(valeur.mission) || valeur.mission<0 || valeur.mission>=MISSIONS.length
      || !Number.isInteger(valeur.position) || valeur.position<0 || valeur.position>=80
      || !Number.isInteger(valeur.pv) || valeur.pv<=0 || valeur.pv>PV_MAX
      || !Number.isInteger(valeur.pa) || valeur.pa<0 || valeur.pa>PA_MAX
      || !Number.isInteger(valeur.tour) || valeur.tour<1
      || !Number.isInteger(valeur.foi) || valeur.foi<0
      || !Array.isArray(valeur.ennemis) || valeur.ennemis.length>10
      || valeur.ennemis.some((e)=>!Number.isInteger(e.position)||e.position<0||e.position>=80||!Number.isInteger(e.pv)||e.pv<=0||e.pv>10)
    ) return null;
    return valeur;
  } catch(erreur) { return null; }
}

function actualiserEtatSauvegarde() {
  const existe=!!lireSauvegarde();
  $("load-game").disabled=!existe;
  $("save-status").textContent=existe?"Une campagne sauvegardée est disponible.":"Aucune sauvegarde disponible.";
}

function chargerCampagne() {
  const sauvegarde=lireSauvegarde();
  if(!sauvegarde) {actualiserEtatSauvegarde();return;}
  jeu=sauvegarde;
  messages=[];
  afficherMessage("Sauvegarde chargée. Reprenez votre mission.");
  montrerEcran("game");
  afficherJeu();
}

plateau.addEventListener("click",(evenement)=>{
  const caseHtml=evenement.target.closest("button[data-position]");
  if(caseHtml) clicCase(Number(caseHtml.dataset.position));
});
$("new-game").addEventListener("click",nouvelleCampagne);
$("load-game").addEventListener("click",chargerCampagne);
$("how-to").addEventListener("click",()=>montrerEcran("help"));
document.querySelectorAll("[data-back-menu]").forEach((bouton)=>bouton.addEventListener("click",()=>montrerEcran("menu")));
$("menu-from-game").addEventListener("click",()=>{sauvegarder(false);montrerEcran("menu");});
$("heal").addEventListener("click",prier);
$("end-turn").addEventListener("click",tourEnnemi);
$("save-game").addEventListener("click",()=>sauvegarder(true));
$("result-next").addEventListener("click",prochaineMission);
actualiserEtatSauvegarde();
montrerEcran("menu");
