// Interactive body map. Rest space is metres: y up from the floor, +z toward the
// viewer, and x mirrored so one entry covers both sides of the body.
const tau=2*Math.PI
const lens=2*Math.tan(12*Math.PI/180) // Visible height per metre of distance at a 24° field of view.
const pose=.3 // The figure rests at a slight three-quarter turn.
const whole={y:.84,d:4.7}

// pick: capsule from a to b with radius r, used for pointer targets.
// wear: centre c, axis u, half length h, reach r and limb radius of the knitted support.
// zoom: camera height and distance. label: column and height of the name.
const areas=[
 {pick:[[0,1.62,.03],[0,1.54,.03],.12],wear:[[0,1.6,.02],[0,.985,-.17],.019,.2,.092],zoom:[1.42,2.3],label:[-1,.13]},
 {pick:[[0,1.45,.01],[0,1.40,0],.075],wear:[[0,1.432,.01],[0,.95,.3],.026,.1,.06],zoom:[1.38,2.3],label:[1,.17]},
 {pick:[[.19,1.31,-.01],[.15,1.36,-.01],.085],wear:[[.187,1.312,-.012],[.42,-.9,0],.062,.09,.062],zoom:[1.27,2.5],label:[-1,.27]},
 {pick:[[-.07,1.29,-.1],[.07,1.29,-.1],.11],wear:[[0,1.275,-.13],[0,1,0],.085,.15,.12],zoom:[1.24,2.5],label:[1,.28],back:true},
 {pick:[[-.07,1.05,-.07],[.07,1.05,-.07],.1],wear:[[0,1.055,0],[0,1,0],.06,.2,.135],zoom:[1.03,3.15],label:[1,.49],back:true},
 {pick:[[.222,1.22,-.015],[.245,1.13,-.02],.065],wear:[[.232,1.175,-.017],[.28,-.96,-.04],.05,.08,.05],zoom:[1.13,2.7],label:[1,.385]},
 {pick:[[.262,1.09,-.02],[.268,1.06,-.018],.065],wear:[[.264,1.075,-.019],[.37,-.92,.14],.062,.08,.042],zoom:[1.06,2.9],label:[-1,.4]},
 {pick:[[.335,.92,.032],[.357,.875,.045],.05],wear:[[.345,.9,.038],[.4,-.87,.28],.034,.07,.031],zoom:[.96,3.3],label:[-1,.52]},
 {pick:[[.38,.82,.075],[.4,.75,.09],.07],wear:[[.378,.822,.07],[.36,-.89,.26],.046,.11,.044],zoom:[.9,3.3],label:[1,.595]},
 {pick:[[.12,.93,.01],[.13,.9,.01],.1],wear:[[0,.92,0],[0,1,0],.05,.22,.17],zoom:[.93,2.8],label:[1,.7]},
 {pick:[[.115,.5,0],[.12,.44,0],.09],wear:[[.117,.47,0],[.05,-1,-.03],.085,.1,.058],zoom:[.43,1.85],label:[-1,.72]},
 {pick:[[.146,.13,-.045],[.148,.09,-.045],.065],wear:[[.147,.12,-.045],[0,1,0],.045,.08,.04],zoom:[.27,1.75],label:[1,.89]},
 {pick:[[.16,.04,-.02],[.2,.02,.1],.07],wear:[[.172,.03,.035],[.2,0,.98],.05,.1,.045],zoom:[.25,1.7],label:[-1,.93]}
]
const unit=v=>{const n=Math.hypot(...v);return v.map(x=>x/n)}

