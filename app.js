const $ = (id) => document.getElementById(id);
const STORAGE_KEY = "calorietrack-v1";
const defaultProfile = {
  sex: "male",
  age: 25,
  height: 175,
  weight: 75,
  activity: 1.55,
  goal: "maintain",
  target: 2000
};

let state = loadState();
let toastTimer;

function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved && typeof saved === "object") {
      return {
        profile: { ...defaultProfile, ...saved.profile },
        foods: Array.isArray(saved.foods) ? saved.foods.map(normalizeFood) : [],
        day: saved.day || getDateKey()
      };
    }
  } catch (error) {
    console.warn("Не удалось загрузить дневник:", error);
  }

  return { profile: { ...defaultProfile }, foods: [], day: getDateKey() };
}

function normalizeFood(food) {
  return {
    name: String(food.name || "Продукт"),
    calories: toNumber(food.calories),
    weight: toNumber(food.weight),
    protein: toNumber(food.protein),
    fat: toNumber(food.fat),
    carbs: toNumber(food.carbs),
    meal: food.meal || "Перекус"
  };
}

function getDateKey() {
  const date = new Date();
  const offset = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 10);
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (error) {
    showToast("Не удалось сохранить данные. Проверьте память браузера.");
  }
}

function toNumber(value) {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? number : 0;
}

function inputNumber(id) {
  return toNumber($(id).value);
}

function formatNumber(value) {
  return new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 1 }).format(value);
}

function getTotals() {
  return state.foods.reduce((total, food) => {
    total.calories += food.calories;
    total.protein += food.protein;
    total.fat += food.fat;
    total.carbs += food.carbs;
    return total;
  }, { calories: 0, protein: 0, fat: 0, carbs: 0 });
}

function render() {
  const totals = getTotals();
  const target = Math.max(1, toNumber(state.profile.target) || 2000);
  const remaining = target - totals.calories;
  const progress = Math.min(100, totals.calories / target * 100);

  $("consumed").textContent = formatNumber(Math.round(totals.calories));
  $("remaining").textContent = formatNumber(Math.abs(Math.round(remaining)));
  $("remainingLabel").textContent = remaining >= 0 ? "ОСТАЛОСЬ" : "СВЕРХ ЦЕЛИ";
  $("goalLabel").textContent = formatNumber(target);
  $("goalBarLabel").textContent = `${formatNumber(target)} ккал`;
  $("progressBar").style.width = `${progress}%`;
  $("calorieRing").style.setProperty("--progress", `${progress}%`);
  $("calorieRing").setAttribute("aria-label", `Съедено ${Math.round(totals.calories)} из ${target} килокалорий`);

  $("proteinTotal").textContent = `${formatNumber(totals.protein)} г`;
  $("fatTotal").textContent = `${formatNumber(totals.fat)} г`;
  $("carbTotal").textContent = `${formatNumber(totals.carbs)} г`;
  $("proteinBar").style.width = `${Math.min(100, totals.protein / 150 * 100)}%`;
  $("fatBar").style.width = `${Math.min(100, totals.fat / 100 * 100)}%`;
  $("carbBar").style.width = `${Math.min(100, totals.carbs / 250 * 100)}%`;

  renderFoods();
}

function renderFoods() {
  const list = $("mealList");
  list.replaceChildren();
  $("foodCount").textContent = `${state.foods.length} ${getWord(state.foods.length, ["продукт", "продукта", "продуктов"])}`;

  if (!state.foods.length) {
    const empty = document.createElement("div");
    empty.className = "empty-state";
    empty.innerHTML = '<span class="empty-icon" aria-hidden="true">＋</span><b>Пока нет записей</b><small>Добавьте первый продукт, чтобы начать вести дневник.</small>';
    list.append(empty);
    return;
  }

  const groups = ["Завтрак", "Обед", "Ужин", "Перекус"];
  groups.forEach((meal) => {
    const foods = state.foods.map((food, index) => ({ ...food, index })).filter((food) => food.meal === meal);
    if (!foods.length) return;

    const group = document.createElement("section");
    group.className = "meal-group";
    const heading = document.createElement("div");
    heading.className = "meal-group-title";
    const title = document.createElement("h4");
    title.textContent = meal;
    const subtotal = foods.reduce((sum, food) => sum + food.calories, 0);
    const amount = document.createElement("span");
    amount.textContent = `${Math.round(subtotal)} ккал`;
    heading.append(title, amount);
    group.append(heading);

    foods.forEach((food) => group.append(createFoodRow(food)));
    list.append(group);
  });
}

