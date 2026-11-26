const mineflayer = require('mineflayer');
const { pathfinder, Movements, goals } = require('mineflayer-pathfinder');
const collectBlock = require('mineflayer-collectblock').plugin;
const pvp = require('mineflayer-pvp').plugin;
const tool = require('mineflayer-tool').plugin;
const { builder, Build } = require('mineflayer-schem');
const { Schematic } = require('prismarine-schematic');
const fs = require('fs').promises;
const path = require('path');
const { Vec3 } = require('vec3');

// --- НАСТРОЙКИ ---
const BOT_NAME = 'Valera_AI';
const SERVER_HOST = 'KittyKittys-tLMw.aternos.me';
const SERVER_PORT = 25565; // ПРОВЕРЬ ПОРТ НА ATERNOS!
const GROQ_API_KEY = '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';

const bot = mineflayer.createBot({
    host: SERVER_HOST,
    port: SERVER_PORT,
    username: BOT_NAME,
    version: '1.21.1',
    auth: 'offline'
});

bot.loadPlugin(pathfinder);
bot.loadPlugin(collectBlock);
bot.loadPlugin(pvp);
bot.loadPlugin(tool);
bot.loadPlugin(builder);

let mcData;
let isLooping = false;

bot.once('spawn', () => {
    console.log(`[Бот] ${BOT_NAME} в игре!`);
    mcData = require('minecraft-data')(bot.version);
    bot.pathfinder.setMovements(new Movements(bot, mcData));
});

