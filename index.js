/* ---------- Utilities & state ---------- */
const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');

let WIDTH = 1000, HEIGHT = 700;
function resizeCanvas(){
  const rect = canvas.getBoundingClientRect();
  canvas.width = Math.floor(rect.width * devicePixelRatio);
  canvas.height = Math.floor(rect.height * devicePixelRatio);
  WIDTH = canvas.width; HEIGHT = canvas.height;
  ctx.setTransform(devicePixelRatio,0,0,devicePixelRatio,0,0);
  draw();
}
window.addEventListener('resize', resizeCanvas);

const controls = {
  algoSelect: document.getElementById('algoSelect'),
  sizeInput: document.getElementById('sizeInput'),
  speedRange: document.getElementById('speedRange'),
  randBtn: document.getElementById('randBtn'),
  sortedBtn: document.getElementById('sortedBtn'),
  startBtn: document.getElementById('startBtn'),
  pauseBtn: document.getElementById('pauseBtn'),
  stepBtn: document.getElementById('stepBtn'),
  compCount: document.getElementById('compCount'),
  swapCount: document.getElementById('swapCount'),
  stateText: document.getElementById('stateText')
};

let array = [];
let generator = null;
let playing = false;
let stepDelay = 20;
let comp = 0, swaps = 0;
let currentHighlight = { a:-1, b:-1, pivot:-1, sorted:[] };

/* ---------- Array helpers ---------- */
function makeRandom(n){
  array = new Array(n).fill(0).map(()=> Math.random());
  comp = 0; swaps = 0;
  currentHighlight = {a:-1,b:-1,pivot:-1,sorted:[]};
  updateMetrics();
  draw();
}
function makeSorted(n){
  array = new Array(n).fill(0).map((_,i)=> i/(n-1));
  comp = 0; swaps = 0;
  currentHighlight = {a:-1,b:-1,pivot:-1,sorted:[]};
  updateMetrics();
  draw();
}
function updateMetrics(){
  controls.compCount.textContent = comp;
  controls.swapCount.textContent = swaps;
}

/* ---------- Drawing ---------- */
function draw(){
  const dpr = devicePixelRatio || 1;
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  ctx.clearRect(0,0,w,h);

  const n = array.length;
  if(n === 0) return;
  const barW = Math.max(1, w / n);
  for(let i=0;i<n;i++){
    const val = array[i];
    const x = i * barW;
    const barH = val * (h - 20);
    let color = 'rgba(96,165,250,0.9)';

    if(i === currentHighlight.a) color = 'rgba(250,147,60,0.98)'; // compare
    if(i === currentHighlight.b) color = 'rgba(251,113,133,0.98)'; // compare
    if(i === currentHighlight.pivot) color = 'rgba(167,139,250,0.98)'; // pivot
    if(currentHighlight.sorted && currentHighlight.sorted.includes(i)) color = 'rgba(116,252,175,0.95)'; // sorted

    ctx.fillStyle = color;
    ctx.fillRect(x, h - barH, barW - 1, barH);
  }
}

/* ---------- Generator-based algorithms ----------
   Each algorithm yields an object {type: 'compare'|'swap'|'mark'|'done', a, b, arrSnapshot(optional)}
   This allows the controller to step/pause/play.
*/

function *bubbleSort(arr){
  const n = arr.length;
  const A = arr;
  for(let i=0;i<n-1;i++){
    for(let j=0;j<n-1-i;j++){
      yield {type:'compare', a:j, b:j+1};
      if(A[j] > A[j+1]){
        yield {type:'swap', a:j, b:j+1};
        const tmp = A[j]; A[j]=A[j+1]; A[j+1]=tmp;
      }
    }
    yield {type:'markSorted', index: n-1-i};
  }
  yield {type:'done'};
}

function *selectionSort(arr){
  const A = arr;
  const n = A.length;
  for(let i=0;i<n-1;i++){
    let minIdx = i;
    for(let j=i+1;j<n;j++){
      yield {type:'compare', a:minIdx, b:j};
      if(A[j] < A[minIdx]) minIdx = j;
    }
    if(minIdx !== i){
      yield {type:'swap', a:i, b:minIdx};
      const tmp = A[i]; A[i] = A[minIdx]; A[minIdx] = tmp;
    }
    yield {type:'markSorted', index:i};
  }
  yield {type:'done'};
}

function *insertionSort(arr){
  const A = arr;
  for(let i=1;i<A.length;i++){
    let j = i;
    while(j>0){
      yield {type:'compare', a:j-1, b:j};
      if(A[j-1] > A[j]){
        yield {type:'swap', a:j-1, b:j};
        const tmp = A[j-1]; A[j-1]=A[j]; A[j]=tmp;
        j--;
      } else break;
    }
    yield {type:'markSorted', index:i};
  }
  yield {type:'done'};
}

function *mergeSort(arr){
  // We'll implement an index-based iterative merge using helper
  const A = arr;
  const n = A.length;
  const aux = new Array(n);
  for(let width=1; width<n; width *= 2){
    for(let i=0; i<n; i += 2*width){
      const left = i, mid = Math.min(i+width, n), right = Math.min(i+2*width, n);
      let l = left, r = mid, k = left;
      while(l < mid && r < right){
        yield {type:'compare', a:l, b:r};
        if(A[l] <= A[r]) { aux[k++] = A[l++]; }
        else { aux[k++] = A[r++]; }
      }
      while(l<mid) aux[k++] = A[l++];
      while(r<right) aux[k++] = A[r++];
      for(let t=left;t<right;t++){
        yield {type:'swap', a:t, b:t, value: aux[t]};
        A[t] = aux[t];
      }
    }
  }
  for(let i=0;i<n;i++) yield {type:'markSorted', index:i};
  yield {type:'done'};
}

