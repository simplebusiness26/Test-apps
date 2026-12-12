import * as T from 'three'
const unit=new T.SphereGeometry(1,28,18)
const blob=new T.SphereGeometry(1,44,32)
const pos=blob.attributes.position
for(let i=0;i<pos.count;i++){
 const y=pos.getY(i),f=1-.108*y-.02*y*y
 pos.setXYZ(i,pos.getX(i)*f,y,pos.getZ(i)*(1-.065*y))
}
blob.computeVertexNormals()
const materials=new Map()
function mat(c){
 if(!materials.has(c))materials.set(c,new T.MeshStandardMaterial({color:c,roughness:.76}))
 return materials.get(c)
}
function add(parent,node,name,x,y,z){
 node.name=name;node.position.set(x,y,z);parent.add(node);return node
}
function ball(parent,name,c,x,y,z,a,b,d,geo=unit){
 const o=add(parent,new T.Mesh(geo,typeof c==='object'?c:mat(c)),name,x,y,z)
 o.scale.set(a,b,d);o.castShadow=true;o.receiveShadow=false;return o
}
function joint(parent,name,x,y,z){return add(parent,new T.Group(),name,x,y,z)}
function stroke(p,n,c,points,r=.014){
 const a=new T.CatmullRomCurve3(points.map(x=>new T.Vector3(...x)))
 const o=new T.Mesh(new T.TubeGeometry(a,12,r,7,false),mat(c));o.name=n;p.add(o);return o
}
const tau=Math.PI*2
export function inhabitant(style={}){
 const {fur='#fff1d2',accent='#f69a73',coat='#087d71',eyes='#462832',hat='sprout',wear='scarf',size=1,ears=1,roundness=1,eyeSize=1}=style
 const rig=new T.Group();rig.name='Glade'
 const hips=joint(rig,'Hips',0,.35,0)
 const belly=joint(hips,'Chest',0,.24,0)
 const head=joint(belly,'Head',0,.69,.014)
 const tuft=joint(head,'Crown',0,.56,0)
 const limbs=[],lids=[],glints=[]
 const cream='#fff7df',ink='#47242c',pink='#ff9685',leaf='#65b855',gold='#ffb62e'
 const gloss=new T.MeshStandardMaterial({color:eyes,roughness:.17,metalness:.04})
 const light=new T.MeshBasicMaterial({color:'#fffdf2'})
 ball(belly,'Pear',fur,0,-.01,0,.435,.53,.37,blob)
 ball(belly,'Bib',cream,0,-.06,.255,.327,.345,.135)
 ball(head,'Cloud',fur,0,.028,0,.762,.65,.625,blob)
 const tail=joint(hips,'Tail',0,.03,-.29)
 for(let i=-1;i<=1;i++)ball(tail,'Plume'+(i+1),i===0?fur:accent,i*.105,.15,-.17,.16,.3,.15).rotation.z=-i*.55
 for(const side of [-1,1]){
  const tag=side===-1?'L':'R'
  const ear=joint(head,'Fin'+tag,.57*side,.31,-.04)
  ball(ear,'Lobe'+tag,fur,0,.235,0,.187,.35,.142,blob)
  ball(ear,'Velvet'+tag,accent,0,.252,.08,.123,.255,.076)
  ball(ear,'Pip'+tag,cream,-.03*side,.367,.15,.042,.073,.013).rotation.z=-.14*side
  const foot=joint(hips,'Ankle'+tag,.208*side,-.13,0)
  ball(foot,'Boot'+tag,accent,0,-.096,.051,.18,.126,.23)
  ball(foot,'Sock'+tag,fur,0,-.04,.026,.172,.138,.194)
  const arm=joint(belly,'Shoulder'+tag,.342*side,.123,-.005)
  ball(arm,'Paw'+tag,fur,0,-.165,.012,.128,.229,.145,blob)
  ball(arm,'Pad'+tag,accent,0,-.305,.077,.085,.07,.059)
  limbs.push({arm,foot,side,ear})
  const eye=joint(head,'Eye'+tag,.285*side,.006,.575)
  eye.rotation.y=.32*side
  ball(eye,'Glass'+tag,gloss,0,0,0,.113,.147,.069)
  ball(eye,'Iris'+tag,'#945135',.001,-.052,.039,.083,.076,.022)
  ball(eye,'Pupil'+tag,'#291c26',0,.016,.032,.092,.111,.041)
  ball(eye,'Catch'+tag,light,-.035,.061,.071,.033,.038,.012)
  ball(eye,'Glimmer'+tag,light,.046,-.048,.07,.014,.015,.007)
  const closed=joint(head,'Lash'+tag,.285*side,.005,.604);closed.rotation.y=.32*side
  stroke(closed,'Lid'+tag,ink,[[-.094,0,0],[0,-.037,.02],[.094,.004,0]],.017)
  glints.push({eye,closed})
  const cheek=joint(head,'Cheek'+tag,.437*side,-.13,.499)
  cheek.rotation.y=.53*side;cheek.rotation.x=.22
  ball(cheek,'Peach'+tag,pink,0,0,0,.128,.064,.025)
  for(let i=-1;i<2;i++)ball(cheek,'Freckle'+tag+(i+1),'#ffd4a7',i*.045,.005,.024,.009,.021,.007).rotation.z=-.43
  const brow=joint(head,'Brow'+tag,.26*side,.226,.551);brow.rotation.y=.33*side
  ball(brow,'Arch'+tag,'#b27650',0,0,0,.063,.016,.017).rotation.z=-.17*side
  lids.push({brow,side})
 }
 // A tiny double curl at the muzzle and a soft heart-shaped nose.
 for(const side of [-1,1]){
  stroke(head,'Smile'+(side+1),ink,[[0,-.11,.635],[.032*side,-.142,.626],[.063*side,-.14,.62],[.089*side,-.116,.613]],.011)
 }
 const mouth=ball(head,'Yawn',ink,0,-.155,.614,.041,.047,.016)
 ball(head,'Nose',ink,0,-.079,.627,.045,.032,.029)
 ball(head,'NoseLight','#c28c7a',-.012,-.068,.652,.013,.008,.004)
 for(let i=-1;i<=1;i++)ball(head,'Fringe'+(i+1),fur,i*.12,.552,.19,.122,.177,.106).rotation.z=-i*.48-.18
 if(wear!=='none'){
  if(wear==='vest'||wear==='cape')ball(belly,'Jacket',coat,0,0,wear==='cape'?-.16:0,.466,.407,.39)
  const ring=ball(belly,'Kerchief',coat,0,.222,0,.485,.145,.421)
  ring.rotation.z=-.1
  ball(belly,'Knot',coat,.311,.15,.303,.107,.106,.1)
  ball(belly,'Ribbon',coat,.382,.02,.293,.09,.191,.054).rotation.z=.48
  ball(belly,'Button',gold,.29,.162,.392,.061,.061,.03)
  ball(belly,'Inlay','#fff3b1',.286,.172,.42,.024,.024,.014)
 }
 if(hat==='beret'){
  ball(tuft,'Beret',coat,0,.061,0,.55,.2,.45).rotation.z=-.17
  ball(tuft,'ButtonTop',gold,-.1,.26,0,.069,.055,.064)
 }else if(hat!=='none'){
  stroke(tuft,'Shoot','#347c42',[[0,.02,0],[.01,.19,0],[-.04,.31,0]],.025)
  for(const i of [-1,1]){
   const wing=ball(tuft,'Leaf'+(i+1),i===1?leaf:'#94cd54',i*.118,.302+i*.018,0,.094,i===1?.218:.17,.064,blob)
   wing.rotation.z=-i*1.01
  }
  if(hat==='flower'||hat==='star'){
   for(let i=0;i<5;i++){
    const angle=i*tau/5
    ball(tuft,'Petal'+i,hat==='flower'?cream:gold,Math.sin(angle)*.098,.31+Math.cos(angle)*.098,.054,.06,.104,.044).rotation.z=-angle
   }
   ball(tuft,'Pollen',gold,0,.31,.107,.08,.08,.036)
  }
 }
 rig.scale.setScalar(size)
 function pose(t,mode='observe'){
  const sleeping=mode==='sleep',moving=['walk','run'].includes(mode),running=mode==='run',seated=sleeping||['sit','diary','reflection','write','research','recall'].includes(mode)
  const crafting=['art','model','music','write','diary','reflection','invention','code','place','move_object'].includes(mode)
  const phase=t*tau*(running?1.85:1.125),wave=Math.sin(phase),breathe=Math.sin(t*(sleeping?1.55:2.6))
  const hop=moving?Math.sin(phase)**2*(running?.118:.061):.012*breathe
  hips.position.y=.35+hop-(seated?.131:0)
  hips.rotation.set(sleeping?.13:running?.17:0,moving?.08*wave:0,moving?.055*wave:Math.sin(t*1.52)*.021)
  belly.scale.set(roundness,1+.016*breathe,Math.sqrt(roundness))
  belly.position.y=.24+(sleeping?-.04:0)
  head.rotation.set((sleeping?.39:crafting?.21:-.04)+Math.sin(t*3.1)*.026,Math.sin(t*.83)*.16+(crafting?-.18:0),sleeping?-.29:.06*Math.sin(t*1.2)-.04)
  head.scale.set(1/Math.sqrt(roundness),1,1/Math.sqrt(roundness))
  tuft.rotation.z=.127*Math.sin(t*3.1)+(moving?.155*wave:0)
  tail.rotation.x=.58+.22*Math.sin(t*3.6);tail.rotation.y=.34*Math.cos(t*2.5)
  for(const {arm,foot,side,ear} of limbs){
   const stride=wave*side
   foot.rotation.x=seated?-1.14:moving?stride*(running?1.03:.78):-.03
   foot.position.set(.208*side,-.13+(moving?.055*Math.max(0,stride):seated?.033:0),seated?.25:moving?stride*.112:0)
   arm.rotation.set(crafting?-1.21+.23*Math.sin(6*t+side*1.3):seated?-.82:moving?-.14-stride*.87:-.25+.07*Math.cos(t*2),0,side*(crafting?.03:seated?-.19:.23+.084*Math.sin(t*2.17)))
   ear.scale.set(1,ears,1)
   ear.rotation.z=-side*((sleeping?1.94:.86)+.09*Math.sin(3*t+side)+(moving?.13*Math.sin(phase+.37):.066*Math.pow(Math.max(0,Math.sin(5*t)),12)))
   ear.rotation.x=.07*Math.sin(t*2+side)
  }
  const blink=sleeping?0:Math.min(1,Math.abs(((t+.45)%4.73)-2.1)*9,Math.abs(((t+.69)%8.81)-5.3)*11)
  for(const {eye,closed} of glints){eye.scale.set(eyeSize,Math.max(.0001,blink)*eyeSize,eyeSize);closed.scale.setScalar(blink<.24?eyeSize:.0001)}
  for(const {brow,side} of lids)brow.position.y=.226+.02*Math.sin(t*2.8+side)
  mouth.scale.y=sleeping?.018+.012*breathe:.001+.021*Math.max(0,Math.sin(t*1.43))**12
  return rig
 }
 pose(0)
 return {rig,pose}
}
