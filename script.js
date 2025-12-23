const $ = (s) => document.querySelector(s);
const $$ = (s) => document.querySelectorAll(s);

const storage = {
  get: (key) => JSON.parse(localStorage.getItem(key) || 'null'),
  set: (key, val) => localStorage.setItem(key, JSON.stringify(val)),
  clear: () => localStorage.clear()
};

function createEl(tag, props = {}, children = []) {
  const el = document.createElement(tag);
  Object.assign(el, props);
  children.forEach(ch => el.appendChild(ch));
  return el;
}

let scene, camera, renderer, mesh, tooltip, raycaster, mouse;
let permutations = [];

function initScene() {

    if (typeof THREE === 'undefined') {
      alert('Помилка: Three.js не завантажено. Перевірте інтернет або версію.');
      return;
    }
    if (typeof THREE.OrbitControls === 'undefined') {
      alert('Помилка: OrbitControls не завантажено.');
      return;
    }

  const canvas = $('#scene');
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0xf9fafb);

  camera = new THREE.PerspectiveCamera(45, canvas.clientWidth / canvas.clientHeight, 0.1, 100);
  camera.position.set(0, 0, 12);

  renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setSize(canvas.clientWidth, canvas.clientHeight);
  window.addEventListener('resize', () => {
    camera.aspect = canvas.clientWidth / canvas.clientHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(canvas.clientWidth, canvas.clientHeight);
  });

  const ambient = new THREE.AmbientLight(0xffffff, 0.6);
  const dir = new THREE.DirectionalLight(0xffffff, 0.8);
  dir.position.set(5, 5, 5);
  scene.add(ambient, dir);

  // --- генеруємо вершини ---
  permutations = generatePermutations([1,2,3,4]);
  const positions = new Float32Array(permutations.flatMap(p => {
    const [a,b,c,d] = p;
    return [a+b-5, a+c-5, b+c-5];
  }));

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));

  // ребра (жорстко зашиті для S₄)
  const edges = generateEdges();
  const lineGeo = new THREE.BufferGeometry();
  const linePos = new Float32Array(edges.flatMap(idx => [
    positions[idx[0]*3], positions[idx[0]*3+1], positions[idx[0]*3+2],
    positions[idx[1]*3], positions[idx[1]*3+1], positions[idx[1]*3+2]
  ]));
  lineGeo.setAttribute('position', new THREE.BufferAttribute(linePos, 3));
  const lineMat = new THREE.LineBasicMaterial({ color: 0x3b82f6 });
  const lines = new THREE.LineSegments(lineGeo, lineMat);
  scene.add(lines);

  const material = new THREE.PointsMaterial({ color: 0x3b82f6, size: 0.25 });
  mesh = new THREE.Points(geometry, material);
  scene.add(mesh);

  // керування
  const controls = new THREE.OrbitControls(camera, canvas);
  controls.enableDamping = true;

  // tooltip
  tooltip = createEl('div', { className: 'tooltip', style: 'display:none' });
  document.body.appendChild(tooltip);

  raycaster = new THREE.Raycaster();
  mouse = new THREE.Vector2();

  canvas.addEventListener('pointermove', (e) => {
    mouse.x = (e.clientX / canvas.clientWidth) * 2 - 1;
    mouse.y = -(e.clientY / canvas.clientHeight) * 2 + 1;
    raycaster.setFromCamera(mouse, camera);
    const intersects = raycaster.intersectObject(mesh);
    if (intersects.length > 0) {
      const idx = intersects[0].index;
      const perm = permutations[idx];
      tooltip.textContent = `(${perm.join(' ')})`;
      tooltip.style.display = 'block';
      tooltip.style.left = `${e.clientX + 10}px`;
      tooltip.style.top = `${e.clientY + 10}px`;
    } else {
      tooltip.style.display = 'none';
    }
  });

  function animate() {
    requestAnimationFrame(animate);
    controls.update();
    renderer.render(scene, camera);
  }
  animate();

  return { scene, camera, renderer, mesh, controls };
}

// === ПЕРЕСТАНОВКИ ===
function generatePermutations(arr) {
  if (arr.length === 1) return [arr];
  const res = [];
  for (let i = 0; i < arr.length; i++) {
    const rest = generatePermutations(arr.slice(0,i).concat(arr.slice(i+1)));
    for (const p of rest) res.push([arr[i], ...p]);
  }
  return res;
}

