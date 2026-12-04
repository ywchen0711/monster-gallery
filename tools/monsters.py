"""The monsters: original designs in two looks. 'hero' is bright and round, like the classic cartoon quest RPGs;
'myth' is dark, detailed and menacing, like the painted fantasy RPGs. Prompts stay short (CLIP reads 77 tokens)."""

STYLE = {
    'hero': {
        'prompt': ('solo, white background, simple background, cute monster, chibi, full body, simple round shapes, thick black outlines, flat cel shading, '
                   'clean simple colors, few colors, masterpiece, high score'),
        'neg': 'multiple monsters, group, realistic, dark, gloomy, gore, scary, complex, painterly, rainbow, many colors, polka dots, gems',
    },
    # the hundred more: the same cartoon look without "simple round shapes", which turns everything into a ball
    'hero2': {
        'prompt': ('solo, white background, simple background, cute monster, chibi, full body, thick black outlines, '
                   'flat cel shading, clean bright colors, masterpiece, high score'),
        'neg': 'multiple monsters, group, realistic, dark, gloomy, gore, painterly, 3d',
    },
    # cooler (稍微帥): still the cartoon line and flat colour, with sharp eyes, a fierce look and a bold pose
    'hero3': {
        'prompt': ('solo, white background, simple background, monster, game creature, full body, standing, confident, '
                   'sharp eyes, thick black outlines, flat cel shading, clean colors, masterpiece, high score'),
        'neg': ('multiple monsters, group, realistic, gore, painterly, 3d, kawaii, baby, blush, '
                'abstract, swirls, motion lines, effects, splash, cropped'),
    },
    # 勇者風 with an edge: the classic bright cartoon quest-RPG monster, round and clean but cocky and cool
    'hero4': {
        'prompt': ('solo, white background, simple background, classic 90s jrpg monster art, full body, clean bold lineart, '
                   'bright colors, simple cel shading, comical but cool, confident grin, sharp eyes, masterpiece'),
        'neg': ('multiple monsters, group, realistic, gore, painterly, 3d, kawaii, baby, blush, sparkles, '
                'abstract, swirls, motion lines, splash, cropped'),
    },
    'myth': {
        'prompt': ('solo, white background, simple background, fantasy monster, full body, menacing, intricate details, '
                   'painterly, dark fantasy, masterpiece, high score, absurdres'),
        'neg': 'multiple monsters, group, chibi, cute, flat color, cartoon, sky, clouds, landscape, ground, smoke, fog, fire background',
    },
}