function createFoodRow(food) {
  const row = document.createElement("div");
  row.className = "meal-item";

  const icon = document.createElement("span");
  icon.className = "meal-item-icon";
  icon.setAttribute("aria-hidden", "true");
  icon.textContent = "•";

  const info = document.createElement("div");
  info.className = "meal-info";
  const name = document.createElement("strong");
  name.textContent = food.name;
  const details = document.createElement("span");
  const weight = food.weight ? `${formatNumber(food.weight)} г · ` : "";
  details.textContent = `${weight}Б ${formatNumber(food.protein)} · Ж ${formatNumber(food.fat)} · У ${formatNumber(food.carbs)}`;
  info.append(name, details);

  const calories = document.createElement("strong");
  calories.className = "meal-calories";
  calories.textContent = `${Math.round(food.calories)} ккал`;

  const remove = document.createElement("button");
  remove.className = "remove-button";
  remove.type = "button";
  remove.textContent = "×";
  remove.setAttribute("aria-label", `Удалить ${food.name}`);
  remove.addEventListener("click", () => {
    state.foods.splice(food.index, 1);
    saveState();
    render();
    showToast("Запись удалена");
  });

  row.append(icon, info, calories, remove);
  return row;
}

function getWord(number, words) {
  const value = Math.abs(number) % 100;
  const last = value % 10;
  if (value > 10 && value < 20) return words[2];
  if (last > 1 && last < 5) return words[1];
  if (last === 1) return words[0];
  return words[2];
}

function showDate() {
  const date = new Date();
  $("dayName").textContent = date.toLocaleDateString("ru-RU", { weekday: "long" }).toUpperCase();
  $("dateText").textContent = date.toLocaleDateString("ru-RU", { day: "numeric", month: "long" });
}

function fillProfile() {
  const profile = state.profile;
  ["sex", "age", "height", "weight", "activity", "goal"].forEach((id) => {
    $(id).value = profile[id];
  });
  $("calculatedGoal").innerHTML = `${formatNumber(profile.target)} <small>ккал / день</small>`;
  $("goalHint").textContent = profile.target ? "Ориентир рассчитан по вашим параметрам." : "Заполните данные и рассчитайте дневную цель.";
}

function showToast(message) {
  const toast = $("toast");
  toast.textContent = message;
  toast.classList.add("is-visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("is-visible"), 2600);
}

$("foodForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const name = $("foodName").value.trim();
  const calories = inputNumber("foodCalories");

  if (!name || calories <= 0) {
    showToast("Укажите название и калорийность больше нуля");
    return;
  }

  state.foods.push({
    name,
    calories,
    weight: inputNumber("foodWeight"),
    protein: inputNumber("foodProtein"),
    fat: inputNumber("foodFat"),
    carbs: inputNumber("foodCarbs"),
    meal: $("foodMeal").value
  });

  saveState();
  render();
  event.currentTarget.reset();
  $("foodName").focus();
  showToast("Продукт добавлен в дневник");
});

$("profileForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const profile = {
    sex: $("sex").value,
    age: inputNumber("age"),
    height: inputNumber("height"),
    weight: inputNumber("weight"),
    activity: Number($("activity").value),
    goal: $("goal").value
  };

  if (profile.age < 14 || profile.age > 100 || profile.height < 100 || profile.height > 250 || profile.weight < 30 || profile.weight > 300) {
    showToast("Проверьте возраст, рост и вес");
    return;
  }

  const bmr = 10 * profile.weight + 6.25 * profile.height - 5 * profile.age + (profile.sex === "male" ? 5 : -161);
  const maintenance = bmr * profile.activity;
  const adjustment = profile.goal === "lose" ? -300 : profile.goal === "gain" ? 200 : 0;
  profile.target = Math.round((maintenance + adjustment) / 50) * 50;

  state.profile = profile;
  saveState();
  fillProfile();
  render();
  $("goalHint").textContent = "Расчёт по формуле Миффлина — Сан Жеора. Это ориентир, а не медицинская рекомендация.";
  showToast("Дневная цель обновлена");
});

$("clearDay").addEventListener("click", () => {
  if (!state.foods.length) {
    showToast("Дневник уже пуст");
    return;
  }

  if (confirm("Удалить все записи из дневника за сегодня?")) {
    state.foods = [];
    saveState();
    render();
    showToast("Дневник очищен");
  }
});

showDate();
fillProfile();
render();

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch((error) => console.warn("Service Worker:", error));
  });
}
