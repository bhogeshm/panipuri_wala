// Phone calls and messages. pay = share of the level target; busy = seconds with your hands off the cart.
export const WHO = { maa: 'Maa', papa: 'Papa', didi: 'Didi', beti: 'Pinky (daughter)', raju: 'Raju (helper)', gupta: 'Gupta Suppliers', bunty: 'Bunty (friend)', unknown: 'Unknown number' };
export const ASKS = [
  ['maa', 'call', 'Beta, my BP medicine is finished. Can you send money today?'],
  ['papa', 'call', 'The scooter has stopped again. The mechanic wants money before he opens it.'],
  ['didi', 'msg', 'Bhaiya, exam form closes tonight. Can you pay the fee?'],
  ['beti', 'msg', 'Papa, school picnic money is due tomorrow. Everyone is going!'],
  ['maa', 'msg', 'Beta, the gas cylinder is over and guests are coming.'],
  ['papa', 'msg', 'Electricity bill came. Last date is today, son.'],
  ['didi', 'call', 'Bhaiya, my phone screen broke and online class is at six!'],
  ['beti', 'call', 'Papa, my school shoes are torn. Ma’am scolded me today.'],
];
export const BUSINESS = [
  ['raju', 'call', 'Boss, the mixer motor has burnt out. Shall I get it repaired?'],
  ['gupta', 'msg', 'Potato price is going up. Pay the advance today to hold your rate.'],
  ['raju', 'msg', 'Boss, two boys worked double shift. Can we pay their overtime?'],
  ['gupta', 'call', 'Your last bill is still open. Please clear it today.'],
  ['raju', 'call', 'Boss, the delivery auto had a small accident. Nobody is hurt, but it needs repair.'],
];
export const TALKS = [
  ['beti', 'call', 'Papa, when are you coming home? I made a drawing of your cart.', 'Ask about the drawing'],
  ['maa', 'call', 'Did you eat something, beta? You sound tired.', 'Talk to her'],
  ['papa', 'call', 'I sold panipuri on that road too, you know. How is the crowd?', 'Tell him about the day'],
  ['didi', 'call', 'Bhaiya, I am so nervous about tomorrow’s test.', 'Calm her down'],
  ['beti', 'msg', 'Papa, I got a star in maths today!', 'Send a voice note'],
];
export const TRICKS = [
  ['unknown', 'msg', 'Dear customer, your KYC has expired. Share the OTP now or your account will be blocked.', 'Share the OTP'],
  ['unknown', 'call', 'Congratulations! You won a lottery. Pay a small processing fee to claim it.', 'Pay the fee'],
  ['bunty', 'msg', 'Bro, urgent. Lend me some money, I will return double. Promise.', 'Send the money'],
];

