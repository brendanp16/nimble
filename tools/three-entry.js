// Source for public/three.js, the only part of three.js the body map uses.
// Rebuild outside the project, with three@0.188.0 and esbuild installed there:
//   npx esbuild three-entry.js --bundle --format=esm --minify --outfile=three.js
export {
 BufferAttribute,BufferGeometry,CanvasTexture,Color,DoubleSide,Group,Mesh,
 MeshBasicMaterial,MeshPhysicalMaterial,NeutralToneMapping,PerspectiveCamera,
 PlaneGeometry,PMREMGenerator,Scene,SRGBColorSpace,Vector3,Vector4,WebGLRenderer
} from 'three'
export {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
export {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
