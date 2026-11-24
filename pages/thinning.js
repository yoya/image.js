"use strict";
/*
 * 2017/06/04- (c) yoya@awm.jp
 * 2026/11/25- Tamura / Zhang-Suen thinning (worker/thinning.js)
 */

document.addEventListener("DOMContentLoaded", function(event) {
    main();
});

function main() {
    // console.debug("main");
    var srcCanvas = document.getElementById("srcCanvas");
    var dstCanvas = document.getElementById("dstCanvas");
    var srcImage = makeSampleImage();
    var params = {};
    dropFunction(document, function(dataURL) {
	srcImage = new Image();
	srcImage.onload = function() {
	    drawSrcImageAndThinning(srcImage, srcCanvas, dstCanvas, params, true);
	}
	srcImage.src = dataURL;
    }, "DataURL");
    bindParams(params, function(key, target, rel) {
		     drawSrcImageAndThinning(srcImage, srcCanvas, dstCanvas, params, rel);
		 }, {keys: ["method", "foreground", "threshold", "maxWidthHeight"]});
    worker.addListener(function(dstImageData, data) {
	document.getElementById("iterationText").textContent =
	    "iteration: " + data.iteration;
    });
    drawSrcImageAndThinning(srcImage, srcCanvas, dstCanvas, params, true);
}

// 画像をドロップする前に表示する、黒い太線の見本
function makeSampleImage() {
    var canvas = document.createElement("canvas");
    canvas.width = 320;
    canvas.height = 200;
    var ctx = canvas.getContext("2d");
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "black";
    ctx.font = "bold 72px sans-serif";
    ctx.textBaseline = "middle";
    ctx.fillText("Thin", 20, 70);
    ctx.lineWidth = 16;
    ctx.beginPath();
    ctx.arc(250, 70, 40, 0, 2 * Math.PI);
    ctx.moveTo(20, 160);
    ctx.lineTo(300, 160);
    ctx.stroke();
    return canvas;
}

var worker = new workerProcess("../worker/thinning.js");

function drawSrcImageAndThinning(srcImage, srcCanvas, dstCanvas, params, sync) {
    var { method, foreground, threshold, maxWidthHeight } = params;
    drawSrcImage(srcImage, srcCanvas, maxWidthHeight);
    var params_w = { method: method, foreground: foreground, threshold: threshold };
    worker.process(srcCanvas, dstCanvas, params_w, sync);
}