// What is spoken, in Roman Hindi. Keys match the clips in voice/voices.json.
export const HINDI = {
  ask0: 'Beta, meri BP ki dawai khatam ho gayi hai. Aaj paise bhej doge?', ask1: 'Beta, scooter phir se band ho gaya. Mechanic pehle paise maang raha hai.', ask2: 'Bhaiya, exam ka form aaj raat band ho jayega. Fees bhar doge?', ask3: 'Papa, kal school picnic ke paise dene hain. Sab ja rahe hain!',
  ask4: 'Beta, gas cylinder khatam ho gaya hai, aur mehmaan aa rahe hain.', ask5: 'Beta, bijli ka bill aaya hai. Aaj aakhri tareekh hai.', ask6: 'Bhaiya, mere phone ki screen toot gayi! Chhe baje online class hai.', ask7: 'Papa, mere school ke joote phat gaye. Madam ne aaj daanta.',
  biz0: 'Boss, mixer ki motor jal gayi. Theek karwa doon?', biz1: 'Aloo ka daam badhne wala hai. Aaj advance de do, toh rate pakka.', biz2: 'Boss, do ladkon ne double shift ki hai. Unka overtime de dein?', biz3: 'Aapka pichhla bill abhi baaki hai. Aaj chuka dijiye.', biz4: 'Boss, delivery auto ka chhota sa accident ho gaya. Sab theek hain, par auto banwana padega.',
  talk0: 'Papa, aap ghar kab aaoge? Maine aapke thele ki drawing banayi hai!', talk1: 'Beta, kuch khaya ki nahi? Thake hue lag rahe ho.', talk2: 'Maine bhi usi sadak par panipuri bechi hai. Aaj bheed kaisi hai?', talk3: 'Bhaiya, kal ke test ka bahut darr lag raha hai.', talk4: 'Papa, aaj mujhe ganit mein star mila!',
  trick1: 'Badhai ho! Aapki lottery lagi hai. Inaam lene ke liye chhoti si fees bhejiye.', trick2: 'Bhai, bahut urgent hai. Thode paise de de, double lautaunga. Pakka!',
};
[[ASKS, 'ask'], [BUSINESS, 'biz'], [TALKS, 'talk'], [TRICKS, 'trick']].forEach(([a, k]) => a.forEach((e, i) => e.id = k + i));
const FILL = { aloo: 'Aloo filling wala', chana: 'Chana filling wala' }, PANI = { teekha: 'teekha wala', pudina: 'medium teekha', imli: 'meetha wala', hing: 'hing wala' };
export const orderLine = (w, own) => `Bhaiya, panipuri dena! ${FILL[w.fill[0]]}, ${w.pani === 'special' ? `aur aapka mashhoor ${own} paani` : PANI[w.pani]}!${w.fill.slice(1).map(x => ({ onion: ' Aur pyaaz daal ke!', sev: ' Aur sev daal ke!', meetha: ' Aur meethi chutney bhi!' })[x]).join('')}`;
export const SAY = {
  no_teekha: 'Bhaiya, ye wala nahi! Thoda aur teekha!', no_pudina: 'Arre bhaiya, ye wala nahi! Medium wala!', no_imli: 'Bhaiya, ye wala nahi! Meetha wala maanga tha!', no_hing: 'Bhaiya, ye wala nahi! Hing wala!', no_aloo: 'Bhaiya, ye wala nahi! Aloo wala!', no_chana: 'Bhaiya, ye wala nahi! Chana wala!',
  wah1: 'Waah bhaiya, maza aa gaya!', wah2: 'Ekdum mast!', sukha: 'Bhaiya, sukhi puri?', nosukha: 'Sukhi puri nahi di? Ab nahi aaunga!', nosukha_f: 'Sukhi puri nahi di? Ab nahi aaungi!', two: 'Bhaiya, do plate dena!', three: 'Bhaiya, teen plate dena!', plate: 'Bhaiya, pehle plate toh do!', slow: 'Kitna time lagega bhaiya? Main ja raha hoon!', slow_f: 'Kitna time lagega bhaiya? Main ja rahi hoon!', dirty: 'Bhaiya, pehle haath dho lo!', dog: 'Bhaiya, kutta! Kutta!',
  film1: 'Bhaiya, is paani mein sirf mirch nahi, jazbaat hain!', film2: 'Dil toote toh toote, par puri nahi tootni chahiye!', film3: 'Zindagi pheeki thi bhaiya, aapne teekhi bana di!', film4: 'Pyaar ek baar hota hai, par panipuri baar baar!', rage1: 'Teekha maanga tha bhaiya, dhokha nahi!', rage2: 'Aaj aapne puri nahi, mera bharosa toda hai!', filmsukha: 'Sukhi puri ke bina ye kahani adhoori hai bhaiya!',
  hero_start: 'Aaj is gali mein sirf ek naam goonjega, meri panipuri!', hero_win: 'Thela chhota hai, par sapne bahut bade hain!', hero_lose: 'Haara nahi hoon main, bas aaj paani thoda kam pad gaya!', hero_combo: 'Jab tak saans hai, ye haath nahi rukenge!', hero_upi: 'Nakli screenshot se pet nahi bharta sahab!',
  entry1: 'Bhaiya, main aa gaya hoon! Ab is gali mein toofan aayega!', entry1_f: 'Bhaiya, main aa gayi hoon! Ab is gali mein toofan aayega!', entry2: 'Bhookh ne bulaya hai, aur kismat yahan le aayi hai!', entry3: 'Naam yaad rakhna bhaiya, main panipuri ka purana deewana hoon!', entry3_f: 'Naam yaad rakhna bhaiya, main panipuri ki purani deewani hoon!',
  film5: 'Ye panipuri nahi, seedha dil pe vaar hai!', film6: 'Aansu mirchi ke hain bhaiya, par khushi sachchi hai!', film7: 'Duniya ek taraf, aur aapki panipuri ek taraf!', film8: 'Aaj toh is paani ne meri rooh tak bhigo di!',
  rage3: 'Bhaiya! Ye puri nahi, mere armaanon ka khoon hai!', rage4: 'Itna bada dhokha? Woh bhi panipuri mein?', rage5: 'Maine aap par bharosa kiya, aur aapne galat paani bhar diya!',
  filmslow: 'Intezaar ki bhi ek hadd hoti hai bhaiya! Main ja raha hoon!', filmslow_f: 'Intezaar ki bhi ek hadd hoti hai bhaiya! Main ja rahi hoon!', bye1: 'Main phir aaunga bhaiya, ye mera vaada hai!', bye1_f: 'Main phir aaungi bhaiya, ye mera vaada hai!', friends1: 'Dosti pakki hai, par aakhri puri meri!',
  hero_start2: 'Paani thanda hai, par iraade garam hain!', hero_start3: 'Jab mera matka bolta hai, toh poori gali sunti hai!', hero_combo2: 'Ye haath nahi, machine hai machine!', hero_combo3: 'Rukna maine seekha nahi, aur ginna aapne!', hero_last: 'Din dhal raha hai, par mera junoon nahi!', hero_insp: 'Sahab, mere thele par dhool nahi, sirf usool milenge!', hero_trick: 'Laalach buri bala hai, aur main usse bada khiladi hoon!',
  sw1: 'Aaram se bhaiya, main toh yahin rehne aaya hoon!', sw1_f: 'Aaram se bhaiya, main toh yahin rehne aayi hoon!', sw2: 'Panipuri bana rahe ho ya Taj Mahal?', sw3: 'Mere baal safed hone se pehle bana doge na?', sw4: 'Koi jaldi nahi bhaiya, agle janam mein kha lenge!',
  sx1: 'Waah! Maanga kuch, mila kuch! Jaadugar ho kya?', sx2: 'Kaan mein bhi aloo bhar rakha hai kya bhaiya?', sx3: 'Bahut badhiya! Bas wahi nahi diya, jo maanga tha!', sx4: 'Arre waah, surprise! Aaj mera janamdin hai kya?', st1: 'Ye teekha hai? Isse teekhi toh meri saas ki baatein hain!',
  sb1: 'Puri todne ka medal milta hai kya?', sb2: 'Shabaash! Ek aur puri shaheed ho gayi!', sq1: 'Ye panipuri hai ya swimming pool?', sq2: 'Theek hai, bhookh mein sab chalta hai!', sd1: 'Haath dhona mana hai kya bhaiya?', sd2: 'Ye mitti wala flavour muft hai kya?', sp1: 'Haath mein doge kya? Plate ka budget nahi hai?', sc1: 'Itne paise? Puri mein sona bhara hai kya?', sf1: 'Baat kar lo bhaiya, hum toh sajawat ke liye khade hain!', sg1: 'Khaane layak hai! Ise meri sabse badi taareef samjho!',
  sp_star_in: 'Autograph baad mein! Pehle panipuri!', sp_star_ok: 'Is thele pe toh poori film ban sakti hai!', sp_star_bad: 'Cut! Cut! Ek aur take, is baar sahi wala!', sp_star_sad: 'Ye scene toh flop ho gaya bhai.',
  sp_neta_in: 'Bhaiyon aur behno! Aaj main khud panipuri khaunga!', sp_neta_bad: 'Ye panipuri nahi, mere khilaaf saazish hai!', sp_neta_bill: 'Bill? Main toh janta ka sevak hoon!', sp_neta_pay: 'Himmat hai tummein! Ye lo, double paise!', sp_neta_ok: 'Is thele ko mera poora samarthan hai!', sp_neta_no: 'Tum mujhe jaante nahi ho! Main paise nahi doonga!',
  sp_tour_in: 'Namaste bhaiya! One panipuri please! Very, very teekha!', sp_tour_fire: 'Oh my God! Paani! Paani! My mouth is on fire!', sp_tour_sweet: 'Meetha please, bhaiya! Only meetha!', sp_tour_bad: 'Bhaiya, this is not what I ordered!', sp_tour_ok: 'Best street food in the world! Shukriya, bhaiya!',
  sp_boy_in: 'Bhaiya, pehli date hai! Izzat rakh lena!', sp_girl_in: 'Dekhte hain, inki pasand kitni achhi hai!', sp_boy_bad: 'Bhaiya, sabke saamne izzat ka falooda kar diya!', sp_girl_bad: 'Agli baar pizza khayenge!', sp_boy_ok: 'Bhaiya, shaadi mein stall aapka hi lagega!',
  no_special: 'Bhaiya, ye wala nahi! Aapka apna khaas paani!', fam1: 'Suna hai, aapka khaas paani poore shehar mein mashhoor hai!', fam2: 'Main sirf aapke khaas paani ke liye aaya hoon!', fam2_f: 'Main sirf aapke khaas paani ke liye aayi hoon!',
  papa_win: 'Beta, aaj tune mera sar garv se ooncha kar diya!', maa_lose: 'Himmat mat haarna beta. Maa ka aashirwad tumhare saath hai.',
};

