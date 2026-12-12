'use strict';
const assert=require('node:assert/strict');
const {test,done}=require('./harness.cjs')('firmament');
const {Firmament,ejecta}=require('../dist/modules/web/firmament');

function recorder(){
    const calls=[];
    const gradient={addColorStop:(...args)=>calls.push(['stop',...args])};
    const ctx=new Proxy({},{
        get:(_,name)=>(...args)=>{
            calls.push([name,...args]);
            return gradient;
        },
        set:(_,name,value)=>{calls.push([name,value]);return true;}
    });
    return {ctx,calls};
}
function scene(depth,fn){
    const {ctx,calls}=recorder(),paint=recorder();
    const plate={getContext:()=>paint.ctx};
    let reads=0,img;
    global.getComputedStyle=()=>({getPropertyValue:key=>{
        assert.equal(key,'--art-'+['wake','glass','throat'][Math.floor(depth/3)]);
        reads++;
        return 'url("data:image/webp;base64,c2t5")';
    }});
    global.Image=class {constructor(){img=this;}};
    try{
        const sky=new Firmament({},depth,'r1');
        assert.equal(img.src,'data:image/webp;base64,c2t5');
        fn({sky,plate,ctx,calls,paint:paint.calls,img});
        assert.equal(reads,1,'no CSS reads while flying');
    }finally{
        delete global.getComputedStyle;
        delete global.Image;
    }
}

test('All nine skies repaint on image decode and reuse bounded plates through extreme pans',()=>{
    for(let depth=0;depth<9;depth++)scene(depth,({sky,plate,ctx,calls,paint,img})=>{
        sky.draw(ctx,plate,3840,2160,{x:0,y:0},0);
        assert.equal(paint.some(c=>c[0]==='drawImage'),false);
        Object.assign(img,{complete:true,naturalWidth:1536,naturalHeight:1024});
        for(const x of [-1e7,1e7])sky.draw(ctx,plate,3840,2160,{x,y:-x},2);
        assert.equal(paint.filter(c=>c[0]==='drawImage').length,1);
        assert(plate.width<=2212 && plate.height<=1383);
        const blits=calls.filter(c=>c[0]==='drawImage');
        assert.notEqual(blits[1][2],blits[2][2]);
        for(const [,,x,y,w,h] of blits)assert(x<=0 && y<=0 && x+w>=3840 && y+h>=2160);
        sky.invalidate();
        sky.draw(ctx,plate,3840,2160,{x:0,y:0},4);
        assert.equal(paint.filter(c=>c[0]==='drawImage').length,2);
    });
});
test('Reduced motion freezes parallax and avoids entry streaks, including while paused',()=>{
    scene(3,({sky,plate,ctx,calls})=>{
        const draw=(x,t,reducedMotion)=>{
            sky.draw(ctx,plate,1280,800,{x,y:-x,reducedMotion},t);
            return calls.splice(0);
        };
        assert.deepEqual(draw(900,.5,true),draw(-900,2,true));
        assert.deepEqual(draw(-180,.43,false),draw(-180,.43,false));
        assert(draw(0,.5,false).some(c=>c[0]==='lineTo'));
        assert(!draw(0,2,false).some(c=>c[0]==='lineTo'));
    });
});
test('Crests exclude fragments, enamel stays on material, and ejecta are repeatable',()=>{
    scene(8,({sky,ctx,calls})=>{
        sky.crest(ctx,'r1-fragment',0,0,100,1,1);
        sky.crest(ctx,'r1',0,0,100,1,0);
        assert.equal(calls.length,0);
        sky.crest(ctx,'r1',0,0,100,1,1);
        assert(calls.some(c=>c[0]==='ellipse'));
        sky.enamel(ctx,100);
        assert(calls.some(c=>c[0]==='globalCompositeOperation' && c[1]==='source-atop'));
        calls.length=0;
        const spray=()=>{ejecta(ctx,40,12,150,.84,.6);return calls.splice(0);};
        assert.deepEqual(spray(),spray());
        assert.equal(spray().filter(c=>c[0]==='lineTo').length,18);
    });
});
done();