// ребра: сусідні транспозиції
function generateEdges() {
  const edges = [];
  for (let i = 0; i < permutations.length; i++) {
    const p = permutations[i];
    for (let pos = 0; pos < 3; pos++) {
      const q = [...p];
      [q[pos], q[pos+1]] = [q[pos+1], q[pos]];
      const j = permutations.findIndex(r => r.every((v,k)=>v===q[k]));
      if (j > i) edges.push([i, j]);
    }
  }
  return edges;
}

// === ОСНОВИ ===
const tourStages = [
  { title: "Вершини", text: "Кожна вершина — це перестановка чисел 1,2,3,4. Усього 4! = 24 вершини.", highlight: 'vertices' },
  { title: "Ребра", text: "Ребро з'єднує дві перестановки, що відрізняються транспозицією сусідніх елементів.", highlight: 'edges' },
  { title: "Грані", text: "Є 8 трикутних і 6 чотирикутних граней. Трикутна — це 3-цикл, чотирикутна — дві транспозиції.", highlight: 'faces' },
  { title: "Сусідність", text: "Дві перестановки сусідні, якщо їх можна отримати одна з одної одним обміном сусідніх чисел.", highlight: 'edges' },
  { title: "Центр", text: "Центр многогранника — точка (2.5, 2.5, 2.5).", highlight: 'center' },
  { title: "Відстань", text: "Відстань між перестановками вимірюється мінімальною кількістю сусідніх транспозицій, потрібних для переходу між ними.", highlight: 'metric' },
  { title: "Шари", text: "Можна виділити 'шари' відносно перестановки 1234: чим більше елементів стоїть не на своїх місцях, тим далі вершина розташована.", highlight: 'layers' },
  { title: "Симетрії", text: "Многогранник має симетрії, що відповідають перетворенням групи S₄: вони переставляють координати без зміни структури графа.", highlight: 'symmetry' },
  { title: "Шляхи", text: "Будь-який шлях між вершинами — це послідовність обмінів сусідніх елементів. Короткі шляхи відповідають мінімальним перестановкам.", highlight: 'paths' },
  { title: "Орієнтація", text: "Об'ємна модель відображає перестановки у 3D-просторі, де осі відповідають позиціям елементів у перестановці.", highlight: 'orientation' },
];

function startTour({ mesh }) {
  const content = $('#content');
  content.innerHTML = '';
  let idx = storage.get('tourProgress') || 0;

  function showStage(i) {
    if (i >= tourStages.length) {
      content.innerHTML = '<h2>Вітаємо!</h2><p>Ви завершили тур.</p>';
      storage.set('tourProgress', 0);
      return;
    }
    const s = tourStages[i];
    content.innerHTML = `
      <h2>${s.title}</h2>
      <p>${s.text}</p>
      <button class="btn" id="next">Далі</button>
    `;
    $('#next').onclick = () => {
      storage.set('tourProgress', i+1);
      showStage(i+1);
    };
  }
  showStage(idx);
}