function *quickSort(arr){
  const A = arr;
  const stack = [[0, A.length-1]];
  while(stack.length){
    const [l, r] = stack.pop();
    if(l >= r) { if(l>=0 && l < A.length) yield {type:'markSorted', index:l}; continue; }
    // choose pivot as middle
    const p = A[Math.floor((l+r)/2)];
    let i = l, j = r;
    while(i <= j){
      while(A[i] < p){ yield {type:'compare', a:i, b:Math.floor((l+r)/2)}; i++; }
      while(A[j] > p){ yield {type:'compare', a:j, b:Math.floor((l+r)/2)}; j--; }
      if(i <= j){
        yield {type:'swap', a:i, b:j};
        const tmp = A[i]; A[i] = A[j]; A[j] = tmp;
        i++; j--;
      }
    }
    if(l < j) stack.push([l, j]);
    if(i < r) stack.push([i, r]);
  }
  for(let i=0;i<A.length;i++) yield {type:'markSorted', index:i};
  yield {type:'done'};
}

function *heapSort(arr){
  const A = arr;
  const n = A.length;
  function* siftDown(start, end){
    let root = start;
    while(root*2+1 <= end){
      let child = root*2+1;
      let swapIdx = root;
      yield {type:'compare', a:swapIdx, b:child};
      if(A[swapIdx] < A[child]) swapIdx = child;
      if(child+1 <= end){
        yield {type:'compare', a:swapIdx, b:child+1};
        if(A[swapIdx] < A[child+1]) swapIdx = child+1;
      }
      if(swapIdx === root) return;
      yield {type:'swap', a:root, b:swapIdx};
      const tmp = A[root]; A[root] = A[swapIdx]; A[swapIdx] = tmp;
      root = swapIdx;
    }
  }

  // build heap
  for(let start=Math.floor((n-2)/2); start>=0; start--){
    let inner = siftDown(start, n-1);
    for(let s of inner) yield s;
  }
  // sort
  for(let end=n-1; end>0; end--){
    yield {type:'swap', a:0, b:end};
    const tmp = A[0]; A[0]=A[end]; A[end]=tmp;
    let inner = siftDown(0, end-1);
    for(let s of inner) yield s;
    yield {type:'markSorted', index:end};
  }
  yield {type:'markSorted', index:0};
  yield {type:'done'};
}

/* ---------- Controller ---------- */

function getGeneratorFor(name) {
  switch (name) {
    case 'Bubble': return bubbleSort(array);
    case 'Selection': return selectionSort(array);
    case 'Insertion': return insertionSort(array);
    case 'Merge': return mergeSort(array);
    case 'Quick': return quickSort(array);
    case 'Heap': return heapSort(array);
    default: return bubbleSort(array);
  }
}

function processYield(y) {
  if (!y) return;
  if (y.type === 'compare') {
    comp++;
    currentHighlight.a = y.a;
    currentHighlight.b = y.b;
    currentHighlight.pivot = -1;
  } else if (y.type === 'swap') {
    swaps++;
    currentHighlight.a = y.a;
    currentHighlight.b = y.b;
  } else if (y.type === 'markSorted') {
    if (!currentHighlight.sorted) currentHighlight.sorted = [];
    currentHighlight.sorted.push(y.index);
    currentHighlight.a = -1;
    currentHighlight.b = -1;
  } else if (y.type === 'done') {
    currentHighlight.a = -1;
    currentHighlight.b = -1;
    currentHighlight.pivot = -1;
  }
  updateMetrics();
  draw();
}

function resetAndPrepare() {
  comp = 0;
  swaps = 0;
  currentHighlight = { a: -1, b: -1, pivot: -1, sorted: [] };
  generator = getGeneratorFor(controls.algoSelect.value);
  updateMetrics();
  draw();
}

function sleep(ms) {
  return new Promise(res => setTimeout(res, ms));
}

async function playLoop() {
  if (!generator) resetAndPrepare();
  playing = true;
  controls.stateText.textContent = 'playing';
  while (playing) {
    const step = generator.next();
    if (step.done) {
      playing = false;
      controls.stateText.textContent = 'done';
      draw();
      return;
    }
    processYield(step.value);
    await sleep(parseInt(controls.speedRange.value));
  }
}

/* ---------- Hook up controls ---------- */
controls.randBtn.addEventListener('click', () => {
  makeRandom(parseInt(controls.sizeInput.value));
  resetAndPrepare();
});

controls.sortedBtn.addEventListener('click', () => {
  makeSorted(parseInt(controls.sizeInput.value));
  resetAndPrepare();
});

controls.startBtn.addEventListener('click', () => {
  if (playing) return; // ignore if already running
  if (!generator) resetAndPrepare();
  playLoop();
});

controls.pauseBtn.addEventListener('click', () => {
  playing = false;
  controls.stateText.textContent = 'paused';
});

controls.stepBtn.addEventListener('click', () => {
  if (!generator) resetAndPrepare();
  playing = false;
  const { value, done } = generator.next();
  if (done) {
    controls.stateText.textContent = 'done';
  } else {
    processYield(value);
    controls.stateText.textContent = 'stepping';
  }
});

controls.algoSelect.addEventListener('change', () => resetAndPrepare());

controls.sizeInput.addEventListener('change', () => {
  const n = Math.max(5, Math.min(300, parseInt(controls.sizeInput.value)));
  controls.sizeInput.value = n;
  makeRandom(n);
  resetAndPrepare();
});

controls.speedRange.addEventListener('input', () => {
  controls.stateText.textContent = `speed: ${controls.speedRange.value} ms`;
});

/* ---------- Init ---------- */
makeRandom(parseInt(controls.sizeInput.value));
resetAndPrepare();
resizeCanvas();