"use strict";
/*
 * 2017/06/04- (c) yoya@awm.jp
 * 2026/11/25- Tamura / Zhang-Suen thinning, WebWorker
 */

/*
 * 近傍の並び (3x3、行優先)
 *   0 1 2
 *   3 4 5      4 が注目画素
 *   6 7 8
 * パターンの値: 1 = 前景、0 = 背景、-1 = どちらでもよい
 */

// 田村の方法
// ref) http://imagingsolution.net/imaging/thinning/
const tamuraDelete = [
    [   // パターン 1
	[-1, 0,-1,
	 -1, 1,-1,
	 -1,-1,-1],
	[-1,-1,-1,
	 -1, 1, 0,
	 -1,-1,-1]
    ],
    [   // パターン 2
	[-1,-1,-1,
	 -1, 1,-1,
	 -1, 0,-1],
	[-1,-1,-1,
	  0, 1,-1,
	 -1,-1,-1]
    ]
];

const tamuraKeepCommon = [
    [-1,-1,-1,
      0, 1, 0,
     -1, 1,-1],
    [-1, 0,-1,
      1, 1,-1,
     -1, 0,-1],
    [-1, 1,-1,
      0, 1, 0,
     -1,-1,-1],
    [-1, 0,-1,
     -1, 1, 1,
     -1, 0,-1],
    [-1,-1,-1,
      0, 1,-1,
      1, 0,-1],
    [ 1, 0,-1,
      0, 1,-1,
     -1,-1,-1],
    [-1, 0, 1,
     -1, 1, 0,
     -1,-1,-1],
    [-1,-1,-1,
     -1, 1, 0,
     -1, 0, 1],
    [ 0, 1, 0,
      1, 1, 1,
      0,-1, 0],
    [ 0, 1, 0,
     -1, 1, 1,
      0, 1, 0],
    [ 0,-1, 0,
      1, 1, 1,
      0, 1, 0],
    [ 0, 1, 0,
      1, 1,-1,
      0, 1, 0]
];

const tamuraKeep = [
    [   // パターン 1
	[-1, 0,-1,
	 -1, 1, 1,
	 -1, 1, 0],
	[ 0, 1,-1,
	  1, 1, 0,
	 -1,-1,-1]
    ].concat(tamuraKeepCommon),
    [   // パターン 2
	[ 0, 1,-1,
	  1, 1,-1,
	 -1, 0,-1],
	[-1,-1,-1,
	  0, 1, 1,
	 -1, 1, 0]
    ].concat(tamuraKeepCommon)
];

function matchPattern(p, pattern) {
    for (let i = 0 ; i < 9 ; i++) {
	if ((pattern[i] >= 0) && (p[i] !== pattern[i])) {
	    return false;
	}
    }
    return true;
}

function tamuraShouldDelete(p, pass) {
    return tamuraDelete[pass].some(pat => matchPattern(p, pat)) &&
	! tamuraKeep[pass].some(pat => matchPattern(p, pat));
}

// Zhang-Suen の方法
// ref) T. Y. Zhang and C. Y. Suen, "A Fast Parallel Algorithm for
//      Thinning Digital Patterns", CACM 27(3), 1984.
function zhangSuenShouldDelete(p, pass) {
    // P2..P9: 上から時計回り
    const P = [p[1], p[2], p[5], p[8], p[7], p[6], p[3], p[0]];
    const [P2, , P4, , P6, , P8] = P;
    let B = 0, A = 0;
    for (let i = 0 ; i < 8 ; i++) {
	B += P[i];
	if ((P[i] === 0) && (P[(i + 1) % 8] === 1)) {
	    A++;
	}
    }
    if ((B < 2) || (6 < B) || (A !== 1)) {
	return false;
    }
    if (pass === 0) {
	return (P2 * P4 * P6 === 0) && (P4 * P6 * P8 === 0);
    }
    return (P2 * P4 * P8 === 0) && (P2 * P6 * P8 === 0);
}