export const REPLY = {
  good_maa: 'Jeete raho beta. Apna dhyaan rakhna.', bad_maa: 'Theek hai beta, koi baat nahi.', good2_maa: 'Mera beta laakhon mein ek hai! Bhagwan tera bhala kare!', bad2_maa: 'Maa hoon beta, teri aawaaz se hi tera dard samajh leti hoon.',
  good_papa: 'Shabaash beta. Mujhe tum par garv hai.', bad_papa: 'Achha, main kuch dekhta hoon.', good2_papa: 'Aaj mujhe mere budhape ka sahara mil gaya beta!', bad2_papa: 'Mushkil waqt hai beta, par hum jhukenge nahi.',
  good_didi: 'Thank you bhaiya! Aap sabse achhe ho!', bad_didi: 'Theek hai bhaiya. Main samajhti hoon.', good2_didi: 'Mera bhaiya, mera superhero hai!', bad2_didi: 'Paise kam hain bhaiya, par hausla nahi! Main sambhal loongi.',
  good_beti: 'Thank you Papa! I love you!', bad_beti: 'Theek hai Papa. Jaldi aana.', good2_beti: 'Mere Papa duniya ke sabse bade hero hain!', bad2_beti: 'Papa, mujhe paise nahi, bas aap chahiye.',
  good_raju: 'Theek hai boss, ho jayega!', bad_raju: 'Theek hai boss, baad mein dekhte hain.', good2_raju: 'Boss, aapke liye toh jaan bhi haazir hai!', bad2_raju: 'Boss, Raju ne haar maanna nahi seekha!',
  good_gupta: 'Bahut badhiya. Dhanyavaad.', bad_gupta: 'Theek hai, par jaldi kar dijiye.', good2_gupta: 'Dhande mein aapki zubaan sone jaisi hai!', bad2_gupta: 'Hisaab toh dena padega, aaj nahi toh kal!',
  good_bunty: 'Thank you bhai! Tu asli dost hai!', bad_bunty: 'Arre yaar, aise dost hote hain?', good2_bunty: 'Teri meri yaari, sab pe bhaari!', bad2_bunty: 'Yaari mein hisaab? Dil tod diya bhai!',
};
