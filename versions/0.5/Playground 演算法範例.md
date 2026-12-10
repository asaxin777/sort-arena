# Playground 排序演算法範例

以下六種演算法皆可直接貼到 Sort Arena 0.5 的 Playground。每個程式都接受元素數值介於 1～100 的資料，並排成由小到大。可先試跑，再按「加入競賽」。

- `size()` 取得元素數量。
- `read(i)` 讀取索引 `i` 的值，索引從 0 開始。
- `compare(i, j)` 比較索引中的數值，回傳負數、0 或正數。
- `compareValue(i, value)` 將索引中的值與暫存值比較。
- `swap(i, j)` 交換兩個元素，`write(i, value)` 寫入一個元素。
- 計數排序與基數排序會產生寫入事件；讀取、桶內運算和迴圈計數不算競賽步數。

## Gnome Sort｜地精排序

```javascript
function sort() {
  var i = 1;
  while (i < size()) {
    if (i === 0 || compare(i - 1, i) <= 0) {
      i++;
    } else {
      swap(i - 1, i);
      i--;
    }
  }
}
```

## Comb Sort｜梳排序

```javascript
function sort() {
  var gap = size();
  var swapped = true;
  while (gap > 1 || swapped) {
    gap = Math.max(1, Math.floor(gap / 1.3));
    swapped = false;
    for (var i = 0; i + gap < size(); i++) {
      if (compare(i, i + gap) > 0) {
        swap(i, i + gap);
        swapped = true;
      }
    }
  }
}
```

## Odd-Even Sort｜奇偶排序

```javascript
function sort() {
  var changed = true;
  while (changed) {
    changed = false;
    for (var parity = 0; parity < 2; parity++) {
      for (var i = parity; i + 1 < size(); i += 2) {
        if (compare(i, i + 1) > 0) {
          swap(i, i + 1);
          changed = true;
        }
      }
    }
  }
}
```

## Pancake Sort｜鬆餅排序

```javascript
function sort() {
  function flip(last) {
    for (var left = 0; left < last; left++, last--) swap(left, last);
  }

  for (var end = size() - 1; end > 0; end--) {
    var max = 0;
    for (var i = 1; i <= end; i++) {
      if (compare(i, max) > 0) max = i;
    }
    if (max !== end) {
      if (max > 0) flip(max);
      flip(end);
    }
  }
}
```

## Counting Sort｜計數排序

```javascript
function sort() {
  var frequencies = [];
  var n = size();
  for (var i = 0; i < n; i++) {
    var value = read(i);
    frequencies[value] = (frequencies[value] || 0) + 1;
  }

  var target = 0;
  for (var key = 1; key < frequencies.length; key++) {
    var count = frequencies[key] || 0;
    while (count > 0) {
      write(target++, key);
      count--;
    }
  }
}
```

## LSD Radix Sort｜最低位優先基數排序

```javascript
function sort() {
  var n = size();
  var max = 0;
  for (var i = 0; i < n; i++) max = Math.max(max, read(i));

  for (var place = 1; place <= max; place *= 10) {
    var bins = [[], [], [], [], [], [], [], [], [], []];
    for (var j = 0; j < n; j++) {
      var value = read(j);
      bins[Math.floor(value / place) % 10].push(value);
    }

    var target = 0;
    for (var digit = 0; digit < 10; digit++) {
      for (var k = 0; k < bins[digit].length; k++) {
        write(target++, bins[digit][k]);
      }
    }
  }
}
```
