const $ = (id) => document.getElementById(id);
const STORAGE_KEY = "calorietrack-v1";
const defaultState = {
  profile: { sex: "male", age: 25, height: 175, weight: 75, activity: 1.55, goal: "maintain", target: 2000 },
  foods: [],
  day: new Date().toLocaleDateString("en-CA")
};
let state = loadState();

function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved) return { ...defaultState, ...saved, profile: { ...defaultState.profile, ...saved.profile }, foods: Array.isArray(saved.foods) ? saved.foods : [] };
  } catch (error) { console.warn("Не удалось прочитать сохранённые данные", error); }
  return structuredClone(defaultState);
}
function saveState() { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); }
function number(id) { return Math.max(0, Number($(id).value) || 0); }
function round(value) { return Math.round(value * 10) / 10; }
function totals() {
  return state.foods.reduce((sum, food) => ({
    calories: sum.calories + food.calories,
    protein: sum.protein + food.protein,
    fat: sum.fat + food.fat,
    carbs: sum.carbs + food.carbs
  }), { calories: 0, protein: 0, fat: 0, carbs: 0 });
}
function render() {
  const t = totals(), target = state.profile.target || 2000;
  const remaining = target - t.calories;
  $("consumed").textContent = Math.round(t.calories).toLocaleString("ru-RU");
  $("remaining").textContent = Math.abs(Math.round(remaining)).toLocaleString("ru-RU");
  $("remaining").parentElement.querySelector("span").textContent = remaining >= 0 ? "ОСТАЛОСЬ" : "СВЕРХ ЦЕЛИ";
  $("goalLabel").textContent = target.toLocaleString("ru-RU");
  $("goalBarLabel").textContent = target.toLocaleString("ru-RU") + " ккал";
  const percent = Math.min(100, target ? t.calories / target * 100 : 0);
  $("progressBar").style.width = percent + "%";
  $("calorieRing").style.setProperty("--progress", percent + "%");
  $("proteinTotal").textContent = round(t.protein) + " г";
  $("fatTotal").textContent = round(t.fat) + " г";
  $("carbTotal").textContent = round(t.carbs) + " г";
  $("mealList").innerHTML = "";
  if (!state.foods.length) {
    $("mealList").innerHTML = '<div class="empty-state"><span>🥑</span><b>Пока здесь пусто</b><small>Добавь первый продукт — и дневник начнёт считать.</small></div>';
  } else {
    state.foods.forEach((food, index) => {
      const item = document.createElement("div");
      item.className = "meal-item";
      const icon = document.createElement("div"); icon.className = "meal-icon"; icon.textContent = "🥗";
      const info = document.createElement("div"); info.className = "meal-info";
      const name = document.createElement("b"); name.textContent = food.name;
      const details = document.createElement("small"); details.textContent = `${food.weight ? food.weight + " г · " : ""}Б ${round(food.protein)} · Ж ${round(food.fat)} · У ${round(food.carbs)}`;
      info.append(name, details);
      const kcal = document.createElement("strong"); kcal.className = "meal-kcal"; kcal.textContent = Math.round(food.calories) + " ккал";
      const del = document.createElement("button"); del.className = "delete-food"; del.type = "button"; del.textContent = "×"; del.setAttribute("aria-label", "Удалить " + food.name);
      del.addEventListener("click", () => { state.foods.splice(index, 1); saveState(); render(); });
      item.append(icon, info, kcal, del); $("mealList").append(item);
    });
  }
}
function showDate() {
  const date = new Date();
  $("dayName").textContent = date.toLocaleDateString("ru-RU", { weekday: "long" }).toUpperCase();
  $("dateText").textContent = date.toLocaleDateString("ru-RU", { day: "numeric", month: "short" });
}
function fillProfile() {
  const p = state.profile;
  ["sex","age","height","weight","activity","goal"].forEach(id => $(id).value = p[id]);
  $("calculatedGoal").innerHTML = `${p.target} <small>ккал/день</small>`;
  $("goalLabel").textContent = p.target;
}
$("foodForm").addEventListener("submit", event => {
  event.preventDefault();
  const name = $("foodName").value.trim(), calories = number("foodCalories");
  if (!name || calories <= 0) { alert("Укажи название продукта и калории больше нуля."); return; }
  state.foods.push({ name, calories, weight: number("foodWeight"), protein: number("foodProtein"), fat: number("foodFat"), carbs: number("foodCarbs") });
  saveState(); render(); event.target.reset(); $("foodName").focus();
});
$("profileForm").addEventListener("submit", event => {
  event.preventDefault();
  const p = { sex: $("sex").value, age: number("age"), height: number("height"), weight: number("weight"), activity: Number($("activity").value), goal: $("goal").value };
  if (p.age < 14 || p.height < 100 || p.weight < 30) { alert("Проверь возраст, рост и вес."); return; }
  // Mifflin–St Jeor: ориентировочная оценка основного обмена.
  const bmr = 10 * p.weight + 6.25 * p.height - 5 * p.age + (p.sex === "male" ? 5 : -161);
  const maintenance = bmr * p.activity;
  const adjustment = p.goal === "lose" ? -300 : p.goal === "gain" ? 200 : 0;
  p.target = Math.round((maintenance + adjustment) / 50) * 50;
  state.profile = p; saveState(); fillProfile(); render();
  $("goalHint").textContent = "Ориентир рассчитан по формуле Миффлина — Сан Жеора. Реальная потребность может отличаться.";
});
$("clearDay").addEventListener("click", () => {
  if (state.foods.length && confirm("Удалить все продукты из дневника за сегодня?")) {
    state.foods = []; saveState(); render();
  }
});
showDate(); fillProfile(); render();
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => navigator.serviceWorker.register("./sw.js").catch(err => console.warn("Service Worker:", err)));
}