MONSTERS = [
    # ---- hero: bright and round ----
    dict(id='jellybud', style='hero', zh='果凍芽', en='Jellybud',
         prompt='green jelly blob monster, round, shiny, small leaf sprout on top, two dot eyes, smiling, all green',
         about=('最弱的怪物，頭上的嫩芽被摸會害羞。', 'The weakest monster. It blushes if you touch its sprout.')),
    dict(id='mushpike', style='hero', zh='菇菇長槍兵', en='Mushpike',
         prompt='mushroom monster, red cap with white spots, beige stem body, holding a small spear, stubby legs, angry',
         about=('排成一列巡邏森林的蘑菇小兵。', 'Little mushroom soldiers that patrol the woods in a line.')),
    dict(id='batcat', style='hero', zh='蝠翼貓', en='Batcat',
         prompt='black cat monster with bat wings, flying, yellow eyes, mischievous grin, curly tail',
         about=('夜裡偷魚的有翼貓。', 'A winged cat that steals fish at night.')),
    dict(id='rockbun', seed=11, style='hero', zh='岩包子', en='Rockbun',
         prompt='one rock golem monster, body is a big round grey boulder, stone arms and legs, sleepy face, moss on head',
         about=('平常在睡覺，被吵醒會滾過來撞人。', 'Sleeps all day. Wake it and it rolls into you.')),
    dict(id='emberkin', seed=12, style='hero', zh='小火精', en='Emberkin',
         prompt='fire spirit monster, one round body made of orange flame, angry black eyes, small mouth, tiny arms',
         about=('一生氣火就變大。', 'The angrier it gets, the bigger it burns.')),
    dict(id='chestnip', base3d=(150, 48, 40), look3d='treasure chest monster, red painted wood panels, shiny gold metal bands and gold corners, gold rivets', style='hero', zh='咬咬寶箱', en='Chestnip',
         prompt='treasure chest mimic monster, wooden chest with sharp teeth and long red tongue, gold coins',
         about=('打開寶箱前先敲一敲。', 'Knock before you open a chest.')),
    dict(id='bonetot', seed=13, style='hero', zh='骷髏劍童', en='Bonetot',
         prompt='one small skeleton warrior, big round skull head, thin bone body, holding a rusty sword and a round shield, standing',
         about=('老是把自己的骨頭弄丟。', 'Keeps losing its own bones.')),
    dict(id='inkmage', seed=13, style='hero', zh='章魚法師', en='Inkmage',
         prompt='one orange octopus monster wearing a tall blue wizard hat, holding a wooden staff with a tentacle',
         about=('會用墨汁寫咒文。', 'Writes its spells in ink.')),
    dict(id='stumpling', style='hero', zh='樹墩仔', en='Stumpling',
         prompt='brown tree stump monster, root legs, angry face carved in the bark, branch arms with green leaves',
         about=('一動也不動就是在裝死。', 'If it is not moving, it is pretending.')),
    dict(id='puffwyrm', face='l', style='hero', zh='噗噗龍', en='Puffwyrm',
         prompt='baby dragon monster, purple scales, cream round belly, tiny wings, puffing a grey smoke ring',
         about=('還噴不出火，只會吐煙圈。', 'Too young for fire. It blows smoke rings.')),
    # ---- myth: dark and detailed ----
    dict(id='chimera', face='l', style='myth', zh='奇美拉', en='Chimera',
         prompt='chimera monster with lion head, goat head on its back, snake tail, mane of fire',
         about=('三個頭各有各的脾氣。', 'Three heads, three tempers.')),
    dict(id='abyssal', face='l', style='myth', zh='深淵海蛇', en='Abyssal Serpent',
         prompt='giant sea serpent monster rising from waves, blue scales, fins, glowing eyes, many fangs',
         about=('出海的人最怕牠的影子。', 'Sailors fear even its shadow.')),
    dict(id='irongolem', style='myth', zh='鐵甲魔像', en='Iron Golem',
         prompt='huge iron golem monster, riveted armor plates, glowing runes on chest, massive fists',
         about=('古代王國留下的守門者。', 'A gatekeeper left by a fallen kingdom.')),
    dict(id='bonedrake', seed=32, face='l', style='myth', zh='骨龍', en='Bone Drake',
         prompt='skeletal dragon monster standing on four legs, white bones, folded tattered wings, green ghost fire in its ribs, zoomed out, whole body',
         about=('死去的龍被詛咒喚醒。', 'A dead dragon, woken by a curse.')),
    dict(id='maneater', style='myth', zh='食人花', en='Man-eater Bloom',
         prompt='giant carnivorous plant monster, huge flower with toothed maw, thorny vines, dripping acid',
         about=('甜甜的花香是陷阱。', 'Its sweet scent is the trap.')),
    dict(id='griffin', face='l', style='myth', zh='獅鷲', en='Griffin',
         prompt='griffin, four legged, golden lion body and tail, white eagle head, brown eagle wings, standing, side view',
         about=('守護山頂的寶藏。', 'Guards the treasure on the peak.')),
    dict(id='reaper', style='myth', zh='冥府收魂者', en='Soulreaper',
         prompt='hooded grim reaper monster, tattered black robe, skeletal hands, huge scythe, glowing eyes',
         about=('只有快死的人看得見牠。', 'Only the dying can see it.')),
    dict(id='stormbird', face='r', seed=14, style='myth', zh='雷鳥', en='Stormbird',
         prompt='thunderbird monster, dark blue feathers, sparks of lightning on its wing tips, glowing eyes, flying, zoomed out, whole body',
         about=('牠振翅，天就打雷。', 'When it beats its wings, the sky thunders.')),
    dict(id='hellknight', style='myth', zh='冥府魔將', en='Hell Knight',
         prompt='demon knight monster in black spiked armor, horned helmet, flaming greatsword, red cape',
         about=('魔王軍的大將。', "The demon lord's general.")),
    dict(id='crystalcrab', seed=32, style='myth', zh='晶甲巨蟹', en='Crystal Crab',
         prompt='giant crab, crustacean, two big pincers, eight legs, purple crystals on its shell, side view, zoomed out, whole body',
         about=('殼上的水晶能賣好價錢——如果你活得下來。', 'Its crystals sell well, if you live.')),
]

# the hundred more cartoon monsters, in eight families and six elements
from monsters100 import monsters as _more
MONSTERS += _more()
