"""A hundred more cartoon (hero) monsters for future games: eight families, each across the five elements and wind
(金 metal, 木 wood, 水 water, 火 fire, 土 earth, 風 wind). Original designs. One line each:
(id, family, element, zh, en, prompt, about_zh, about_en). Prompts stay short: CLIP reads 77 tokens.
"""

FAMILIES = {
    'slime': ('史萊姆系', 'Slimes'), 'dragon': ('龍系', 'Dragons'), 'nature': ('自然系', 'Nature'), 'beast': ('魔獸系', 'Beasts'),
    'object': ('物質系', 'Objects'), 'demon': ('惡魔系', 'Demons'), 'undead': ('殭屍系', 'Undead'), 'lord': ('魔王', 'Demon Lords'),
}
ELEMENTS = {
    'metal': ('金', 'Metal', 'silver and gold'), 'wood': ('木', 'Wood', 'green and brown'), 'water': ('水', 'Water', 'blue and aqua'),
    'fire': ('火', 'Fire', 'red and orange'), 'earth': ('土', 'Earth', 'brown and ochre'), 'wind': ('風', 'Wind', 'white and teal'),
}

L = [
    # ---- slimes ----
    ('ember_jelly', 'slime', 'fire', '火焰史萊姆', 'Ember Jelly', 'round red jelly blob monster with little flames dancing on top, glowing orange core, cheerful eyes', '身上的火苗是牠的心情，越開心燒得越旺。', 'Its little flames burn brighter when it is happy.'),
    ('dew_jelly', 'slime', 'water', '水珠史萊姆', 'Dew Jelly', 'round clear blue water jelly blob monster, bubbles floating inside it, happy face', '透明的身體裡永遠有泡泡在轉。', 'Bubbles keep turning inside its clear body.'),
    ('moss_jelly', 'slime', 'wood', '苔蘚史萊姆', 'Moss Jelly', 'round green jelly blob monster covered with moss and tiny white flowers, leaf on its head', '在森林裡睡太久，身上長滿了苔蘚。', 'It slept in the forest so long that moss grew all over it.'),
    ('mud_jelly', 'slime', 'earth', '泥巴史萊姆', 'Mud Jelly', 'brown mud blob monster with pebbles stuck in it, drippy, sleepy half-closed eyes', '走過的地方都留下一條泥巴路。', 'It leaves a trail of mud wherever it goes.'),
    ('iron_jelly', 'slime', 'metal', '鐵盔史萊姆', 'Helmet Jelly', 'grey metal jelly blob monster wearing a little iron helmet with rivets, brave eyebrows', '撿到一頂頭盔，就以為自己是騎士。', 'It found a helmet and decided it was a knight.'),
    ('cloud_jelly', 'slime', 'wind', '雲朵史萊姆', 'Cloud Jelly', 'a fluffy white cloud monster floating, round puffy body, sleepy face, small wind swirls around it', '輕飄飄的，風一吹就跑。', 'So light that any breeze carries it off.'),
    ('magma_jelly', 'slime', 'fire', '熔岩史萊姆', 'Magma Jelly', 'large dark red magma blob monster with cracks of glowing lava, smoking, grumpy face', '脾氣很差，一碰就噴岩漿。', 'Bad-tempered: touch it and it spits lava.'),
    ('frost_jelly', 'slime', 'water', '冰晶史萊姆', 'Frost Jelly', 'pale icy blue jelly blob monster with ice crystals growing on its back, frosty breath', '走到哪裡，哪裡就結霜。', 'Frost forms wherever it goes.'),
    ('gold_jelly', 'slime', 'metal', '黃金史萊姆', 'Gold Jelly', 'gleaming golden jelly blob monster with coins floating inside it, greedy grin', '吞下的金幣都還在肚子裡。', 'Every coin it ever swallowed is still inside.'),
    ('bud_jelly', 'slime', 'wood', '花苞史萊姆', 'Bud Jelly', 'pink jelly blob monster with a big flower bud on its head, petals around it, shy blush', '頭上的花苞一百年才開一次。', 'The bud on its head opens once a century.'),
    ('sand_jelly', 'slime', 'earth', '沙丘史萊姆', 'Dune Jelly', 'sandy yellow blob monster, sand trickling from it, a tiny cactus on top', '沙漠裡最常見的小怪物。', 'The commonest little monster of the desert.'),
    ('bubble_jelly', 'slime', 'wind', '泡泡史萊姆', 'Bubble Jelly', 'translucent soap bubble blob monster with rainbow sheen, floating, round eyes', '一戳就破，破了又會再吹起來。', 'Pop it and it blows itself up again.'),
    ('spark_jelly', 'slime', 'wind', '雷電史萊姆', 'Spark Jelly', 'yellow jelly blob monster crackling with tiny lightning bolts, spiky static hair', '摸了會被電得頭髮豎起來。', 'Touch it and your hair stands on end.'),
    ('jelly_tower', 'slime', 'earth', '疊疊史萊姆', 'Jelly Tower', 'tower of three stacked jelly blobs, green red and blue, the top one wearing a samurai helmet', '三兄弟疊在一起，誰也不肯在最下面。', 'Three brothers stacked up; none wants to be at the bottom.'),
    # ---- dragons ----
    ('cinder_drakelet', 'dragon', 'fire', '小火龍', 'Cinder Drakelet', 'small red baby dragon monster with a flame-tipped tail and stubby horns, puffing a little fire', '還不會控制火，常常把自己的尾巴燒到。', 'It cannot control its fire yet and often singes its own tail.'),
    ('tide_serpentling', 'dragon', 'water', '小水龍', 'Tide Serpentling', 'blue sea dragon monster with fins and frills, coiled body, splashing water', '在浪裡游來游去，像一條會笑的緞帶。', 'It swims through the waves like a smiling ribbon.'),
    ('grove_drake', 'dragon', 'wood', '森林龍', 'Grove Drake', 'green dragon monster with bark-like scales and leaves growing on its back, mossy horns', '睡著的時候常被誤認成小山丘。', 'Asleep, it is often mistaken for a hill.'),
    ('boulder_drake', 'dragon', 'earth', '岩石龍', 'Boulder Drake', 'a stocky brown dragon on four short legs, its back covered in rock plates, dragon head with stubby horns', '頭很硬，最愛用頭撞石頭。', 'Hard-headed: it loves headbutting boulders.'),
    ('steelwing', 'dragon', 'metal', '鋼翼龍', 'Steelwing', 'silver armored dragon monster with blade-like metal wings and riveted plates', '翅膀像刀一樣利，飛過會留下刮痕。', 'Its wings are sharp as blades.'),
    ('gale_wyrm', 'dragon', 'wind', '風龍', 'Gale Wyrm', 'long white feathered dragon monster flying among cloud wisps, swirling wind', '牠一飛過，天上的雲就散了。', 'When it flies by, the clouds scatter.'),
    ('blaze_wyvern', 'dragon', 'fire', '爆炎飛龍', 'Blaze Wyvern', 'orange wyvern monster with burning wings and two legs, roaring', '越生氣，翅膀上的火就越大。', 'The angrier it gets, the bigger the fire on its wings.'),
    ('frost_drake', 'dragon', 'water', '冰霜龍', 'Frost Drake', 'pale blue dragon monster with icicle spikes on its back, snowflakes, frosty breath', '吐一口氣，湖面就結冰。', 'One breath and the lake freezes over.'),
    ('dune_lizard', 'dragon', 'earth', '沙漠蜥龍', 'Dune Lizard', 'sand coloured horned lizard dragon monster with a big neck frill', '受到驚嚇時會張開頸上的大圓扇。', 'Startled, it spreads its great neck frill.'),
    ('goldscale', 'dragon', 'metal', '金鱗龍', 'Goldscale', 'golden scaled chinese style dragon monster with long whiskers, holding a pearl', '守著一顆珍珠，誰也不給看。', 'It guards a pearl and shows it to no one.'),
    ('thornwyrm', 'dragon', 'wood', '毒藤龍', 'Thornwyrm', 'purple and green dragon monster wrapped in thorny vines with poison flowers', '藤上的花很香，但千萬別聞。', 'Its flowers smell sweet. Do not sniff them.'),
    ('stormhorn', 'dragon', 'wind', '雷角龍', 'Stormhorn', 'dark blue dragon monster with lightning shaped horns, crackling electricity', '雷雨夜裡最有精神。', 'Liveliest on stormy nights.'),
    ('twinhead_drake', 'dragon', 'fire', '雙頭龍', 'Twinhead Drake', 'chubby two-headed dragon monster, one head red and one head blue, arguing', '兩個頭從來沒有意見一致過。', 'Its two heads have never once agreed.'),
    # ---- nature ----
    ('sway_bloom', 'nature', 'wood', '搖搖花', 'Sway Bloom', 'a tall flower monster standing on root legs, a big red flower head with petals around its smiling face, green leaf arms', '跟著音樂搖擺，誰都忍不住看牠。', 'It sways to music no one else hears.'),
    ('snapjaw', 'nature', 'wood', '大嘴草', 'Snapjaw', 'green venus flytrap plant monster in a clay pot, sharp teeth, drooling', '什麼都想咬一口。', 'It wants a bite of everything.'),
    ('glowcap', 'nature', 'earth', '螢光菇', 'Glowcap', 'purple mushroom monster with a glowing spotted cap, sparkling spores around it', '夜裡會發光，旅人靠牠找路。', 'It glows at night, and travellers find their way by it.'),
    ('reed_sprite', 'nature', 'water', '蓮葉精', 'Reed Sprite', 'little water spirit monster wearing a lotus leaf hat, holding a cattail, droplets', '住在荷花池，下雨天最開心。', 'It lives in lotus ponds and loves the rain.'),
    ('flame_lily', 'nature', 'fire', '火焰百合', 'Flame Lily', 'orange lily flower monster with petals made of fire, leaf arms', '花瓣是火做的，摘不得。', 'Its petals are made of fire; do not pick it.'),
    ('dandelion_puff', 'nature', 'wind', '蒲公英精', 'Dandelion Puff', 'a white dandelion seed puffball monster on a thin green stem, a tiny cute face in the fluff, seeds flying off', '風一吹，就有好多小小的牠飛走。', 'Every gust carries away tiny copies of it.'),
    ('iron_cactus', 'nature', 'metal', '鐵刺仙人掌', 'Iron Cactus', 'steel grey cactus monster with metal spikes and an angry face, in a clay pot', '刺是鐵做的，抱不得。', 'Its spines are iron. Do not hug it.'),
    ('rock_sapling', 'nature', 'earth', '石中樹', 'Rock Sapling', 'a small grey rock with a cute face, a green sapling tree growing out of its top, roots wrapped around the rock', '從石頭裡長出來，硬脾氣一個。', 'It grew out of a stone and is just as stubborn.'),
    ('gourd_head', 'nature', 'wood', '葫蘆頭', 'Gourd Head', 'green gourd monster with vine arms and a carved grin, leaf hat', '肚子裡裝著不知道什麼東西。', 'No one knows what it keeps inside.'),
    ('coral_imp', 'nature', 'water', '珊瑚精', 'Coral Imp', 'pink coral monster with sea anemone hair and bubbles around it', '頭上的海葵會偷偷吃小魚。', 'The anemone on its head snacks on little fish.'),
    ('pepper_fiend', 'nature', 'fire', '辣椒怪', 'Pepper Fiend', 'red chili pepper monster with fiery breath and stubby legs', '一開口就噴火，連自己都會辣到哭。', 'It breathes fire so hot it makes itself cry.'),
    ('leaf_whirl', 'nature', 'wind', '落葉精', 'Leaf Whirl', 'little whirlwind of autumn leaves forming a creature with two bright eyes', '秋天才會出現，冬天就散了。', 'It appears in autumn and scatters with the winter.'),
    ('iron_pinecone', 'nature', 'metal', '鐵松果', 'Iron Pinecone', 'a round pinecone monster with metal scales, two eyes peeking out between the scales, tiny feet', '從樹上掉下來會砸出一個坑。', 'When it falls from a tree it leaves a crater.'),
    # ---- beasts ----
    ('ember_fox', 'beast', 'fire', '火尾狐', 'Ember Fox', 'orange fox monster with a tail of fire and a sly grin', '尾巴一甩，草地就著火。', 'One flick of its tail sets the grass alight.'),
    ('otter_brute', 'beast', 'water', '貝殼水獺', 'Shell Otter', 'a blue otter monster standing on its hind legs, holding a big scallop seashell as a shield, wet fur', '貝殼盾牌是牠最寶貝的東西。', 'Its shell shield is its greatest treasure.'),
    ('moss_bear', 'beast', 'wood', '苔熊', 'Moss Bear', 'chubby brown bear monster with moss and mushrooms growing on its back', '冬眠太久，背上長出了森林。', 'It hibernated so long a forest grew on its back.'),
    ('rock_pangolin', 'beast', 'earth', '岩甲穿山獸', 'Rock Pangolin', 'pangolin monster with rocky armor scales, curled tail', '捲成一團就像一顆大石頭。', 'Curled up, it looks just like a boulder.'),
    ('steelhorn', 'beast', 'metal', '鋼角犀', 'Steelhorn', 'grey rhino monster with a metal horn and armor plates, snorting', '衝起來誰也擋不住。', 'Nothing stops it once it charges.'),
    ('gale_weasel', 'beast', 'wind', '鐮鼬', 'Gale Weasel', 'white weasel monster with a sickle shaped tail, wind swirling around it', '跑得比風還快，只留下一道刮痕。', 'Faster than the wind; all you see is the scratch it leaves.'),
    ('lava_boar', 'beast', 'fire', '熔岩豬', 'Lava Boar', 'black boar monster with glowing lava tusks and smoke from its nose', '鼻子噴出來的是煙。', 'What comes out of its nose is smoke.'),
    ('frost_wolf', 'beast', 'water', '冰原狼', 'Frost Wolf', 'white wolf monster with icy fur and blue eyes, howling', '月圓時在雪原上長嚎。', 'It howls across the snowfields at full moon.'),
    ('horned_hare', 'beast', 'earth', '獨角兔', 'Horned Hare', 'brown rabbit monster with a single horn and big feet, alert ears', '看起來可愛，角可是很尖的。', 'Cute, but that horn is sharp.'),
    ('bladeclaw', 'beast', 'metal', '刀爪豹', 'Bladeclaw', 'black panther monster with steel claws and silver stripes, crouching', '爪子是鋼做的，走路會發出喀喀聲。', 'Its steel claws click as it walks.'),
    ('leaf_monkey', 'beast', 'wood', '葉猴', 'Leaf Monkey', 'green monkey monster with a leaf cape and a wooden club, cheeky grin', '最愛偷旅人的便當。', "It loves stealing travellers' lunches."),
    ('thunder_hawk', 'beast', 'wind', '雷鷹', 'Thunder Hawk', 'yellow hawk monster with lightning shaped feathers, screeching', '叫一聲就打一道雷。', 'Every screech brings a thunderclap.'),
    ('burrow_mole', 'beast', 'earth', '鑽地鼴', 'Burrow Mole', 'mole monster wearing a miner helmet with a lamp, drill shaped nose', '地底下的路牠最熟。', 'No one knows the tunnels better.'),
    # ---- objects ----
    ('lantern_imp', 'object', 'fire', '燈籠怪', 'Lantern Imp', 'paper lantern monster with a flame inside, one big eye and a long tongue', '夜市收攤後會自己飄走。', 'When the night market closes, it floats off on its own.'),
    ('teapot_gremlin', 'object', 'water', '茶壺怪', 'Teapot Gremlin', 'blue porcelain teapot monster with steam from its spout and a sly grin', '倒出來的茶是什麼味道，要看牠心情。', 'What its tea tastes like depends on its mood.'),
    ('puppet_soldier', 'object', 'wood', '木偶兵', 'Puppet Soldier', 'wooden puppet soldier monster hanging from strings, painted face, toy sword', '線斷了也照樣行軍。', 'It keeps marching even with its strings cut.'),
    ('clay_jar', 'object', 'earth', '陶罐怪', 'Clay Jar', 'cracked clay jar monster with little arms, coins peeking out from inside', '裂縫裡會掉出零錢。', 'Loose change falls out of its cracks.'),
    ('pot_knight', 'object', 'metal', '鍋盔騎士', 'Pot Knight', 'living armor made of pots and pans, holding a ladle as a sword', '用鍋子當頭盔，用湯匙當劍。', 'A pot for a helmet, a ladle for a sword.'),
    ('kite_phantom', 'object', 'wind', '紙鳶怪', 'Kite Phantom', 'a diamond shaped paper kite with a cute face painted on it, a long ribbon tail, flying', '斷了線的風箏，變成了怪物。', 'A kite whose string broke and became a monster.'),
    ('bell_golem', 'object', 'metal', '銅鐘怪', 'Bell Golem', 'a bronze temple bell monster with stubby arms and legs, a cute face on the bell, the clapper hanging below', '一走路就噹噹響，偷襲從來沒成功過。', 'It clangs with every step; its ambushes never work.'),
    ('candle_fiend', 'object', 'fire', '蠟燭怪', 'Candle Fiend', 'living candle monster with a melting wax body and a flame for hair', '越生氣燒得越快，越快就越矮。', 'The angrier it gets, the faster it burns and the shorter it grows.'),
    ('umbrella_hopper', 'object', 'water', '傘妖', 'Umbrella Hopper', 'a closed paper umbrella monster standing on one wooden leg, one big eye and a long tongue on the umbrella', '只有一條腿，下雨天跳得最高。', 'It has one leg and hops highest in the rain.'),
    ('dice_golem', 'object', 'earth', '骰子怪', 'Dice Golem', 'big wooden dice cube monster with dots and stubby legs, grinning', '擲出幾點，就打幾下。', 'It strikes as many times as it rolls.'),
    ('grimoire_mimic', 'object', 'wood', '咬書怪', 'Grimoire Mimic', 'old book monster with teeth on the pages and a bookmark tongue', '翻開它之前，先數數手指。', 'Count your fingers before you open it.'),
    ('wind_chime', 'object', 'wind', '風鈴怪', 'Wind Chime', 'a round glass wind chime bell with a cute face, glass strips and a paper strip hanging below it, floating', '叮叮噹噹地唱歌，聽了會想睡。', 'Its tinkling song makes you sleepy.'),
    ('key_sprite', 'object', 'metal', '鑰匙精', 'Key Sprite', 'a big golden old-fashioned key standing upright as a monster, the ring of the key is its face with two eyes, tiny legs', '沒有牠打不開的門。', 'There is no door it cannot open.'),
    # ---- demons ----
    ('cinder_imp', 'demon', 'fire', '小火魔', 'Cinder Imp', 'small red imp monster with bat wings, a pitchfork and a flame tipped tail', '最愛惡作劇，常把人的鬍子燒掉。', 'A prankster that loves singeing beards.'),
    ('murk_imp', 'demon', 'water', '水魔', 'Murk Imp', 'small blue imp demon standing on two legs, fish fins on its head, holding a trident, dripping water', '躲在井裡，等人來打水。', 'It hides in wells, waiting for someone to draw water.'),
    ('thorn_imp', 'demon', 'wood', '荊棘魔', 'Thorn Imp', 'green imp monster with thorn horns and a vine whip, mischievous', '藤鞭一甩，就把人纏住。', 'One crack of its vine whip and you are tangled.'),
    ('gargoyle', 'demon', 'earth', '石像鬼', 'Gargoyle', 'grey stone gargoyle monster with stubby wings, crouching on a pedestal', '白天是雕像，晚上才會動。', 'A statue by day; it moves only at night.'),
    ('iron_fiend', 'demon', 'metal', '鐵魔兵', 'Iron Fiend', 'armored demon soldier monster with a horned iron helmet and a chain mace', '魔王軍裡最守規矩的小兵。', "The most obedient soldier in the demon lord's army."),
    ('gust_devil', 'demon', 'wind', '旋風魔', 'Gust Devil', 'small purple devil with long ears and little horns, standing on top of a small spinning tornado', '坐在旋風上到處亂跑。', 'It rides a whirlwind everywhere.'),
    ('blaze_ogre', 'demon', 'fire', '炎鬼', 'Blaze Ogre', 'big red ogre demon monster with fiery hair and a spiked club', '力氣很大，腦袋很小。', 'Great strength, small brain.'),
    ('snow_demon', 'demon', 'water', '雪魔', 'Snow Demon', 'fluffy white snow demon monster with horns of ice and a cold grin', '雪地裡看不見牠，只看得見牙齒。', 'In the snow you can see only its teeth.'),
    ('sand_djinn', 'demon', 'earth', '沙魔神', 'Sand Djinn', 'muscular sand coloured genie demon with arms crossed, its lower body a swirl of sand rising out of a clay pot', '從壺裡出來，但不會實現願望。', 'It comes out of a pot, but grants no wishes.'),
    ('dream_imp', 'demon', 'wind', '夢魔', 'Dream Imp', 'small purple imp demon standing on two legs, wearing a nightcap, hugging a pillow, star shaped eyes, little bat wings', '在你睡著時偷走好夢。', 'It steals good dreams while you sleep.'),
    ('chain_wraith', 'demon', 'metal', '鎖鏈魔', 'Chain Wraith', 'dark demon monster wrapped in chains, glowing eyes, floating', '身上的鎖鏈是牠的武器，也是牠的牢籠。', 'Its chains are its weapon and its prison.'),
    ('spider_demon', 'demon', 'wood', '蛛魔', 'Spider Demon', 'purple spider demon monster with eight legs and a horned face, web', '在森林深處織網等獵物。', 'It weaves webs deep in the forest and waits.'),
    # ---- undead ----
    ('will_wisp', 'undead', 'fire', '鬼火', 'Will-o-Wisp', 'blue-green ghost fire spirit monster with a sad face, floating', '跟著它走，就會迷路。', 'Follow it and you will lose your way.'),
    ('drowned_ghoul', 'undead', 'water', '水鬼', 'Drowned Ghoul', 'green drowned zombie monster with seaweed hair, dripping water', '從河底爬上來找回家的路。', 'It climbs out of the river looking for the way home.'),
    ('rot_stump', 'undead', 'wood', '腐木屍', 'Rot Stump', 'zombie monster made of rotting wood and roots, glowing green eyes', '枯死的樹，又自己站了起來。', 'A dead tree that stood back up.'),
    ('hopping_corpse', 'undead', 'earth', '殭屍', 'Hopping Corpse', 'chinese hopping zombie monster in a qing official robe and hat, paper talisman on its forehead, arms outstretched', '一跳一跳地走，怕的是糯米和雞鳴。', 'It hops along, and fears sticky rice and the rooster.'),
    ('bone_knight', 'undead', 'metal', '骷髏騎士', 'Bone Knight', 'skeleton knight monster in rusty armor holding a sword and shield', '忘了自己在守護什麼，但還在守。', 'It forgot what it guards but guards it still.'),
    ('wailing_ghost', 'undead', 'wind', '哭哭鬼', 'Wailing Ghost', 'white sheet ghost monster with a long trailing tail, wailing', '哭聲隨風飄得很遠。', 'Its wail carries far on the wind.'),
    ('skull_flame', 'undead', 'fire', '火焰骷髏', 'Skull Flame', 'flaming skull monster flying with a fire trail behind it', '笑聲比火還燙。', 'Its laughter is hotter than its fire.'),
    ('frost_mummy', 'undead', 'water', '冰屍', 'Frost Mummy', 'mummy monster with icy blue bandages and frost around it', '在冰窟裡睡了一千年。', 'It slept a thousand years in an ice cave.'),
    ('sand_mummy', 'undead', 'earth', '沙木乃伊', 'Sand Mummy', 'mummy monster with loose bandages and sand pouring out of it', '走一步，掉一把沙。', 'Every step spills a handful of sand.'),
    ('ghost_bat', 'undead', 'wind', '幽靈蝙蝠', 'Ghost Bat', 'translucent ghost bat monster with a skull face, glowing', '穿牆而過，不留影子。', 'It flies through walls and casts no shadow.'),
    ('haunted_armor', 'undead', 'metal', '幽靈鎧甲', 'Haunted Armor', 'empty suit of armor monster with purple ghost flames inside', '盔甲裡面空空的，只有一團鬼火。', 'Nothing inside but a ghost flame.'),
    ('scarecrow_zombie', 'undead', 'wood', '稻草殭屍', 'Scarecrow Zombie', 'zombie scarecrow monster with a stitched sack face and a crow on its shoulder', '連烏鴉都不怕牠了。', 'Even the crows are no longer afraid of it.'),
    # ---- demon lords ----
    ('infernal_lord', 'lord', 'fire', '炎獄魔王', 'Infernal Lord', 'huge demon lord monster with a crown of flames, red cape and golden armor', '燒盡一切的魔王。', 'The demon lord who burns everything.'),
    ('abyss_king', 'lord', 'water', '深海魔王', 'Abyss King', 'giant sea demon king monster with an octopus beard, a trident and a coral crown', '從海底王座統治七片海。', 'He rules seven seas from a throne on the sea floor.'),
    ('verdant_tyrant', 'lord', 'wood', '森羅魔王', 'Verdant Tyrant', 'huge treant demon king monster with antlers of branches and glowing green eyes', '整座森林都是牠的身體。', 'The whole forest is its body.'),
    ('mountain_lord', 'lord', 'earth', '岩山魔王', 'Mountain Lord', 'a giant rock golem king standing on two legs, body of stacked boulders, big rock fists, crystal crown on its head', '一座會走路的山。', 'A mountain that walks.'),
    ('iron_emperor', 'lord', 'metal', '機械魔王', 'Iron Emperor', 'a big round robot demon king with a crown, iron body with gears on its belly, one cannon arm, steam from its head', '用齒輪與蒸汽打造的王。', 'A king built of gears and steam.'),
    ('tempest_sovereign', 'lord', 'wind', '天嵐魔王', 'Tempest Sovereign', 'winged demon king monster with a storm cloak, surrounded by small tornadoes', '一揮手，天就變色。', 'One wave of its hand and the sky darkens.'),
    ('dragon_overlord', 'lord', 'fire', '龍魔王', 'Dragon Overlord', 'dragon demon king monster standing upright in black and gold armor, fire around it', '龍族之中最強的王。', 'The mightiest king of all dragons.'),
    ('frost_empress', 'lord', 'water', '冰霜女王', 'Frost Empress', 'ice queen demon lord monster with a crystal crown and pale blue gown, cold eyes, closed mouth', '她看一眼，心就結冰。', 'One look from her freezes your heart.'),
    ('bone_tyrant', 'lord', 'earth', '骸骨魔王', 'Bone Tyrant', 'giant skeleton king monster with a jeweled crown, purple robe and a skull staff', '號令所有死去的軍隊。', 'It commands every army that ever fell.'),
    ('phantom_lord', 'lord', 'wind', '幻影魔王', 'Phantom Lord', 'masked phantom demon king monster with a long cape, floating in purple mist', '沒有人見過面具下的臉。', 'No one has seen the face beneath the mask.'),
]


# seeds picked from candidates (tools/cands.py) where the first try was weak
SEEDS = {'mud_jelly': 22, 'cloud_jelly': 22, 'bubble_jelly': 21, 'kite_phantom': 24, 'umbrella_hopper': 24, 'wind_chime': 24, 'sand_djinn': 21}


def monsters():
    out = []
    for i, f, e, zh, en, prompt, azh, aen in L:
        # pstyle: the painting style; only slimes may be blobs
        out.append(dict(id=i, style='hero', pstyle='hero4', family=f, element=e, zh=zh, en=en,
                        prompt=f"{prompt}, {ELEMENTS[e][2]} colors", about=(azh, aen),
                        neg='' if f == 'slime' else 'blob, slime, ball'))
        if i in SEEDS:
            out[-1]['seed'] = SEEDS[i]
        # objects lose their shape in the bolder style: say plainly what the thing is
        if f == 'object':
            out[-1]['prompt'] = 'living household object monster, ' + out[-1]['prompt'] + ', clearly recognisable object'
    return out


assert len(L) == 100, len(L)
assert len({x[0] for x in L}) == 100
