const boardEl = document.getElementById("board");
const statusEl = document.getElementById("status");
const difficultyEl = document.getElementById("difficulty");
const btnNew = document.getElementById("btnNew");
const btnToggleTheme = document.getElementById("btnToggleTheme");

const sxEl = document.getElementById("sx");
const soEl = document.getElementById("so");
const sdEl = document.getElementById("sd");

const X = "X";
const O = "O";

const WIN_LINES = [
  [0,1,2],[3,4,5],[6,7,8],
  [0,3,6],[1,4,7],[2,5,8],
  [0,4,8],[2,4,6]
];

let cells = [];
let state = Array(9).fill(null);
let gameOver = false;
let scores = { X:0, O:0, D:0 };

init();

function init(){
  boardEl.innerHTML = "";
  cells = [];
  for(let i=0;i<9;i++){
    const b = document.createElement("button");
    b.className = "cell";
    b.setAttribute("role","gridcell");
    b.setAttribute("aria-label", `cell ${i+1}`);
    b.addEventListener("click", () => onUserMove(i));
    boardEl.appendChild(b);
    cells.push(b);
  }

  btnNew.addEventListener("click", newGame);
  btnToggleTheme.addEventListener("click", toggleTheme);

  newGame();
}

function newGame(){
  state = Array(9).fill(null);
  gameOver = false;
  cells.forEach(c=>{
    c.textContent = "";
    c.disabled = false;
    c.classList.remove("x","o","win");
  });
  setStatus("輪到你：請下 X");
}

function toggleTheme(){
  document.body.classList.toggle("light");
}

function onUserMove(i){
  if(gameOver) return;
  if(state[i]) return;

  place(i, X);

  const res = getResult(state);
  if(res.over){
    endGame(res);
    return;
  }

  setStatus("Computer 思考中…");
  lockBoard(true);

  setTimeout(()=>{
    computerMove();
    lockBoard(false);

    const res2 = getResult(state);
    if(res2.over){
      endGame(res2);
    }else{
      setStatus("輪到你：請下 X");
    }
  }, 220);
}

function computerMove(){
  const diff = difficultyEl.value;
  let move = null;

  if(diff === "easy"){
    move = randomMove(state);
  }else if(diff === "normal"){
    // 老師要求的基本智慧：能贏先贏 → 會輸先擋 → 否則下
    move = basicSmartMove(state);
    // 進階強化：中心/角落、fork、防 fork
    if(move == null) move = advancedHeuristicMove(state);
    if(move == null) move = randomMove(state);
  }else{
    // 不敗：先做快速判斷(能贏先贏/要輸先擋)，再 minimax 保證不敗
    move = basicSmartMove(state);
    if(move == null) move = bestMoveMinimax(state);
  }

  if(move != null) place(move, O);
}

function place(i, p){
  state[i] = p;
  cells[i].textContent = p;
  cells[i].classList.add(p === X ? "x" : "o");
  cells[i].disabled = true;
}

function lockBoard(lock){
  cells.forEach((c, idx)=>{
    if(!state[idx]) c.disabled = lock;
  });
}

function setStatus(msg){
  statusEl.textContent = msg;
}

function endGame(res){
  gameOver = true;
  lockBoard(true);

  if(res.winner === X){
    setStatus("你贏了！🎉（X）");
    scores.X++;
  }else if(res.winner === O){
    setStatus("Computer 贏了（O）");
    scores.O++;
  }else{
    setStatus("平手 🤝");
    scores.D++;
  }

  if(res.line){
    res.line.forEach(i => cells[i].classList.add("win"));
  }

  sxEl.textContent = scores.X;
  soEl.textContent = scores.O;
  sdEl.textContent = scores.D;
}

/* ---------------------------
   Result helpers
--------------------------- */
function getResult(s){
  for(const line of WIN_LINES){
    const [a,b,c] = line;
    if(s[a] && s[a] === s[b] && s[a] === s[c]){
      return { over:true, winner:s[a], line };
    }
  }
  if(s.every(v=>v)) return { over:true, winner:null, line:null };
  return { over:false, winner:null, line:null };
}

function emptyIndices(s){
  const out = [];
  for(let i=0;i<9;i++) if(!s[i]) out.push(i);
  return out;
}

