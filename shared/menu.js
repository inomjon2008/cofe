const products = [
  null,
  ["Karamel latte", 32, 1, "hot0"],
  ["Kapuchino", 26, 1, "hot1"],
  ["Amerikano", 24, 1, "hot2"],
  ["Latte", 28, 1, "hot3"],
  ["Kruassan", 22, 2, "4", "90 g"],
  ["Shokoladli maffin", 18, 2, "6", "100 g"],
  ["Vanil latte", 32, 1, "hot4"],
  ["Mocha", 34, 1, "hot5"],
  ["Raf coffee", 35, 1, "hot6"],
  ["Flat White", 30, 1, "hot7"],
  ["Chocolate latte", 33, 1, "hot8"],
  ["Hazelnut latte", 35, 1, "hot9"],
  ["San Sebastian cheesecake", 38, 2, "cake0", "1 bo‘lak"],
  ["Tiramisu", 35, 2, "cake1", "1 porsiya"],
  ["Shokoladli kruassan", 25, 2, "cake2", "1 dona"],
  ["Cinnamon roll", 24, 2, "cake3", "1 dona"],
  ["Brownie", 22, 2, "cake4", "1 bo‘lak"],
  ["Medovik", 28, 2, "cake5", "1 bo‘lak"],
  ["Chocolate cookie", 15, 2, "cake6", "1 dona"],
  ["Donut", 18, 2, "cake7", "1 dona"],
];
const hours = ["08", "10", "12", "15", "17", "19", "21", "23"].map(
  (h) => h + ":00",
);
function days(now = Date.now()) {
  return [0, 1].map((i) =>
    new Date(now + 18000000 + i * 86400000).toISOString().slice(0, 10),
  );
}
function available(slot, now = Date.now()) {
  return (
    typeof slot === "string" &&
    days(now).includes(slot.slice(0, 10)) &&
    slot[10] === "T" &&
    hours.includes(slot.slice(11)) &&
    Date.parse(slot + ":00+05:00") > now
  );
}
const extra = { 400: 0, 600: 5, 800: 10 };
function variant(key, list = products) {
  const [id, size] = key.split("-"),
    p = list[id];
  if (
    !/^[1-9][0-9]*(?:-(400|600|800))?$/.test(key) ||
    !p ||
    Boolean(size) !== (p[2] === 1)
  )
    return null;
  return [
    p[0] + (size ? " · " + size + " ml" : ""),
    p[1] + (size ? extra[size] : 0),
    p[3],
  ];
}

const cash = (n) => n.toLocaleString("ru-RU") + " so‘m";
export {products,hours,days,available,variant,cash}