// Each support is a cylinder cut to length around a limb. `cover` is the
// signed distance to its edge, so growing the length slides it into place.
const supports=`
uniform vec3 uCentre[3],uAxis[3];
uniform vec4 uSize[3];
varying vec3 vRest;
varying vec2 vBaked;
float cover(vec3 p,int i){
 vec3 q=vec3(abs(p.x),p.yz)-uCentre[i];
 float along=dot(q,uAxis[i]);
 vec2 past=vec2(length(q-along*uAxis[i])-uSize[i].y,abs(along)-uSize[i].x*uSize[i].z)+.03;
 return length(max(past,0.))+min(max(past.x,past.y),0.)-.03;
}
`
// The cover and the finder share one download.
let mesh
const loadMesh=()=>mesh??=fetch('/body.glb').then(r=>{if(!r.ok)throw Error();return r.arrayBuffer()}).catch(e=>{mesh=null;throw e})
async function studio(canvas){
 const file=loadMesh()
 file.catch(()=>{})
 const T=await import('/three.js')
 const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'high-performance'})
 renderer.toneMapping=T.NeutralToneMapping
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(24,1,.3,12)

 // Softboxes in a dark room, baked to a reflection map. No image download.
 const room=new T.Scene()
 room.background=new T.Color('#0b0e14')
 for(const [x,y,z,w,h,color,power] of [
  [-4,3.5,3,3.2,4.5,'#fff8f0',14],[4.6,1.4,-2.4,1.5,6,'#cfe0ff',19],
  [-3.6,1.2,-4,1.3,6,'#ffe4d0',12],[3,1,4.5,2.2,3,'#dfe8ff',1.6],[0,-4,0,8,8,'#20252d',1]
 ]){
  const light=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({color:new T.Color(color).multiplyScalar(power),side:T.DoubleSide}))
  light.position.set(x,y,z)
  light.lookAt(0,0,0)
  room.add(light)
 }
 const pmrem=new T.PMREMGenerator(renderer)
 scene.environment=pmrem.fromScene(room,.03).texture
 pmrem.dispose()

 const gltf=await new T.GLTFLoader().setMeshoptDecoder(T.MeshoptDecoder).parseAsync(await file,'')
 let source
 gltf.scene.updateMatrixWorld(true)
 gltf.scene.traverse(o=>{if(o.isMesh)source=o})
 // Expand the packed vertices so that shader distances are in metres.
 const geometry=new T.BufferGeometry().setIndex(source.geometry.index)
 for(const name of ['position','normal','color']){
  const packed=source.geometry.getAttribute(name)
  const attribute=new T.BufferAttribute(new Float32Array(packed.count*3),3)
  for(let i=0;i<packed.count;i++)attribute.setXYZ(i,packed.getX(i),packed.getY(i),packed.getZ(i))
  geometry.setAttribute(name==='color'?'baked':name,attribute)
 }
 geometry.applyMatrix4(source.matrixWorld)

 // Slots: selected, previously selected and hovered.
 const vectors=()=>[0,1,2].map(()=>new T.Vector3())
 const uniforms={
  uCentre:{value:vectors()},uAxis:{value:vectors()},
  uSize:{value:[0,1,2].map(()=>new T.Vector4())},
  uKnit:{value:new T.Color('#2467ea')},uSuit:{value:new T.Color('#323b4a')}
 }
 function material(reflection){
  const m=new T.MeshPhysicalMaterial({color:'#b6b3ae',roughness:.56,sheen:.4,sheenRoughness:.45,sheenColor:new T.Color('#fff1e4'),transparent:reflection})
  if(reflection)m.defines={...m.defines,REFLECTION:1}
  m.onBeforeCompile=shader=>{
   Object.assign(shader.uniforms,uniforms)
   shader.vertexShader='attribute vec3 baked;\n'+supports+shader.vertexShader.replace('#include <begin_vertex>',`
    vec3 transformed=position;
    vRest=position;
    vBaked=baked.rg;
    // Fabric sits on top of the surface.
    for(int i=0;i<2;i++)if(uSize[i].z>0.)transformed+=normal*.0045*smoothstep(.003,-.005,cover(position,i));
    transformed+=normal*.0016*smoothstep(.45,.6,baked.g)*smoothstep(.62,.63,position.y);
   `)
   shader.fragmentShader=supports+`
    uniform vec3 uKnit,uSuit;
    float relief,fabric;
   `+shader.fragmentShader.replace('#include <color_fragment>',`
    #ifdef REFLECTION
     diffuseColor.a=.2*pow(1.-smoothstep(0.,.34,vRest.y),2.);
     if(diffuseColor.a<.002)discard;
    #endif
    float open=smoothstep(.08,.95,vBaked.x);
    float w=max(fwidth(vBaked.y),1e-4);
    float suit=smoothstep(.5-w,.5+w,vBaked.y)*smoothstep(.625-fwidth(vRest.y),.625+fwidth(vRest.y),vRest.y);
    float hem=suit*(1.-smoothstep(.011,.013,vRest.y-.625));
    diffuseColor.rgb=mix(diffuseColor.rgb,uSuit*(1.+hem*.9),suit);
    fabric=suit;
    relief=0.;
    for(int i=0;i<2;i++){
     if(uSize[i].z<=0.)continue;
     float d=cover(vRest,i),edge=max(fwidth(d),1e-5);
     float on=smoothstep(edge,-edge,d);
     // Contact shade on the body just outside the fabric.
     diffuseColor.rgb*=1.-.55*(1.-on)*smoothstep(.012,0.,d);
     vec3 q=vec3(abs(vRest.x),vRest.yz)-uCentre[i],axis=uAxis[i];
     vec3 side=normalize(cross(axis,abs(axis.z)>.8?vec3(1.,0.,0.):vec3(0.,0.,1.)));
     float along=dot(q,axis),turn=atan(dot(q,cross(axis,side)),dot(q,side))/6.2831853;
     float columns=floor(uSize[i].w*840.),row=along/.0062;
     float v=abs(fract(turn*columns)-.5);
     float detail=(1.-smoothstep(.22,.6,fwidth(row)))*(1.-smoothstep(.22,.55,fwidth(turn*columns)));
     float stitch=(.5+.5*sin(6.2831853*(row+v*1.3)))*smoothstep(.5,.36,v);
     float cuff=smoothstep(-.0125,-.0105,d)*step(uSize[i].x*uSize[i].z-.03,abs(along));
     float rib=.5+.5*cos(turn*columns*6.2831853);
     float h=mix(stitch,rib,cuff);
     diffuseColor.rgb=mix(diffuseColor.rgb,uKnit*mix(1.,.62,cuff)*mix(1.,.66+.5*h,detail),on);
     relief+=on*h*detail*.0011;
     fabric=max(fabric,on);
    }
    // A pointer over an area lifts its colour before anything is chosen.
    float hint=smoothstep(.004,-.006,cover(vRest,2))*uSize[2].w;
    diffuseColor.rgb=mix(diffuseColor.rgb,uKnit*1.25,hint*.55);
    diffuseColor.rgb*=mix(vec3(.34,.31,.31),vec3(1.),open);
   `).replace('#include <roughnessmap_fragment>','float roughnessFactor=mix(roughness,.78,fabric);')
   .replace('#include <normal_fragment_maps>',`
    vec3 px=dFdx(-vViewPosition),py=dFdy(-vViewPosition);
    vec3 r1=cross(py,normal),r2=cross(normal,px);
    float area=dot(px,r1);
    normal=normalize(abs(area)*normal-sign(area)*(dFdx(relief)*r1+dFdy(relief)*r2));
   `)
  }
  m.customProgramCacheKey=()=>'body'+reflection
  return m
 }
 const figure=new T.Group()
 figure.add(new T.Mesh(geometry,material(false)))
 const mirrored=new T.Mesh(geometry,material(true))
 mirrored.scale.y=-1
 mirrored.renderOrder=-2
 figure.add(mirrored)
 scene.add(figure)

 // Pool of light and contact shadows under the feet.
 function patch(stops,w,h,x,z,order,parent){
  const image=document.createElement('canvas')
  image.width=image.height=128
  const ctx=image.getContext('2d'),fill=ctx.createRadialGradient(64,64,0,64,64,64)
  for(const [at,color] of stops)fill.addColorStop(at,color)
  ctx.fillStyle=fill
  ctx.fillRect(0,0,128,128)
  const map=new T.CanvasTexture(image)
  map.colorSpace=T.SRGBColorSpace
  const mesh=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,toneMapped:false}))
  mesh.rotation.x=-Math.PI/2
  mesh.position.set(x,.001,z)
  mesh.renderOrder=order
  parent.add(mesh)
 }
 patch([[0,'rgba(72,86,112,.42)'],[.45,'rgba(48,58,78,.2)'],[1,'rgba(30,36,50,0)']],1.7,1.7,0,0,-3,scene)
 for(const x of [-.17,.17])patch([[0,'rgba(0,0,0,.85)'],[.5,'rgba(0,0,0,.45)'],[1,'rgba(0,0,0,0)']],.24,.42,x,.03,-1,figure)

 const place=(slot,i,grow,hint=0)=>{
  if(i<0){uniforms.uSize.value[slot].set(0,0,0,0);return}
  const [c,u,h,r,girth]=areas[i].wear
  uniforms.uCentre.value[slot].set(...c)
  uniforms.uAxis.value[slot].set(...unit(u))
  uniforms.uSize.value[slot].set(h,r,grow,slot<2?girth:hint)
 }
 return {
  resize(w,h,ratio){
   renderer.setPixelRatio(ratio)
   renderer.setSize(w,h,false)
   camera.aspect=w/h
   camera.updateProjectionMatrix()
  },
  render(s){
   figure.rotation.y=s.turn
   scene.environmentRotation.y=s.light
   camera.position.set(0,s.y,s.d)
   place(0,s.current,s.on)
   place(1,s.previous,s.off)
   place(2,s.hover,1,s.hint)
   renderer.render(scene,camera)
  },
  ready(){return renderer.compileAsync(scene,camera)}
 }
}

