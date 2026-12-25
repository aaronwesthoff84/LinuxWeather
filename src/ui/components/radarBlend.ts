import type { MotionTexture } from "../../services/radarHistory";

// One full-screen triangle. The scan buffers use a top-left origin.
const vertex = `#version 300 es
out vec2 uv;
void main() {
  vec2 corner = vec2(float((gl_VertexID << 1) & 2),float(gl_VertexID & 2));
  uv = vec2(corner.x,1.0-corner.y);
  gl_Position = vec4(corner*2.0-1.0,0.0,1.0);
}`;

const fragment = `#version 300 es
precision highp float;
in vec2 uv;
out vec4 color;
uniform sampler2D older;
uniform sampler2D newer;
uniform sampler2D field;
uniform float stride;
uniform float phase;
void main() {
  vec2 size = vec2(textureSize(older,0));
  vec2 grid = ((uv*size-0.5)/stride+0.5)/vec2(textureSize(field,0));
  vec4 d = (texture(field,grid)*255.0-128.0)/8.0;
  vec2 velocity = mix(d.xy,d.zw,phase)/size;
  vec4 a = texture(older,uv-phase*velocity);
  vec4 b = texture(newer,uv+(1.0-phase)*velocity);
  color = mix(a,b,phase);
}`;

// Reuse the context and textures across consecutive observations. The CPU
// fallback remains available on WebKit installations without WebGL2.
export function createRadarBlend() {
  const canvas = document.createElement("canvas");
  canvas.className = "radar-scan";
  const gl = canvas.getContext("webgl2", {
    alpha: true,
    antialias: false,
    depth: false,
    premultipliedAlpha: true,
  });
  if (!gl) return;
  const program = gl.createProgram();
  if (!program) return;
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(type);
    if (!shader) return;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return;
  }
  gl.useProgram(program);
  const phase = gl.getUniformLocation(program, "phase");
  const stride = gl.getUniformLocation(program, "stride");
  const textures = ["older", "newer", "field"].map((name, i) => {
    gl.uniform1i(gl.getUniformLocation(program, name), i);
    gl.activeTexture(gl.TEXTURE0 + i);
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    for (const axis of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
      gl.texParameteri(gl.TEXTURE_2D, axis, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    return t;
  });
  return {
    canvas,
    available: () => !gl.isContextLost(),
    prepare(a: ImageData, b: ImageData, flow: MotionTexture) {
      if (canvas.width !== a.width || canvas.height !== a.height) {
        canvas.width = a.width;
        canvas.height = a.height;
        gl.viewport(0, 0, a.width, a.height);
      }
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      for (const [i, scan] of [a, b].entries()) {
        gl.activeTexture(gl.TEXTURE0 + i);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, scan);
      }
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.activeTexture(gl.TEXTURE2);
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA,
        flow.cols,
        flow.rows,
        0,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        flow.pixels
      );
      gl.uniform1f(stride, flow.stride);
      return gl.getError() === gl.NO_ERROR;
    },
    draw(t: number) {
      gl.uniform1f(phase, t);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    dispose() {
      canvas.remove();
      textures.forEach((t) => gl.deleteTexture(t));
      gl.deleteProgram(program);
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}
