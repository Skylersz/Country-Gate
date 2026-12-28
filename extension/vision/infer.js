import {FaceLandmarker,ImageSegmenter} from './vision_bundle.mjs';
const assets={wasmLoaderPath:location.origin+'/vision/vision_wasm_internal.js',
 wasmBinaryPath:location.origin+'/vision/vision_wasm_internal.wasm'};
let face,person;
window.addEventListener('message',event=>{
  if(event.origin!=='https://ome.tv'||event.source!==parent||!event.ports[0])return;
  const port=event.ports[0];
  port.onmessage=async({data:{frame,track,segment}})=>{
    const result={};
    try{
      if(track){
        face??=await FaceLandmarker.createFromOptions(assets,{baseOptions:{modelAssetPath:'face.task'},
          runningMode:'VIDEO',numFaces:1,outputFaceBlendshapes:true});
        const info=face.detectForVideo(frame,performance.now());
        result.points=info.faceLandmarks[0]?.map(({x,y})=>[x,y]);
        result.scores=Object.fromEntries((info.faceBlendshapes[0]?.categories||[]).map(c=>[c.categoryName,c.score]));
      }
      if(segment){
        person??=await ImageSegmenter.createFromOptions(assets,{baseOptions:{modelAssetPath:'person.tflite'},
          runningMode:'VIDEO',outputConfidenceMasks:true,outputCategoryMask:false});
        person.segmentForVideo(frame,performance.now(),r=>{
          const m=r.confidenceMasks[0];
          result.mask={w:m.width,h:m.height,alpha:new Uint8Array(m.getAsUint8Array())};
        });
      }
      port.postMessage(result,result.mask?[result.mask.alpha.buffer]:[]);
    }catch(e){port.postMessage({error:String(e).slice(0,160)})}
    finally{frame.close()}
  };
  port.postMessage({ready:true});
});