// Critically damped, so changes of direction stay smooth and never overshoot.
const spring=(at,speed)=>({at,to:at,v:0,speed})
function advance(s,dt){
 const gap=s.at-s.to
 if(!dt||Math.abs(gap)<2e-4&&Math.abs(s.v)<2e-3){s.at=s.to;s.v=0;return false}
 const push=(s.v+s.speed*gap)*dt,decay=Math.exp(-s.speed*dt)
 s.at=s.to+(gap+push)*decay
 s.v=(s.v-s.speed*push)*decay
 return true
}

// Without labels the figure is a picture: `zoom` fixes the camera, `turn` the angle,
// and `follow` is the element whose pointer it responds to.
export function createMap(root,regions,onSelect,onPreview,{labels=true,zoom,turn:start=0,follow}={}){
 const map=root.querySelector('.map'),canvas=map.querySelector('canvas'),poster=map.querySelector('img')
 const reduce=matchMedia('(prefers-reduced-motion: reduce)')
 const motion={
  yaw:spring(start,8),lean:spring(0,5),light:spring(0,4),
  y:spring(zoom?.[0]??whole.y,6.5),d:spring(zoom?.[1]??whole.d,6.5),
  on:spring(0,8),off:spring(0,12),hint:spring(0,16)
 }
 let view=null,width=0,height=0,ratio=1,fit=1,frame=0,last=0,slow=0
 let current=-1,previous=-1,hover=-1,drag=null,moved=false,turned=false
 const views=[...root.querySelectorAll('[data-view]')]

 const lines=document.createElementNS('http://www.w3.org/2000/svg','svg')
 lines.setAttribute('class','leaders')
 lines.setAttribute('aria-hidden','true')
 const tags=labels?areas.map(({label:[side,top]},i)=>{
  const button=document.createElement('button')
  button.type='button'
  button.className='tag '+(side<0?'left':'right')
  button.dataset.region=i
  button.textContent=regions[i]
  button.style.top=top*100+'%'
  button.setAttribute('aria-pressed',false)
  button.onclick=()=>onSelect(current===i?'':regions[i])
  button.onpointerenter=e=>{if(e.pointerType!=='touch')onPreview(i)}
  button.onpointerleave=()=>onPreview(-1)
  button.onfocus=()=>{if(button.matches(':focus-visible'))onPreview(i)}
  button.onblur=()=>onPreview(-1)
  const line=document.createElementNS(lines.namespaceURI,'g')
  line.innerHTML='<path pathLength="1"/><circle r="2.5"/>'
  line.style.setProperty('--order',i)
  lines.append(line)
  map.append(button)
  return {button,line,side,top,edge:0}
 }):[]
 if(labels)map.append(lines)

 const turn=()=>pose+motion.yaw.at+motion.lean.at
 // Same perspective as the 3D camera, so labels also line up with the still images.
 function project([x,y,z]){
  const c=Math.cos(turn()),s=Math.sin(turn())
  const depth=c*z-s*x,scale=height/(lens*(motion.d.at-depth))
  return {x:width/2+(c*x+s*z)*scale,y:height/2-(y-motion.y.at)*scale,depth,scale}
 }
 const facingBack=()=>Math.cos(turn())<-.2
 function pick(px,py){
  let best=-1,score=1.3
  for(const [i,{pick:[a,b,r],back}] of areas.entries()){
   if(back&&!facingBack())continue
   for(const side of a[0]>0?[-1,1]:[1]){
    const p=project([a[0]*side,a[1],a[2]]),q=project([b[0]*side,b[1],b[2]])
    const dx=q.x-p.x,dy=q.y-p.y
    const t=Math.max(0,Math.min(1,((px-p.x)*dx+(py-p.y)*dy)/(dx*dx+dy*dy||1)))
    // Generous targets: at least 40px across, and near misses still count.
    const value=Math.hypot(px-p.x-t*dx,py-p.y-t*dy)/Math.max(20,r*p.scale)-p.depth*.6
    if(value<score){score=value;best=i}
   }
  }
  return best
 }
 function drawLabels(){
  for(const [i,{line,side,top,edge}] of tags.entries()){
   const {pick:[a,b,r],back}=areas[i]
   const mid=a.map((v,k)=>(v+b[k])/2)
   let point
   if(back)point=project([0,mid[1],-.13])
   else for(const s of mid[0]?[-1,1]:[1]){
    const p=project([mid[0]*s,mid[1],mid[2]])
    p.x+=side*r*.45*p.scale
    if(!point||side*p.x+p.depth*p.scale*.7>side*point.x+point.depth*point.scale*.7)point=p
   }
   const shown=(current<0||i===current||i===hover)&&!(back&&!facingBack())&&point.y>4&&point.y<height-4
   line.classList.toggle('off',!shown)
   if(!shown)continue
   const y=top*height,start=edge+side*-6
   line.firstChild.setAttribute('d',`M${start.toFixed(1)} ${y.toFixed(1)}h${-side*14}L${point.x.toFixed(1)} ${point.y.toFixed(1)}`)
   line.lastChild.setAttribute('cx',point.x.toFixed(1))
   line.lastChild.setAttribute('cy',point.y.toFixed(1))
  }
 }
 function draw(){
  view?.render({
   turn:turn(),light:motion.light.at,y:motion.y.at,d:motion.d.at,
   current,previous,hover:hover===current?-1:hover,on:motion.on.at,off:motion.off.at,hint:motion.hint.at
  })
  if(labels)drawLabels()
  const degrees=(Math.round(motion.yaw.at/tau*360)%360+360)%360
  for(const b of views)b.setAttribute('aria-pressed',+b.dataset.view===degrees)
  if(canvas.hasAttribute('role')){
   canvas.setAttribute('aria-valuenow',degrees)
   canvas.setAttribute('aria-valuetext',{0:'Front',90:'Side',180:'Back',270:'Other side'}[degrees]||degrees+' degrees')
  }
 }
 function tick(now){
  frame=0
  if(!width||document.hidden){last=0;return}
  const dt=last?Math.min(.05,(now-last)/1000):1/60
  // Give up sharpness before smoothness on slower devices.
  if(last&&view&&ratio>1){
   slow=now-last>26?slow+1:Math.max(0,slow-1)
   if(slow>14){ratio=1;view.resize(width,height,ratio)}
  }
  let moving=false
  // Still images have no in-between angles.
  for(const s of Object.values(motion))moving=advance(s,reduce.matches||!view?0:dt)||moving
  draw()
  last=moving?now:0
  if(moving)frame=requestAnimationFrame(tick)
 }
 const wake=()=>{if(!frame)frame=requestAnimationFrame(tick)}

 function still(){
  if(!labels)return
  // Without WebGL, show the closest rendered view and keep every label usable.
  const quarter=Math.round(motion.yaw.to/(tau/4)),side=((quarter%4)+4)%4
  motion.yaw.to=quarter*tau/4
  poster.src='/body-'+['front','side','back','side'][side]+'.webp'
  poster.style.scale=side===3?'-1 1':''
 }
 function rotate(next){
  motion.yaw.to=next
  if(root.dataset.still!==undefined)still()
  if(reduce.matches){motion.yaw.at=motion.yaw.to;motion.yaw.v=0;draw()}
  wake()
 }
 const step=tau/8
 const face=degrees=>{
  const target=degrees/360*tau
  rotate(target+Math.round((motion.yaw.to-target)/tau)*tau)
 }
 for(const b of views)b.onclick=()=>{turned=false;face(+b.dataset.view)}
 canvas.onkeydown=e=>{
  const by=root.dataset.still===undefined?step:2*step
  if(e.key==='ArrowLeft'||e.key==='ArrowRight')rotate(motion.yaw.to+(e.key==='ArrowLeft'?-by:by))
  else if(e.key==='Home')face(0)
  else if(e.key==='End')face(180)
  else return
  e.preventDefault()
 }
 function lookAt(x){
  if(reduce.matches||!view)return
  motion.lean.to=x*.24
  motion.light.to=x*-.9
  wake()
 }
 follow?.addEventListener('pointermove',e=>{if(e.pointerType!=='touch')lookAt(e.clientX/innerWidth-.5)})
 follow?.addEventListener('pointerleave',()=>lookAt(0))
 const local=e=>{const box=map.getBoundingClientRect();return [e.clientX-box.left,e.clientY-box.top]}
 if(labels){
  map.onpointerdown=e=>{
   if(!e.isPrimary||e.button!==0||e.target.closest('button'))return
   moved=false
   drag={x:e.clientX,y:e.clientY,yaw:motion.yaw.at,id:e.pointerId,speed:0,lastX:e.clientX,time:e.timeStamp}
  }
  map.onpointermove=e=>{
   if(drag?.id===e.pointerId&&root.dataset.still===undefined){
    if(!moved){
     // Leave mostly vertical movement to page scrolling.
     const across=Math.abs(e.clientX-drag.x)
     if(across<6||across<Math.abs(e.clientY-drag.y))return
     moved=true
     turned=false
     map.setPointerCapture(e.pointerId)
     map.classList.add('dragging')
     onPreview(-1)
    }
    const perPixel=Math.PI/Math.min(width,height*.7)
    const dt=Math.max(1,e.timeStamp-drag.time)/1000
    drag.speed=.6*drag.speed+.4*(e.clientX-drag.lastX)*perPixel/dt
    drag.lastX=e.clientX
    drag.time=e.timeStamp
    motion.yaw.at=motion.yaw.to=drag.yaw+(e.clientX-drag.x)*perPixel
    motion.yaw.v=0
    wake()
    return
   }
   if(e.pointerType==='touch')return
   const [x,y]=local(e)
   if(!e.target.closest('button')){
    const found=pick(x,y)
    map.classList.toggle('over',found>=0)
    onPreview(found)
   }
   lookAt(x/width-.5)
  }
  const release=e=>{
   if(drag?.id!==e.pointerId)return
   // Carry a flick through, but stop where the finger stopped.
   if(moved&&e.type==='pointerup'&&!reduce.matches&&e.timeStamp-drag.time<60){
    const speed=Math.max(-7,Math.min(7,drag.speed))
    motion.yaw.to=motion.yaw.at+speed*.24
    motion.yaw.v=speed
    wake()
   }
   drag=null
   map.classList.remove('dragging')
  }
  map.onpointerup=map.onpointercancel=release
  map.onlostpointercapture=e=>{if(e.target===map)release(e)}
  map.onpointerleave=()=>{
   if(drag&&!moved)drag=null
   if(drag)return
   motion.lean.to=motion.light.to=0
   onPreview(-1)
   wake()
  }
  canvas.onclick=poster.onclick=e=>{
   if(moved){moved=false;return}
   const found=pick(...local(e))
   if(found>=0&&found!==current)onSelect(regions[found])
  }
 }
 function frameArea(){
  if(root.dataset.still!==undefined)return
  const [y,d]=zoom||(current<0?[whole.y,whole.d]:areas[current].zoom)
  motion.y.to=y
  motion.d.to=d*fit
 }
 function size(){
  width=map.clientWidth
  height=map.clientHeight
  if(!width||!height)return
  lines.setAttribute('viewBox',`0 0 ${width} ${height}`)
  for(const tag of tags)tag.edge=tag.side<0?tag.button.offsetLeft+tag.button.offsetWidth:tag.button.offsetLeft
  // In a narrow column, step back until the hands clear the labels.
  const room=(width/2-58)/.46,next=labels&&view?Math.max(1,Math.min(1.25,height/(lens*room*whole.d))):1
  if(next!==fit){
   fit=next
   frameArea()
   motion.y.at=motion.y.to
   motion.d.at=motion.d.to
  }
  view?.resize(width,height,ratio)
  draw()
 }
 async function load(){
  try{
   if(!document.createElement('canvas').getContext('webgl2'))throw Error('WebGL 2 is unavailable')
   const loaded=await studio(canvas)
   await loaded.ready()
   view=loaded
   ratio=Math.min(2,Math.max(1.5,window.devicePixelRatio||1))
   if(!reduce.matches)motion.light.at=1.1
   size()
   root.dataset.live=''
   root.dispatchEvent(new Event('live'))
   wake()
  }catch{
   root.dataset.still=''
   view=null
   motion.y.at=motion.y.to=whole.y
   motion.d.at=motion.d.to=whole.d
   motion.lean.to=motion.light.to=0
   still()
   wake()
  }
 }
 new ResizeObserver(size).observe(map)
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)wake()})
 canvas.addEventListener('webglcontextrestored',wake)
 // The renderer waits until the figure is about to be seen.
 const near=new IntersectionObserver(entries=>{
  if(!entries.some(e=>e.isIntersecting))return
  near.disconnect()
  load()
 },{rootMargin:'400px'})
 near.observe(map)
 size()
 return {
  select(i){
   if(i===current)return
   previous=current
   motion.off.at=motion.on.at
   motion.off.to=0
   motion.off.v=motion.on.v=0
   current=i
   motion.on.at=0
   motion.on.to=i<0?0:1
   tags.forEach(({button,line},k)=>{
    button.setAttribute('aria-pressed',k===i)
    line.classList.toggle('chosen',k===i)
   })
   root.classList.toggle('focused',i>=0)
   frameArea()
   // Come back around only if the map did the turning.
   if(areas[i]?.back){
    if(!facingBack()){face(180);turned=true}
   }else if(turned&&i>=0){face(0);turned=false}
   wake()
  },
  preview(i){
   if(i===hover)return
   if(i>=0){hover=i;motion.hint.at=0}
   else hover=-1
   motion.hint.to=i<0?0:1
   for(const [k,{button,line}] of tags.entries()){
    button.classList.toggle('preview',k===i)
    line.classList.toggle('preview',k===i)
   }
   wake()
  }
 }
}
