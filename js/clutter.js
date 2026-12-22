// miniPottering · clutter.js
// Кот-смотритель Уголёк и бытовой реквизит мастерской «Тихий круг» (21 октября 1896, Зарядье).
// Экспорт: createClutter(ctx) → { update(dt, elapsed) }.
// Реквизит разнесён по модулям: clutter-cat.js (кот, корзинка, миска), clutter-wall.js (стены, одежда, рамы, вывески),
// clutter-props.js (ковёр, бочки, ящик, веник, лестница, «БРАКЪ», мешки, брызги).
import * as THREE from 'three';
import { buildCat } from './clutter-cat.js';
import { buildWalls } from './clutter-wall.js';
import { buildProps } from './clutter-props.js';

export function createClutter(ctx) {
  const cat = buildCat(ctx);
  const walls = buildWalls(ctx);
  const props = buildProps(ctx);
  ctx.scene.add(cat.group, walls.group, props.group);

  // Главный интерактив: кот Уголёк (id 'cat', index 08)
  ctx.register({
    id: 'cat', index: '08', eyebrow: 'ХРАНИТЕЛЬ', title: 'Кот Уголёк',
    lead: 'Самый строгий контролёр качества в мастерской.',
    body: 'Рыжий кот спит у тёплого бока горна и одним ухом слышит, как потрескивают дрова. Говорят, он никогда не подходит к бракованной посуде, а лучшие кувшины выбирает сам. Погладьте его — он не против.',
    icon: 'cat', accent: '#e2a05a', view: 'kiln',
    anchor: cat.anchor, group: cat.group, hit: [cat.group],
    getStatus: () => (ctx.state.catPetted
      ? { label: 'Дремлет, доволен · урчит', tone: 'good', progress: null }
      : { label: 'Спит у горна', tone: 'idle', progress: null }),
    getMeta: () => [['Имя', 'Уголёк'], ['Должность', 'хранитель тепла'], ['Характер', 'независимый']],
    getAction: () => ({
      label: ctx.state.catPetted ? 'Погладить ещё раз' : 'Погладить кота',
      hint: 'Пробел',
      run: () => {
        cat.startPet();
        ctx.state.catPetted = true;
        ctx.log('Уголёк приоткрыл янтарный глаз и довольно заурчал. Тёплый хранитель мастерской на месте.');
        ctx.refresh();
      },
    }),
  });

  return {
    update(dt, elapsed) {
      cat.update(dt, elapsed);
      walls.update(dt, elapsed);
      props.update(dt, elapsed);
    },
    _cat: cat,
  };
}