// === ТЕСТИ ===
const quizDB = [
  { q: "Скільки вершин у трапецієдрі S₄?", a: "24", opts: ["12","24","36","48"] },
  { q: "Що з'єднує ребро?", a: "Транспозиція сусідніх", opts: ["3-цикл","Транспозиція сусідніх","4-цикл","Дві транспозиції"] },
  { q: "Переставлення з повтореннями - це:", a: "Упорядкована вибірка всіх елементів з заданої мультимножини;", opts: ["Упорядкована вибірка всіх елементів з заданої мультимножини;","Упорядкована вибірка з заданої множини будь-якої меншої, ніж є в множині, кількості елементів;","Неупорядкована вибірка всіх елементів з заданої множини;","Упорядкована вибірка з заданої мультимножини будь-якої меншої, ніж є в мультимножині, кількості елементів;","Упорядкована вибірка всіх елементів з заданої множини."] },
  { q: "Мультимножиною називається?", a: "Набір елементів, кожен з яких має свою кількість повторень;", opts: ["Набір елементів, кожен з яких має свою кількість повторень;","Набір елементів, взятих по одному разу;","Набір елементів, кожен яких обов'язково має однакову кількість повторень;","Упорядкована вибірка всіх елементів з заданої мультимножини;","Набір однакових елементів;","Набір елементів, в якому певна кількість елементів повторюється по разу, а певна - по кілька раз."] },
  { q: "Переставлення без повторень - це:", a: "Упорядкована вибірка всіх елементів з заданої множини.", opts: ["Упорядкована вибірка всіх елементів з заданої множини.","Упорядкована вибірка з заданої множини будь-якої меншої, ніж є в множині, кількості елементів;","Неупорядкована вибірка всіх елементів з заданої множини;","Упорядкована вибірка всіх елементів з заданої мультимножини;","Упорядкована вибірка з заданої мультимножини будь-якої меншої, ніж є в мультимножині, кількості елементів;"] },
  { q: "Розміщення без повторень - це:", a: "Упорядкована вибірка з заданої множини будь-якої меншої, ніж є в множині, кількості елементів;", opts: ["Неупорядкована вибірка всіх елементів з заданої множини;","Упорядкована вибірка всіх елементів з заданої мультимножини;","Упорядкована вибірка з заданої множини будь-якої меншої, ніж є в множині, кількості елементів;","Упорядкована вибірка з заданої мультимножини будь-якої меншої, ніж є в мультимножині, кількості елементів;","Упорядкована вибірка всіх елементів з заданої множини."] },
  { q: "Загальне розміщення - це:", a: "Упорядкована вибірка з заданої мультимножини будь-якої меншої, ніж є в мультимножині, кількості елементів;", opts: ["Упорядкована вибірка з заданої множини будь-якої меншої, ніж є в множині, кількості елементів;","Неупорядкована вибірка всіх елементів з заданої множини;","Упорядкована вибірка всіх елементів з заданої мультимножини;","Упорядкована вибірка з заданої мультимножини будь-якої меншої, ніж є в мультимножині, кількості елементів;","Упорядкована вибірка всіх елементів з заданої множини."] },
  { q: "Розміщення з необмеженими повтореннями - це:", a: "Упорядкована вибірка деякої кількості елементів з мультимножини, де кратність кожного з них не менше кількості елементів;", opts: ["Неупорядкована вибірка всіх елементів з заданої множини;","Упорядкована вибірка деякої кількості елементів з мультимножини, де кратність кожного з них не менше кількості елементів;","Неупорядкована вибірка деякої кількості елементів з заданої множини;","Неупорядкована вибірка деякої кількості елементів з заданої мультимножини;","Упорядкована вибірка деякої кількості елементів з мультимножини, де кратність кожного з них менше кількості елементів вибірки."] },
  { q: "Сполучення без повторень - це:", a: "Неупорядкована вибірка деякої кількості елементів з заданої множини;", opts: ["Неупорядкована вибірка деякої кількості елементів з заданої множини;","Неупорядкована вибірка всіх елементів з заданої множини;","Неупорядкована вибірка деякої кількості елементів з заданої мультимножини;","Упорядкована вибірка деякої кількості елементів з мультимножини, де кратність кожного з них не менше кількості елементів;","Упорядкована вибірка деякої кількості елементів з мультимножини, де кратність кожного з них менше кількості елементів вибірки."] },
  { q: "Сполучення з повтореннями - це:", a: "Неупорядкована вибірка деякої кількості елементів з заданої мультимножини;", opts: ["Неупорядкована вибірка деякої кількості елементів з заданої мультимножини;","Неупорядкована вибірка всіх елементів з заданої множини;","Неупорядкована вибірка деякої кількості елементів з заданої множини;","Неупорядкована вибірка деякої кількості елементів з мультимножини, де кратність кожного з них не менше кількості елементів;","Упорядкована вибірка деякої кількості елементів з мультимножини, де кратність кожного з них менше кількості елементів вибірки."] },
  { q: "Встановити відповідність між вибіркою та її назвою, якщо множина 𝐺, з якої вибирають така: 𝐺 ={1,2,3,4,5} - упорядкована вибірка (1, 3, 5, 2, 4); Відповіді:", a: "переставлення без повторень;", opts: ["переставлення без повторень;","переставлення з повтореннями;","розміщення без повторень;","розміщення з необмеженими повтореннями;","загальне розміщення;"] },
  { q: "В задачі упакування прямокутників кількість смужок 7, кількість прямокутників 15. Скільки елементів має мультимножина 𝐺 в моделі цієї задачі?", a: "63", opts: ["7","63","9","15","22"] },
  { q: "Якою задачею є модель 4 задачі упакування прямокутників:", a: "лінійною умовною частково комбінаторною на переставленнях;", opts: ["нелінійною безумовною на переставленнях;","лінійною умовною частково комбінаторною на переставленнях;","нелінійною умовною на переставленнях;","нелінійною умовною частково комбінаторною на переставленнях;","лінійною умовною повністю комбінаторною на переставленнях."] },
  { q: "В задачі обслуговування з набором 7 заявок з часами обслуговування 1, 2, 2, 3, 4, 4, 5 та 𝐿 =13, яким буде максимальна кількість 𝑄 заявок, що може обслуговувати один пристрій:", a: "5", opts: ["5","7","6","4","3"] },
  { q: "Будь-яка матрична гра", a: "має розв'язок в мішаних стратегіях;", opts: ["має розв'язок в мішаних стратегіях;","має розв'язок в чистих стратегіях;","не має розв'язку ні в мішаних стратегіях, ні в чистих стратегіях."] },
  { q: "Матрична гра еквівалентна парі двоїстих задач:", a: "лінійного програмування;", opts: ["лінійного програмування;","нелінійного програмування;","одна з яких лінійна, а інша - нелінійна."] },
  { q: "Матрична гра є грою", a: "з нульовою сумою;", opts: ["з нульовою сумою;", "з ненульовою сумою;","в якій деякі партії є партіями з нульовою сумою"] },
  { q: "Метод Брауна-Робінсон - це метод розв'язування матричних ігор", a: "ітераційний, наближений;", opts: ["ітераційний, наближений;","не ітераційний, наближений;","ітераційний, точний;","не ітераційний, точний.","Кількість фіксацій"] },
  { q: "Скільки парних перестановок у S₄?", a: "12", opts: ["6","12","24","8"] },
  { q: "Стратегію називають оптимальною, якщо?", a: "при багатократному повторенні гри вона забезпечує максимально можливий середній виграш;", opts: ["при багатократному повторенні гри вона забезпечує максимально можливий середній виграш;","при повторенні гри вона забезпечує виграш;","вона завжди забезпечує виграш;","Дублювання","і тільки, якщо вона відповідає сідловій точці гри."] },
  { q: "За критерієм максимального математичного очікування виграшу оптимальною вважають ту стратегію, при виборі якої математичне сподівання виграшу:", a: "максимальне;", opts: ["максимальне;","мінімальне;","максимінне;","мінімаксне."] },
  { q: "Принцип методу типу Брауна-Робінсон:", a: "майбутнє схоже на минуле;", opts: ["майбутнє схоже на минуле;","майбутнє може бути випадковим з заданими ймовірностями сценаріїв;","майбутнє не передбачуване."] },
  { q: "Припущення методу типу Брауна-Робінсон: гравці прагнуть", a: "збільшити свій виграш;", opts: ["збільшити свій виграш;","засіяти поле прибутковою культурою;","зменшити витрати на добрива;","зменшити витрати на перевезення."] },
  { q: "Який цикл має вигляд (1 2 3 4)?", a: "4-цикл", opts: ["3-цикл","4-цикл","2-цикл","Транспозиція"] },
  { q: "Яка задача оптимізації може розв'язуватися методом гілок та меж:", a: "будь-яка задача оптимізації", opts: ["будь-яка задача оптимізації", "тільки з лінійною цільовою функцією та лінійними обмеженнями;","тільки з лінійною цільовою функцією та нелінійними обмеженнями;","тільки з нелінійною функцією;","тільки з нелінійними обмеженнями;"] },
];


