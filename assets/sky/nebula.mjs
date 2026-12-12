import { motion, t } from './shared.mjs'
// A procedural dust field behind the plotted events. The data layer lives on its own canvas.
const shader = `
struct Params { pointer:vec2f, time:f32, aspect:f32 }
@group(0) @binding(0) var<uniform> cfg:Params;
struct Vertex { @builtin(position) pos: vec4f, @location(0) uv:vec2f, @location(1) alpha:f32 }
fn rand(n:f32)->f32{return fract(sin(n)*43758.545);}
@vertex fn vs(@builtin(vertex_index) v:u32,@builtin(instance_index) instance:u32)->Vertex{
 let i=f32(instance)+1.;
 let depth=rand(i*2.31);
 let r=0.12+0.94*pow(rand(i*11.3),0.6);
 let a=rand(i)*6.28318+cfg.time*(0.025+depth*0.04)/(r+0.25);
 let band=0.26+0.22*depth;
 let x=cos(a)*r;
 let y=sin(a)*r*band+(rand(i*7.)-0.5)*0.16;
 var p=vec2f(x*0.933-y*0.358,(x*0.358+y*0.933)*cfg.aspect);
 let d=cfg.pointer-p;
 p+=d*(0.009/(0.022+dot(d,d)));
 var corner=array<vec2f,6>(vec2f(-1,-1),vec2f(1,-1),vec2f(-1,1),vec2f(-1,1),vec2f(1,-1),vec2f(1,1));
 let uv=corner[v];
 let size=0.002+0.005*pow(depth,4.);
 return Vertex(vec4f(p+uv*vec2f(size,size*cfg.aspect),0.,1.),uv,(0.1+0.45*depth)*smoothstep(0.2,0.8,r));
}
@fragment fn fs(in:Vertex)->@location(0) vec4f{
 let a=in.alpha*pow(max(0.,1.-dot(in.uv,in.uv)),3.);
 return vec4f(vec3f(0.21,0.87,0.84)*a,a);
}`
export async function nebula(canvas) {
  const adapter = await navigator.gpu.requestAdapter({ powerPreference: 'low-power' })
  if (!adapter) return
  const device = await adapter.requestDevice(),
    ctx = canvas.getContext('webgpu')
  if (!ctx) {
    device.destroy()
    return
  }
  const format = navigator.gpu.getPreferredCanvasFormat()
  ctx.configure({ device, format, alphaMode: 'premultiplied' })
  const module = device.createShaderModule({ code: shader })
  const blend = { srcFactor: 'one', dstFactor: 'one-minus-src-alpha' }
  const pipeline = await device.createRenderPipelineAsync({
    layout: 'auto',
    vertex: { module, entryPoint: 'vs' },
    fragment: { module, entryPoint: 'fs', targets: [{ format, blend: { color: blend, alpha: blend } }] },
  })
  const buffer = device.createBuffer({
    size: 16,
    usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
  })
  const group = device.createBindGroup({
    layout: pipeline.getBindGroupLayout(0),
    entries: [{ binding: 0, resource: { buffer } }],
  })
  const params = new Float32Array([3, 3, 0, 1])
  let id = 0,
    last = 0,
    visible = false,
    lost = false,
    paused = false,
    clock = 0
  const pause = canvas.parentElement.querySelector('.pause')
  pause.hidden = motion.matches
  pause.onclick = () => {
    paused = !paused
    pause.setAttribute('aria-pressed', paused)
    pause.textContent = paused ? t('继续星尘', 'Resume dust') : t('暂停星尘', 'Pause dust')
    restart()
  }
  const host = canvas.parentElement
  function frame(time) {
    id = 0
    if (!visible || paused || lost || document.hidden || motion.matches) {
      last = 0
      return
    }
    if (time - last > 40) {
      clock += last ? Math.min(100, time - last) : 0
      last = time
      params[2] = clock / 1000
      device.queue.writeBuffer(buffer, 0, params)
      const encoder = device.createCommandEncoder(),
        pass = encoder.beginRenderPass({
          colorAttachments: [
            {
              view: ctx.getCurrentTexture().createView(),
              loadOp: 'clear',
              clearValue: [0, 0, 0, 0],
              storeOp: 'store',
            },
          ],
        })
      pass.setPipeline(pipeline)
      pass.setBindGroup(0, group)
      pass.draw(6, canvas.width < 800 ? 1400 : 3900)
      pass.end()
      device.queue.submit([encoder.finish()])
    }
    id = requestAnimationFrame(frame)
  }
  function restart() {
    if (!id) id = requestAnimationFrame(frame)
  }
  new ResizeObserver(() => {
    const d = Math.min(1.7, devicePixelRatio || 1)
    canvas.width = Math.max(1, canvas.clientWidth * d)
    canvas.height = Math.max(1, canvas.clientHeight * d)
    params[3] = canvas.width / canvas.height
  }).observe(canvas)
  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting
    restart()
  }).observe(canvas)
  document.addEventListener('visibilitychange', restart)
  motion.addEventListener('change', () => {
    pause.hidden = motion.matches
    restart()
  })
  host.addEventListener('pointermove', (event) => {
    const b = host.getBoundingClientRect()
    params[0] = ((event.clientX - b.x) / b.width) * 2 - 1
    params[1] = 1 - ((event.clientY - b.y) / b.height) * 2
  })
  host.addEventListener('pointerleave', () => {
    params[0] = params[1] = 3
  })
  device.lost.then(() => {
    lost = true
    canvas.hidden = true
    pause.hidden = true
  })
  canvas.dataset.renderer = 'webgpu'
}