/* ---------------------------
   Basic smart (老師要求)
   1) 能直接贏 → 立刻下
   2) 玩家下一步會贏 → 阻擋
   3) 否則回傳 null（給後續策略）
--------------------------- */
function basicSmartMove(s){
  let m = findWinningMove(s, O);
  if(m != null) return m;

  m = findWinningMove(s, X);
  if(m != null) return m;

  return null;
}

function findWinningMove(s, player){
  const empties = emptyIndices(s);
  for(const i of empties){
    const tmp = s.slice();
    tmp[i] = player;
    const r = getResult(tmp);
    if(r.over && r.winner === player) return i;
  }
  return null;
}

function randomMove(s){
  const empties = emptyIndices(s);
  if(empties.length === 0) return null;
  return empties[Math.floor(Math.random()*empties.length)];
}

/* ---------------------------
   Advanced Heuristic (Normal)
   - 優先中心、角落、邊
   - fork 與防 fork
--------------------------- */
function advancedHeuristicMove(s){
  const empties = emptyIndices(s);

  if(empties.length === 9) return 4;

  let m = findForkMove(s, O);
  if(m != null) return m;

  m = blockOpponentFork(s);
  if(m != null) return m;

  if(!s[4]) return 4;

  const corners = [0,2,6,8].filter(i => !s[i]);
  if(corners.length) return corners[Math.floor(Math.random()*corners.length)];

  const edges = [1,3,5,7].filter(i => !s[i]);
  if(edges.length) return edges[Math.floor(Math.random()*edges.length)];

  return null;
}

function findForkMove(s, player){
  for(const i of emptyIndices(s)){
    const tmp = s.slice();
    tmp[i] = player;
    if(countImmediateWins(tmp, player) >= 2) return i;
  }
  return null;
}

function blockOpponentFork(s){
  const forks = [];
  for(const i of emptyIndices(s)){
    const tmp = s.slice();
    tmp[i] = X;
    if(countImmediateWins(tmp, X) >= 2) forks.push(i);
  }
  if(forks.length === 0) return null;
  if(forks.length === 1) return forks[0];

  if(!s[4]) return 4;
  const cornerFork = [0,2,6,8].find(i => !s[i] && forks.includes(i));
  if(cornerFork != null) return cornerFork;

  return null;
}

function countImmediateWins(s, player){
  let count = 0;
  for(const i of emptyIndices(s)){
    const tmp = s.slice();
    tmp[i] = player;
    const r = getResult(tmp);
    if(r.over && r.winner === player) count++;
  }
  return count;
}

/* ---------------------------
   Unbeatable minimax (O)
   - alpha-beta pruning
--------------------------- */
function bestMoveMinimax(s){
  const order = [4,0,2,6,8,1,3,5,7].filter(i => !s[i]);

  let bestScore = -Infinity;
  let bestMoves = [];

  for(const i of order){
    const tmp = s.slice();
    tmp[i] = O;
    const sc = minimax(tmp, 0, false, -Infinity, Infinity);
    if(sc > bestScore){
      bestScore = sc;
      bestMoves = [i];
    }else if(sc === bestScore){
      bestMoves.push(i);
    }
  }
  return bestMoves[Math.floor(Math.random()*bestMoves.length)];
}

function minimax(s, depth, isMax, alpha, beta){
  const r = getResult(s);
  if(r.over){
    if(r.winner === O) return 10 - depth;
    if(r.winner === X) return depth - 10;
    return 0;
  }

  const moves = [4,0,2,6,8,1,3,5,7].filter(i => !s[i]);

  if(isMax){
    let best = -Infinity;
    for(const i of moves){
      const tmp = s.slice();
      tmp[i] = O;
      const val = minimax(tmp, depth+1, false, alpha, beta);
      best = Math.max(best, val);
      alpha = Math.max(alpha, best);
      if(beta <= alpha) break;
    }
    return best;
  }else{
    let best = Infinity;
    for(const i of moves){
      const tmp = s.slice();
      tmp[i] = X;
      const val = minimax(tmp, depth+1, true, alpha, beta);
      best = Math.min(best, val);
      beta = Math.min(beta, best);
      if(beta <= alpha) break;
    }
    return best;
  }
}