// Функція для перемішування масиву
function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function startQuiz() {
  const content = $('#content');
  content.innerHTML = '';

  let score = 0;
  let qIdx = 0;

  const questions = shuffle([...quizDB]);

  let wrongAnswers = [];

  function showQ() {

    // === ВИВІД РЕЗУЛЬТАТІВ ===
    if (qIdx >= questions.length) {

      let wrongHTML = wrongAnswers.length
        ? `<h3>Ваші помилки:</h3><ul>` +
          wrongAnswers.map(w =>
            `<li><strong>${w.q}</strong><br>
             Ваш варіант: <span style="color:red">${w.user}</span><br>
             Правильна відповідь: <span style="color:green">${w.correct}</span>
            </li>`
          ).join('') +
          `</ul>`
        : `<p>Усі відповіді правильні! 🎉</p>`;

      content.innerHTML = `
        <h2>Результат: ${score}/${questions.length}</h2>
        ${wrongHTML}
        <button class="btn" id="restart">Ще раз</button>
      `;
      $('#restart').onclick = startQuiz;
      return;
    }

    const q = questions[qIdx];

    const opts = q.opts.map(o => `
      <label class="opt">
        <input type="radio" name="q" value="${o}">
        ${o}
      </label><br>
    `).join('');

    content.innerHTML = `
      <p><em>Питання ${qIdx + 1} / ${questions.length}</em></p>
      <p><strong>${q.q}</strong></p>
      ${opts}
      <button class="btn" id="check">Перевірити</button>
      <div id="reaction" style="font-size:32px; margin-top:10px;"></div>
    `;

    const checkBtn = $('#check');

    checkBtn.onclick = () => {
      const sel = $('input[name="q"]:checked');
      if (!sel) return alert('Оберіть варіант');

      const reaction = $('#reaction');

      // БЛОКУЄМО вибір після відповіді
      document.querySelectorAll('input[name="q"]').forEach(i => i.disabled = true);

      if (sel.value === q.a) {
        score++;
        reaction.innerHTML = `<span style="color:green;">✔️ Правильно!</span>`;
      } else {
        wrongAnswers.push({
          q: q.q,
          user: sel.value,
          correct: q.a
        });
        reaction.innerHTML = `<span style="color:red;">✖️ Неправильно!</span>`;
      }

      // Міняємо кнопку на "Далі"
      checkBtn.textContent = "Далі";

      checkBtn.onclick = () => {
        qIdx++;
        showQ();
      };
    };

  }

  showQ();
}


