"use strict";
/*
 * 2018/08/23- (c) yoya@awm.jp
 * 2026/11/25- period, depth, direction
 */

document.addEventListener("DOMContentLoaded", function(event) {
    main();
});

function main() {
    // console.debug("main");
    var srcCanvas = document.getElementById("srcCanvas");
    var dstCanvas = document.getElementById("dstCanvas");
    var srcImage = new Image();
    var params = {};
    srcImage.onload = function() {
	drawSrcImageAndSin(srcImage, srcCanvas, dstCanvas, params);
    }
    srcImage.src = "../img/RGBCube.png";
    dropFunction(document, function(dataURL) {
	srcImage.src = dataURL;
    }, "DataURL");
    bindParams(params, function(key, target, rel) {
		     drawSrcImageAndSin(srcImage, srcCanvas, dstCanvas, params);
		 }, {keys: ["direction", "period", "depth", "maxWidthHeight"]});
}

function drawSrcImageAndSin(srcImage, srcCanvas, dstCanvas, params) {
    if (! srcImage.complete || (srcImage.naturalWidth === 0)) {
	return;
    }
    var maxWidthHeight = params.maxWidthHeight;
    drawSrcImage(srcImage, srcCanvas, maxWidthHeight);
    drawSin(srcCanvas, dstCanvas, params);
}

function drawSin(srcCanvas, dstCanvas, params) {
    // console.debug("drawSin");
    var direction = params.direction;
    var period = params.period;
    var depth = params.depth;
    var srcCtx = srcCanvas.getContext("2d");
    var dstCtx = dstCanvas.getContext("2d");
    var srcWidth = srcCanvas.width, srcHeight = srcCanvas.height;
    var dstWidth  = srcWidth;
    var dstHeight = srcHeight;
    dstCanvas.width  = dstWidth;
    dstCanvas.height = dstHeight;
    //
    var srcImageData = srcCtx.getImageData(0, 0, srcWidth, srcHeight);
    var dstImageData = dstCtx.createImageData(dstWidth, dstHeight);
    var _sin = Math.sin;
    var useY = (direction !== "horizontal");
    var useX = (direction !== "vertical");
    // multiplier: 1 at the crest, (1 - depth) at the trough.
    // depth 0.5 gives (sin + 3) / 4 of the original formula.
    var wave = function(t) {
	return 1 - depth * (1 - _sin(t)) / 2;
    };
    var dt = 2.0 * Math.PI / period;
    // vertical: R/G/B phases shifted by 120 degrees
    var [t_r, t_g, t_b] = [0, 2.0*Math.PI / 3.0, 2.0*Math.PI / 3.0 *2.0];
    for (var dstY = 0 ; dstY < dstHeight; dstY++) {
	var [fy_r, fy_g, fy_b] = useY ? [wave(t_r), wave(t_g), wave(t_b)] : [1, 1, 1];
	// horizontal: the same phase for R/G/B
	var t2 = 0;
        for (var dstX = 0 ; dstX < dstWidth; dstX++) {
	    var srcX = dstX;
	    var srcY = dstY;
	    var [r,g,b,a] = getRGBA(srcImageData, srcX, srcY);
	    var fx = useX ? wave(t2) : 1;
	    r *= fy_r * fx;
	    g *= fy_g * fx;
	    b *= fy_b * fx;
	    setRGBA(dstImageData, dstX, dstY, [r,g,b,a]);
	    t2 += dt;
	}
	t_r += dt; t_g += dt; t_b += dt;
    }
    dstCtx.putImageData(dstImageData, 0, 0);
}
