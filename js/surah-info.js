/* Alif — what each surah is about, in a line, and its main topics.
   Short summaries for choosing what to memorize next; they don't replace a tafsīr.
   why = when Muslims commonly recite it, from well-known authentic narrations. */
(function (Q) {
  'use strict';

  Q.SURAH_TOPICS = [
    { id: 'tawhid', label: 'Who Allah is' },
    { id: 'protection', label: 'Protection' },
    { id: 'prayer', label: 'Prayer' },
    { id: 'judgment', label: 'The Last Day' },
    { id: 'stories', label: 'Stories' },
    { id: 'mercy', label: 'Mercy and hope' },
    { id: 'character', label: 'Good character' },
    { id: 'creation', label: 'Signs in creation' },
    { id: 'gratitude', label: 'Gratitude' },
    { id: 'patience', label: 'Patience' },
    { id: 'guidance', label: 'The Quran' },
    { id: 'law', label: 'Family and society' },
  ];

  const I = Q.SURAH_INFO = {};
  const add = (n, t, about, why) => { I[n] = { t: t.split(' '), about, why: why || null }; };

  add(1, 'prayer tawhid guidance', 'Praise of Allah, Lord of all the worlds, and a prayer to be guided on the straight path.', 'Recited in every unit of every prayer');
  add(2, 'guidance law stories', 'The longest surah: belief and its signs, Adam, the Children of Israel, and guidance for the first Muslim community. It holds Āyat al-Kursī (2:255).');
  add(3, 'stories patience tawhid', 'Maryam and the birth of ʿĪsā, standing firm after the battle of Uḥud, and faith in every prophet.');
  add(4, 'law character', 'Justice in the family: inheritance, the care of orphans, and the rights of women.');
  add(5, 'law stories', 'Keeping promises, what is lawful to eat, and the table sent down at the request of ʿĪsā’s disciples.');
  add(6, 'tawhid creation stories', 'Allah’s oneness shown in His creation, and Ibrāhīm searching the sky for his Lord.');
  add(7, 'stories judgment', 'Adam and Iblīs, then the prophets and their peoples: Nūḥ, Hūd, Ṣāliḥ, Lūṭ, Shuʿayb and Mūsā.');
  add(8, 'patience law', 'Lessons from the battle of Badr: trust in Allah, unity and obedience.');
  add(9, 'mercy law character', 'The only surah without the Bismillah: sincerity, the journey to Tabūk, and Allah accepting those who repent.');
  add(10, 'stories guidance creation', 'The Quran comes from Allah, His signs fill creation, and the people of Yūnus believed in time.');
  add(11, 'stories patience', 'Nūḥ, Hūd, Ṣāliḥ, Ibrāhīm, Lūṭ, Shuʿayb and Mūsā, told to strengthen the Prophet ﷺ: stand firm as you are commanded.');
  add(12, 'stories patience', 'The whole story of Yūsuf, from the well to the palace, and his father Yaʿqūb’s beautiful patience.');
  add(13, 'creation tawhid mercy', 'The thunder and the signs in the sky and the earth; hearts find rest in the remembrance of Allah.');
  add(14, 'stories gratitude prayer', 'Ibrāhīm’s prayers for Makkah and his children, and the good word that is like a good tree.');
  add(15, 'stories guidance', 'Allah guards the Quran, Adam is created and Iblīs refuses to bow, and the people of al-Ḥijr.');
  add(16, 'gratitude creation', 'Allah’s countless blessings, the bee and its honey among them, and a call to be grateful.');
  add(17, 'character guidance', 'The Night Journey of the Prophet ﷺ, kindness to parents, and how to live well.');
  add(18, 'stories guidance patience', 'The young men of the cave, the owner of two gardens, Mūsā and al-Khiḍr, and Dhul-Qarnayn.', 'Many read it every Friday');
  add(19, 'stories mercy', 'Zakariyyā and Yaḥyā, Maryam and the birth of ʿĪsā, and Ibrāhīm’s gentle words to his father.');
  add(20, 'stories guidance', 'Mūsā, from the fire on the mountain to Pharaoh’s court, told to comfort the Prophet ﷺ.');
  add(21, 'stories tawhid', 'One message carried by many prophets, from Ibrāhīm to Ayyūb, Yūnus and ʿĪsā.');
  add(22, 'prayer judgment', 'The Hajj and Ibrāhīm’s call to it, and the Day of Judgment.');
  add(23, 'character prayer creation', 'The believers who succeed, humble in their prayer, and the stages of our creation.');
  add(24, 'law character', 'Modesty and family life, and “Allah is the light of the heavens and the earth” (24:35).');
  add(25, 'guidance character', 'The Quran that tells right from wrong, and the qualities of the servants of the Most Merciful.');
  add(26, 'stories', 'Mūsā, Ibrāhīm, Nūḥ, Hūd, Ṣāliḥ, Lūṭ and Shuʿayb, each calling his people to Allah.');
  add(27, 'stories gratitude', 'Sulaymān, the ant and the hoopoe, and the Queen of Sabaʾ.');
  add(28, 'stories', 'The life of Mūsā, from his mother setting him on the river, and Qārūn and his wealth.');
  add(29, 'patience stories', 'Believers will be tested, and relying on other than Allah is as weak as a spider’s house.');
  add(30, 'creation tawhid', 'The Romans’ coming victory, and signs of Allah, among them the love and mercy between spouses.');
  add(31, 'character', 'Luqmān’s wise advice to his son.');
  add(32, 'judgment prayer creation', 'Creation, the Day of Judgment, and those who fall down in prostration.', 'The Prophet ﷺ recited it in Fajr on Fridays');
  add(33, 'law patience', 'The battle of the Trench, the Prophet’s ﷺ household, and sending blessings on him (33:56).');
  add(34, 'gratitude stories', 'Dāwūd and Sulaymān, and the people of Sabaʾ who turned away from gratitude.');
  add(35, 'creation tawhid', 'Allah creates and provides, and He alone answers prayer.');
  add(36, 'judgment creation stories', 'The messengers sent to a town, signs in creation, and the rising of the dead.');
  add(37, 'stories tawhid', 'The angels in ranks, Nūḥ, Ibrāhīm’s sacrifice, and Yūnus.');
  add(38, 'stories patience', 'Dāwūd, Sulaymān and the patience of Ayyūb, and the pride of Iblīs.');
  add(39, 'mercy tawhid judgment', 'Worship Allah sincerely, and “do not despair of the mercy of Allah” (39:53).');
  add(40, 'stories prayer mercy', 'A believer in Pharaoh’s court, and “call on Me, I will answer you” (40:60).');
  add(41, 'guidance judgment', 'The Quran explained in clear Arabic, and our own skin speaking on the Last Day.');
  add(42, 'character tawhid', 'Deciding matters by consultation, and the one religion of all the prophets.');
  add(43, 'judgment tawhid', 'Gold and comfort are small things next to the Hereafter.');
  add(44, 'judgment stories', 'The Quran sent down on a blessed night, and the end of Pharaoh.');
  add(45, 'creation judgment', 'Signs in creation, and every nation kneeling on the Day of Judgment.');
  add(46, 'character stories', 'Kindness to parents, the people of ʿĀd, and jinn who listened to the Quran.');
  add(47, 'patience judgment', 'Standing firm for the truth, and the rivers of Paradise.');
  add(48, 'mercy patience', 'The treaty of Ḥudaybiyah, called a clear victory.');
  add(49, 'character', 'Good manners: no mocking, no suspicion, no backbiting; we were made nations to know one another.');
  add(50, 'judgment creation', 'The rising of the dead, and Allah is closer to us than our jugular vein.', 'The Prophet ﷺ recited it in the Eid prayer');
  add(51, 'tawhid stories', 'The guests of Ibrāhīm, and “I created jinn and people only to worship Me” (51:56).');
  add(52, 'judgment', 'The Day of Judgment and the joys of Paradise.');
  add(53, 'guidance judgment', 'The Prophet’s ﷺ vision of Jibrīl, and every soul answers for its own deeds.');
  add(54, 'guidance stories', 'The moon split, past nations who denied, and “We have made the Quran easy to remember” (54:17).', 'The Prophet ﷺ recited it in the Eid prayer');
  add(55, 'gratitude creation mercy', 'Allah’s gifts, one after another, with the refrain “which of your Lord’s favours will you deny?”');
  add(56, 'judgment', 'The Inevitable Event, and the three groups people will be in.');
  add(57, 'character judgment', 'Spending for Allah’s sake, and this life as a passing game.');
  add(58, 'law character mercy', 'Allah heard a woman’s complaint about her husband, and manners in gatherings.');
  add(59, 'tawhid law', 'The Banū Naḍīr, and the beautiful names of Allah (59:22–24).');
  add(60, 'law character', 'Loyalty to the faith, and being fair to those who are not at war with you.');
  add(61, 'character stories', 'Do what you say, and ʿĪsā’s good news of a messenger to come.');
  add(62, 'prayer', 'The Friday prayer: leave trade when the call is made.', 'The Prophet ﷺ recited it in the Friday prayer');
  add(63, 'character', 'The signs of the hypocrites, and spend before death comes.', 'The Prophet ﷺ recited it in the Friday prayer');
  add(64, 'patience judgment', 'Tests in family and wealth, and fear Allah as much as you can.');
  add(65, 'law mercy', 'The rules of divorce, and “whoever fears Allah, He makes a way out for him” (65:2).');
  add(66, 'character mercy', 'The Prophet’s ﷺ household, and sincere repentance.');
  add(67, 'tawhid creation judgment', 'All dominion belongs to Allah, and life and death are a test of who does best.', 'The Prophet ﷺ recited it before sleeping');
  add(68, 'character patience', 'The Prophet’s ﷺ great character, and the owners of the garden.');
  add(69, 'judgment', 'The Reality: receiving your record in the right hand or the left.');
  add(70, 'judgment prayer character', 'People are anxious by nature, except those who keep up their prayers.');
  add(71, 'stories patience mercy', 'Nūḥ calls his people day and night, and asking forgiveness brings rain and blessings.');
  add(72, 'guidance tawhid', 'A group of jinn heard the Quran and believed.');
  add(73, 'prayer guidance', 'Standing at night in prayer, and reciting the Quran slowly and clearly (tartīl).');
  add(74, 'guidance judgment', 'Arise and warn: one of the first revelations.');
  add(75, 'judgment guidance', 'The Day of Rising, and “do not hurry your tongue” when the Quran is recited.');
  add(76, 'character judgment prayer', 'The reward of those who feed the poor, the orphan and the captive for Allah’s sake.', 'The Prophet ﷺ recited it in Fajr on Fridays');
  add(77, 'judgment', 'The Day of Sorting, with the refrain “woe that day to the deniers”.');
  add(78, 'judgment creation', 'The Great News of the Last Day, and signs of Allah in creation.');
  add(79, 'judgment stories', 'The soul taken at death, Mūsā and Pharaoh, and the Hour.');
  add(80, 'character judgment', 'He frowned at a blind man who came to learn: every person matters.');
  add(81, 'judgment', 'The sun folded up and the stars falling: the signs of the Last Day.');
  add(82, 'judgment', 'The sky split open, and noble angels who record every deed.');
  add(83, 'character judgment', 'Honest weights and measures, and the records of the good and the wicked.');
  add(84, 'judgment', 'The sky obeys its Lord, and receiving your record.');
  add(85, 'patience judgment', 'The people of the ditch, who were burned for their faith.');
  add(86, 'creation judgment', 'The night star, and every soul has a guardian over it.');
  add(87, 'tawhid guidance prayer', 'Glorify the name of your Lord, the Most High; the Hereafter is better and lasts.', 'The Prophet ﷺ recited it in the Friday and Eid prayers');
  add(88, 'judgment creation prayer', 'The Overwhelming Event, and the camel, the sky and the mountains as signs.', 'The Prophet ﷺ recited it in the Friday and Eid prayers');
  add(89, 'judgment character', 'Nations that were destroyed, honouring the orphan, and the soul at peace.');
  add(90, 'character', 'The steep path: freeing a slave and feeding the hungry.');
  add(91, 'character creation', 'Whoever purifies the soul succeeds; the she-camel of Thamūd.');
  add(92, 'character', 'Giving and fearing Allah, or holding back.');
  add(93, 'mercy gratitude character', 'Your Lord has not left you; care for the orphan and the one who asks.');
  add(94, 'mercy patience', 'With hardship comes ease, said twice.');
  add(95, 'creation judgment', 'The fig and the olive: people were created in the best form.');
  add(96, 'guidance prayer', 'The first revelation, “Read!”, and “prostrate and come near”.');
  add(97, 'guidance prayer', 'The Night of Decree, when the Quran came down, better than a thousand months.');
  add(98, 'tawhid prayer', 'The clear proof: worship Allah sincerely, pray and give zakāh.');
  add(99, 'judgment character', 'The earth tells its news, and an atom’s weight of good will be seen.');
  add(100, 'gratitude judgment', 'The charging horses, and how ungrateful people are to their Lord.');
  add(101, 'judgment', 'People like scattered moths, and the weighing of deeds.');
  add(102, 'character judgment', 'Competing for more keeps people busy until they reach the graves.');
  add(103, 'character patience', 'Everyone is at a loss, except those who believe, do good, and urge each other to truth and patience.');
  add(104, 'character', 'Against mocking people and hoarding wealth.');
  add(105, 'stories tawhid', 'Allah protected the Kaʿbah from the army of the elephant.');
  add(106, 'gratitude prayer', 'Thank the Lord of this House, who fed you and kept you safe.');
  add(107, 'character prayer', 'Those who neglect prayer and refuse even small kindnesses.');
  add(108, 'gratitude prayer', 'Al-Kawthar given to the Prophet ﷺ: so pray and sacrifice. The shortest surah.');
  add(109, 'tawhid', '“To you your religion, and to me mine.”', 'The Prophet ﷺ recited it in the sunnah prayer before Fajr');
  add(110, 'gratitude mercy', 'When Allah’s help and victory come, glorify your Lord and ask His forgiveness.');
  add(111, 'stories judgment', 'Abū Lahab and his wife, who fought the Prophet ﷺ.');
  add(112, 'tawhid protection', 'Allah is One and Eternal; He has no child and no equal.', 'The Prophet ﷺ said it equals a third of the Quran');
  add(113, 'protection', 'Seeking refuge with Allah from every evil around you.', 'Recited for protection, morning, evening and before sleep');
  add(114, 'protection', 'Seeking refuge with Allah from the whisperer within.', 'Recited for protection, morning, evening and before sleep');
})(window.Q = window.Q || {});
