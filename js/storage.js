// miniPottering · storage.js
// Стеллажи «Тихий круг»: сушильный стеллаж (rack, 05) и горка готовой
// продукции (shelf, 06). Оркестрация состояния, интерактива и анимаций.
import * as THREE from 'three';
import { createRack } from './storage-rack.js';
import { createShelf } from './storage-shelf.js';

const pluralItems = (n) => {
  const a = n % 100, b = n % 10;
  if (a > 10 && a < 20) return 'изделий';
  return b === 1 ? 'изделие' : (b > 1 && b < 5 ? 'изделия' : 'изделий');
};

export function createStorage(ctx) {
  const state = ctx.state;
  if (typeof state.rackChecked !== 'boolean') state.rackChecked = false;
  if (typeof state.shelfFeatured !== 'boolean') state.shelfFeatured = false;

  const rack = createRack(ctx);
  const shelf = createShelf(ctx);

  state.rackCount = rack.count;
  state.shelfCount = shelf.count;

  // ---- 01 · СУШКА СЫРЦА ---------------------------------------------------
  const rackSpec = ctx.register({
    id: 'rack',
    index: '05',
    eyebrow: 'СУШКА',
    title: 'Стеллаж для сушки',
    lead: 'Сырец ждёт своего часа в тёплом воздухе.',
    body: 'После круга изделия сушатся медленно, в тени, без сквозняков: если поторопиться, влажная стенка треснет при обжиге. Проверьте партию — верхние полки уже готовы отправиться к горну.',
    icon: 'rack',
    accent: '#d6b57a',
    view: 'overview',
    anchor: new THREE.Vector3(-4.85, 2.92, -3.75),
    group: rack.group,
    hit: rack.hit,
    getStatus: () => (state.rackChecked
      ? { label: 'Готово к обжигу · влажность 6%', tone: 'good', progress: 0.94 }
      : { label: 'Сырец сохнет · влажность 11%', tone: 'idle', progress: null }),
    getMeta: () => [
      ['Полок', '4'],
      ['Изделий', String(state.rackCount)],
      ['Влажность', state.rackChecked ? '6% · норма' : '11% · сохнет'],
    ],
    getAction: () => {
      if (state.rackChecked) {
        return { label: 'Партия проверена', hint: '', disabled: true, busy: false, run: () => {} };
      }
      return {
        label: 'Проверить сушку', hint: 'Пробел', disabled: false, busy: false,
        run: () => {
          if (state.rackChecked) return;
          state.rackChecked = true;
          rack.setTarget(1);
          ctx.log('Сушка проверена: влажность 6%. Верхние полки готовы к обжигу.');
          ctx.refresh();
        },
      };
    },
  });

  // ---- 06 · ЛАВКА ГОТОВОЙ ПОСУДЫ ------------------------------------------
  const shelfSpec = ctx.register({
    id: 'shelf',
    index: '06',
    eyebrow: 'ЛАВКА',
    title: 'Стеллаж готовой продукции',
    lead: 'Глазурь поймала свет — пора показать товар.',
    body: 'Пять полок, сорок с лишним изделий: от скромных мисок до кобальтовых кувшинов с ручной росписью. Мастер сам отбирает, что достойно лавки; треснувшие черепки отправляются в корзину у горна. Нажмите, чтобы увидеть товар дня — кувшин «Лазурь».',
    icon: 'shelf',
    accent: '#7fb9ae',
    view: 'shelves',
    anchor: new THREE.Vector3(5.55, 2.75, 0.85),
    group: shelf.group,
    hit: shelf.hit,
    getStatus: () => (state.shelfFeatured
      ? { label: 'Товар дня на прилавке', tone: 'good', progress: null }
      : { label: 'На полке · ' + state.shelfCount + ' ' + pluralItems(state.shelfCount), tone: 'idle', progress: null }),
    getMeta: () => [
      ['Полок', '5'],
      ['Изделий', String(state.shelfCount)],
      ['Товар дня', 'Кувшин «Лазурь»'],
    ],
    getAction: () => {
      if (state.shelfFeatured) {
        return {
          label: 'Вернуть кувшин на полку', hint: 'Пробел', disabled: false, busy: false,
          run: () => {
            if (!state.shelfFeatured) return;
            state.shelfFeatured = false;
            shelf.setTarget(0);
            ctx.log('Кувшин «Лазурь» возвращён на полку.');
            ctx.refresh();
          },
        };
      }
      return {
        label: 'Показать товар дня', hint: 'Пробел', disabled: false, busy: false,
        run: () => {
          if (state.shelfFeatured) return;
          state.shelfFeatured = true;
          shelf.setTarget(1);
          ctx.log('Товар дня — кувшин «Лазурь», 3 р. 50 к. Кобальтовая роспись, ручная работа.');
          ctx.refresh();
        },
      };
    },
  });

  // Синхронизация с состоянием: если кто-то меняет state напрямую, анимация догоняет.
  let rackTarget = !!state.rackChecked;
  let shelfTarget = !!state.shelfFeatured;
  function update(dt, elapsed) {
    if (!!state.rackChecked !== rackTarget) { rackTarget = !!state.rackChecked; rack.setTarget(rackTarget); }
    if (!!state.shelfFeatured !== shelfTarget) { shelfTarget = !!state.shelfFeatured; shelf.setTarget(shelfTarget); }
    rack.update(dt, elapsed);
    shelf.update(dt, elapsed);
  }

  return { update, rack: rackSpec, shelf: shelfSpec, rackHandle: rack, shelfHandle: shelf };
}