// === ЧАТ-БОТ ===

import { GoogleGenerativeAI } from "https://esm.run/@google/generative-ai";

const API_KEY = "AIzaSyBVXQ-VhejkVEOsJp8577Q5EZExH8fL2Nc";
const genAI = new GoogleGenerativeAI(API_KEY);
const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });

// Начинаем чат, чтобы бот помнил контекст (можно прописать ему системную роль)
const chat = model.startChat({
  history: [
    {
      role: "user",
      parts: [{ text: "Ти — експерт з геометрії. Твоя спеціалізація — перестановки та складні багатогранники. Відповідай українською мовою." }],
    },
    {
      role: "model",
      parts: [{ text: "Зрозумів. Я готовий відповідати на ваші запитання про вершини, ребра та структуру фігур." }],
    },
  ],
});

// ОБНОВЛЕННАЯ логика кнопки "Надіслати"
$('#send').onclick = async () => {
  const txt = input.value.trim();
  if (!txt) return;

  addMsg(txt, 'user');
  input.value = '';

  showTypingIndicator(box);

  try {
    // 1. Отправляем запрос в Gemini вместо поиска в локальном массиве
    const result = await chat.sendMessage(txt);
    const responseText = result.response.text();

    hideTypingIndicator();

    // 2. Выводим ответ с вашим эффектом печати
    const msgDiv = createEl("div", { class: "bot-msg" });
    box.appendChild(msgDiv);
    await typeWriterEffect(responseText, msgDiv);

  } catch (error) {
    hideTypingIndicator();
    addMsg("Помилка з'єднання з AI. Спробуйте пізніше.", "bot");
    console.error(error);
  }

  box.scrollTop = box.scrollHeight;
};

// === ГОЛОВНЕ МЕНЮ ===
document.addEventListener('DOMContentLoaded', () => {
  const three = initScene();

  $$('[data-mode]').forEach(btn => {
    btn.addEventListener('click', () => {
      const mode = btn.dataset.mode;
      $('#content').innerHTML = '';
      if (mode === 'tour') startTour(three);
      if (mode === 'quiz') startQuiz();
      if (mode === 'chat') initChat();
    });
  });

  $('#clear').addEventListener('click', () => {
    if (confirm('Очистити весь прогрес?')) {
      storage.clear();
      location.reload();
    }
  });
});