// 近傍 8 画素の組み合わせ (256 通り) ごとに、消すかどうかの表を作る。
// code のビット: 近傍の並びの 0,1,2,3,5,6,7,8 番目
const neighborIndex = [0, 1, 2, 3, 5, 6, 7, 8];

function makeDeleteTable(shouldDelete, pass) {
    const table = new Uint8Array(256);
    const p = [0, 0, 0, 0, 1, 0, 0, 0, 0];
    for (let code = 0 ; code < 256 ; code++) {
	for (let b = 0 ; b < 8 ; b++) {
	    p[neighborIndex[b]] = (code >> b) & 1;
	}
	table[code] = shouldDelete(p, pass) ? 1 : 0;
    }
    return table;
}

const deleteTables = {
    tamura:    [makeDeleteTable(tamuraShouldDelete, 0),
		makeDeleteTable(tamuraShouldDelete, 1)],
    zhangSuen: [makeDeleteTable(zhangSuenShouldDelete, 0),
		makeDeleteTable(zhangSuenShouldDelete, 1)]
};

// img: 1 = 前景、0 = 背景 (画像の外は背景とみなす)。img を書き換える。
// 各パスは全画素を前の状態で判定してから、まとめて消す (並列型)。
// 戻り値: 両パスで 1 画素も消えなくなるまでの繰り返し回数
function thinning(img, width, height, method) {
    const tables = deleteTables[method];
    if (! tables) {
	throw new Error("Unknown thinning method:" + method);
    }
    const marks = [];
    const at = function(x, y) {
	return ((x < 0) || (y < 0) || (x >= width) || (y >= height)) ? 0 : img[x + y * width];
    };
    let iteration = 0;
    const maxIteration = width + height;  // 念のための上限
    while (iteration < maxIteration) {
	let deleted = 0;
	for (let pass = 0 ; pass < 2 ; pass++) {
	    const table = tables[pass];
	    marks.length = 0;
	    for (let y = 0 ; y < height ; y++) {
		for (let x = 0 ; x < width ; x++) {
		    if (img[x + y * width] === 0) {
			continue;
		    }
		    const code = at(x-1, y-1)      | (at(x, y-1) << 1) |
			  (at(x+1, y-1) << 2) | (at(x-1, y)   << 3) |
			  (at(x+1, y)   << 4) | (at(x-1, y+1) << 5) |
			  (at(x, y+1)   << 6) | (at(x+1, y+1) << 7);
		    if (table[code]) {
			marks.push(x + y * width);
		    }
		}
	    }
	    for (const i of marks) {
		img[i] = 0;
	    }
	    deleted += marks.length;
	}
	iteration++;
	if (deleted === 0) {
	    break;
	}
    }
    return iteration;
}

onmessage = function(e) {
    const { image: srcImageData, method, threshold, foreground } = e.data;
    const { width, height, data } = srcImageData;
    const n = width * height;
    const fgWhite = (foreground === "white");
    // 2 値化 (透明部分は白とみなす)
    const src = new Uint8Array(n);
    for (let i = 0, o = 0 ; i < n ; i++, o += 4) {
	const a = data[o + 3] / 255;
	const y = (0.299 * data[o] + 0.587 * data[o+1] + 0.114 * data[o+2]) * a + 255 * (1 - a);
	const white = (y >= threshold);
	src[i] = (white === fgWhite) ? 1 : 0;
    }
    const img = src.slice();
    const iteration = thinning(img, width, height, method);
    // 背景・消えた前景・残った線 (細線) を塗り分ける
    const bg   = fgWhite ? 0   : 255;
    const gone = fgWhite ? 80  : 200;
    const line = fgWhite ? 255 : 0;
    const dstImageData = new ImageData(width, height);
    const dst = dstImageData.data;
    for (let i = 0, o = 0 ; i < n ; i++, o += 4) {
	const v = img[i] ? line : (src[i] ? gone : bg);
	dst[o] = dst[o+1] = dst[o+2] = v;
	dst[o+3] = 255;
    }
    postMessage({image: dstImageData, iteration: iteration}, [dst.buffer]);
};