bot.on('chat', async (username, message) => {
    if (username === bot.username) return;
    if (!message.startsWith('!')) return;

    const commandText = message.slice(1).trim();
    const args = commandText.split(' ');
    const cmd = args[0].toLowerCase();
    console.log(`[Чат] ${username}: ${message}`);

    // === БЛОК 7: ИНФОРМАЦИЯ ===
    if (cmd === 'где я') { const p = bot.entity.position; bot.chat(`Я на X:${p.x.toFixed(0)} Y:${p.y.toFixed(0)} Z:${p.z.toFixed(0)}`); return; }
    if (cmd === 'здоровье') { bot.chat(`HP: ${bot.entity.health}/20, Еда: ${bot.entity.food}/20`); return; }
    if (cmd === 'время') { const t = (bot.time.timeOfDay + 6000) % 24000; bot.chat(`Время: ${Math.floor(t/1000).toString().padStart(2, '0')}:${Math.floor((t%1000)/1000*60).toString().padStart(2, '0')}`); return; }
    if (cmd === 'пинг') { bot.chat(`Пинг: ${bot.ping} мс`); return; }
    if (cmd === 'игроки') { bot.chat(`Игроки: ${Object.keys(bot.players).join(', ')}`); return; }
    if (cmd === 'где') { const t = bot.players[args[1]]?.entity; if (t) bot.chat(`${args[1]} на X:${t.position.x.toFixed(0)} Y:${t.position.y.toFixed(0)} Z:${t.position.z.toFixed(0)}`); else bot.chat('Не вижу.'); return; }
    if (cmd === 'статус') { bot.chat(`HP: ${bot.entity.health}, Еда: ${bot.entity.food}, Пинг: ${bot.ping}мс`); return; }
    if (cmd === 'помощь') { bot.chat('Команды: !копать, !дом, !атакуй, !следуй, !стой, !ешь, !инвентарь, !патруль, !собери урожай, !где я'); return; }
    if (cmd === 'версия') { bot.chat(`Версия: ${bot.version}, Ник: ${bot.username}`); return; }

    // === БЛОК 1: ДВИЖЕНИЕ ===
    if (cmd === 'прыжок') { bot.setControlState('jump', true); setTimeout(() => bot.setControlState('jump', false), 300); bot.chat('Прыг!'); return; }
    if (cmd === 'бег') { const c = bot.getControlState('sprint'); bot.setControlState('sprint', !c); bot.chat(c ? 'Иду шагом.' : 'Бегу!'); return; }
    if (cmd === 'присесть') { const c = bot.getControlState('sneak'); bot.setControlState('sneak', !c); bot.chat(c ? 'Встал.' : 'Присел.'); return; }
    if (cmd === 'стой' || cmd === 'замереть') { bot.pathfinder.setGoal(null); bot.pvp.stop(); bot.setControlState('forward', false); bot.setControlState('sprint', false); bot.chat('Замер.'); return; }
    if (cmd === 'следуй') { const t = bot.players[args[1] || username]?.entity; if (t) { bot.chat(`Иду за ${args[1] || username}`); bot.pathfinder.setGoal(new goals.GoalFollow(t, 2), true); } else bot.chat('Не вижу.'); return; }
    if (cmd === 'вернись') { const s = bot.entity.spawnPoint; bot.chat('Возвращаюсь...'); bot.pathfinder.setGoal(new goals.GoalBlock(s.x, s.y, s.z)); return; }
    if (cmd === 'вверх') { bot.pathfinder.setGoal(new goals.GoalY(bot.entity.position.y + 5)); bot.chat('Иду вверх.'); return; }
    if (cmd === 'вниз') { bot.pathfinder.setGoal(new goals.GoalY(bot.entity.position.y - 5)); bot.chat('Иду вниз.'); return; }

    // === БЛОК 2: КОПАНИЕ ===
    if (cmd === 'копать') {
        const bName = args[1] || 'stone'; const bId = mcData.blocksByName[bName]?.id;
        if (!bId) { bot.chat('Не знаю такой блок.'); return; }
        const b = bot.findBlock({ matching: bId, maxDistance: 32 });
        if (b) { bot.chat(`Копаю ${bName}...`); try { await bot.collectBlock.collect(b); bot.chat('Готово!'); } catch (e) { bot.chat('Не смог.'); } } else bot.chat(`Не вижу ${bName}.`);
        return;
    }
    if (cmd === 'сломать') {
        const bId = mcData.blocksByName[args[1]]?.id; if (!bId) return;
        const b = bot.findBlock({ matching: bId, maxDistance: 16 });
        if (b) { await bot.dig(b); bot.chat('Сломал.'); } else bot.chat('Нет блока.');
        return;
    }
    if (cmd === 'собери') {
        const n = parseInt(args[1]); const bName = args[2]; const bId = mcData.blocksByName[bName]?.id;
        if (isNaN(n) || !bId) { bot.chat('Формат: !собери 5 дерево'); return; }
        const blocks = bot.findBlocks({ matching: bId, maxDistance: 32, count: n });
        if (!blocks.length) { bot.chat('Ничего не нашёл.'); return; }
        bot.chat(`Собираю ${blocks.length} блоков...`);
        for (const pos of blocks) { try { await bot.collectBlock.collect(bot.blockAt(pos)); } catch (e) {} }
        bot.chat('Готово!'); return;
    }
    if (cmd === 'рубай дерево') {
        const bId = mcData.blocksByName['oak_log']?.id;
        const b = bot.findBlock({ matching: bId, maxDistance: 32 });
        if (b) { bot.chat('Рубаю дерево...'); try { await bot.collectBlock.collect(b); bot.chat('Готово!'); } catch (e) {} } else bot.chat('Деревьев нет.');
        return;
    }

    // === БЛОК 3: СТРОИТЕЛЬСТВО ===
    if (cmd === 'поставить') {
        const bName = args[1], x = parseInt(args[2]), y = parseInt(args[3]), z = parseInt(args[4]);
        if (!bName || isNaN(x)) { bot.chat('Формат: !поставить блок x y z'); return; }
        const item = bot.inventory.items().find(i => i.name === bName);
        if (!item) { bot.chat('Нет такого блока в инвентаре.'); return; }
        const ref = bot.blockAt(new Vec3(x, y-1, z));
        if (!ref) { bot.chat('Там пусто.'); return; }
        try { await bot.equip(item, 'hand'); await bot.placeBlock(ref, new Vec3(0, 1, 0)); bot.chat('Поставил.'); } catch (e) { bot.chat('Не смог.'); }
        return;
    }
    if (cmd === 'дом') {
        bot.chat('Строю дом...');
        try {
            const data = await fs.readFile(path.resolve(__dirname, './house.schem'));
            const sch = await Schematic.read(data, bot.version);
            while (!bot.entity.onGround) await new Promise(r => setTimeout(r, 100));
            const build = new Build(sch, bot.world, bot.entity.position.floored());
            await bot.builder.build(build, { buildSpeed: 1.0, useNearestChest: true, bots: [bot] });
            bot.chat('Готово! 🏠');
        } catch (e) { bot.chat('Нужен house.schem и блоки в сундуке.'); }
        return;
    }
    if (cmd === 'стена') {
        // Упрощенная стена: строит 5 блоков в ряд вперед
        bot.chat('Строю стену...');
        const item = bot.inventory.items().find(i => i.name.includes('planks') || i.name.includes('stone'));
        if (!item) { bot.chat('Нет блоков для стены.'); return; }
        await bot.equip(item, 'hand');
        const pos = bot.entity.position.floored();
        for (let i = 0; i < 5; i++) {
            const target = pos.offset(0, 0, i + 1);
            const ref = bot.blockAt(target.offset(0, -1, 0));
            if (ref) await bot.placeBlock(ref, new Vec3(0, 1, 0)).catch(() => {});
        }
        bot.chat('Стена готова (5 блоков).'); return;
    }

    // === БЛОК 4: БОЙ ===
    if (cmd === 'атакуй') {
        const target = args[1] ? bot.players[args[1]]?.entity : null;
        if (target) { bot.chat(`Атакую ${args[1]}!`); bot.pvp.attack(target); }
        else {
            const mob = bot.nearestEntity(e => e.type === 'mob' && e.position.distanceTo(bot.entity.position) < 16);
            if (mob) { bot.chat('Атакую моба!'); bot.pvp.attack(mob); } else bot.chat('Некого.');
        }
        return;
    }
    if (cmd === 'лечись') {
        const food = bot.inventory.items().find(i => i.name.includes('golden_apple') || i.name.includes('potion'));
        if (food) { await bot.equip(food, 'hand'); await bot.consume(); bot.chat('Лечусь!'); } else bot.chat('Нет зелий/яблок.');
        return;
    }
    if (cmd === 'отбросить') {
        const t = bot.players[args[1]]?.entity;
        if (t) { bot.chat('Бью!'); bot.attack(t); bot.swingArm('right'); } else bot.chat('Не вижу.');
        return;
    }
    if (cmd === 'капитуляция') {
        bot.pathfinder.setGoal(null); bot.pvp.stop(); bot.chat('Я сдаюсь! 🏳️'); return;
    }

    // === БЛОК 5: ИНВЕНТАРЬ ===
    if (cmd === 'инвентарь') {
        const items = bot.inventory.items();
        if (!items.length) { bot.chat('Пусто.'); return; }
        bot.chat('Инвентарь: ' + items.map(i => `${i.name} x${i.count}`).join(', ').substring(0, 250));
        return;
    }
    if (cmd === 'выбрось') {
        const item = bot.inventory.items().find(i => i.name.includes(args[1]));
        if (item) { await bot.toss(item.type, null, item.count); bot.chat('Выбросил.'); } else bot.chat('Нет такого.');
        return;
    }
    if (cmd === 'ешь') {
        const food = bot.inventory.items().find(i => mcData.foodsByName[i.name]);
        if (food) { await bot.equip(food, 'hand'); await bot.consume(); bot.chat('Ням!'); } else bot.chat('Нет еды.');
        return;
    }
    if (cmd === 'в руку') {
        const item = bot.inventory.items().find(i => i.name.includes(args[1]));
        if (item) { await bot.equip(item, 'hand'); bot.chat('Взял.'); } else bot.chat('Нет такого.');
        return;
    }
    if (cmd === 'надень') {
        const item = bot.inventory.items().find(i => i.name.includes(args[1]));
        if (item) { await bot.equip(item, 'head'); bot.chat('Надел.'); } else bot.chat('Нет такого.');
        return;
    }

    // === БЛОК 6: ФЕРМА ===
    if (cmd === 'собери урожай') {
        bot.chat('Ищу урожай...');
        const crops = bot.findBlocks({ matching: b => ['wheat', 'carrots', 'potatoes', 'beetroots'].includes(b.name) && b.metadata === 7, maxDistance: 16 });
        if (!crops.length) { bot.chat('Урожая нет.'); return; }
        for (const pos of crops) { try { await bot.dig(bot.blockAt(pos)); } catch (e) {} }
        bot.chat('Собрал!'); return;
    }

    // === БЛОК 8: АВТОМАТИЗАЦИЯ ===
    if (cmd === 'патруль') {
        if (args[1] === 'стоп') { isLooping = false; bot.chat('Патруль остановлен.'); return; }
        bot.chat('Патрулирую...'); isLooping = true;
        while (isLooping) {
            const p = bot.entity.position;
            const targets = [p.offset(5,0,5), p.offset(-5,0,5), p.offset(-5,0,-5), p.offset(5,0,-5)];
            for (const t of targets) {
                if (!isLooping) break;
                bot.pathfinder.setGoal(new goals.GoalBlock(t.x, t.y, t.z));
                await new Promise(r => setTimeout(r, 5000));
            }
        }
        return;
    }

    // === ИИ (FALLBACK) ===
    bot.chat('Думаю...');
    try {
        const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${GROQ_API_KEY}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({
                model: 'llama3-8b-8192',
                messages: [{ role: 'system', content: 'Ты — дружелюбный бот в Minecraft. Отвечай кратко, 1-2 предложения.' }, { role: 'user', content: commandText }],
                max_tokens: 60,
            })
        });
        if (!res.ok) { bot.chat('Ошибка ИИ (проверь ключ).'); return; }
        const data = await res.json();
        bot.chat(data.choices[0]?.message?.content || '...');
    } catch (e) { bot.chat('Ошибка сети ИИ.'); }
});

bot.on('kicked', r => console.log('[Кик]', r));
bot.on('error', e => console.log('[Ошибка]', e));
