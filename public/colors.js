// Which of the two people gets the orange circle. By default the first one. If the names suggest that the second
// is a woman and the first is not, the two colours trade places. Only colours change: order, answers and scores do not.
// It is a guess from common first names and stays on this device. Names it doesn't know keep the default.
const WOMEN = new Set(`aisha alev aleyna amanda ana ananya anastasia andreea anna arzu ashley asli asuman asya ava aybuke ayca aycan aylin aynur ayse aysegul aysel aysenur
aysun azra bahar banu basak beatriz begum bengu berfin berna betul beyza beyzanur burcu buse busra busranur cagla camila camille cansel cansu carmen
cemre ceren ceyda chloe cigdem claudia damla defne derya didem dilan dilara dilek duygu ebru ece ecrin eda ekaterina ela elcin elena elif elvan emel
emily emine emma esin esma esra eylem eylul ezgi fadime fatima fatma feride fernanda feyza figen filiz fulya funda gabriela gamze gizem gonca gul
gulay gulcan gulsah gulsen gulten gunes hacer hande hatice havva hazal hilal hulya ilayda ilknur ipek irem irina irmak isabella jale jennifer jessica
julia juliana kader kadriye kevser kubra lale larissa laura layla lea leyla lucia maria mariam marie marta melek melike melis melisa meltem merve
meryem mia mine miray muge mukaddes natali natalia natalie nataly natasha naz nazan nazli neha nehir nermin neslihan nesrin nihal nil nilay nilgun nisa nisanur nour nur nuray
nurcan nurgul nursel olga olivia oya oyku ozge ozlem paula pelin perihan pinar pooja priya rabia reyhan rukiye ruya saadet sanem sara sarah seda seher
selen selin sema semra sena senem serap serpil sevda sevgi sevil sevim sevinc sibel sila simge sofia songul sophia sude sukran sule sultan sumeyye
svetlana tatiana tuana tuba tugba tugce tulay ulku valentina yagmur yaren yasemin yelda yeliz yesim yildiz zahra zehra zeynep zuhal zumra`.split(/\s+/));
const MEN = new Set(`ahmed ahmet alexei ali alper alperen amit anil antonio arda arjun atakan aydin ayhan aykut baha baran baris batuhan berk berkant berkay berke bilal
bora bulent burak burhan can caner carlos celal cem cemal cenk cihan daniel david devrim diego dmitry dogan dogukan doruk efe emir emirhan emre enes
ensar ercan erdem eren erhan erkan erol ersin ertugrul fatih ferhat fikret firat furkan gokay gokhan gorkem gurkan hakan halil halit hamza harun hasan
hassan hugo huseyin ibrahim ilhan ilker ilyas isa ismail ivan jack james joao john jose juan kaan kadir kamil kemal kenan kerem kerim khalid koray
levent liam louis lucas luis mahmut marco mateo mehmet mert mesut metin michael miguel mikhail mohamed mohammed mucahit muhammad muhammed muhammet
murat musa mustafa necati nihat noah oguz oguzhan okan oliver omar omer onur orhan orkun osman ozan ozgur paulo pedro pierre polat rahul raj ramazan
recep ridvan robert rohan salih samet sarp sedat selcuk selim semih serdar sergei serhat serkan sinan soner suat suleyman taha tahir tamer taner tarik
tayfun thomas tolga tuncay turgut ugur umit veli vladimir volkan william yakup yasin yavuz yigit yunus yusuf zafer zeki`.split(/\s+/));

const score = (name) => {
  const words = String(name ?? "").toLocaleLowerCase("tr").replaceAll("ı", "i").normalize("NFD").replace(/\p{M}/gu, "").split(/[^\p{L}]+/u);
  for (const w of words) if (WOMEN.has(w)) return 1; else if (MEN.has(w)) return -1;
  return 0;
};
export const swapped = (a, b) => score(b) > score(a);
