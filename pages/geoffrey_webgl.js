"use strict";
/*
 * 2017/12/02- (c) yoya@awm.jp. All Rights Reserved.
 *
 * geoffrey.js の WebGL 版。色の計算はフラグメントシェーダーで行う。
 */

document.addEventListener("DOMContentLoaded", function(event) {
    main();
});

function main() {
    // console.debug("main");
    var dstCanvas = document.getElementById("dstCanvas");
    // preserveDrawingBuffer: 描画結果を後から読み出せるように (画像保存など)
    var gl = dstCanvas.getContext("webgl", { preserveDrawingBuffer: true });
    if (! gl) {
        dstCanvas.replaceWith(document.createTextNode("WebGL が使えません"));
        return ;
    }
    var program = initProgram(gl);
    if (! program) {
        return ;
    }
    var params = {};
    bindParams(params, function(key, target, rel) {
		     drawGeoffrey(gl, program, params);
		 }, {keys: ["width", "height"]});
    drawGeoffrey(gl, program, params);
}

function compileShader(gl, id) {
    var script = document.getElementById(id);
    var type = (script.type === "x-shader/x-fragment") ? gl.FRAGMENT_SHADER : gl.VERTEX_SHADER;
    var shader = gl.createShader(type);
    gl.shaderSource(shader, script.textContent);
    gl.compileShader(shader);
    if (! gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        console.error(id + ": " + gl.getShaderInfoLog(shader));
        return null;
    }
    return shader;
}

function initProgram(gl) {
    var vs = compileShader(gl, "shader-vs");
    var fs = compileShader(gl, "shader-fs");
    if (! vs || ! fs) {
        return null;
    }
    var program = gl.createProgram();
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (! gl.getProgramParameter(program, gl.LINK_STATUS)) {
        console.error("link: " + gl.getProgramInfoLog(program));
        return null;
    }
    gl.useProgram(program);
    // 画面全体を覆う四角形 (TRIANGLE_STRIP)
    var buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([
        -1, -1,   1, -1,   -1, 1,   1, 1
    ]), gl.STATIC_DRAW);
    var aPosition = gl.getAttribLocation(program, "aPosition");
    gl.enableVertexAttribArray(aPosition);
    gl.vertexAttribPointer(aPosition, 2, gl.FLOAT, false, 0, 0);
    program.uWidth = gl.getUniformLocation(program, "uWidth");
    return program;
}

function drawGeoffrey(gl, program, params) {
    var { width, height } = params;
    var canvas = gl.canvas;
    canvas.width = width;
    canvas.height = height;
    gl.viewport(0, 0, width, height);
    gl.uniform1f(program.uWidth, width);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
}
